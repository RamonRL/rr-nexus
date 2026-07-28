import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * Un solo cliente libSQL para toda la app. Fichero local por defecto; en
 * producción, una URL de Turso, sin tocar ninguna llamada.
 *
 * El cliente se memoiza en `globalThis` porque el hot reload de desarrollo
 * reevalúa los módulos y abriría una conexión nueva en cada recarga.
 */
const url = process.env.DATABASE_URL ?? "file:./data/rr-nexus.db";
const authToken = process.env.DATABASE_AUTH_TOKEN;

const globalForDb = globalThis as unknown as {
  __rrNexusClient?: ReturnType<typeof createClient>;
};

const client =
  globalForDb.__rrNexusClient ??
  createClient(authToken ? { url, authToken } : { url });

if (process.env.NODE_ENV !== "production") globalForDb.__rrNexusClient = client;

export const db = drizzle(client, { schema });
export { schema };
