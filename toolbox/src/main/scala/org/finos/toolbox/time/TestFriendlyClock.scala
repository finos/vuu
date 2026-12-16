package org.finos.toolbox.time

import java.util.concurrent.atomic.AtomicLong

class TestFriendlyClock(start: Long) extends Clock {

  private val currentTime = new AtomicLong(start)

  def advanceBy(m: Long): Unit = {
    currentTime.addAndGet(m)
  }

  override def now(): Long = currentTime.get()

  override def sleep(millis: Long): Unit = {
    currentTime.addAndGet(millis)
  }

}
