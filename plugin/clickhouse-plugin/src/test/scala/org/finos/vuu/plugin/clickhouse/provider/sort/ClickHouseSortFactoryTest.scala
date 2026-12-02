package org.finos.vuu.plugin.clickhouse.provider.sort

import org.finos.vuu.api.TableDefOptions
import org.finos.vuu.core.sort.SortDirection
import org.finos.vuu.net.{SortDef, SortSpec}
import org.finos.vuu.plugin.virtualized.api.{AliasedVirtualizedSessionTableDef, VirtualizedSessionTableColumnBuilder}
import org.scalatest.GivenWhenThen
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

class ClickHouseSortFactoryTest extends AnyFeatureSpec with GivenWhenThen with Matchers {

  private val tableDef = AliasedVirtualizedSessionTableDef(
    tableName = "orderHistory",
    tableKeyField = "orderId",
    remoteName = "order_history",
    remoteKeyField = "order_id",
    remoteColumns = VirtualizedSessionTableColumnBuilder()
      .addString("orderId", "order_id")
      .addString("traderId", "trader_id")
      .addInt("quantity")
      .addDouble("price")
      .addString("counterparty")
      .build()
  )

  Feature("ClickHouse ORDER BY clause generation") {

    Scenario("Handling null, null-sortDefs, or empty sort specifications") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a null SortSpec object")
      val nullSpec: SortSpec = null

      When("building the sort query string")
      val nullResult = clickHouseSortFactory.build(nullSpec)

      Then("it should return the keyField")
      nullResult shouldBe "order_id ASC"

      And("given a SortSpec with null sortDefs")
      val nullDefsSpec = SortSpec(null)

      When("building the sort query string")
      val nullDefsResult = clickHouseSortFactory.build(nullDefsSpec)

      Then("it should return the keyField")
      nullDefsResult shouldBe "order_id ASC"

      And("given an empty SortSpec object with no definitions")
      val emptySpec = SortSpec(List.empty)

      When("building the sort query string")
      val emptyResult = clickHouseSortFactory.build(emptySpec)

      Then("it should return the keyField")
      emptyResult shouldBe "order_id ASC"
    }

    Scenario("Generating a single column ascending sort") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec for a single column with ASCENDING direction")
      val spec = SortSpec(List(
        SortDef("quantity", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should format a valid single-column + key field ORDER BY clause")
      result shouldBe "quantity ASC, order_id ASC"
    }

    Scenario("Generating a single column sort with an alias") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec for a single column with DESCENDING direction")
      val spec = SortSpec(List(
        SortDef("orderId", SortDirection.Descending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should format a valid single-column ORDER BY clause using the remote name")
      result shouldBe "order_id DESC"
    }

    Scenario("Generating a sort using a non-key aliased column") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec targeting an aliased non-key column")
      val spec = SortSpec(List(
        SortDef("traderId", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should map the alias to its remote name and append the key tie-breaker")
      result shouldBe "trader_id ASC, order_id ASC"
    }

    Scenario("Generating a single column sort with an invalid column") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec for a single column with an invalid name")
      val spec = SortSpec(List(
        SortDef("lolcats", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should return primary key sort as the mapping is missing")
      result shouldBe "order_id ASC"
    }

    Scenario("Generating a sort with an unsupported direction character") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec containing an unrecognized direction character")
      val spec = SortSpec(List(
        SortDef("quantity", 'X')
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should fall back to the default sort without throwing")
      result shouldBe "order_id ASC"
    }

    Scenario("Generating a multi-column mixed direction sort") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec with multiple columns spanning mixed directions")
      val spec = SortSpec(List(
        SortDef("price", SortDirection.Descending.external),
        SortDef("counterparty", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should chain the columns separated by commas with matching keywords")
      result shouldBe "price DESC, counterparty ASC, order_id ASC"
    }

    Scenario("Avoiding duplicate key tie-breaker when key column is in multi-column sort") {
      val clickHouseSortFactory = ClickHouseSortFactory(tableDef)

      Given("a SortSpec that already includes the key column")
      val spec = SortSpec(List(
        SortDef("price", SortDirection.Descending.external),
        SortDef("orderId", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(spec)

      Then("it should not append a second order_id ASC clause")
      result shouldBe "price DESC, order_id ASC"
    }

    Scenario("Using configured defaultSort when no SortSpec is provided") {
      val customDefaultTableDef = AliasedVirtualizedSessionTableDef(
        tableName = "orderHistory",
        tableKeyField = "orderId",
        remoteName = "order_history",
        remoteKeyField = "order_id",
        remoteColumns = VirtualizedSessionTableColumnBuilder()
          .addString("orderId", "order_id")
          .addInt("quantity")
          .addDouble("price")
          .build(),
        options = TableDefOptions(
          defaultSort = SortSpec(List(
            SortDef("price", SortDirection.Descending.external)
          ))
        )
      )
      val clickHouseSortFactory = ClickHouseSortFactory(customDefaultTableDef)

      Given("a null SortSpec and a tableDef with a custom defaultSort")
      When("building the sort query string")
      val result = clickHouseSortFactory.build(null)

      Then("it should use the configured defaultSort plus the key tie-breaker")
      result shouldBe "price DESC, order_id ASC"
    }

    Scenario("Falling back to defaultSort when an invalid SortSpec is provided") {
      val customDefaultTableDef = AliasedVirtualizedSessionTableDef(
        tableName = "orderHistory",
        tableKeyField = "orderId",
        remoteName = "order_history",
        remoteKeyField = "order_id",
        remoteColumns = VirtualizedSessionTableColumnBuilder()
          .addString("orderId", "order_id")
          .addInt("quantity")
          .addDouble("price")
          .build(),
        options = TableDefOptions(
          defaultSort = SortSpec(List(
            SortDef("price", SortDirection.Descending.external)
          ))
        )
      )
      val clickHouseSortFactory = ClickHouseSortFactory(customDefaultTableDef)

      Given("an invalid SortSpec with an unmapped column")
      val invalidSpec = SortSpec(List(
        SortDef("unknownCol", SortDirection.Ascending.external)
      ))

      When("building the sort query string")
      val result = clickHouseSortFactory.build(invalidSpec)

      Then("it should fall back to the table's defaultSort rather than bare key tie-break")
      result shouldBe "price DESC, order_id ASC"
    }

    Scenario("Falling back to key tie-breaker when configured defaultSort is invalid") {
      val brokenDefaultTableDef = AliasedVirtualizedSessionTableDef(
        tableName = "orderHistory",
        tableKeyField = "orderId",
        remoteName = "order_history",
        remoteKeyField = "order_id",
        remoteColumns = VirtualizedSessionTableColumnBuilder()
          .addString("orderId", "order_id")
          .addInt("quantity")
          .build(),
        options = TableDefOptions(
          defaultSort = SortSpec(List(
            SortDef("missingDefaultCol", SortDirection.Ascending.external)
          ))
        )
      )
      val clickHouseSortFactory = ClickHouseSortFactory(brokenDefaultTableDef)

      Given("a tableDef with an invalid defaultSort and a null SortSpec")
      When("building the sort query string")
      val result = clickHouseSortFactory.build(null)

      Then("it should safely fall back to the key tie-breaker")
      result shouldBe "order_id ASC"
    }

  }
}