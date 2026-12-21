package org.finos.toolbox.thread

trait WorkItem[T] extends Comparable[WorkItem[T]]{

  def doWork(): T

  def compareTo(o: WorkItem[T]): Int =
    Integer.compare(this.hashCode(), o.hashCode())
}
