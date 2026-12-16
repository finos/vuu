package org.finos.toolbox.thread

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.lifecycle.LifecycleContainer
import org.finos.toolbox.logging.LogAtFrequency
import org.finos.toolbox.thread.executor.ResubmitExecutor
import org.finos.toolbox.time.Clock

import java.util.concurrent.{Callable, ConcurrentSkipListSet, FutureTask, LinkedBlockingQueue, TimeUnit}
import scala.jdk.CollectionConverters.CollectionHasAsScala
import scala.util.control.NonFatal

trait WorkItem[T] extends Comparable[WorkItem[T]]{
  def doWork(): T
  def compareTo(o: WorkItem[T]): Int = {
    if(o.hashCode() == this.hashCode()){
      0
    }else if( o.hashCode() < this.hashCode()){
      1
    }else if(o.hashCode() > this.hashCode()){
      -1
    }else{
      0
    }
  }
}

abstract class LifeCycleRunOncePerThreadExecutorRunner[T](val name: String, val countOfThreads: Int, val generateWorkFunc: () => List[WorkItem[T]])
                                                         (using lifecycle: LifecycleContainer, clock: Clock) extends LifeCycleRunner(name, () => ()) with StrictLogging{

  lifecycle(this)

  private var retryExecutor: Option[ResubmitExecutor[T]] = None
  private final val workQueue = new LinkedBlockingQueue[Runnable]()
  private val selfRef = this
  private final val setOfWork = new ConcurrentSkipListSet[WorkItem[T]]()
  private val logEvery = new LogAtFrequency(5_000)
  private val coordinatorErrorLogFrequency = new LogAtFrequency(5_000)

  override def doStart(): Unit = {
    logger.info(s"[$name] Starting up executor runner...")
    retryExecutor = Some(new ResubmitExecutor[T](name, countOfThreads, countOfThreads, 1000, TimeUnit.SECONDS, workQueue){
      override def newCallable(r: FutureTask[T], t: Throwable): Callable[T] = {
        selfRef.newCallable(r)
      }
      override def shouldResubmit(r: FutureTask[T], t: Throwable): Boolean = {
        setOfWork.contains(newWorkItem(r))
      }
      override def newWorkItem(r: FutureTask[T]): WorkItem[T] = selfRef.newWorkItem(r)

      override def allowsCoreThreadTimeOut(): Boolean = false

    })
    runInBackground()
  }

  override protected def getRunnable: Runnable = {
    () => {
      try {
        while (isRunning) {
          val start = clock.now()

          try {
            val workList = generateWorkFunc()
            val addedWork = workList.filter(!setOfWork.contains(_))
            val removedWork = CollectionHasAsScala(setOfWork).asScala.filter(item => !workList.contains(item))

            removedWork.foreach(item => {
              setOfWork.remove(item)
              logger.trace(s"[$name] Removed work item from viewport threadpool: $item")
            })

            addedWork.foreach(item => {
              logger.trace(s"[$name] Adding: $item")
              setOfWork.add(item)
            })

            retryExecutor match {
              case Some(executor) =>
                addedWork.foreach(work => {
                  executor.submit(new Callable[T] {
                    override def call(): T = {
                      if (logEvery.shouldLog()) {
                        logger.debug(s"[$name] Adding work to vp threadpool.. $work")
                      }
                      work.doWork()
                    }
                  })
                })
              case None =>
            }
          } catch {
            case int: InterruptedException => throw int
            case NonFatal(e) =>
              if (coordinatorErrorLogFrequency.shouldLog()) {
                logger.error(s"[$name] threw an exception in coordinator loop", e)
              }
          }

          val end = clock.now()

          doMinCycleTime(start, end)
          if (Thread.interrupted()) {
            requestStop()
            logger.debug(s"[$name] interrupted, going to exit")
          }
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
    retryExecutor match {
      case Some(executor) =>
        executor.shutdown()
      case None => //all good
    }
    logger.info(s"[$name] is exiting....")
  }

  override def doInitialize(): Unit = {}

  override def doDestroy(): Unit = {}

  override val lifecycleId: String = this.getClass.getName + "#" + this.hashCode()
}
