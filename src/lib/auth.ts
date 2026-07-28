import { SignJWT, jwtVerify } from "jose";

/**
 * Primitivas de sesión seguras para el edge runtime — este módulo lo importa el
 * middleware, así que no puede usar nada de `node:*`. Lo que necesita crypto de
 * Node vive en `auth-server.ts`.
 *
 * Mismo diseño que rr-academy: un JWT firmado con HS256 guardado en una cookie
 * httpOnly. Sin base de datos de usuarios, sin NextAuth: hay exactamente un
 * usuario y sale de variables de entorno.
 *
 * PUNTO DE CAMBIO (futuro multiusuario): el payload solo lleva `username`. Si
 * algún día hay más de un usuario, aquí se añade el id y el rol, y
 * `verifyCredentials` pasa a consultar la base de datos.
 */

export const SESSION_COOKIE = "rr_nexus_session";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 días

export type SessionPayload = { username: string };

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET no está definido");
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ username: payload.username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySession(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.username !== "string") return null;
    return { username: payload.username };
  } catch {
    // Token caducado, firma inválida o AUTH_SECRET rotado: no hay sesión.
    return null;
  }
}

export const SESSION_MAX_AGE = MAX_AGE_SECONDS;
