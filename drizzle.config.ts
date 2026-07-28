import { defineConfig } from "drizzle-kit";

/**
 * `pnpm db:push` aplica el esquema directamente, sin ficheros de migración: es
 * una app de un solo usuario y el histórico de migraciones sería ceremonia sin
 * beneficio. Si algún día hay datos que no se pueden perder en una iteración, se
 * pasa a `generate` + `migrate`.
 *
 * drizzle-kit no carga `.env.local` (eso es cosa de Next), así que se hace a
 * mano con la utilidad nativa de Node — sin añadir dotenv como dependencia.
 */
try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local se usan los valores por defecto de abajo.
}

/**
 * El token solo se pasa si tiene contenido: con el dialecto `turso`, una cadena
 * vacía se valida como credencial inválida y `push` se niega a arrancar contra un
 * fichero local (que no necesita token).
 */
const url = process.env.DATABASE_URL ?? "file:./data/rr-nexus.db";
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim();

export default defineConfig({
  dialect: "turso",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: authToken ? { url, authToken } : { url },
  // Sin `strict`: pediría confirmación por teclado y `db:push` no podría correr
  // de forma desatendida. Sin migraciones que preservar, no aporta nada.
});
