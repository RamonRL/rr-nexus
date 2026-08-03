import { defineConfig } from "drizzle-kit";

/**
 * Configuración para aplicar el esquema en la base de **producción**.
 *
 * Existe aparte de `drizzle.config.ts` para que apuntar a Turso sea un acto
 * explícito: si se hiciera cambiando `DATABASE_URL`, bastaría un despiste para
 * que un `pnpm db:push` de desarrollo tocara la base real.
 *
 *   pnpm exec drizzle-kit push --config drizzle.turso.config.ts
 */
try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local no hay nada que hacer; el defineConfig de abajo fallará.
}

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) throw new Error("Falta TURSO_DATABASE_URL en .env.local");

export default defineConfig({
  dialect: "turso",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: authToken ? { url, authToken } : { url },
});
