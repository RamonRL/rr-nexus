"use server";

import { redirect } from "next/navigation";
import { createSession, verifyCredentials } from "@/lib/auth-server";

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const from = String(formData.get("from") ?? "/");

  if (!verifyCredentials(username, password)) {
    // Mensaje deliberadamente genérico: no se dice si falló el usuario o la clave.
    return { error: "Usuario o contraseña incorrectos." };
  }

  await createSession(username);

  // Solo redirecciones internas: `//evil.com` es una URL protocol-relative y
  // sería un open redirect.
  redirect(from.startsWith("/") && !from.startsWith("//") ? from : "/");
}
