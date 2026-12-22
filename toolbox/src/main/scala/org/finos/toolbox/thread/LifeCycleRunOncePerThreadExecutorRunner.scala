package org.finos.toolbox.thread

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.lifecycle.LifecycleContainer
import org.finos.toolbox.logging.LogAtFrequency
import org.finos.toolbox.thread.executor.{ResubmitExecutor, TrackedFutureTask}
import org.finos.toolbox.time.Clock

import java.util.concurrent.{Callable, ConcurrentHashMap, FutureTask, LinkedBlockingQueue, RejectedExecutionException, TimeUnit}
import scala.util.control.NonFatal

abstract class LifeCycleRunOncePerThreadExecutorRunner[T](
                                                           val name: String,
                                                           val countOfThreads: Int,
                                                           val generateWorkFunc: () => List[WorkItem[T]]
                                                         )(using lifecycle: LifecycleContainer, clock: Clock)
  extends LifeCycleRunner(name, () => ())
    with StrictLogging {

  private val coordinatorErrorLogFrequency = new LogAtFrequency(5_000)
  private val workerErrorLogFrequency = new LogAtFrequency(5_000)
  private val activeWork = new ConcurrentHashMap[WorkItem[T], TrackedCallable[T]]()
  private val workQueue = new LinkedBlockingQueue[Runnable]()
  private val logEvery = new LogAtFrequency(5_000)
  private val desiredSet = new java.util.HashSet[WorkItem[T]](64)
  private val selfRef = this
  @volatile private var retryExecutor: ResubmitExecutor[T] = null

  override def doStart(): Unit = {
    logger.info(s"[$name] Starting up executor runner...")
    retryExecutor =
      new ResubmitExecutor[T](name, countOfThreads, countOfThreads, 1000, TimeUnit.SECONDS, workQueue) {
        override def newCallable(r: FutureTask[T], t: Throwable): Callable[T] = {
          val tracked = trackedOf(r)
          if (tracked != null) {
            tracked.resetForResubmit()
            tracked
          } else {
            selfRef.newCallable(r)
          }
        }

        override def shouldResubmit(r: FutureTask[T], t: Throwable): Boolean = {
          val tracked = trackedOf(r)
          if (tracked != null) {
            !tracked.hasFailed && (activeWork.get(tracked.work) eq tracked)
          } else {
            activeWork.containsKey(newWorkItem(r))
          }
        }

        override def newWorkItem(r: FutureTask[T]): WorkItem[T] = {
          val tracked = trackedOf(r)
          if (tracked != null) tracked.work else selfRef.newWorkItem(r)
        }

        override def allowsCoreThreadTimeOut(): Boolean = false
      }
    runInBackground()
  }

  override protected def getRunnable: Runnable = {
    () => {
      try {
        while (isRunning) {
          val start = clock.now()

          try {
            runCoordinatorCycle()
          } catch {
            case int: InterruptedException => throw int
            case NonFatal(e) =>
              if (logger.underlying.isErrorEnabled && coordinatorErrorLogFrequency.shouldLog()) {
                logger.error(s"[$name] threw an exception in coordinator loop", e)
              }
          }

          val end = clock.now()
          doMinCycleTime(start, end)
          checkAndHandleInterrupt()
        }
      } catch {
        case _: InterruptedException =>
          requestStop()
          logger.debug(s"[$name] interrupted, going to exit")
      }
      logger.debug(s"[$name] coordinator is exiting")
    }
  }

  def newCallable(r: FutureTask[T]): Callable[T]
  def newWorkItem(r: FutureTask[T]): WorkItem[T]

  override def doStop(): Unit = {
    super.doStop()
    val executor = retryExecutor
    if (executor != null) {
      executor.shutdown()
    }
    activeWork.clear()
    logger.info(s"[$name] is exiting....")
  }

  override def doInitialize(): Unit = {}

  override def doDestroy(): Unit = {}

  override val lifecycleId: String = this.getClass.getName + "#" + System.identityHashCode(this)

  private def trackedOf(r: FutureTask[T]): TrackedCallable[T] = r match {
    case tft: TrackedFutureTask[T @unchecked] => tft.tracked
    case _                                    => null
  }

  private def runCoordinatorCycle(): Unit = {
    val workList = generateWorkFunc()
    if (workList.isEmpty) {
      removeAllWork()
      return
    }

    rebuildDesiredSet(workList)
    removeStaleWork(desiredSet)
    addAndSubmitNewWork(workList)
  }

  private def rebuildDesiredSet(workList: List[WorkItem[T]]): Unit = {
    desiredSet.clear()
    val it = workList.iterator
    while (it.hasNext) {
      desiredSet.add(it.next())
    }
  }

  private def removeAllWork(): Unit = {
    val it = activeWork.entrySet().iterator()
    while (it.hasNext) {
      val existing = it.next().getKey
      it.remove()
      logger.trace(s"[$name] Removed work item from viewport threadpool: $existing")
    }
  }

  private def removeStaleWork(desired: java.util.Set[WorkItem[T]]): Unit = {
    val it = activeWork.entrySet().iterator()
    while (it.hasNext) {
      val existing = it.next().getKey
      if (!desired.contains(existing)) {
        it.remove()
        logger.trace(s"[$name] Removed work item from viewport threadpool: $existing")
      }
    }
  }

  private def addAndSubmitNewWork(workList: List[WorkItem[T]]): Unit = {
    val executor = retryExecutor
    if (executor == null || executor.isShutdown || !isRunning) return

    val it = workList.iterator
    while (it.hasNext && isRunning && !executor.isShutdown) {
      val item = it.next()
      if (!activeWork.containsKey(item)) {
        val tracked = new TrackedCallable[T](name, item, activeWork, logEvery, workerErrorLogFrequency)
        if (activeWork.putIfAbsent(item, tracked) == null) {
          logger.trace(s"[$name] Adding: $item")
          try {
            executor.submit(tracked)
          } catch {
            case rej: RejectedExecutionException =>
              activeWork.remove(item, tracked)
              if (!isRunning || executor.isShutdown) {
                return
              }
              throw rej
            case NonFatal(e) =>
              activeWork.remove(item, tracked)
              throw e
          }
        }
      }
    }
  }

  private def checkAndHandleInterrupt(): Unit = {
    if (Thread.interrupted()) {
      requestStop()
      logger.debug(s"[$name] interrupted, going to exit")
    }
  }
}