package org.finos.toolbox.thread.executor

import org.finos.toolbox.thread.{Async, WorkItem}
import org.finos.toolbox.time.TestFriendlyClock
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

import java.util.concurrent.atomic.{AtomicBoolean, AtomicInteger}
import java.util.concurrent.{Callable, FutureTask, LinkedBlockingQueue, TimeUnit}

class ResubmitExecutorTest extends AnyFeatureSpec with Matchers {

  case class TestCounter(name: String, counter: AtomicInteger = new AtomicInteger(0))

  Feature("Test submission and resubmission") {

    Scenario("Check we can add jobs, the get run on the threads, and then resubmitted on completion") {

      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val executor = new ResubmitExecutor[TestCounter]("treeSubmitExec", 3, 3, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {

        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          r.get().counter.get() < 10
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] = {
          () => {
            val testCounter = r.get()
            if (testCounter.counter.get() < 10) {
              println(s"T=${Thread.currentThread().getName}, Counter[${testCounter.name}]" + testCounter.counter.incrementAndGet())
            }
            testCounter
          }

        }

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] = {
          () => {
            val testCounter = r.get()
            if (testCounter.counter.get() < 10) {
              println(s"T=${Thread.currentThread().getName}, Counter[${testCounter.name}]" + testCounter.counter.incrementAndGet())
            }
            testCounter
          }
        }
      }

      val counter1 = TestCounter("counter1")
      val counter2 = TestCounter("counter2")

      val callable1 = new Callable[TestCounter] {
        override def call(): TestCounter = {
          if (counter1.counter.get() < 10) {
            println(s"Counter[${counter1.name}]" + counter1.counter.incrementAndGet())
          }
          counter1
        }
      }

      val callable2 = new Callable[TestCounter] {
        override def call(): TestCounter = {
          if (counter2.counter.get() < 10) {
            println(s"Counter[${counter2.name}]" + counter2.counter.incrementAndGet())
          }
          counter2
        }
      }

      executor.submit(callable1)
      executor.submit(callable2)

      Async.waitTill(() => {
        counter1.counter.get() >= 10 && counter2.counter.get() >= 10
      }, 50, 5)

      executor.shutdown()
    }

    Scenario("Does not resubmit when shouldResubmit returns false") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val executions = new AtomicInteger(0)
      val predicateCalls = new AtomicInteger(0)

      val executor = new ResubmitExecutor[TestCounter]("noResubmitExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          predicateCalls.incrementAndGet()
          false
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      try {
        val counter = TestCounter("once")
        executor.submit(() => {
          executions.incrementAndGet()
          counter.counter.incrementAndGet()
          counter
        })

        Async.waitTill(() => predicateCalls.get() == 1, 50, 10)
        Thread.sleep(50)
        executions.get() shouldBe 1
        counter.counter.get() shouldBe 1
      } finally {
        executor.shutdown()
      }
    }

    Scenario("Cancelled FutureTask is not resubmitted") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val resubmitCalls = new AtomicInteger(0)
      val started = new java.util.concurrent.CountDownLatch(1)
      val release = new java.util.concurrent.CountDownLatch(1)

      val executor = new ResubmitExecutor[TestCounter]("cancelExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          resubmitCalls.incrementAndGet()
          true
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      try {
        val future = executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            started.countDown()
            release.await(2, TimeUnit.SECONDS)
            TestCounter("cancelled")
          }
        })

        started.await(2, TimeUnit.SECONDS) shouldBe true
        future.cancel(false)
        release.countDown()

        Thread.sleep(50)
        resubmitCalls.get() shouldBe 0
      } finally {
        executor.shutdownNow()
      }
    }

    Scenario("Plain Runnable via execute does not fail afterExecute") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val ran = new AtomicBoolean(false)

      val executor = new ResubmitExecutor[TestCounter]("plainRunnableExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = true

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] = () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] = () => r.get()
      }

      try {
        executor.execute(() => ran.set(true))
        Async.waitTill(() => ran.get(), 50, 10)
        ran.get() shouldBe true
      } finally {
        executor.shutdown()
      }
    }

  }

  Feature("Shutdown") {

    Scenario("shutdown stops resubmission of completed tasks") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val resubmitCalls = new AtomicInteger(0)
      val started = new java.util.concurrent.CountDownLatch(1)
      val allowFinish = new java.util.concurrent.CountDownLatch(1)

      val executor = new ResubmitExecutor[TestCounter]("shutdownExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          resubmitCalls.incrementAndGet()
          true
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      executor.submit(new Callable[TestCounter] {
        override def call(): TestCounter = {
          started.countDown()
          allowFinish.await(2, TimeUnit.SECONDS)
          TestCounter("job")
        }
      })

      started.await(2, TimeUnit.SECONDS) shouldBe true
      executor.shutdown()
      allowFinish.countDown()

      executor.awaitTermination(2, TimeUnit.SECONDS) shouldBe true
      resubmitCalls.get() shouldBe 0
    }

    Scenario("shutdownNow stops resubmission and returns unstarted queued tasks") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val queue = new java.util.concurrent.LinkedBlockingQueue[Runnable]()
      val resubmitCalls = new AtomicInteger(0)
      val firstStarted = new java.util.concurrent.CountDownLatch(1)
      val releaseFirst = new java.util.concurrent.CountDownLatch(1)

      val executor = new ResubmitExecutor[TestCounter]("shutdownNowExec", 1, 1, 1000, TimeUnit.SECONDS, queue) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          resubmitCalls.incrementAndGet()
          true
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      executor.submit(new Callable[TestCounter] {
        override def call(): TestCounter = {
          firstStarted.countDown()
          releaseFirst.await(2, TimeUnit.SECONDS)
          TestCounter("running")
        }
      })

      firstStarted.await(2, TimeUnit.SECONDS) shouldBe true

      // Enqueue a second task while the single worker thread is blocked
      executor.submit(() => TestCounter("queued"))

      val unstartedTasks = executor.shutdownNow()
      releaseFirst.countDown()

      executor.awaitTermination(2, TimeUnit.SECONDS) shouldBe true
      unstartedTasks.size() shouldBe 1
      resubmitCalls.get() shouldBe 0
    }

  }

  Feature("Error handling") {

    Scenario("Exception thrown inside submitted Callable is caught without killing worker thread") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)
      val healthyCompleted = new AtomicInteger(0)
      val workerThreads = new java.util.concurrent.ConcurrentHashMap[Long, Boolean]()

      val executor = new ResubmitExecutor[TestCounter]("failSafeExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          r.get().counter.get() < 3
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] = {
          () => {
            val c = r.get()
            c.counter.incrementAndGet()
            healthyCompleted.incrementAndGet()
            c
          }
        }

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] = {
          () => r.get()
        }
      }

      try {
        // Task 1 throws, which causes r.get() inside shouldResubmit/afterExecute to throw ExecutionException
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            throw new RuntimeException("boom")
          }
        })

        // Task 2 must still execute on the single worker thread
        val healthy = TestCounter("healthy")
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            healthy.counter.incrementAndGet()
            healthyCompleted.incrementAndGet()
            healthy
          }
        })

        Async.waitTill(() => healthyCompleted.get() >= 3, 50, 20)
        assert(healthyCompleted.get() >= 3)
        assert(workerThreads.size() == 1)
      } finally {
        executor.shutdown()
      }
    }

    Scenario("Exception thrown inside shouldResubmit is caught without killing worker thread") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val healthyRuns = new AtomicInteger(0)
      val shouldResubmitCalls = new AtomicInteger(0)
      val workerThreads = new java.util.concurrent.ConcurrentHashMap[Long, Boolean]()

      val executor = new ResubmitExecutor[TestCounter]("shouldResubmitThrowsExec", 1, 1, 1000, TimeUnit.SECONDS, new LinkedBlockingQueue[Runnable]()) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          shouldResubmitCalls.incrementAndGet()
          throw new IllegalStateException("predicate boom")
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      try {
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            TestCounter("throwsInPredicate")
          }
        })

        val healthy = TestCounter("healthy")
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            healthyRuns.incrementAndGet()
            healthy
          }
        })

        Async.waitTill(() => shouldResubmitCalls.get() >= 2 && healthyRuns.get() >= 1, 50, 20)
        shouldResubmitCalls.get() should be >= 2
        healthyRuns.get() shouldBe 1
        workerThreads.size() shouldBe 1
      } finally {
        executor.shutdown()
      }
    }

    Scenario("Queue rejection during retry is caught in afterExecute without killing worker thread") {
      given clock: TestFriendlyClock = new TestFriendlyClock(1407109860000L)

      val queue = new java.util.concurrent.ArrayBlockingQueue[Runnable](1)
      val firstStarted = new java.util.concurrent.CountDownLatch(1)
      val releaseFirst = new java.util.concurrent.CountDownLatch(1)
      val resubmitAttempts = new AtomicInteger(0)
      val healthyRuns = new AtomicInteger(0)
      val workerThreads = new java.util.concurrent.ConcurrentHashMap[Long, Boolean]()

      // corePoolSize = 1, maxPoolSize = 1, queue capacity = 1:
      // 1 active task + 1 queued task = full pool/queue when afterExecute tries to submit a retry.
      val executor = new ResubmitExecutor[TestCounter]("boundedQueueExec", 1, 1, 1000, TimeUnit.SECONDS, queue) {
        override def shouldResubmit(r: FutureTask[TestCounter], t: Throwable): Boolean = {
          resubmitAttempts.incrementAndGet()
          true
        }

        override def newCallable(r: FutureTask[TestCounter], t: Throwable): Callable[TestCounter] =
          () => r.get()

        override def newWorkItem(r: FutureTask[TestCounter]): WorkItem[TestCounter] =
          () => r.get()
      }

      try {
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            firstStarted.countDown()
            releaseFirst.await(2, TimeUnit.SECONDS)
            TestCounter("first")
          }
        })

        firstStarted.await(2, TimeUnit.SECONDS) shouldBe true

        // Fill the single queue slot so retry(...) triggers RejectedExecutionException
        val queued = TestCounter("queued")
        executor.submit(new Callable[TestCounter] {
          override def call(): TestCounter = {
            workerThreads.put(Thread.currentThread().threadId(), true)
            healthyRuns.incrementAndGet()
            queued
          }
        })

        releaseFirst.countDown()

        Async.waitTill(() => resubmitAttempts.get() >= 1 && healthyRuns.get() >= 1, 50, 20)
        resubmitAttempts.get() should be >= 1
        healthyRuns.get() shouldBe 1
        workerThreads.size() shouldBe 1
      } finally {
        executor.shutdownNow()
      }
    }

  }

}
