import { cn } from "@/rr-design/components/cn";

const LEVELS = [
  { level: "A1", hours: "90-100 h" },
  { level: "A2", hours: "180-200 h" },
  { level: "B1", hours: "350-400 h" },
  { level: "B2", hours: "500-600 h" },
  { level: "C1", hours: "700-800 h" },
  { level: "C2", hours: "1.000+ h" },
] as const;

/**
 * La escalera de niveles CEFR (horas guiadas acumuladas, neutras respecto al
 * idioma), con dos marcadores: la meta razonable para Ramon (B1, aspirando a
 * B2) y el umbral legal y obligatorio para el reconocimiento de enfermería
 * vía la Cruz Roja Suiza (B2). Un hispanohablante suele necesitar bastante
 * menos que estas horas "genéricas" en francés —lengua románica próxima al
 * español—, al contrario que en alemán. Dos anotaciones sobre seis tramos
 * iguales, no una paleta categórica — no hace falta el validador de color.
 */
export function LevelLadder({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="grid grid-cols-6 gap-1.5">
        {LEVELS.map(({ level }) => {
          const isRamon = level === "B1";
          const isPareja = level === "B2";
          return (
            <div key={level} className="flex flex-col items-center gap-1.5">
              <div className="flex h-5 items-end gap-0.5">
                {isRamon ? (
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.08em] text-accent">
                    Ramon
                  </span>
                ) : null}
                {isPareja ? (
                  <span className="font-mono text-[0.55rem] uppercase tracking-[0.08em] text-accent">
                    Pareja · SRK
                  </span>
                ) : null}
              </div>
              <div
                className={cn(
                  "flex h-12 w-full items-center justify-center rounded-md border",
                  isRamon || isPareja
                    ? "border-accent/50 bg-accent/15 glow-accent"
                    : "border-border bg-surface-2",
                )}
              >
                <span className="font-display text-lg">{level}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {LEVELS.map(({ level, hours }) => (
          <span
            key={level}
            className="text-center font-mono text-[0.58rem] uppercase tracking-[0.06em] text-muted-foreground"
          >
            {hours}
          </span>
        ))}
      </div>
    </div>
  );
}
