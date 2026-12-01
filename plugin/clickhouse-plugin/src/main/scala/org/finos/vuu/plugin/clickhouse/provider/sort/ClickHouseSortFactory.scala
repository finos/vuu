package org.finos.vuu.plugin.clickhouse.provider.sort

import com.typesafe.scalalogging.StrictLogging
import org.finos.vuu.core.sort.SortDirection
import org.finos.vuu.net.SortSpec
import org.finos.vuu.plugin.virtualized.api.VirtualizedSessionTableDef

import scala.collection.mutable.ListBuffer
import scala.util.{Failure, Success, Try}

class ClickHouseSortFactory(tableDef: VirtualizedSessionTableDef) extends StrictLogging {

  private val remoteKeyColumn: String = tableDef.getRemoteKeyField
  private val tieBreakSort: String = s"$remoteKeyColumn ASC"
  private val defaultSort: String = {
    val options = tableDef.options
    val defaultSpec = if (options != null) options.defaultSort else null
    if (hasSortDefs(defaultSpec)) {
      parseSort(defaultSpec, tieBreakSort)
    } else {
      tieBreakSort
    }
  }

  def build(sortSpec: SortSpec): String = {
    if (hasSortDefs(sortSpec)) {
      parseSort(sortSpec, defaultSort)
    } else {
      logger.trace(s"No sort spec was provided. Defaulting to defaultSort $defaultSort")
      defaultSort
    }
  }

  private def hasSortDefs(sortSpec: SortSpec): Boolean = {
    sortSpec != null && sortSpec.sortDefs != null && sortSpec.sortDefs.nonEmpty
  }

  private def parseSort(sortSpec: SortSpec, fallback: String): String =
    Try(buildOrderByClause(sortSpec)) match {
      case Success(orderBy) =>
        logger.trace(s"Resolved ClickHouse ORDER BY clause: '$orderBy'")
        orderBy
      case Failure(err) =>
        logger.warn(s"Failed to parse sort spec $sortSpec; falling back to '$fallback'", err)
        fallback
    }

  private def buildOrderByClause(sortSpec: SortSpec): String = {
    val remoteMapping = tableDef.getRemoteColumnMapping
    val keyField = tableDef.keyField
    val clauses = new ListBuffer[String]()
    var hasKeyColumn = false

    val sortDefs = sortSpec.sortDefs
    var i = 0
    val len = sortDefs.length
    while (i < len) {
      val sd = sortDefs(i)
      val colName = sd.column
      val remoteColumn = remoteMapping.getOrElse(colName,
        throw new IllegalArgumentException(s"Missing remote column mapping for '$colName'"))
      val remoteName = remoteColumn.remoteName
      if (colName == keyField || remoteName == remoteKeyColumn) {
        hasKeyColumn = true
      }
      clauses += s"$remoteName ${resolveDirection(sd.sortType)}"
      i += 1
    }

    if (!hasKeyColumn) {
      clauses += tieBreakSort
    }

    clauses.mkString(", ")
  }

  private def resolveDirection(sortType: Char): String = {
    if (sortType == SortDirection.Descending.external) "DESC"
    else if (sortType == SortDirection.Ascending.external) "ASC"
    else throw new IllegalArgumentException(s"Unsupported sort direction: '$sortType'")
  }

}
