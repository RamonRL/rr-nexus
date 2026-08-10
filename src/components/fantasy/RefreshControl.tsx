"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { refreshFantasyAction } from "@/app/(app)/fantasy/actions";
import { cn } from "@/rr-design/components/cn";

/**
 * El sello de última captura, y el botón para forzarla.
 *
 * **La página no espera a LaLiga para pintar.** Se renderiza con lo archivado
 * —que siempre es algo— y si el dato está rancio se dispara la captura desde
 * aquí, en cuanto monta. Al terminar, la acción revalida el árbol y la pantalla
 * se actualiza sola. Bloquear el render habría convertido cada visita en ocho
 * segundos de espera para, casi siempre, no encontrar nada nuevo.
 *
 * Solo se dispara una vez por montaje: sin el pestillo, cada revalidación
 * volvería a montar el componente y entraría en bucle contra la API.
 */
export function RefreshControl({ ageSeconds }: { ageSeconds: number | null }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  const fired = useRef(false);

  // Diez minutos: por debajo de eso no hay nada que ganar y sí una petición que
  // gastar. El servidor repite la comprobación, así que esto es solo el ahorro
  // de la ida y vuelta.
  const stale = ageSeconds == null || ageSeconds > 600;

  useEffect(() => {
    if (fired.current || !stale) return;
    fired.current = true;
    start(async () => {
      const result = await refreshFantasyAction();
      setNote(result.detail);
    });
  }, [stale, start]);

  const refresh = (full: boolean) => {
    fired.current = true;
    start(async () => {
      const result = await refreshFantasyAction({ force: true, full });
      setNote(result.detail);
    });
  };

  return (
    <span className="flex items-center gap-3">
      <span className="hidden font-mono text-[0.55rem] uppercase tracking-[0.2em] text-muted-foreground sm:inline">
        {pending ? "Capturando…" : (note ?? stamp(ageSeconds))}
      </span>

      <button
        type="button"
        onClick={() => refresh(false)}
        // Con Alt se pide la captura completa: catálogo, plantillas y
        // clasificación incluidos. Es la vía manual para no esperar al cron.
        onAuxClick={(e) => {
          if (e.button === 1) refresh(true);
        }}
        title="Actualizar · mantén Alt para la captura completa"
        disabled={pending}
        aria-label="Actualizar los datos de Fantasy"
        className={cn(
          "grid size-8 place-items-center rounded-md border border-border text-muted-foreground outline-none",
          "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          "hover:border-accent/50 hover:text-foreground",
          "focus-visible:ring-2 focus-visible:ring-accent",
          "disabled:pointer-events-none disabled:opacity-40",
        )}
      >
        <RefreshCw
          className={cn(
            "size-3.5",
            // Girar solo mientras captura, y con la rama de movimiento reducido
            // que pide la doctrina.
            pending && "animate-spin motion-reduce:animate-none",
          )}
        />
      </button>
    </span>
  );
}

/** "hace 12 min", "hace 3 h". Sin captura previa, se dice. */
function stamp(ageSeconds: number | null): string {
  if (ageSeconds == null) return "sin capturar";
  if (ageSeconds < 90) return "ahora mismo";
  const min = Math.round(ageSeconds / 60);
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}
