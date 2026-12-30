package org.finos.vuu.api;

import org.finos.vuu.core.filter.`type`.PermissionFilter
import org.finos.vuu.core.module.ViewServerModule
import org.finos.vuu.core.table.{Column, DataType, SimpleColumn, TableContainer}
import org.finos.vuu.viewport.ViewPort
import org.scalatest.GivenWhenThen
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers
import org.scalatestplus.mockito.MockitoSugar

class TableDefTest extends AnyFeatureSpec
  with GivenWhenThen
  with Matchers
  with MockitoSugar {

  def createColumn(name: String): Column =
    SimpleColumn(name, 0, DataType.StringDataType)

  Feature("Table definition construction and column lookups") {

    Scenario("Rejecting duplicate custom column names on construction") {
      Given("custom columns containing a duplicate name")
      val col1 = createColumn("id")
      val col2 = createColumn("price")
      val col3 = createColumn("id")
      val opts = TableDefOptions.apply().withIncludeDefaultColumns(false)

      When("constructing a TableDef")
      val ex = intercept[IllegalArgumentException] {
        new TableDef("orders", "id", Array(col1, col2, col3), opts)
      }

      Then("construction fails with the duplicate column name in the message")
      ex.getMessage should include("Duplicate custom column names in table 'orders'")
      ex.getMessage should include("id")
    }

    Scenario("Exposing custom columns and lookups when default columns are disabled") {
      Given("unique custom columns and includeDefaultColumns set to false")
      val idCol = createColumn("id")
      val priceCol = createColumn("price")
      val opts = TableDefOptions.apply().withIncludeDefaultColumns(false)

      When("constructing a TableDef")
      val tableDef = new TableDef("orders", "id", Array(idCol, priceCol), opts)

      Then("columns, lookups, and naming helpers match the custom columns")
      tableDef.getColumns should contain theSameElementsInOrderAs Array(idCol, priceCol)
      tableDef.columnForName("price") shouldBe priceCol
      tableDef.columnForName("missing") shouldBe null
      tableDef.columnExists("id") shouldBe true
      tableDef.columnExists("missing") shouldBe false
      tableDef.defaultColumnNames shouldBe empty
      tableDef.deleteColumnName() shouldBe "orders._isDeleted"
      tableDef.fullyQuallifiedColumnName("price") shouldBe "orders.price"
    }

    Scenario("Initializing default column metadata when includeDefaultColumns is enabled") {
      Given("custom columns and includeDefaultColumns set to true")
      val idCol = createColumn("id")
      val opts = TableDefOptions.apply().withIncludeDefaultColumns(true)

      When("constructing a TableDef")
      val tableDef = new TableDef("positions", "id", Array(idCol), opts)

      Then("deleteColumnName and defaultColumnNames are initialized")
      tableDef.deleteColumnName() shouldBe "positions._isDeleted"
      tableDef.defaultColumnNames shouldBe a[Set[?]]
    }

    Scenario("Storing and retrieving the ViewServerModule") {
      Given("a TableDef and a ViewServerModule mock")
      val opts = TableDefOptions.apply()
      val tableDef = new TableDef("trades", "id", Array(createColumn("id")), opts)
      val module = mock[ViewServerModule]

      When("setting the module")
      tableDef.getModule() shouldBe null
      tableDef.setModule(module)

      Then("getModule returns the assigned module")
      tableDef.getModule() shouldBe module
    }

    Scenario("Delegating permissionFilter to options.permissionFunction") {
      Given("a permission function returning a specific PermissionFilter")
      val expectedFilter = mock[PermissionFilter]
      val viewPort = mock[ViewPort]
      val tableContainer = mock[TableContainer]
      val opts = TableDefOptions.apply()
        .withPermissionFunction(permissionFunction = (_, _) => expectedFilter)
      val tableDef = new TableDef("accounts", "id", Array(createColumn("id")), opts)

      When("calling permissionFilter")
      val result = tableDef.permissionFilter(viewPort, tableContainer)

      Then("it returns the filter from options.permissionFunction")
      result shouldBe expectedFilter
    }
  }
}