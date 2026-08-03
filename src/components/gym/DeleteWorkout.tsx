"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteWorkoutAction } from "@/app/(app)/gimnasio/actions";
import { cn } from "@/rr-design/components/cn";

/**
 * Borrar una sesión ya terminada. El caso de uso es haberla registrado sin
 * querer, así que borra de verdad: la sesión, sus series y su apunte en el feed.
 *
 * Confirmación en dos toques en lugar de un diálogo modal. Un modal para una
 * acción que se usará tres veces al año es ceremonia; dos toques con el texto
 * cambiando a lo que va a pasar comunican lo mismo y no roban el foco. La
 * confirmación caduca sola, para que no quede armada esperando un roce.
 */
export function DeleteWorkout({
  workoutId,
  setCount,
}: {
  workoutId: number;
  setCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);

  function handleClick() {
    if (!confirm) {
      setConfirm(true);
      window.setTimeout(() => setConfirm(false), 6000);
      return;
    }

    startTransition(async () => {
      const result = await deleteWorkoutAction({ id: workoutId });
      if (result.ok) {
        toast.success("Sesión borrada");
        router.push("/gimnasio");
        router.refresh();
      } else {
        setConfirm(false);
        toast.error(result.error ?? "No se ha podido borrar.");
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className={cn(
          "inline-flex items-center gap-2 rounded-md border px-3.5 py-2 font-mono text-[0.58rem] uppercase tracking-[0.18em] outline-none",
          "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:ring-2 focus-visible:ring-accent",
          confirm
            ? "border-danger bg-danger/10 text-danger"
            : "border-border text-muted-foreground/70 hover:border-danger/50 hover:text-danger",
        )}
      >
        {pending ? (
          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
        ) : (
          <Trash2 className="size-3.5" />
        )}
        {confirm ? "Sí, borrar esta sesión" : "Borrar sesión"}
      </button>

      {confirm ? (
        <p className="font-editorial text-xs text-muted-foreground">
          Se borrarán las {setCount} series de esta sesión y su entrada en el
          panel. No se puede deshacer.
        </p>
      ) : null}
    </div>
  );
}
