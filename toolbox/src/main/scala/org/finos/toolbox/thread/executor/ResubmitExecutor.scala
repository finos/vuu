package org.finos.toolbox.thread.executor

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.NamedThreadFactory
import org.finos.toolbox.logging.LogAtFrequency
import org.finos.toolbox.thread.WorkItem
import org.finos.toolbox.time.Clock

import java.util
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.{BlockingQueue, Callable, FutureTask, ThreadPoolExecutor}
import scala.concurrent.duration.TimeUnit
import scala.util.control.NonFatal

/**
 * This is a java executor implementation, which will automatically resubmit the existing job into the queue
 * when it's complete.
 *
 */
abstract class ResubmitExecutor[T](name: String, corePoolSize: Int, maxPoolSize: Int, keepAliveTime: Long, timeUnit: TimeUnit,
                       workQueue: BlockingQueue[Runnable])(using clock: Clock) extends ThreadPoolExecutor(corePoolSize, maxPoolSize, keepAliveTime, timeUnit, workQueue, new NamedThreadFactory(name)) with StrictLogging {

  private val logEvery = new LogAtFrequency(5_000)
  private val errorLogEvery = new LogAtFrequency(5_000)
  private val shuttingDown = new AtomicBoolean(false)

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

    if (!shuttingDown.get()) {
      try {
        r match {
          case futureTask: FutureTask[T @unchecked] if !futureTask.isCancelled =>
            if (shouldResubmit(futureTask, t)) {
              retry(futureTask, t)
              if (logEvery.shouldLog()) {
                logger.debug(s"[$name] Finished runnable: ${futureTask.get()}, resubmitting...")
              }
            }
          case _ => //Nothing to do
        }
      } catch {
        case NonFatal(e) =>
          if (errorLogEvery.shouldLog()) {
            logger.error(s"[$name] Exception in afterExecute; task will not be resubmitted", e)
          }
      }
    }
  }

  private def retry(runnable: FutureTask[T], t: Throwable): Unit ={
    this.submit(newCallable(runnable, t))
  }

  def newCallable(r: FutureTask[T], t: Throwable): Callable[T]
  def shouldResubmit(r: FutureTask[T], t: Throwable): Boolean
  def newWorkItem(r: FutureTask[T]): WorkItem[T]
}
