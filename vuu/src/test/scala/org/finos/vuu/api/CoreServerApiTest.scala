package org.finos.vuu.api

import org.finos.toolbox.jmx.{MetricsProvider, MetricsProviderImpl}
import org.finos.toolbox.lifecycle.LifecycleContainer
import org.finos.toolbox.time.TestFriendlyClock
import org.finos.vuu.api.TableDef
import org.finos.vuu.core.auths.VuuUser
import org.finos.vuu.core.table.{Columns, TableContainer}
import org.finos.vuu.core.{CoreServerApiHandler, VuuRpcOptions, VuuRpcOptionsImpl, VuuViewPortOptions}
import org.finos.vuu.feature.inmem.VuuInMemPlugin
import org.finos.vuu.net.*
import org.finos.vuu.plugin.DefaultPluginRegistry
import org.finos.vuu.provider.{JoinTableProviderImpl, ProviderContainer}
import org.finos.vuu.util.OutboundRowPublishQueue
import org.finos.vuu.viewport.{ViewPortContainer, ViewPortRange, ViewPortTable}
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.{BeforeAndAfterEach, GivenWhenThen}

class CoreServerApiTest extends AnyFeatureSpec with BeforeAndAfterEach with GivenWhenThen {
  var coreServerApi: CoreServerApiHandler = scala.compiletime.uninitialized
  var coreServerApiWithoutCalculatedColumns: CoreServerApiHandler = scala.compiletime.uninitialized
  override def beforeEach(): Unit = {
    implicit val clock: TestFriendlyClock = new TestFriendlyClock(1311544800L)
    implicit val lifecycle: LifecycleContainer = new LifecycleContainer
    implicit val metrics: MetricsProvider = new MetricsProviderImpl
    val joinTableProvider = JoinTableProviderImpl()
    val rpcOptions: VuuRpcOptions = VuuRpcOptions().withMaxSessionTableSize(10)
    val tableContainer = new TableContainer(joinTableProvider, rpcOptions)
    val providerContainer = new ProviderContainer(joinTableProvider)
    val pluginRegistry = new DefaultPluginRegistry
    pluginRegistry.registerPlugin(new VuuInMemPlugin)

    val viewPortContainer = new ViewPortContainer(tableContainer, providerContainer, pluginRegistry)
    coreServerApi = new CoreServerApiHandler(viewPortContainer, tableContainer, providerContainer, VuuViewPortOptions())
    coreServerApiWithoutCalculatedColumns = new CoreServerApiHandler(viewPortContainer, tableContainer,
      providerContainer, VuuViewPortOptions().withCalculatedColumnsDisabled())

    tableContainer.createTable(TableDef(
      name = "orders",
      keyField = "orderId",
      customColumns = Columns.fromNames("orderId:String", "quantity:Int")
    ))
  }

  private val tableColumns = Array("orderId", "quantity")
  private val calculatedColumns = tableColumns :+ "doubled:Int:=quantity * 2"

  private def requestContext = RequestContext("reqId", VuuUser("user"),
    ClientSessionId("sessionId", "channel"), new OutboundRowPublishQueue())

  private def createViewPort(api: CoreServerApiHandler, columns: Array[String]): MessageBody = {
    val request = CreateViewPortRequest(ViewPortTable("orders", "module"), ViewPortRange(0, 10), columns)
    api.process(request)(requestContext).get.body
  }

  private def changeViewPort(api: CoreServerApiHandler, viewPortId: String, columns: Array[String]): MessageBody = {
    api.process(ChangeViewPortRequest(viewPortId, columns))(requestContext).get.body
  }

  Feature("Check core server api") {
    Scenario("should process heartbeat successfully") {
      Given("a heart beat response")
      val heartBeatResponse = HeartBeatResponse(100000)
      val maybeMessage = coreServerApi.process(heartBeatResponse)(requestContext)

      Then("core server api should process successfully")
      assert(maybeMessage.isEmpty)
    }
  }

  Feature("Calculated columns configuration") {
    Scenario("should allow calculated columns by default") {
      val created = createViewPort(coreServerApi, calculatedColumns).asInstanceOf[CreateViewPortSuccess]

      val changed = changeViewPort(coreServerApi, created.viewPortId, calculatedColumns)

      assert(changed.isInstanceOf[ChangeViewPortSuccess])
    }

    Scenario("should reject a new viewport with calculated columns when disabled") {
      val response = createViewPort(coreServerApiWithoutCalculatedColumns, calculatedColumns)

      assert(response.isInstanceOf[CreateViewPortReject])
    }

    Scenario("should reject adding calculated columns to a viewport when disabled") {
      val created = createViewPort(coreServerApiWithoutCalculatedColumns, tableColumns)
        .asInstanceOf[CreateViewPortSuccess]

      val changed = changeViewPort(coreServerApiWithoutCalculatedColumns, created.viewPortId, calculatedColumns)

      assert(changed.isInstanceOf[ChangeViewPortReject])
    }
  }

}
