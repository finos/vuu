package org.finos.toolbox.thread

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.logging.LogAtFrequency

import java.util.concurrent.{Callable, ConcurrentHashMap}
import scala.util.control.NonFatal

class TrackedCallable[T](
                                name: String,
                                val work: WorkItem[T],
                                activeWork: ConcurrentHashMap[WorkItem[T], TrackedCallable[T]],
                                logEvery: LogAtFrequency,
                                errorLogEvery: LogAtFrequency
                              ) extends Callable[T] with StrictLogging {

  private var failed: Boolean = false

  def hasFailed: Boolean = failed

  def resetForResubmit(): Unit = {
    failed = false
  }

  override def call(): T = {
    if (logger.underlying.isDebugEnabled && logEvery.shouldLog()) {
      logger.debug(s"[$name] Running work on vp threadpool.. $work")
    }
    var succeeded = false
    try {
      val result = work.doWork()
      succeeded = true
      result
    } catch {
      case int: InterruptedException =>
        Thread.currentThread().interrupt()
        throw int
      case NonFatal(e) =>
        if (logger.underlying.isErrorEnabled && errorLogEvery.shouldLog()) {
          logger.error(s"[$name] Work item failed and was evicted: $work", e)
        }
        throw e
    } finally {
      if (!succeeded) {
        failed = true
        activeWork.remove(work, this)
      }
    }
  }
}
