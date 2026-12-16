package org.finos.toolbox.thread

import org.finos.toolbox.time.{Clock, DefaultClock, TestFriendlyClock}
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

import java.util.concurrent.atomic.AtomicInteger

class RunnerTest extends AnyFeatureSpec with Matchers {

  Feature("Runner tests") {

    Scenario("Runner with runOnce = true executes func only once and exits") {
      given clock: Clock = new TestFriendlyClock(1_000L)

      val invocations = new AtomicInteger(0)

      val runner = new Runner(
        name = "run-once-runner",
        func = () => {
          invocations.incrementAndGet(); ()
        },
        minCycleTime = 10L,
        runOnce = true
      )

      runner.runInBackground()
      runner.join()

      invocations.get() shouldBe 1
    }

    Scenario("Runner stops and join returns after stop() is called") {
      given clock: Clock = new DefaultClock

      val started = new java.util.concurrent.CountDownLatch(1)
      val invocations = new AtomicInteger(0)

      val runner = new Runner(
        name = "stoppable-runner",
        func = () => {
          invocations.incrementAndGet()
          started.countDown()
          Thread.sleep(20)
        },
        minCycleTime = 1
      )

      runner.runInBackground()
      started.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true

      runner.stop()
      runner.join()

      invocations.get() should be >= 1
    }

    Scenario("Runner exits when func throws InterruptedException") {
      given clock: Clock = new DefaultClock

      val invocations = new AtomicInteger(0)
      val entered = new java.util.concurrent.CountDownLatch(1)

      val runner = new Runner(
        name = "interrupt-in-func-runner",
        func = () => {
          invocations.incrementAndGet()
          entered.countDown()
          Thread.sleep(5_000)
        },
        minCycleTime = 1
      )

      runner.runInBackground()
      entered.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true

      runner.interrupt()
      runner.join()

      invocations.get() shouldBe 1
    }

    Scenario("doMinCycleTime sleeps remaining duration when cycle is faster than minCycleTime") {
      val testClock = new TestFriendlyClock(1_200L)

      given clock: Clock = testClock

      val runner = new Runner("cycle-time-runner", () => (), minCycleTime = 500L)

      // start = 1000, end = 1200 -> takenMillis = 200 -> clock.sleep(300) advances clock from 1200 to 1500
      runner.doMinCycleTime(1_000L, 1_200L)
      testClock.now() shouldBe 1_500L
    }

    Scenario("doMinCycleTime does not sleep when elapsed time meets or exceeds minCycleTime") {
      val testClock = new TestFriendlyClock(4_600L)

      given clock: Clock = testClock

      val runner = new Runner("no-sleep-cycle-runner", () => (), minCycleTime = 500L)

      // start = 4000, end = 4600 -> takenMillis = 600 >= 500 -> clock stays at 4600
      runner.doMinCycleTime(4_000L, 4_600L)
      testClock.now() shouldBe 4_600L
    }

    Scenario("Runner stops promptly when func() sets interrupt flag and throws NonFatal exception") {
      given clock: Clock = new TestFriendlyClock(1_000L)

      val invocations = new AtomicInteger(0)
      val cycleCompleted = new java.util.concurrent.atomic.AtomicBoolean(false)

      val runner = new Runner(
        name = "interrupt-then-nonfatal-runner",
        func = () => {
          invocations.incrementAndGet()
          Thread.currentThread().interrupt()
          throw new RuntimeException("non-fatal error after interrupt")
        },
        minCycleTime = 10_000L
      ) {
        override def doMinCycleTime(start: Long, end: Long): Unit = {
          cycleCompleted.set(true)
          super.doMinCycleTime(start, end)
        }
      }

      runner.runInBackground()
      runner.join()

      invocations.get() shouldBe 1
      cycleCompleted.get() shouldBe false
    }

    Scenario("stop() stops a running Runner and join() waits for completion") {
      given clock: Clock = new DefaultClock

      val started = new java.util.concurrent.CountDownLatch(1)
      val invocations = new AtomicInteger(0)

      val runner = new Runner(
        name = "stop-runner",
        func = () => {
          invocations.incrementAndGet()
          started.countDown()
          Thread.sleep(20)
        },
        minCycleTime = 1
      )

      runner.runInBackground()
      started.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true

      runner.stop()
      runner.join()

      invocations.get() should be >= 1
    }

    Scenario("stop() prevents further cycles after current cycle finishes") {
      given clock: Clock = new DefaultClock

      val firstStarted = new java.util.concurrent.CountDownLatch(1)
      val allowFirstFinish = new java.util.concurrent.CountDownLatch(1)
      val invocations = new AtomicInteger(0)

      val runner = new Runner(
        name = "stop-after-cycle-runner",
        func = () => {
          invocations.incrementAndGet()
          firstStarted.countDown()
          allowFirstFinish.await(2, java.util.concurrent.TimeUnit.SECONDS)
        },
        minCycleTime = 1
      )

      runner.runInBackground()
      firstStarted.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true

      runner.stop()
      allowFirstFinish.countDown()
      runner.join()

      invocations.get() shouldBe 1
    }

    Scenario("Runner continues executing subsequent cycles after a NonFatal exception") {
      given clock: Clock = new DefaultClock
      val invocations = new AtomicInteger(0)

      val runner = new Runner("test-runner", () => {
        val count = invocations.incrementAndGet()
        if (count <= 2) {
          throw new RuntimeException(s"simulated failure #$count")
        }
      }, minCycleTime = 1)

      runner.runInBackground()
      try {
        Async.waitTill(() => invocations.get() >= 5, 50, 20)
        invocations.get() should be >= 5
      } finally {
        runner.stop()
        runner.join()
      }
    }

  }

}
