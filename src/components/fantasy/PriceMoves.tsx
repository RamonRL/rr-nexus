import { type DailyMove, fantasyEuros, relativeDayLabel } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * La variación día a día, en cifras exactas.
 *
 * La curva enseña la forma; esto enseña el número. Son preguntas distintas —
 * "¿lleva subiendo?" frente a "¿cuánto subió el martes?"— y una gráfica contesta
 * mal a la segunda: un pico de tres millones y otro de dos se ven casi iguales.
 *
 * La barra es proporcional a la mayor variación de la lista, no al precio: lo
 * que se compara aquí es un día contra otro, no contra el valor del jugador.
 */
export function PriceMoves({
  moves,
  today,
}: {
  moves: DailyMove[];
  today: string;
}) {
  if (moves.length === 0) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Todavía no hay dos días seguidos con precio para poder comparar.
      </p>
    );
  }

  const largest = Math.max(...moves.map((m) => Math.abs(m.delta)), 1);

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <ul className="divide-y divide-border/60">
        {moves.map((m) => {
          const width = (Math.abs(m.delta) / largest) * 100;
          const up = m.delta > 0;
          return (
            <li key={m.date} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 px-4 py-2.5">
              <span className="font-mono text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">
                {relativeDayLabel(m.date, today)}
              </span>

              {/* El carril mantiene el ancho aunque la barra sea diminuta, así
                  las cifras de la derecha no bailan de fila a fila. */}
              <span className="flex h-1.5 items-center" aria-hidden>
                {m.delta !== 0 ? (
                  <span
                    className={cn(
                      "h-1.5 rounded-full",
                      up ? "bg-success/70" : "bg-danger/70",
                    )}
                    style={{ width: `${Math.max(2, width)}%` }}
                  />
                ) : (
                  <span className="h-px w-3 rounded-full bg-border" />
                )}
              </span>

              <span className="flex items-baseline gap-3 text-right">
                <span
                  className={cn(
                    "tabular w-20 font-display text-base leading-none",
                    m.delta > 0 && "text-success",
                    m.delta < 0 && "text-danger",
                    m.delta === 0 && "text-muted-foreground",
                  )}
                >
                  {m.delta > 0 ? "+" : m.delta < 0 ? "−" : ""}
                  {fantasyEuros(Math.abs(m.delta))}
                </span>
                <span className="tabular w-16 font-mono text-[0.62rem] text-muted-foreground">
                  {fantasyEuros(m.marketValue)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
