import type { Context, Next } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";

const COOKIE_NAME = "deckhost_admin";
const EXPIRY_SECONDS = 86400; // 24h

export function signToken(secret: string, expiresInOverride?: number): string {
  const expiry = Math.floor(Date.now() / 1000) + (expiresInOverride ?? EXPIRY_SECONDS);
  const payload = String(expiry);
  const key = new TextEncoder().encode(secret);
  const data = new TextEncoder().encode(payload);
  const hmac = new Bun.CryptoHasher("sha256", key).update(data).digest("hex");
  return btoa(payload) + "." + hmac;
}

export function verifyToken(token: string, secret: string): boolean {
  try {
    const [payloadB64, hmac] = token.split(".");
    if (!payloadB64 || !hmac) return false;

    const payload = atob(payloadB64);
    const expiry = parseInt(payload, 10);
    if (isNaN(expiry) || expiry < Math.floor(Date.now() / 1000)) return false;

    const key = new TextEncoder().encode(secret);
    const data = new TextEncoder().encode(payload);
    const expected = new Bun.CryptoHasher("sha256", key).update(data).digest("hex");

    // Constant-time comparison
    if (hmac.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < hmac.length; i++) {
      diff |= hmac.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

export function adminAuth(secret: string) {
  return async (c: Context, next: Next) => {
    if (c.req.path === "/admin/login") {
      return next();
    }

    const token = getCookie(c, COOKIE_NAME);
    if (!token || !verifyToken(token, secret)) {
      return c.redirect("/admin/login");
    }
    return next();
  };
}

export function setAdminCookie(c: Context, secret: string): void {
  const token = signToken(secret);
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    secure: false,
    sameSite: "Lax",
    maxAge: EXPIRY_SECONDS,
    path: "/admin",
  });
}

export function clearAdminCookie(c: Context): void {
  deleteCookie(c, COOKIE_NAME, { path: "/admin" });
}
