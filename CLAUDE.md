# CLAUDE.md — RR Nexus

RR Nexus es el **sistema operativo personal** de Ramon: el eje central del que
cuelgan todos los aspectos de su vida. No es un lanzador de enlaces ni un
dashboard genérico: es la app donde vive el control de finanzas, formación,
trabajo, gimnasio, nutrición, salud, hábitos, objetivos, diario, lecturas, viajes
y hogar.

## La ley estética

**Lee `src/rr-design/CLAUDE.md` y `src/rr-design/doctrine/` antes de diseñar
cualquier pantalla.** Es el sistema de diseño personal, vendorizado en este repo.
Sus reglas duras no son sugerencias: grano siempre activo, toda página abre con
`PageHeader`, cuatro roles tipográficos usados a propósito, solo tokens
semánticos (cero hex), el accent es un evento, texturizar las pantallas vacías,
un solo easing con rama de `prefers-reduced-motion`, y ninguno de los
anti-patrones de `doctrine/00-philosophy.md`.

Antes de dar por buena una pantalla, pásale el test de envío: *¿asumirías que la
ha hecho un diseñador con criterio, o un prompt?*

## Convenciones propias de este repo

- **Español** en toda la UI y en los comentarios; inglés solo en identificadores
  de código. `<html lang="es">`.
- **Oscuro por defecto, claro a elección.** El botón de la cabecera
  (`ThemeToggle`) cambia la clase `dark` de `<html>` y la guarda en la cookie
  `rr_theme`, que el layout raíz lee en el servidor para que no haya fogonazo.
  Todo se pinta con tokens, así que cambia solo; lo que no puede leer variables
  CSS (el mapa de MapLibre) se entera con `useIsDark()`. Diseña cada pantalla
  para los dos temas.
- **`src/components/nav-config.ts` es la única fuente de verdad de la
  navegación.** El sidebar, la barra inferior, la paleta ⌘K y las cabeceras de
  módulo salen todos de ahí. Añadir un módulo = añadir una entrada, no tocar
  cinco ficheros.
- **Sistema de hues de módulo.** Cada módulo tiene su tono en
  `src/rr-design/tokens/skins/nexus.css` (`--module-*`). Se aplica poniendo
  `style={{ "--mod": "var(--module-gimnasio)" }}` y usando `.text-mod`,
  `.bg-mod`, `.border-mod`, `.tint-mod`, `.shadow-mod` (definidas en
  `src/app/nexus.css`). **Regla dura:** el hue solo aparece como raíl de 2px,
  color de icono y regla de eyebrow en las páginas de ese módulo. Nunca rellena
  una superficie grande, nunca hay más de uno por fila, y el brillo y el focus
  ring son siempre el azur del accent. Un arcoíris delata la plantilla.
- **Contrato de los puentes.** Todo lo que esté en `src/lib/bridges/` es
  `server-only` y devuelve `{ ok: true, … } | { ok: false, reason }`. **Nunca
  lanza.** La UI pinta un estado honesto para cada `reason` (`not_configured`,
  `http_error`, `network_error`) en vez de romperse o de fingir datos.
- **`activity_log` es la primitiva del hub.** Cualquier módulo que escriba algo
  deja también una fila ahí: es lo que alimenta el feed del dashboard y lo que
  hace que el nexus se sienta vivo.
- **Escrituras idempotentes.** Las tablas con clave natural (`habit_entries` por
  `(habitId, date)`, `body_metrics` por `date`) se escriben con
  `INSERT … ON CONFLICT DO UPDATE`. Marcar dos veces no duplica.
- **Las lecturas del dashboard nunca lanzan.** `try/catch` → estado vacío, para
  que una DB mal configurada no tumbe la portada ni el build.
- **Lógica pura aparte y testeada.** Rachas, adherencia y progreso viven en
  `src/lib/metrics.ts` como funciones puras, con tests en Vitest. Ahí es donde se
  cuelan los off-by-one.
- **Mutaciones en Server Actions**, en un `actions.ts` colocado junto a su ruta.
  No hay capa REST propia; `src/app/api/` se reserva para endpoints públicos
  con token, si algún día hacen falta.

## La única excepción a "cero hex"

`src/lib/brand.ts` contiene el color de fondo de marca en hexadecimal, porque un
manifest de PWA y un PNG generado no pueden leer una variable CSS. Cualquier otro
hex en `src/` es un error.

## Comandos

```bash
pnpm dev          # desarrollo en el puerto 3002 (3000 es rr-coworker, 3001 rr-academy)
pnpm build        # build de producción
pnpm typecheck    # tsc --noEmit
pnpm lint
pnpm test         # Vitest (lógica pura)
pnpm db:push      # aplica el esquema de Drizzle a libSQL
pnpm db:seed      # datos iniciales
pnpm db:studio    # inspector de Drizzle
pnpm brand        # regenera assets de marca e iconos desde images/
```

## El ecosistema alrededor

| Repo | Estado | Relación con nexus |
|---|---|---|
| `rr-design` | sistema de diseño | vendorizado en `src/rr-design/` |
| `rr-academy` | Next 15, en Vercel | puente vivo por su API pública con bearer |
| `rr-finance` | Vite + FastAPI, Vercel + Render | puente vivo por login server-side contra su API |
| `rr-coworker` | Next 16, solo local | sin puente posible; solo enlace |

Los dominios nuevos **se construyen dentro de rr-nexus**, no como apps aparte:
un login, una base de datos, un shell.
