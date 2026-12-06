package org.finos.vuu.net.auth

import com.typesafe.scalalogging.StrictLogging
import org.finos.vuu.core.auths.VuuUser
import org.finos.vuu.net.LoginRequest
import org.finos.vuu.net.json.JsonSerializer
import org.finos.vuu.util.HMACUtils

import java.security.SecureRandom
import java.time.Instant

trait LoginTokenService {

  def getToken(user: VuuUser): String
  def login(msg: LoginRequest): Either[String, VuuUser]

}

object LoginTokenService extends StrictLogging {

  /**
   * Builds a service that accepts any token and authenticates as the given user.
   * For tests only!
   * @param vuuUser the user to always be returned.
   */
  def apply(vuuUser: VuuUser): LoginTokenService = {
    require(vuuUser != null, "VuuUser must not be null or empty")
    AlwaysHappyLoginTokenService(vuuUser)
  }

  /**
   * Builds a service that issues and validates tokens using a randomly generated key.
   * For single Vuu instances only.
   */
  def apply(): LoginTokenService = {
    val bytes = Array.ofDim[Byte](128)
    SecureRandom().nextBytes(bytes)
    LoginTokenServiceImpl(bytes)
  }

  /**
   * Builds a service that issues and validates tokens using a shared key.
   * This shared key should be used by all Vuu instances that the UI can connect to.
   */
  def apply(sharedSecret: Array[Byte]): LoginTokenService = {
    require(sharedSecret != null && sharedSecret.nonEmpty, "Shared secret must not be null or empty")
    if (sharedSecret.length < 64) {
      logger.warn(
        s"Shared secret is ${sharedSecret.length} bytes. At least 64 bytes is recommended"
      )
    }
    LoginTokenServiceImpl(sharedSecret)
  }

}

private case class AlwaysHappyLoginTokenService(vuuUser: VuuUser) extends LoginTokenService with StrictLogging {

  override def getToken(user: VuuUser): String = "AlwaysHappy"

  override def login(msg: LoginRequest): Either[String, VuuUser] = {
    logger.info(s"[LOGIN] Successful login for ${vuuUser.name}")
    Right(vuuUser)
  }

}

private case class LoginTokenServiceImpl(secret: Array[Byte]) extends LoginTokenService with StrictLogging {

  private val jsonSerializer = JsonSerializer[VuuUser]

  override def getToken(user: VuuUser): String = {
    logger.info(s"[TOKEN] Obtaining token for ${user.name}")
    val payload = jsonSerializer.serialize(user)
    HMACUtils.sign(payload, secret)
  }

  override def login(msg: LoginRequest): Either[String, VuuUser] = {
    HMACUtils.verifyAndRemoveSignature(msg.token, secret) match {
      case Right(value) =>
        val vuuUser = jsonSerializer.deserialize(value)
        if (Instant.now().isBefore(vuuUser.expiry)) {
          logger.info(s"[LOGIN] Successful login for ${vuuUser.name}")
          Right(vuuUser)
        } else {
          logger.warn(s"[LOGIN] Token for ${vuuUser.name} expired at ${vuuUser.expiry}")
          Left("Token has expired")
        }
      case Left(value) =>
        logger.error(s"[LOGIN] Invalid token: $value")
        Left("Invalid token")
    }
  }

}
