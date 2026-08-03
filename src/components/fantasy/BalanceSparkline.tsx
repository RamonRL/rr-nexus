import type { BalancePoint } from "@/lib/fantasy";

/**
 * La evolución de la caja de un mánager, del tamaño de una celda.
 *
 * Una sola serie, así que no lleva leyenda ni ejes: la columna la nombra. Es
 * deliberadamente una silueta y no una gráfica con escala — sirve para ver de un
 * vistazo quién ha gastado a saco y quién no se ha movido, y para eso la forma
 * basta. La cifra exacta está en la columna de al lado.
 */
export function BalanceSparkline({
  history,
  initialBudget,
  width = 96,
  height = 26,
}: {
  history: BalancePoint[];
  initialBudget: number;
  width?: number;
  height?: number;
}) {
  // Se arranca en el presupuesto inicial: sin ese punto, un mánager con un solo
  // movimiento saldría como una línea plana en vez de como una caída.
  const values = [initialBudget, ...history.map((h) => h.balance)];

  if (values.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Sin movimientos todavía"
        className="overflow-visible"
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          className="stroke-border"
          strokeWidth={2}
          strokeDasharray="2 3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  // Un rango cero dividiría entre cero; se pinta a media altura.
  const span = max - min || 1;

  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((v - min) / span) * height;
    return [x, y] as const;
  });

  const d = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const ended = values[values.length - 1];
  const up = ended >= initialBudget;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Evolución de la caja: ${up ? "por encima" : "por debajo"} del presupuesto inicial`}
      className="overflow-visible"
    >
      <path
        d={d}
        fill="none"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={up ? "stroke-success" : "stroke-danger"}
      />
      {/* El punto final ancla la lectura: dónde ha acabado. */}
      <circle
        cx={last[0]}
        cy={last[1]}
        r={2.5}
        className={up ? "fill-success" : "fill-danger"}
      />
    </svg>
  );
}
