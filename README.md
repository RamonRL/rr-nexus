<p align="center">
  <img src="src/assets/brand/hlogo.png" alt="RR Nexus" width="620">
</p>

# RR Nexus

Sistema operativo personal. El eje central del que cuelga el control de todos los
aspectos de mi vida: finanzas, formación, trabajo, gimnasio, nutrición, salud,
hábitos, objetivos, diario, lecturas, viajes y hogar.

Los dominios nuevos se construyen **dentro** de esta app: un login, una base de
datos, un shell. Las apps que ya estaban desplegadas (`rr-finance`,
`rr-academy`) siguen siendo suyas y se integran aquí con un puente de datos de
solo lectura.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind CSS v4 ·
Drizzle ORM sobre libSQL/Turso · sesión propia con JWT en cookie httpOnly ·
lucide-react · sonner · cmdk · PWA instalable.

El diseño es [**rr-design**](https://github.com/RamonRL/rr-design), mi sistema de
diseño personal, vendorizado en `src/rr-design/` con un skin propio
(`tokens/skins/nexus.css`, "cromo forjado bajo neón") muestreado del logo.

## Puesta en marcha

```bash
pnpm install
cp .env.example .env.local     # y rellenar
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"  # AUTH_SECRET
pnpm db:push && pnpm db:seed
pnpm dev                       # http://localhost:3002
```

El puerto es el **3002** a propósito: el 3000 es `rr-coworker` y el 3001
`rr-academy`, así que los tres pueden correr a la vez.

## Estructura

```
src/
  app/
    login/                 público — split editorial de dos paneles
    (app)/                 todo lo autenticado, dentro del AppShell
      page.tsx             el panel "HOY"
      habitos/ gimnasio/ nutricion/ salud/ objetivos/ diario/
      finanzas/ formacion/ trabajo/     los tres con puente de datos
      lecturas/ viajes/ hogar/
      ajustes/               sesión y estado de los puentes
      instalar/              cómo instalar la PWA
    manifest.ts            manifest de la PWA (ruta pública)
    globals.css            skin -> motor -> utilidades (3 imports, nada más)
    nexus.css              utilidades propias: hues de módulo, regla de neón
  components/
    nav-config.ts          fuente única de verdad de la navegación
    AppShell.tsx           sidebar colapsable + barra móvil + drawer
    CommandPalette.tsx     la paleta de comandos
    ui/ patterns/          primitivas restiladas y patrones de composición
  db/                      esquema Drizzle, cliente y seed
  lib/
    auth.ts auth-server.ts sesión de un solo usuario
    bridges/               rr-academy y rr-finance (server-only, nunca lanzan)
    metrics.ts             lógica pura testeada (rachas, adherencia)
  rr-design/               el sistema de diseño vendorizado + su doctrina
images/                    originales de marca; `pnpm brand` los procesa
```

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | desarrollo en el 3002 |
| `pnpm build` | build de producción |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | eslint |
| `pnpm test` | Vitest sobre la lógica pura |
| `pnpm db:push` / `db:seed` / `db:studio` | esquema, datos iniciales, inspector |
| `pnpm brand` | regenera logos e iconos desde `images/` |

## Despliegue

Vercel sin configuración. Hay que dar de alta las variables de `.env.example` y
apuntar `DATABASE_URL` a una base de Turso (el fichero local de `./data/` no
existe en serverless).
