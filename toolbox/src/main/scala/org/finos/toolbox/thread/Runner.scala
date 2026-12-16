package org.finos.toolbox.thread

import com.typesafe.scalalogging.StrictLogging
import org.finos.toolbox.NamedThreadFactory
import org.finos.toolbox.logging.LogAtFrequency
import org.finos.toolbox.time.Clock

import java.util.concurrent.atomic.AtomicBoolean
import scala.util.control.NonFatal

class Runner(name: String, func: () => Unit, minCycleTime: Long = 1000, runOnce: Boolean = false)(using clock: Clock) extends StrictLogging {

  private val thread = new NamedThreadFactory(name).newThread(getRunnable)

  private val shouldContinue = new AtomicBoolean(true)
  private val errorLogFrequency = new LogAtFrequency(5_000)

  protected def isRunning: Boolean = shouldContinue.get()
  protected def requestStop(): Unit = shouldContinue.set(false)

  def doMinCycleTime(start: Long, end: Long): Unit = {
    val takenMillis = end - start
    if(takenMillis < minCycleTime){

      val sleep = minCycleTime - takenMillis
      clock.sleep(sleep)
    }

  }

  def runInBackground(): Unit = {
    thread.start()
  }

  def interrupt(): Unit = thread.interrupt()

  def join(): Unit = thread.join()

  def stop(): Unit = {
    shouldContinue.set(false)
    thread.interrupt()
  }

  protected def getRunnable: Runnable = {
    () => {
      try {
        while (shouldContinue.get()) {
          val start = clock.now()
          var interruptedDuringFunc = false
          try {
            func()
          } catch {
            case int: java.lang.InterruptedException => throw int
            case NonFatal(e) =>
              interruptedDuringFunc = Thread.interrupted()
              if (interruptedDuringFunc) {
                shouldContinue.set(false)
              }
              if (errorLogFrequency.shouldLog()) {
                logger.error(s"[$name] threw an exception in run", e)
              }
          }
          if (!interruptedDuringFunc && shouldContinue.get()) {
            val end = clock.now()
            doMinCycleTime(start, end)
          }
          if (interruptedDuringFunc || Thread.interrupted() || runOnce) {
            shouldContinue.set(false)
            logger.debug(s"[$name] interrupted or run once, going to exit")
          }
        }
      } catch {
        case _: java.lang.InterruptedException =>
          shouldContinue.set(false)
          logger.debug(s"[$name] interrupted, going to exit")
      }

      logger.debug(s"[$name] is exiting")
    }
  }

}
