import Link from "next/link";
import { LockOpen, ShieldAlert, TrendingUp } from "lucide-react";
import { PositionChip } from "@/components/fantasy/bits";
import { fantasyEuros, formatCountdown } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * Las tres listas que se miran cada día.
 *
 * Sustituyen a la banda de cifras que había antes, que decía cosas verdaderas
 * pero inútiles —cuánto dinero se ha movido en la liga no cambia ninguna
 * decisión—. Estas tres sí: a quién puedo perder, qué está subiendo en el
 * mercado y a quién puedo quitarle un jugador.
 *
 * Cinco filas por lista y no diez: una lista de vigilancia que no cabe de un
 * vistazo deja de vigilarse.
 */

export type WatchItem = {
  playerId: string;
  nickname: string;
  positionId: number;
  /** Lo que vale hoy. */
  marketValue: number;
  /** Lo que costaría su cláusula, o lo que piden en el mercado. */
  price: number | null;
  /** Segundos hasta que se abra la cláusula. `null` en la lista de mercado. */
  secondsToUnlock?: number | null;
  /** Dueño, en la lista de rivales. */
  owner?: string | null;
  /** Variación de hoy, en la lista de mercado. */
  delta?: number | null;
};

export function WatchLists({
  mine,
  market,
  rivals,
}: {
  mine: WatchItem[];
  market: WatchItem[];
  rivals: WatchItem[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card
        icon={ShieldAlert}
        title="Mis cláusulas, las primeras en caer"
        empty="Sin plantilla capturada todavía."
        items={mine}
        tone="warning"
        priceLabel="Cláusula"
      />
      <Card
        icon={TrendingUp}
        title="Sube en el mercado del juego"
        empty="El escaparate del juego está vacío hoy."
        items={market}
        tone="success"
        priceLabel="Puja mín."
      />
      <Card
        icon={LockOpen}
        title="Rivales que antes se abren"
        empty="Sin plantillas rivales capturadas."
        items={rivals}
        tone="accent"
        priceLabel="Cláusula"
      />
    </div>
  );
}

function Card({
  icon: Icon,
  title,
  empty,
  items,
  tone,
  priceLabel,
}: {
  icon: typeof ShieldAlert;
  title: string;
  empty: string;
  items: WatchItem[];
  tone: "warning" | "success" | "accent";
  priceLabel: string;
}) {
  return (
    <section className="flex flex-col rounded-lg border border-border bg-surface">
      <header className="flex items-center gap-2 border-b border-border/70 px-4 py-3">
        <Icon
          className={cn(
            "size-3.5 shrink-0",
            tone === "warning" && "text-warning",
            tone === "success" && "text-success",
            tone === "accent" && "text-accent",
          )}
        />
        <h3 className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
          {title}
        </h3>
      </header>

      {items.length === 0 ? (
        <p className="px-4 py-5 font-editorial text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {items.map((item) => (
            <li key={item.playerId} className="flex items-center gap-2.5 px-4 py-2.5">
              <PositionChip positionId={item.positionId} />

              <span className="flex min-w-0 flex-1 flex-col">
                <Link
                  href={`/fantasy/jugadores/${item.playerId}`}
                  className="truncate font-editorial text-sm outline-none transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {item.nickname}
                </Link>
                <span className="truncate font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {item.secondsToUnlock != null ? (
                    <span
                      className={item.secondsToUnlock <= 0 ? "text-success" : undefined}
                    >
                      {formatCountdown(item.secondsToUnlock)}
                    </span>
                  ) : null}
                  {item.owner ? (
                    <>
                      {item.secondsToUnlock != null ? " · " : null}
                      {item.owner}
                    </>
                  ) : null}
                  {item.delta != null ? (
                    <span className={item.delta >= 0 ? "text-success" : "text-danger"}>
                      {item.delta >= 0 ? "+" : "−"}
                      {fantasyEuros(Math.abs(item.delta))} hoy
                    </span>
                  ) : null}
                </span>
              </span>

              <span className="flex shrink-0 flex-col items-end">
                <span className="tabular font-display text-base leading-none">
                  {item.price != null ? fantasyEuros(item.price) : "—"}
                </span>
                {/* El "vale X" solo cuando aporta: en la lista de mercado el
                    precio ya *es* el valor, y repetirlo sería ruido. */}
                <span className="tabular font-mono text-[0.5rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {priceLabel}
                  {item.price != null && item.price !== item.marketValue
                    ? ` · vale ${fantasyEuros(item.marketValue)}`
                    : null}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
