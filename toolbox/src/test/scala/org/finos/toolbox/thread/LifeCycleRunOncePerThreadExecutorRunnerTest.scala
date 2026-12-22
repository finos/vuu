package org.finos.toolbox.thread

import org.finos.toolbox.lifecycle.LifecycleContainer
import org.finos.toolbox.time.{Clock, DefaultClock, TestFriendlyClock}
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

import java.util.concurrent.atomic.{AtomicBoolean, AtomicInteger}
import java.util.concurrent.{Callable, CountDownLatch, FutureTask, TimeUnit}
import scala.jdk.CollectionConverters.*

class LifeCycleRunOncePerThreadExecutorRunnerTest extends AnyFeatureSpec with Matchers {

  private final class FallbackHooks(executions: AtomicInteger) {
    def newCallable(r: FutureTask[String]): Callable[String] = () => {
      executions.incrementAndGet()
      r.get()
    }

    def newWorkItem(r: FutureTask[String]): WorkItem[String] =
      makeKeyedWorkItem(r.get(), executions)
  }

  private def makeKeyedWorkItem(
                                 id: String,
                                 executions: AtomicInteger,
                                 failCount: AtomicInteger = new AtomicInteger(0),
                                 onSuccess: () => Unit = () => (),
                                 onRun: () => Unit = () => ()
                               ): WorkItem[String] = new WorkItem[String] {
    override def doWork(): String = {
      onRun()
      executions.incrementAndGet()
      if (failCount.getAndDecrement() > 0) {
        throw new RuntimeException(s"simulated worker failure for $id")
      }
      onSuccess()
      id
    }

    override def compareTo(o: WorkItem[String]): Int = {
      val cmp = id.compareTo(o.toString)
      if (cmp != 0) cmp else Integer.compare(hashCode(), o.hashCode())
    }

    override def hashCode(): Int = id.hashCode

    override def equals(obj: Any): Boolean = obj match {
      case other: WorkItem[String] => other.toString == id
      case _                       => false
    }

    override def toString: String = id
  }

  Feature("LifeCycleRunOncePerThreadExecutorRunner") {

    Scenario("Adds work items, fast-resubmits while in setOfWork, and stops once removed") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val activeItems = new java.util.concurrent.CopyOnWriteArrayList[WorkItem[String]]()
      val workExecutions = new AtomicInteger(0)
      val allowExecution = new AtomicBoolean(true)
      val executionGate = new CountDownLatch(1)
      val clearedLatch = new CountDownLatch(1)
      val postClearRuns = new AtomicInteger(0)
      val hooks = new FallbackHooks(workExecutions)

      val itemA = makeKeyedWorkItem(
        "A",
        workExecutions,
        onRun = () => {
          if (!allowExecution.get()) {
            postClearRuns.incrementAndGet()
            executionGate.await(500, TimeUnit.MILLISECONDS)
          }
        }
      )
      activeItems.add(itemA)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "add-remove-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          if (clearedLatch.getCount == 0) activeItems.clear()
          activeItems.asScala.toList
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        Async.waitTill(() => workExecutions.get() >= 3, 50, 20)
        workExecutions.get() should be >= 3

        allowExecution.set(false)
        clearedLatch.countDown()

        Async.waitTill(() => workExecutions.get() >= 4, 50, 20)
        val countAtEviction = workExecutions.get()

        executionGate.countDown()
        Async.waitTill(() => postClearRuns.get() >= 1, 50, 20)
        workExecutions.get() should be <= countAtEviction + 1
      } finally {
        executionGate.countDown()
        runner.doStop()
        runner.join()
      }
    }

    Scenario("doStop shuts down retryExecutor and does not fail before doStart") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val executions = new AtomicInteger(0)
      val hooks = new FallbackHooks(executions)

      val unstartedRunner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "unstarted-runner",
        countOfThreads = 1,
        generateWorkFunc = () => Nil
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      noException should be thrownBy {
        unstartedRunner.doInitialize()
        unstartedRunner.doStop()
        unstartedRunner.doDestroy()
      }
      unstartedRunner.lifecycleId should include("#")

      val startedRunner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "started-stop-runner",
        countOfThreads = 1,
        generateWorkFunc = () => Nil
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      startedRunner.doStart()
      startedRunner.doStop()
      startedRunner.join()
    }

    Scenario("InterruptedException inside generateWorkFunc exits coordinator loop") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val calls = new AtomicInteger(0)
      val executions = new AtomicInteger(0)
      val hooks = new FallbackHooks(executions)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "interrupt-gen-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          calls.incrementAndGet()
          throw new InterruptedException("stop coordinator")
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      runner.join()
      calls.get() shouldBe 1
    }

    Scenario("Coordinator cycle timing uses clock to sleep remaining minCycleTime") {
      val testClock = new TestFriendlyClock(1_000L)
      given clock: Clock = testClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val cycleCount = new AtomicInteger(0)
      val cycleCompleted = new CountDownLatch(1)
      val executions = new AtomicInteger(0)
      val hooks = new FallbackHooks(executions)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "clock-timing-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          val current = cycleCount.incrementAndGet()
          if (current == 1) {
            testClock.advanceBy(200L)
          } else {
            cycleCompleted.countDown()
          }
          Nil
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        cycleCompleted.await(2, TimeUnit.SECONDS) shouldBe true
        testClock.now() should be >= 1_200L
      } finally {
        runner.doStop()
        runner.join()
      }
    }

    Scenario("Survives NonFatal exception in coordinator generateWorkFunc") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val coordinatorCalls = new AtomicInteger(0)
      val healthyWorkRuns = new AtomicInteger(0)
      val hooks = new FallbackHooks(healthyWorkRuns)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "coordinator-exception-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          val call = coordinatorCalls.incrementAndGet()
          if (call == 1) {
            throw new RuntimeException("simulated coordinator failure")
          }
          List(makeKeyedWorkItem("ok", healthyWorkRuns))
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        Async.waitTill(() => coordinatorCalls.get() >= 3 && healthyWorkRuns.get() >= 1, 50, 20)
        coordinatorCalls.get() should be >= 3
        healthyWorkRuns.get() should be >= 1
      } finally {
        runner.doStop()
        runner.join()
      }
    }

    Scenario("Evicts failed work item without fast resubmission and re-inserts via generateWorkFunc") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val failRemaining = new AtomicInteger(1)
      val failingExecutions = new AtomicInteger(0)
      val firstFailureDone = new CountDownLatch(1)
      val healthyExecutions = new AtomicInteger(0)
      val followUpSucceeded = new AtomicBoolean(false)
      val includeFollowUp = new AtomicBoolean(false)
      val workerThreadIds = new java.util.concurrent.ConcurrentHashMap[Long, Boolean]()
      val hooks = new FallbackHooks(healthyExecutions)

      val failingItem = new WorkItem[String] {
        override def doWork(): String = {
          workerThreadIds.put(Thread.currentThread().threadId(), true)
          val count = failingExecutions.incrementAndGet()
          if (failRemaining.getAndDecrement() > 0) {
            firstFailureDone.countDown()
            throw new RuntimeException(s"simulated worker failure #$count")
          }
          "failing-item"
        }

        override def compareTo(o: WorkItem[String]): Int =
          toString.compareTo(o.toString)

        override def hashCode(): Int = "failing-item".hashCode

        override def equals(obj: Any): Boolean = obj match {
          case other: WorkItem[String] => other.toString == toString
          case _                       => false
        }

        override def toString: String = "failing-item"
      }

      val healthyItem = makeKeyedWorkItem(
        "healthy-item",
        healthyExecutions,
        onSuccess = () => {
          workerThreadIds.put(Thread.currentThread().threadId(), true)
          followUpSucceeded.set(true)
        }
      )

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "worker-exception-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          if (includeFollowUp.get()) List(failingItem, healthyItem)
          else List(failingItem)
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        firstFailureDone.await(2, TimeUnit.SECONDS) shouldBe true
        val executionsAfterEviction = failingExecutions.get()

        includeFollowUp.set(true)
        Async.waitTill(
          () => followUpSucceeded.get() && failingExecutions.get() > executionsAfterEviction,
          50,
          20
        )

        followUpSucceeded.get() shouldBe true
        failingExecutions.get() should be > executionsAfterEviction
        workerThreadIds.size() shouldBe 1
      } finally {
        runner.doStop()
        runner.join()
      }
    }

    Scenario("Distinct work items with colliding hashCode are both scheduled") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val runsA = new AtomicInteger(0)
      val runsB = new AtomicInteger(0)
      val hooks = new FallbackHooks(new AtomicInteger(0))

      def collidingItem(id: String, counter: AtomicInteger): WorkItem[String] = new WorkItem[String] {
        override def doWork(): String = {
          counter.incrementAndGet()
          id
        }

        override def hashCode(): Int = 42

        override def equals(obj: Any): Boolean = obj match {
          case other: WorkItem[String] => other.toString == id
          case _                       => false
        }

        override def toString: String = id
      }

      val itemA = collidingItem("colliding-A", runsA)
      val itemB = collidingItem("colliding-B", runsB)
      val items = List(itemA, itemB)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "colliding-hash-runner",
        countOfThreads = 2,
        generateWorkFunc = () => items
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        Async.waitTill(() => runsA.get() >= 2 && runsB.get() >= 2, 50, 20)
        runsA.get() should be >= 2
        runsB.get() should be >= 2
      } finally {
        runner.doStop()
        runner.join()
      }
    }

    Scenario("Evicts work item that throws a fatal Error instead of tight-loop resubmitting") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val errorRuns = new AtomicInteger(0)
      val healthyRuns = new AtomicInteger(0)
      val firstErrorDone = new CountDownLatch(1)
      val healthyReached = new CountDownLatch(1)
      val hooks = new FallbackHooks(healthyRuns)

      val errorItem = new WorkItem[String] {
        override def doWork(): String = {
          if (errorRuns.incrementAndGet() == 1) {
            firstErrorDone.countDown()
          }
          // LinkageError is fatal (not matched by scala.util.control.NonFatal)
          throw new NoClassDefFoundError("simulated fatal error")
        }

        override def hashCode(): Int = "fatal-item".hashCode

        override def equals(obj: Any): Boolean = obj match {
          case other: WorkItem[String] => other.toString == toString
          case _                       => false
        }

        override def toString: String = "fatal-item"
      }

      val healthyItem = makeKeyedWorkItem(
        "healthy-alongside-fatal",
        healthyRuns,
        onSuccess = () => {
          if (healthyRuns.get() >= 20) {
            healthyReached.countDown()
          }
        }
      )

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "fatal-error-runner",
        countOfThreads = 1,
        generateWorkFunc = () => List(errorItem, healthyItem)
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        firstErrorDone.await(2, TimeUnit.SECONDS) shouldBe true
        healthyReached.await(2, TimeUnit.SECONDS) shouldBe true
        healthyRuns.get() should be >= 20
        // Item must be evicted until the next coordinator cycle (~100ms), not fast-resubmitted alongside healthyItem
        errorRuns.get() should be <= 2
      } finally {
        runner.doStop()
        runner.join()
      }
    }

    Scenario("Old task does not resubmit itself after item is removed and re-added") {
      given clock: Clock = new DefaultClock
      given lifecycle: LifecycleContainer = new LifecycleContainer

      val tc1Entered = new CountDownLatch(1)
      val releaseTc1 = new CountDownLatch(1)
      val tc1Finished = new CountDownLatch(1)
      val totalRuns = new AtomicInteger(0)
      val currentInFlight = new AtomicInteger(0)
      val maxConcurrentAfterRelease = new AtomicInteger(0)
      val afterRelease = new AtomicBoolean(false)
      val phase = new AtomicInteger(0) // 0 = active, 1 = removed, 2 = re-added
      val removedCycleDone = new CountDownLatch(1)
      val tc2Runs = new AtomicInteger(0)
      val hooks = new FallbackHooks(totalRuns)

      val item = new WorkItem[String] {
        override def doWork(): String = {
          val run = totalRuns.incrementAndGet()
          if (run == 1) {
            tc1Entered.countDown()
            releaseTc1.await(2, TimeUnit.SECONDS)
            tc1Finished.countDown()
          } else {
            if (phase.get() == 2) {
              tc2Runs.incrementAndGet()
            }
            if (afterRelease.get()) {
              val active = currentInFlight.incrementAndGet()
              maxConcurrentAfterRelease.accumulateAndGet(active, Math.max)
              try {
                Thread.sleep(2)
              } finally {
                currentInFlight.decrementAndGet()
              }
            }
          }
          "flap-item"
        }

        override def hashCode(): Int = "flap-item".hashCode

        override def equals(obj: Any): Boolean = obj match {
          case other: WorkItem[String] => other.toString == toString
          case _                       => false
        }

        override def toString: String = "flap-item"
      }

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "remove-readd-runner",
        countOfThreads = 2,
        generateWorkFunc = () => {
          phase.get() match {
            case 1 =>
              removedCycleDone.countDown()
              Nil
            case _ =>
              List(item)
          }
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = hooks.newCallable(r)
        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = hooks.newWorkItem(r)
      }

      runner.doStart()
      try {
        tc1Entered.await(2, TimeUnit.SECONDS) shouldBe true
        phase.set(1)
        removedCycleDone.await(2, TimeUnit.SECONDS) shouldBe true
        // Allow the coordinator cycle that executes removeAllWork() to finish before re-adding
        Thread.sleep(150)

        phase.set(2)
        Async.waitTill(() => tc2Runs.get() >= 3, 50, 20)
        tc2Runs.get() should be >= 3

        afterRelease.set(true)
        releaseTc1.countDown()
        tc1Finished.await(2, TimeUnit.SECONDS) shouldBe true

        val runsAtTc1Exit = tc2Runs.get()
        Async.waitTill(() => tc2Runs.get() >= runsAtTc1Exit + 5, 50, 20)
        maxConcurrentAfterRelease.get() shouldBe 1
      } finally {
        releaseTc1.countDown()
        runner.doStop()
        runner.join()
      }
    }
  }
}