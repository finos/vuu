package org.finos.toolbox.time

import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

class TestFriendlyClockTest extends AnyFeatureSpec with Matchers {

  Feature("Test friendly clock") {

    Scenario("Tracks now, sleep, and advanceBy accurately") {
      val clock = new TestFriendlyClock(1_000L)

      clock.now() shouldBe 1_000L

      clock.advanceBy(250L)
      clock.now() shouldBe 1_250L

      clock.sleep(500L)
      clock.now() shouldBe 1_750L
    }

    Scenario("Safely handles concurrent advanceBy and sleep calls") {
      val clock = new TestFriendlyClock(0L)
      val threadsCount = 4
      val incrementsPerThread = 250
      val latch = new java.util.concurrent.CountDownLatch(threadsCount)

      val threads = (1 to threadsCount).map { idx =>
        new Thread(() => {
          try {
            for (_ <- 1 to incrementsPerThread) {
              if (idx % 2 == 0) clock.advanceBy(10L)
              else clock.sleep(10L)
            }
          } finally {
            latch.countDown()
          }
        })
      }

      threads.foreach(_.start())
      latch.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true

      clock.now() shouldBe (threadsCount * incrementsPerThread * 10L)
    }

  }



}
