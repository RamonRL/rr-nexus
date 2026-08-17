"use client";

import { useOptimistic, useTransition } from "react";
import { Star } from "lucide-react";
import { toggleFavoriteAction } from "@/app/(app)/fantasy/actions";
import { cn } from "@/rr-design/components/cn";

/**
 * Marcar a un rival para no perderlo de vista.
 *
 * Optimista a propósito: la estrella cambia en el mismo gesto y la escritura va
 * por detrás. Es una preferencia, no dinero — si falla, el peor caso es que la
 * estrella vuelva a su sitio en la siguiente carga, y esperar medio segundo a un
 * viaje de red para pintar una estrella es lo que hace que una app se sienta
 * lenta.
 *
 * El acento se reserva para la estrella encendida: es el evento, y en esta
 * pantalla marca exactamente lo que has decidido vigilar.
 */
export function FavoriteStar({
  playerId,
  nickname,
  favorite,
}: {
  playerId: string;
  nickname: string;
  favorite: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(favorite);

  function toggle() {
    startTransition(async () => {
      setOptimistic(!optimistic);
      await toggleFavoriteAction({ playerId, favorite: !optimistic });
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={optimistic}
      aria-label={
        optimistic ? `Quitar ${nickname} de favoritos` : `Añadir ${nickname} a favoritos`
      }
      title={optimistic ? "Quitar de favoritos" : "Vigilar este jugador"}
      className={cn(
        "grid size-8 place-items-center rounded-md outline-none",
        "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        "focus-visible:ring-2 focus-visible:ring-accent",
        optimistic
          ? "text-accent hover:text-accent/80"
          : "text-muted-foreground/40 hover:text-foreground",
      )}
    >
      <Star className="size-4" fill={optimistic ? "currentColor" : "none"} strokeWidth={2} />
    </button>
  );
}
