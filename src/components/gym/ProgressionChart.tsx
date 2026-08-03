import type { IsoDate } from "@/lib/metrics";

/**
 * Progresión del 1RM estimado de un ejercicio.
 *
 * **Forma:** línea. Es cambio a lo largo del tiempo, y la línea es la única forma
 * que deja ver la pendiente — que es justo la pregunta ("¿estoy subiendo o llevo
 * tres meses igual?").
 *
 * **Una sola serie**, así que no lleva caja de leyenda: el título ya dice qué es.
 * Solo se etiquetan dos puntos, el máximo y el último; poner el número en cada
 * punto convierte la gráfica en una tabla mal dibujada.
 *
 * SVG en línea desde un componente de servidor: cero JavaScript en el cliente,
 * cero librería de gráficas, y todos los colores salen de los tokens. El detalle
 * por punto va en `<title>`, que el navegador muestra como tooltip nativo.
 */
export function ProgressionChart({
  points,
  unit = "kg",
}: {
  points: { date: IsoDate; e1rm: number }[];
  unit?: string;
}) {
  if (points.length < 2) {
    return (
      <p className="font-editorial text-sm text-muted-foreground">
        Hacen falta al menos dos sesiones con este ejercicio para dibujar una
        progresión.
      </p>
    );
  }

  const W = 640;
  const H = 200;
  const PAD = { top: 18, right: 44, bottom: 26, left: 8 };

  const values = points.map((p) => p.e1rm);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  // Un poco de aire arriba y abajo: una línea pegada al borde se lee mal. Si
  // todos los valores son iguales, se abre un rango artificial para no dividir
  // por cero.
  const span = rawMax - rawMin || Math.max(1, rawMax * 0.1);
  const min = rawMin - span * 0.15;
  const max = rawMax + span * 0.15;

  const x = (i: number) =>
    PAD.left + (i / (points.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top + (1 - (v - min) / (max - min)) * (H - PAD.top - PAD.bottom);

  const line = points.map((p, i) => `${x(i)},${y(p.e1rm)}`).join(" ");
  const area = `${PAD.left},${H - PAD.bottom} ${line} ${x(points.length - 1)},${H - PAD.bottom}`;

  const maxIndex = values.indexOf(rawMax);
  const lastIndex = points.length - 1;
  const first = points[0];
  const last = points[lastIndex];
  const change = ((last.e1rm - first.e1rm) / first.e1rm) * 100;

  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Progresión del 1RM estimado: de ${Math.round(first.e1rm)} ${unit} el ${first.date} a ${Math.round(last.e1rm)} ${unit} el ${last.date}`}
      >
        {/* Rejilla recesiva: tres líneas y punto, sin marco ni fondo. */}
        {[0, 0.5, 1].map((t) => {
          const value = min + (max - min) * t;
          return (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(value)}
                y2={y(value)}
                className="stroke-border"
                strokeWidth="1"
                strokeDasharray={t === 0 ? undefined : "2 4"}
              />
              <text
                x={W - PAD.right + 6}
                y={y(value) + 3}
                className="fill-muted-foreground font-mono text-[9px]"
              >
                {Math.round(value)}
              </text>
            </g>
          );
        })}

        {/* Relleno tenue bajo la línea: da cuerpo sin competir con ella. */}
        <polygon points={area} className="fill-accent/10" />

        <polyline
          points={line}
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-accent"
        />

        {points.map((p, i) => (
          <g key={p.date}>
            {/* Punto visible pequeño... */}
            <circle
              cx={x(i)}
              cy={y(p.e1rm)}
              r={i === maxIndex || i === lastIndex ? 4 : 2.5}
              className={
                i === maxIndex ? "fill-highlight" : "fill-accent"
              }
            />
            {/* ...y una diana invisible de 8 px para el tooltip, que es lo que
                hace que se pueda apuntar con el dedo. */}
            <circle cx={x(i)} cy={y(p.e1rm)} r="9" fill="transparent">
              <title>{`${p.date} · ${Math.round(p.e1rm)} ${unit}`}</title>
            </circle>
          </g>
        ))}

        {/* Etiquetas directas, solo dos. En tinta de texto, nunca en el color de
            la serie: el color identifica el dato, no la anotación. */}
        <text
          x={x(lastIndex)}
          y={y(last.e1rm) - 10}
          textAnchor="end"
          className="fill-foreground font-mono text-[10px] font-semibold"
        >
          {Math.round(last.e1rm)}
        </text>
        {maxIndex !== lastIndex ? (
          <text
            x={x(maxIndex)}
            y={y(rawMax) - 10}
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[9px]"
          >
            {Math.round(rawMax)}
          </text>
        ) : null}

        <text x={PAD.left} y={H - 6} className="fill-muted-foreground font-mono text-[9px]">
          {first.date.slice(5)}
        </text>
        <text
          x={W - PAD.right}
          y={H - 6}
          textAnchor="end"
          className="fill-muted-foreground font-mono text-[9px]"
        >
          {last.date.slice(5)}
        </text>
      </svg>

      <figcaption className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[0.52rem] uppercase tracking-[0.18em] text-muted-foreground/70">
        <span>1RM estimado por sesión · fórmula de Epley</span>
        <span className={change >= 0 ? "text-success" : "text-warning"}>
          {change >= 0 ? "+" : ""}
          {change.toFixed(1)}% en {points.length} sesiones
        </span>
      </figcaption>
    </figure>
  );
}
