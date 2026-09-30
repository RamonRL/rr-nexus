import { cn } from "@/rr-design/components/cn";

const PHASES = [
  {
    range: "Meses 0-3",
    title: "Cimientos",
    body: "Francés intensivo para los dos, inicio del expediente de reconocimiento en la Cruz Roja Suiza (PreCheck), primer contacto con reclutadores y comunidades.",
  },
  {
    range: "Meses 3-9",
    title: "Expedientes",
    body: "B1 para Ramon, B2 certificado para la pareja de cara al SRK. Candidaturas activas en los dos perfiles. Simulación fiscal por cantón con cifras reales.",
  },
  {
    range: "Meses 9-15",
    title: "Oferta y permiso",
    body: "Primera oferta de trabajo cerrada, solicitud del permiso L o B, reserva de alojamiento temporal y arranque del certificado de deudas suizo.",
  },
  {
    range: "Meses 15-18",
    title: "Mudanza",
    body: "Anmeldung en 14 días, LAMal en 3 meses, búsqueda del piso definitivo con dossier completo y cierre de la residencia fiscal española.",
  },
] as const;

/** El cronograma de la portada: no un Gantt, cuatro fases legibles de un vistazo. */
export function PlanTimeline({ className }: { className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {PHASES.map((phase, i) => (
        <div key={phase.title} className="relative flex flex-col gap-2">
          <span
            aria-hidden
            className={cn(
              "h-px w-full bg-border",
              i === 0 && "bg-gradient-to-r from-transparent to-border",
            )}
          />
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-accent">
            {phase.range}
          </span>
          <h3 className="font-display text-xl leading-tight">{phase.title}</h3>
          <p className="font-editorial text-sm text-muted-foreground">{phase.body}</p>
        </div>
      ))}
    </div>
  );
}
