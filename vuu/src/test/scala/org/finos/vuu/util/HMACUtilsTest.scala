package org.finos.vuu.util

import org.finos.vuu.util.HMACUtils.{sign, verifyAndRemoveSignature}
import org.scalatest.featurespec.AnyFeatureSpec
import org.scalatest.matchers.should.Matchers

import java.security.SecureRandom
import java.util.Base64

class HMACUtilsTest extends AnyFeatureSpec with Matchers {

  Feature("HMAC logic for tokens") {

    val secret = Array.ofDim[Byte](128)
    SecureRandom().nextBytes(secret)

    Scenario("Check round trip") {

      val input = "MikeyLikesCakes.AndPies.AndBeer."

      val signed = sign(input, secret)

      signed shouldNot equal(null)

      val unsigned = verifyAndRemoveSignature(signed, secret)

      unsigned match {
        case x: Left[String, String] => fail(x.value)
        case y: Right[String, String] =>
          y.value should equal(input)
      }
    }

    Scenario("Check invalid input to decoder") {

      val unsigned = verifyAndRemoveSignature("lolcats", secret)

      unsigned match {
        case x: Left[String, String] => {
          x.value should equal("Invalid number of parts")
        }
        case y: Right[String, String] =>
          fail(y.value)
      }
    }

    Scenario("Check invalid data part to decoder") {

      val unsigned = verifyAndRemoveSignature("l@l.cats", secret)

      unsigned match {
        case x: Left[String, String] => {
          x.value should equal("Invalid data input")
        }
        case y: Right[String, String] =>
          fail(y.value)
      }
    }

    Scenario("Check invalid signature part to decoder") {

      val unsigned = verifyAndRemoveSignature("lol.cats", secret)

      unsigned match {
        case x: Left[String, String] => {
          x.value should equal("Invalid signature")
        }
        case y: Right[String, String] =>
          fail(y.value)
      }
    }

    Scenario("Reject signature generated with a different secret") {
      val otherSecret = Array.ofDim[Byte](128)
      SecureRandom().nextBytes(otherSecret)

      val signed = sign("payload", otherSecret)
      verifyAndRemoveSignature(signed, secret) shouldBe Left("Invalid signature")
    }

    Scenario("Reject tampered payload") {
      val signed = sign("original", secret)
      val Array(_, sig) = signed.split("\\.", 2)
      val tamperedData = java.util.Base64.getUrlEncoder.withoutPadding.encodeToString("tampered".getBytes("UTF-8"))

      verifyAndRemoveSignature(s"$tamperedData.$sig", secret) shouldBe Left("Invalid signature")
    }

    Scenario("Reject tampered valid-length signature") {
      val signed = sign("payload", secret)
      val dotIndex = signed.lastIndexOf('.')
      val dataPart = signed.substring(0, dotIndex)
      val sigPart = signed.substring(dotIndex + 1)

      val decoded = Base64.getUrlDecoder.decode(sigPart)
      decoded(0) = (decoded(0) ^ 0x01).toByte
      val badSig = Base64.getUrlEncoder.withoutPadding().encodeToString(decoded)

      verifyAndRemoveSignature(s"$dataPart.$badSig", secret) shouldBe Left("Invalid signature")
    }

    Scenario("Reject multiple dots or trailing dot") {
      verifyAndRemoveSignature("a.b.c", secret) shouldBe Left("Invalid number of parts")
      verifyAndRemoveSignature("abc.", secret) shouldBe Left("Invalid signature")
    }

    Scenario("Round-trip empty string and UTF-8 text") {
      for (text <- Seq("", "café ☕ 日本語")) {
        val signed = sign(text, secret)
        verifyAndRemoveSignature(signed, secret) shouldBe Right(text)
      }
    }

  }


}
