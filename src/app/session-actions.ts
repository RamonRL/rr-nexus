"use server";

import { redirect } from "next/navigation";
import { destroySession } from "@/lib/auth-server";

/** Se invoca desde un <form action={logoutAction}> en el menú de usuario. */
export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
