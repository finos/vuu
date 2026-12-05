package org.finos.vuu.net.auth

import org.finos.vuu.core.auths.VuuUser
import org.finos.vuu.net.LoginRequest
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers
import org.scalatestplus.mockito.MockitoSugar

import java.nio.charset.StandardCharsets.UTF_8
import java.time.Instant

class LoginTokenServiceTest extends AnyFeatureSpec with Matchers with MockitoSugar {

  Feature("AlwaysHappyLoginTokenService via LoginTokenService(vuuUser)") {

    Scenario("Reject null VuuUser") {
      assertThrows[IllegalArgumentException] {
        LoginTokenService(null.asInstanceOf[VuuUser])
      }
    }

    Scenario("Always return fixed token and configured user") {
      val configuredUser = VuuUser("test-user")
      val otherUser = VuuUser("other-user")
      val service = LoginTokenService(configuredUser)

      service.getToken(otherUser) shouldBe "AlwaysHappy"
      service.login(LoginRequest("anything")) shouldBe Right(configuredUser)
    }
  }

  Feature("LoginTokenService() with generated secret") {

    Scenario("Issue and validate a non-expired token") {
      val service = LoginTokenService()
      val user = VuuUser("alice", Instant.now().plusSeconds(600))

      val token = service.getToken(user)
      token should not be empty

      val result = service.login(LoginRequest(token))
      result.isRight shouldBe true
      result.toOption.get.name shouldBe "alice"
    }

    Scenario("Reject an expired token") {
      val service = LoginTokenService()
      val expiredUser = VuuUser("alice", Instant.now().minusSeconds(60))

      val token = service.getToken(expiredUser)
      service.login(LoginRequest(token)) shouldBe Left("Token has expired")
    }

    Scenario("Reject an invalid or malformed token") {
      val service = LoginTokenService()

      service.login(LoginRequest("not-a-valid-token")) shouldBe Left("Invalid token")
    }
  }

  Feature("LoginTokenService(sharedSecret)") {

    Scenario("Reject null or empty shared secret") {
      assertThrows[IllegalArgumentException] {
        LoginTokenService(null.asInstanceOf[Array[Byte]])
      }

      assertThrows[IllegalArgumentException] {
        LoginTokenService(Array.emptyByteArray)
      }
    }

    Scenario("Allow shared secret shorter than 64 bytes and share tokens across instances") {
      val shortSecret = "short-16-byte-ks".getBytes(UTF_8)
      val serviceA = LoginTokenService(shortSecret)
      val serviceB = LoginTokenService(shortSecret)
      val user = VuuUser("bob", Instant.now().plusSeconds(600))

      val token = serviceA.getToken(user)
      val result = serviceB.login(LoginRequest(token))

      result.isRight shouldBe true
      result.toOption.get.name shouldBe "bob"
    }

    Scenario("Reject token signed with a different shared secret") {
      val secretA = Array.fill[Byte](64)(1)
      val secretB = Array.fill[Byte](64)(2)
      val serviceA = LoginTokenService(secretA)
      val serviceB = LoginTokenService(secretB)
      val user = VuuUser("bob", Instant.now().plusSeconds(600))

      val token = serviceA.getToken(user)
      serviceB.login(LoginRequest(token)) shouldBe Left("Invalid token")
    }
  }
}