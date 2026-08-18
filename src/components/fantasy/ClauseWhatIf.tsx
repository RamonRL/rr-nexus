"use client";

import { useState } from "react";
import { Calculator } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fantasyEuros, simulateClause } from "@/lib/fantasy";
import { cn } from "@/rr-design/components/cn";

/**
 * El "¿y si pago esta cláusula?".
 *
 * Existe porque las tres cifras que deciden un clausulazo estaban repartidas por
 * la pantalla: la caja arriba, la puja máxima en la tabla de contabilidad y lo
 * que habría que vender solo en el mercado. Juntarlas evita la resta de cabeza
 * con prisa, que es cuando se paga una cláusula que no se podía pagar.
 *
 * Se abre desde la fila y no ocupa columna: es una consulta puntual sobre un
 * jugador concreto, no un dato que haga falta comparar entre filas.
 */
export function ClauseWhatIf({
  nickname,
  ownerName,
  clause,
  playerValue,
  cash,
  squadValue,
}: {
  nickname: string;
  ownerName: string;
  clause: number;
  playerValue: number;
  cash: number | null;
  squadValue: number | null;
}) {
  const [open, setOpen] = useState(false);

  // Sin saldo reconstruido no hay nada que simular, y fingirlo con un cero sería
  // peor que no ofrecerlo.
  if (cash == null || squadValue == null) return null;

  const s = simulateClause({ cash, squadValue, clause, playerValue });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Simular el clausulazo de ${nickname}`}
        title="¿Y si pago esta cláusula?"
        className={cn(
          "grid size-8 place-items-center rounded-md text-muted-foreground/50 outline-none",
          "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          "hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent",
        )}
      >
        <Calculator className="size-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Si pagas la cláusula de {nickname}</DialogTitle>
            <DialogDescription className="font-editorial text-sm text-muted-foreground">
              {fantasyEuros(clause)} a {ownerName}. El jugador entra en tu plantilla
              por {fantasyEuros(playerValue)}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <Line
              label="Tu caja"
              before={fantasyEuros(s.cashBefore)}
              after={fantasyEuros(s.cashAfter)}
              alarm={s.cashAfter < 0}
            />
            {/* La puja máxima no cae lo mismo que la caja: la plantilla nueva
                presta el 20 % de su valor. Es la cifra que de verdad dice si
                mañana puedes seguir jugando al mercado. */}
            <Line
              label="Tu puja máxima"
              before={fantasyEuros(s.maxBidBefore)}
              after={fantasyEuros(s.maxBidAfter)}
              note="la plantilla presta el 20 % de su valor"
            />
            <Line
              label="Tu plantilla"
              before={fantasyEuros(squadValue)}
              after={fantasyEuros(s.squadValueAfter)}
            />

            <div
              className={cn(
                "rounded-lg border p-4 font-editorial text-sm",
                s.affordable
                  ? "border-success/40 bg-success/5 text-foreground"
                  : "border-warning/40 bg-warning/5 text-foreground",
              )}
            >
              {s.affordable ? (
                <>
                  Te llega <strong>ahora mismo</strong>, sin vender a nadie.
                  {s.cashAfter < 0 ? (
                    <>
                      {" "}
                      Te quedarías en negativo, que en el juego es «debes vender»:
                      podrás pujar, pero con la obligación colgando.
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  No te llega. Tendrías que vender{" "}
                  <strong className="tabular">{fantasyEuros(s.mustSell)}</strong> antes,
                  porque de lo que vendas solo el 80 % cuenta para pujar.
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Line({
  label,
  before,
  after,
  note,
  alarm = false,
}: {
  label: string;
  before: string;
  after: string;
  note?: string;
  alarm?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
      <span className="font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
        {note ? (
          <span className="ml-2 normal-case tracking-normal text-muted-foreground/60">
            {note}
          </span>
        ) : null}
      </span>
      <span className="flex items-baseline gap-2">
        <span className="tabular font-mono text-xs text-muted-foreground/60 line-through">
          {before}
        </span>
        <span
          className={cn(
            "tabular font-display text-xl leading-none",
            alarm ? "text-warning" : "text-foreground",
          )}
        >
          {after}
        </span>
      </span>
    </div>
  );
}
