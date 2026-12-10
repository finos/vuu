/**
 * A username/password sign-in, kept in a cookie per Vuu server so a reload
 * reconnects without asking again. The cookie holds the user name and the
 * Vuu token the server issued, never the password. It expires with the
 * token, and after a day at most.
 */
export interface StoredLogin {
  token: string;
  username: string;
}

const MAX_AGE_SECONDS = 24 * 60 * 60;

const cookieName = (serverKey: string) =>
  `vuu-explorer-login-${encodeURIComponent(serverKey)}`;

/** Seconds until the token's own expiry, if it states one we can read. */
const secondsToTokenExpiry = (token: string) => {
  try {
    const { expiry } = JSON.parse(atob(token.split(".")[0]));
    const expiresAt = Date.parse(expiry);
    return Number.isNaN(expiresAt)
      ? undefined
      : Math.floor((expiresAt - Date.now()) / 1000);
  } catch {
    return undefined;
  }
};

const writeCookie = (name: string, value: string, maxAge: number) => {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  // biome-ignore lint/suspicious/noDocumentCookie: the login is read synchronously, on first render
  document.cookie = `${name}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Strict${secure}`;
};

export const saveLogin = (serverKey: string, login: StoredLogin) => {
  const maxAge = Math.min(
    MAX_AGE_SECONDS,
    secondsToTokenExpiry(login.token) ?? MAX_AGE_SECONDS,
  );
  if (maxAge > 0) {
    writeCookie(
      cookieName(serverKey),
      encodeURIComponent(JSON.stringify(login)),
      maxAge,
    );
  }
};

export const loadLogin = (serverKey: string): StoredLogin | undefined => {
  const prefix = `${cookieName(serverKey)}=`;
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);
  if (value) {
    try {
      const login = JSON.parse(decodeURIComponent(value));
      if (
        typeof login?.token === "string" &&
        typeof login?.username === "string"
      ) {
        return login;
      }
    } catch {
      // Not a login this version of Explorer wrote, ignored.
    }
  }
};

export const clearLogin = (serverKey: string) =>
  writeCookie(cookieName(serverKey), "", 0);
