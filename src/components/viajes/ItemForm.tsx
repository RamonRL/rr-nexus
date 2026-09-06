"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteTripItemAction,
  saveTripItemAction,
} from "@/app/(app)/viajes/actions";
import { KINDS } from "@/components/viajes/kinds";
import { isShortMapLink, parseLatLon } from "@/lib/geo";
import type { TripItem, TripKind } from "@/lib/trips";
import { cn } from "@/rr-design/components/cn";

/**
 * El formulario de una cosa del viaje: sirve para crear, editar y programar.
 *
 * **Programar es poner la fecha.** No hay un formulario aparte para «meter esto
 * en el itinerario» porque la idea y el plan son la misma fila: se le pone día y
 * hora y ya está dentro. Un segundo formulario sería el mismo código con otro
 * título y un sitio más donde perder datos.
 *
 * La hora vive debajo de la fecha y desaparece sin ella: una hora sin día no
 * significa nada.
 */
export function ItemForm({
  tripId,
  item,
  defaultDate,
  defaultKind,
  onDone,
}: {
  tripId: number;
  /** Presente al editar. */
  item?: TripItem;
  /** Al añadir algo directamente a un día del itinerario. */
  defaultDate?: string;
  defaultKind?: TripKind;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [kind, setKind] = useState<TripKind>(item?.kind ?? defaultKind ?? "plan");
  const [title, setTitle] = useState(item?.title ?? "");
  const [area, setArea] = useState(item?.area ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [link, setLink] = useState(item?.link ?? "");
  const [date, setDate] = useState(item?.date ?? defaultDate ?? "");
  const [startsAt, setStartsAt] = useState(item?.startsAt ?? "");
  const [endsAt, setEndsAt] = useState(item?.endsAt ?? "");
  const [booked, setBooked] = useState(item?.booked ?? false);
  const [reference, setReference] = useState(item?.reference ?? "");
  const [price, setPrice] = useState(item?.price != null ? String(item.price) : "");

  // El enlace manda cuando trae posición; si no, se queda la que ya tuviera.
  const place =
    parseLatLon(link) ?? (item?.lat != null && item?.lon != null ? { lat: item.lat, lon: item.lon } : null);

  function save() {
    if (title.trim() === "") {
      toast.error("Ponle un nombre.");
      return;
    }
    startTransition(async () => {
      const result = await saveTripItemAction({
        id: item?.id ?? null,
        tripId,
        kind,
        title,
        area: area.trim() || null,
        notes: notes.trim() || null,
        link: link.trim() || null,
        lat: item?.lat ?? null,
        lon: item?.lon ?? null,
        date: date || null,
        startsAt: startsAt || null,
        endsAt: endsAt || null,
        booked,
        reference: reference.trim() || null,
        price: price.trim() === "" ? null : Number(price.replace(",", ".")),
      });
      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido guardar.");
        return;
      }
      toast.success(item ? "Guardado" : date ? "Añadido al itinerario" : "Añadido a las ideas");
      onDone();
      router.refresh();
    });
  }

  function remove() {
    if (!item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      window.setTimeout(() => setConfirmDelete(false), 6000);
      return;
    }
    startDeleting(async () => {
      const result = await deleteTripItemAction({ id: item.id });
      if (!result.ok) {
        toast.error(result.error ?? "No se ha podido borrar.");
        return;
      }
      toast.success("Borrado");
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-accent/40 bg-surface p-4">
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => setKind(k.value)}
            aria-pressed={kind === k.value}
            className={cn(
              "rounded-full border px-2.5 py-1 font-mono text-[0.55rem] uppercase tracking-[0.14em] outline-none",
              "transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              "focus-visible:ring-2 focus-visible:ring-accent",
              kind === k.value
                ? cn("border-accent/60 bg-accent/10", k.className)
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Qué es"
        maxLength={160}
        autoFocus
        className="w-full bg-transparent font-display text-xl leading-tight text-foreground outline-none placeholder:text-muted-foreground/40"
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Zona" value={area} onChange={setArea} placeholder="Ses Illetes" />
        <Field label="Enlace" value={link} onChange={setLink} placeholder="maps…" />
      </div>

      {/* El enlace es también la posición en el mapa, cuando la lleva dentro.
          Lo que no puede hacer el navegador es resolver un enlace corto, así
          que eso se dice en vez de dejar el punto en blanco sin explicación. */}
      {place ? (
        <p className="tabular font-mono text-[0.55rem] uppercase tracking-[0.14em] text-accent">
          En el mapa · {place.lat.toFixed(4)}, {place.lon.toFixed(4)}
        </p>
      ) : isShortMapLink(link) ? (
        <p className="font-editorial text-xs text-muted-foreground">
          Ese enlace corto no lleva las coordenadas dentro. Ábrelo y pega el de la barra de
          direcciones, o escribe aquí <code className="font-mono">38.6879, 1.4324</code>.
        </p>
      ) : null}

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        placeholder="Lo que quieras recordar: cómo llegar, qué pedir, a qué hora hay menos gente."
        className={cn(
          "w-full resize-y rounded-md border border-border bg-surface-2 px-3 py-2.5",
          "font-editorial text-sm leading-relaxed text-foreground outline-none",
          "placeholder:text-muted-foreground/50 focus:border-accent/60",
        )}
      />

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-t border-border pt-4">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
            Día
          </span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-border bg-surface-2 px-2 py-1.5 font-mono text-[0.62rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>

        {/* Sin día no hay hora que valga: la hora aparece cuando hay fecha. */}
        {date ? (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
                Empieza
              </span>
              <input
                type="time"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="rounded-md border border-border bg-surface-2 px-2 py-1.5 font-mono text-[0.62rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
                Acaba
              </span>
              <input
                type="time"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="rounded-md border border-border bg-surface-2 px-2 py-1.5 font-mono text-[0.62rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
          </>
        ) : (
          <span className="font-editorial text-xs text-muted-foreground">
            Sin día se queda en las ideas.
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <button
          type="button"
          onClick={() => setBooked(!booked)}
          aria-pressed={booked}
          className={cn(
            "rounded-full border px-3 py-1.5 font-mono text-[0.55rem] uppercase tracking-[0.14em] outline-none",
            "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
            booked
              ? "border-success/60 bg-success/10 text-success"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {booked ? "Reservado" : "Sin reservar"}
        </button>

        {booked ? (
          <Field
            label="Localizador"
            value={reference}
            onChange={setReference}
            placeholder="ABC123"
          />
        ) : null}

        <label className="flex flex-col gap-1">
          <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
            Precio
          </span>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="€"
            className="w-20 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-right font-mono text-[0.62rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        {item ? (
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className={cn(
              "mr-auto inline-flex items-center gap-1.5 rounded-md border px-3 py-2 outline-none",
              "font-mono text-[0.55rem] uppercase tracking-[0.16em]",
              "transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-accent",
              confirmDelete
                ? "border-danger bg-danger/10 text-danger"
                : "border-border text-muted-foreground/70 hover:border-danger/50 hover:text-danger",
            )}
          >
            {deleting ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            {confirmDelete ? "¿Seguro?" : "Borrar"}
          </button>
        ) : null}

        <button
          type="button"
          onClick={onDone}
          className="rounded-md border border-border px-3 py-2 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
        >
          Cancelar
        </button>

        <button
          type="button"
          onClick={save}
          disabled={pending}
          className={cn(
            "inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-primary-foreground",
            "font-mono text-[0.58rem] uppercase tracking-[0.18em] shadow-accent outline-none",
            "transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98]",
            "focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
            "motion-reduce:transition-none motion-reduce:active:scale-100",
          )}
        >
          {pending ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Check className="size-3.5" strokeWidth={3} />
          )}
          Guardar
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[0.5rem] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "rounded-md border border-border bg-surface-2 px-2.5 py-1.5",
          "font-editorial text-sm text-foreground outline-none",
          "placeholder:text-muted-foreground/40 focus:border-accent/60",
        )}
      />
    </label>
  );
}
