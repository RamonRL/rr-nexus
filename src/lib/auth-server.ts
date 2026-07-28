import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  type SessionPayload,
  signSession,
  verifySession,
} from "./auth";

/**
 * Helpers de sesión que solo corren en Node (cookies y crypto). El middleware no
 * puede importar este fichero; usa `auth.ts`.
 */

/** Se comparan hashes de longitud fija para que timingSafeEqual no reviente. */
function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Comprueba las credenciales contra el único usuario configurado por entorno, en
 * tiempo constante para no filtrar por temporización si el usuario existe.
 */
export function verifyCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.AUTH_USER;
  const expectedPass = process.env.AUTH_PASSWORD;
  if (!expectedUser || !expectedPass) return false;

  const okUser = timingSafeEqual(sha256(username), sha256(expectedUser));
  const okPass = timingSafeEqual(sha256(password), sha256(expectedPass));
  return okUser && okPass;
}

export async function createSession(username: string): Promise<void> {
  const token = await signSession({ username });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** El usuario con sesión activa, o null. Para server components y guardas. */
export async function getCurrentUser(): Promise<SessionPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(token);
}
