package org.finos.toolbox.logging

import org.finos.toolbox.time.Clock

import java.util.concurrent.atomic.AtomicLong

class LogAtFrequency(millis: Long)(using clock: Clock) {

  private val lastLog: AtomicLong = AtomicLong(clock.now() - millis)

  def shouldLog(): Boolean = {
    val now = clock.now()
    val prev = lastLog.get()
    if (now - prev >= millis) {
      lastLog.compareAndSet(prev, now)
    } else {
      false
    }
  }

}
