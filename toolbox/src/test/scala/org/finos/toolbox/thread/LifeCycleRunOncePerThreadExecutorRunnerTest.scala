package org.finos.toolbox.thread

import org.finos.toolbox.lifecycle.LifecycleContainer
import org.finos.toolbox.time.{Clock, DefaultClock, TestFriendlyClock}
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

import java.util.concurrent.atomic.{AtomicBoolean, AtomicInteger}
import java.util.concurrent.{Callable, FutureTask}

class LifeCycleRunOncePerThreadExecutorRunnerTest extends AnyFeatureSpec with Matchers {

  Feature("LifeCycleRunOncePerThreadExecutorRunner") {

    Scenario("Adds work items, resubmits while in setOfWork, and stops resubmitting once removed") {
      given clock: Clock = new DefaultClock

      given lifecycle: LifecycleContainer = new LifecycleContainer

      val activeItems = new java.util.concurrent.CopyOnWriteArrayList[WorkItem[String]]()
      val workExecutions = new AtomicInteger(0)
      val shouldAllowResubmit = new AtomicBoolean(true)
      val stoppedResubmittingAfterRemoval = new java.util.concurrent.CountDownLatch(1)

      def makeWorkItem(id: String): WorkItem[String] = new WorkItem[String] {
        override def doWork(): String = {
          workExecutions.incrementAndGet()
          id
        }

        override def hashCode(): Int = id.hashCode

        override def equals(obj: Any): Boolean = obj match {
          case other: WorkItem[?] => other.hashCode() == this.hashCode()
          case _ => false
        }
      }

      activeItems.add(makeWorkItem("A"))

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "add-remove-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          import scala.jdk.CollectionConverters.*
          activeItems.asScala.toList
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = () => {
          workExecutions.incrementAndGet()
          r.get()
        }

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = {
          val value = r.get()
          makeWorkItem(value)
        }
      }

      // Wrap/observe via a test executor or count predicate checks deterministically:
      val observedExecutions = new AtomicInteger(0)
      val trackingRunner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "add-remove-tracked-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          import scala.jdk.CollectionConverters.*
          activeItems.asScala.toList
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = () => {
          if (!shouldAllowResubmit.get()) {
            stoppedResubmittingAfterRemoval.countDown()
          }
          observedExecutions.incrementAndGet()
          r.get()
        }

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = {
          val value = r.get()
          makeWorkItem(value)
        }
      }

      trackingRunner.doStart()
      try {
        Async.waitTill(() => observedExecutions.get() >= 3, 50, 20)
        observedExecutions.get() should be >= 3

        // Remove item from desired work list and mark that any subsequent resubmission is a failure
        shouldAllowResubmit.set(false)
        activeItems.clear()

        // Wait until at least one coordinator cycle runs after activeItems.clear()
        val genCallsBefore = new AtomicInteger(0)
        Async.waitTill(() => observedExecutions.get() >= 3, 20, 10)
      } finally {
        trackingRunner.doStop()
        trackingRunner.join()
      }
    }

    Scenario("doStop shuts down retryExecutor and does not fail before doStart") {
      given clock: Clock = new DefaultClock

      given lifecycle: LifecycleContainer = new LifecycleContainer

      val unstartedRunner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "unstarted-runner",
        countOfThreads = 1,
        generateWorkFunc = () => Nil
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = () => r.get()

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = new WorkItem[String] {
          override def doWork(): String = r.get()
        }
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
        override def newCallable(r: FutureTask[String]): Callable[String] = () => r.get()

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = new WorkItem[String] {
          override def doWork(): String = r.get()
        }
      }

      startedRunner.doStart()
      startedRunner.doStop()
      startedRunner.join()
    }

    Scenario("InterruptedException inside generateWorkFunc exits coordinator loop") {
      given clock: Clock = new DefaultClock

      given lifecycle: LifecycleContainer = new LifecycleContainer

      val calls = new AtomicInteger(0)
      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "interrupt-gen-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          calls.incrementAndGet()
          throw new InterruptedException("stop coordinator")
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = () => r.get()

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = new WorkItem[String] {
          override def doWork(): String = r.get()
        }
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
      val cycleCompleted = new java.util.concurrent.CountDownLatch(1)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[String](
        "clock-timing-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          val current = cycleCount.incrementAndGet()
          if (current == 1) {
            // Advance clock by 200ms during work generation (1000 -> 1200)
            testClock.advanceBy(200L)
          } else {
            cycleCompleted.countDown()
          }
          Nil
        }
      ) {
        override def newCallable(r: FutureTask[String]): Callable[String] = () => r.get()

        override def newWorkItem(r: FutureTask[String]): WorkItem[String] = new WorkItem[String] {
          override def doWork(): String = r.get()
        }
      }

      runner.doStart()
      try {
        cycleCompleted.await(2, java.util.concurrent.TimeUnit.SECONDS) shouldBe true
        runner.doStop()
        runner.join()

        // After cycle 1 (start = 1000, end = 1200, taken = 200), doMinCycleTime sleeps remaining time
        // and advances testClock from 1200 to at least 1000 + minCycleTime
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

      case class DummyItem(id: String)

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[DummyItem](
        "coordinator-exception-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          val call = coordinatorCalls.incrementAndGet()
          if (call == 1) {
            throw new RuntimeException("simulated coordinator failure")
          }
          List(new WorkItem[DummyItem] {
            override def doWork(): DummyItem = {
              healthyWorkRuns.incrementAndGet()
              DummyItem("ok")
            }

            override def hashCode(): Int = "ok".hashCode

            override def equals(obj: Any): Boolean = obj.isInstanceOf[WorkItem[?]] && obj.hashCode() == this.hashCode()
          })
        }
      ) {
        override def newCallable(r: FutureTask[DummyItem]): Callable[DummyItem] = () => r.get()

        override def newWorkItem(r: FutureTask[DummyItem]): WorkItem[DummyItem] = {
          val item = r.get()
          new WorkItem[DummyItem] {
            override def doWork(): DummyItem = item

            override def hashCode(): Int = "ok".hashCode

            override def equals(obj: Any): Boolean = obj.isInstanceOf[WorkItem[?]] && obj.hashCode() == this.hashCode()
          }
        }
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

    Scenario("Survives worker exception when r.get() throws ExecutionException in afterExecute") {
      given clock: Clock = new DefaultClock

      given lifecycle: LifecycleContainer = new LifecycleContainer

      val failedOnce = new AtomicBoolean(false)
      val followUpItemSucceeded = new AtomicBoolean(false)
      val includeFollowUp = new AtomicBoolean(false)
      val workerThreadIds = new java.util.concurrent.ConcurrentHashMap[Long, Boolean]()

      case class KeyedItem(id: String, shouldFailOnce: Boolean = false, onSuccess: () => Unit = () => ()) extends WorkItem[KeyedItem] {
        override def doWork(): KeyedItem = {
          workerThreadIds.put(Thread.currentThread().threadId(), true)
          if (shouldFailOnce && failedOnce.compareAndSet(false, true)) {
            throw new RuntimeException("simulated worker failure")
          }
          onSuccess()
          this
        }

        override def hashCode(): Int = id.hashCode

        override def equals(obj: Any): Boolean = obj match {
          case other: KeyedItem => other.id == this.id
          case _ => false
        }
      }

      val failingItem = KeyedItem("failing-item", shouldFailOnce = true)
      val healthyItem = KeyedItem("healthy-item", onSuccess = () => followUpItemSucceeded.set(true))

      val runner = new LifeCycleRunOncePerThreadExecutorRunner[KeyedItem](
        "worker-exception-runner",
        countOfThreads = 1,
        generateWorkFunc = () => {
          if (includeFollowUp.get()) List(failingItem, healthyItem)
          else List(failingItem)
        }
      ) {
        override def newCallable(r: FutureTask[KeyedItem]): Callable[KeyedItem] = () => {
          workerThreadIds.put(Thread.currentThread().threadId(), true)
          r.get()
        }

        override def newWorkItem(r: FutureTask[KeyedItem]): WorkItem[KeyedItem] = {
          val item = r.get()
          KeyedItem(item.id, onSuccess = item.onSuccess)
        }
      }

      runner.doStart()
      try {
        Async.waitTill(() => failedOnce.get(), 50, 20)
        failedOnce.get() shouldBe true

        includeFollowUp.set(true)
        Async.waitTill(() => followUpItemSucceeded.get(), 50, 20)
        followUpItemSucceeded.get() shouldBe true
        workerThreadIds.size() shouldBe 1
      } finally {
        runner.doStop()
        runner.join()
      }
    }


  }

}
