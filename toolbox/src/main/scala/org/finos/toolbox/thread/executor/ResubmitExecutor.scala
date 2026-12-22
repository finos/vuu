package org.finos.toolbox.thread.executor

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.NamedThreadFactory
import org.finos.toolbox.logging.LogAtFrequency
import org.finos.toolbox.thread.{TrackedCallable, WorkItem}
import org.finos.toolbox.time.Clock

import java.util
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.{BlockingQueue, Callable, FutureTask, RejectedExecutionException, RunnableFuture, ThreadPoolExecutor}
import scala.concurrent.duration.TimeUnit
import scala.util.control.NonFatal

/**
 * ThreadPoolExecutor that automatically resubmits completed tasks via `shouldResubmit`
 * and `newCallable`, attaching `TrackedCallable` metadata directly to each `FutureTask`.
 *
 * Note: For tasks submitted via `submit(...)`, `ThreadPoolExecutor` captures throwables inside
 * the `FutureTask`, so the `t: Throwable` argument passed to `afterExecute`, `shouldResubmit`,
 * and `newCallable` is always `null`.
 */
abstract class ResubmitExecutor[T](
                                    name: String,
                                    corePoolSize: Int,
                                    maxPoolSize: Int,
                                    keepAliveTime: Long,
                                    timeUnit: TimeUnit,
                                    workQueue: BlockingQueue[Runnable]
                                  )(using clock: Clock)
  extends ThreadPoolExecutor(
    corePoolSize,
    maxPoolSize,
    keepAliveTime,
    timeUnit,
    workQueue,
    new NamedThreadFactory(name)
  )
    with StrictLogging {

  private val logEvery = new LogAtFrequency(5_000)
  private val errorLogEvery = new LogAtFrequency(5_000)
  private val shuttingDown = new AtomicBoolean(false)

  override protected def newTaskFor[V](callable: Callable[V]): RunnableFuture[V] = {
    val tracked = callable match {
      case tc: TrackedCallable[V @unchecked] => tc
      case _                                 => null
    }
    new TrackedFutureTask[V](callable, tracked)
  }

  override def shutdown(): Unit = {
    shuttingDown.set(true)
    super.shutdown()
  }

  override def shutdownNow(): util.List[Runnable] = {
    shuttingDown.set(true)
    super.shutdownNow()
  }

  override def afterExecute(r: Runnable, t: Throwable): Unit = {
    super.afterExecute(r, t)

    if (!shuttingDown.get() && !isShutdown) {
      try {
        r match {
          case futureTask: FutureTask[T @unchecked] if !futureTask.isCancelled =>
            if (shouldResubmit(futureTask, t) && !shuttingDown.get() && !isShutdown) {
              retry(futureTask, t)
              if (logger.underlying.isDebugEnabled && logEvery.shouldLog()) {
                logger.debug(s"[$name] Resubmitted task")
              }
            }
          case _ =>
        }
      } catch {
        case rej: RejectedExecutionException if shuttingDown.get() || isShutdown =>
          if (logger.underlying.isDebugEnabled && logEvery.shouldLog()) {
            logger.debug(s"[$name] Ignoring task resubmission during shutdown", rej)
          }
        case NonFatal(e) =>
          if (logger.underlying.isErrorEnabled && errorLogEvery.shouldLog()) {
            logger.error(s"[$name] Exception in afterExecute; task will not be resubmitted", e)
          }
      }
    }
  }

  private def retry(runnable: FutureTask[T], t: Throwable): Unit = {
    this.submit(newCallable(runnable, t))
  }

  def newCallable(r: FutureTask[T], t: Throwable): Callable[T]
  def shouldResubmit(r: FutureTask[T], t: Throwable): Boolean
  def newWorkItem(r: FutureTask[T]): WorkItem[T]
}

class TrackedFutureTask[T](callable: Callable[T],
                           val tracked: TrackedCallable[T]) extends FutureTask[T](callable)
