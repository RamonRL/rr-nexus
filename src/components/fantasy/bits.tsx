import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Check, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { fantasyEuros, formatCountdown, type PriceTrend } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * Piezas pequeñas compartidas por las cinco subsecciones de Fantasy.
 *
 * Existen para que una cifra de dinero, una variación o un jugador se pinten
 * exactamente igual en el libro mayor, en el mercado y en las plantillas. En
 * cuanto cada tabla se inventa su propio formato, la sección deja de parecer un
 * sistema y pasa a parecer cinco pantallas cosidas.
 */

/** Las posiciones se distinguen por etiqueta mono, no por color: once tonos serían un arcoíris. */
const POSITIONS: Record<number, string> = {
  1: "POR",
  2: "DEF",
  3: "MED",
  4: "DEL",
  5: "ENT",
};

export function PositionChip({ positionId }: { positionId: number }) {
  return (
    <span className="inline-flex w-9 shrink-0 justify-center rounded border border-border/70 bg-surface-2 px-1 py-0.5 font-mono text-[0.5rem] uppercase tracking-[0.12em] text-muted-foreground">
      {POSITIONS[positionId] ?? "—"}
    </span>
  );
}

/** Dinero. Siempre tabular: sin eso los dígitos bailan al cambiar de fila. */
export function Money({
  value,
  className,
  size = "sm",
}: {
  value: number;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span
      className={cn(
        "tabular",
        size === "lg" && "font-display text-2xl leading-none",
        size === "md" && "font-display text-base leading-none",
        size === "sm" && "font-mono text-xs",
        className,
      )}
    >
      {fantasyEuros(value)}
    </span>
  );
}

/**
 * Una variación con su signo y su flecha.
 *
 * Verde y rojo son de los pocos sitios donde el color codifica de verdad: subir
 * y bajar es la única lectura que importa, y la flecha lo repite para quien no
 * distinga los tonos.
 */
export function Delta({
  value,
  className,
  showZero = false,
}: {
  value: number;
  className?: string;
  showZero?: boolean;
}) {
  if (value === 0 && !showZero) {
    return <span className={cn("font-mono text-[0.62rem] text-muted-foreground/50", className)}>—</span>;
  }

  const up = value > 0;
  const Icon = value === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5 font-mono text-[0.62rem]",
        value === 0 && "text-muted-foreground",
        value > 0 && "text-success",
        value < 0 && "text-danger",
        className,
      )}
    >
      <Icon className="size-3" strokeWidth={2.5} />
      {fantasyEuros(Math.abs(value))}
    </span>
  );
}

/**
 * Nombre del jugador con su posición y, si está tocado, el aviso.
 *
 * Con `playerId` el nombre lleva a su ficha. Va aquí y no en cada tabla para
 * que el enlace exista en las cuatro por igual: una celda que en una pantalla
 * es pinchable y en otra no es peor que ninguna.
 */
export function PlayerCell({
  playerId,
  nickname,
  positionId,
  playerStatus,
  className,
}: {
  playerId?: string;
  nickname: string;
  positionId: number;
  playerStatus?: string | null;
  className?: string;
}) {
  const injured = playerStatus != null && playerStatus !== "ok";
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <PositionChip positionId={positionId} />
      {playerId ? (
        <Link
          href={`/fantasy/jugadores/${playerId}`}
          className="truncate font-editorial text-sm outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          {nickname}
        </Link>
      ) : (
        <span className="truncate font-editorial text-sm">{nickname}</span>
      )}
      {injured ? (
        <span
          title={playerStatus ?? undefined}
          className="shrink-0 rounded-sm border border-warning/40 px-1 py-px font-mono text-[0.45rem] uppercase tracking-[0.1em] text-warning"
        >
          tocado
        </span>
      ) : null}
    </span>
  );
}

/**
 * Si el precio está acelerando o frenando.
 *
 * Compara la variación de hoy con la de ayer, así que una flecha arriba no
 * significa "sube" sino "sube más que ayer" — o "baja menos que ayer", que para
 * decidir si conviene esperar es la misma buena noticia.
 */
export function TrendArrow({ trend }: { trend: PriceTrend }) {
  if (trend === "plana") {
    return (
      <span
        title="Se mueve igual que ayer"
        className="font-mono text-[0.62rem] text-muted-foreground/50"
      >
        —
      </span>
    );
  }

  const up = trend === "alcista";
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      title={up ? "Al alza: mejor que ayer" : "A la baja: peor que ayer"}
      className={cn("inline-flex", up ? "text-success" : "text-danger")}
    >
      <Icon className="size-3.5" strokeWidth={2.5} />
      <span className="sr-only">{up ? "al alza" : "a la baja"}</span>
    </span>
  );
}

/**
 * Si puedo pujar por un jugador y, si no, cuánto tengo que vender antes.
 *
 * La cifra no es lo que falta: vender resta de la plantilla lo que suma a la
 * caja, y la puja máxima cuenta un quinto de la plantilla, así que hay que
 * vender más de lo que falta. La cuenta está en `sellToBid`.
 */
export function Biddable({ mustSell }: { mustSell: number }) {
  if (mustSell <= 0) {
    return (
      <span title="Tu puja máxima llega" className="inline-flex text-success">
        <Check className="size-4" strokeWidth={3} />
        <span className="sr-only">Puedes pujar</span>
      </span>
    );
  }

  if (!Number.isFinite(mustSell)) {
    return <span className="font-mono text-[0.62rem] text-muted-foreground/50">—</span>;
  }

  return (
    <span
      title="Lo que tendrías que vender para poder pujar"
      className="tabular font-mono text-[0.62rem] text-warning"
    >
      vende {fantasyEuros(mustSell)}
    </span>
  );
}

/** Cuenta atrás de una cláusula. Abierta se marca; bloqueada se cuenta. */
export function ClauseCountdown({ seconds }: { seconds: number }) {
  const open = seconds <= 0;
  return (
    <span
      className={cn(
        "tabular font-mono text-[0.62rem] uppercase tracking-[0.12em]",
        open ? "text-success" : "text-muted-foreground",
      )}
    >
      {formatCountdown(seconds)}
    </span>
  );
}

/** Cabecera de tabla. Mono, ancha de tracking, sobre superficie elevada. */
export function TableHead({
  columns,
  className,
}: {
  columns: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-b border-border bg-surface-2 px-4 py-2 font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground",
        className,
      )}
    >
      {columns}
    </div>
  );
}

/**
 * Estado vacío con textura. La doctrina lo pide explícitamente: una pantalla sin
 * datos no puede ser un rectángulo liso con una frase gris en medio.
 */
export function FantasyEmpty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="dot-grid relative isolate overflow-hidden rounded-lg border border-border px-6 py-12">
      <div className="spotlight pointer-events-none absolute inset-0 -z-10" />
      <p className="font-mono text-[0.6rem] uppercase tracking-[0.28em] text-muted-foreground">
        {title}
      </p>
      <p className="mt-3 max-w-xl font-editorial text-sm text-muted-foreground">{children}</p>
    </section>
  );
}
