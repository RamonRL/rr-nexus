/**
 * Valoración de la cartera de inversión de rr-finance.
 *
 * Ojo, esto **no** sale de su endpoint `/investments/summary`. Ese endpoint lee
 * una tabla `Investment` que está incompleta y con los precios sin refrescar
 * (`current_price == purchase_price`, así que da 0 % de rentabilidad siempre):
 * en julio de 2026 tenía 2 de los 5 activos reales y devolvía 6.000 € cuando la
 * cartera valía 14.979,34 €.
 *
 * La fuente de verdad es la que usa su propio frontend: dos claves del
 * key-value store del backend, `rr-finance-dca-contributions` (las aportaciones
 * mensuales) y `rr-finance-evolution-data` (participaciones y precios, con
 * posibles ajustes manuales). Esta función replica el cálculo de
 * `HomePage.jsx` / `EvolutionPage.jsx` para que nexus muestre exactamente la
 * misma cifra que la app: si divergen, uno de los dos miente.
 *
 * Todo lo de aquí es puro y está testeado en `portfolio.test.ts`. Es lógica
 * financiera prestada de otra app: si algún día cambia allí, aquí se rompe en
 * silencio, y los tests son lo que hace que el fallo sea visible.
 */

/** Las aportaciones anteriores a este mes no cuentan. Constante en rr-finance. */
export const PORTFOLIO_START_MONTH = "2026-02";

/** Una aportación mensual a un activo. `month` es `YYYY-MM`. */
export type DcaContribution = {
  assetName: string;
  month: string;
  amount: number;
  participations?: number | null;
  ticker?: string | null;
  type?: string | null;
  broker?: string | null;
};

/** Entrada de `rr-finance-evolution-data`, con clave `${assetName}___${month}`. */
export type EvolutionEntry = {
  participations?: number | null;
  price?: number | null;
  priceIsManual?: boolean;
  priceSource?: string | null;
};

export type EvolutionData = Record<string, EvolutionEntry>;

export type PortfolioAsset = {
  name: string;
  type: string | null;
  /** Participaciones acumuladas. */
  units: number;
  /** Último precio conocido, o null si no hay ninguno. */
  latestPrice: number | null;
  contributed: number;
  marketValue: number;
  pnl: number;
  /** null cuando no se ha aportado nada: dividir por cero no es 0 %. */
  pnlPct: number | null;
};

export type Portfolio = {
  /** Ordenados por valor de mercado descendente. */
  assets: PortfolioAsset[];
  marketValue: number;
  contributed: number;
  pnl: number;
  returnPct: number | null;
  /** Meses con aportaciones, ascendente. */
  months: string[];
};

export const EMPTY_PORTFOLIO: Portfolio = {
  assets: [],
  marketValue: 0,
  contributed: 0,
  pnl: 0,
  returnPct: null,
  months: [],
};

type AssetAccumulator = {
  type: string | null;
  /** mes → euros aportados */
  amountByMonth: Map<string, number>;
  /** mes → participaciones compradas */
  unitsByMonth: Map<string, number>;
};

export function computePortfolio(
  contributions: DcaContribution[],
  evData: EvolutionData,
  startMonth: string = PORTFOLIO_START_MONTH,
): Portfolio {
  // La comparación de meses es lexicográfica y funciona porque el formato es
  // `YYYY-MM` con mes de dos dígitos.
  const relevant = contributions.filter((c) => c.month >= startMonth);
  if (relevant.length === 0) return EMPTY_PORTFOLIO;

  const byAsset = new Map<string, AssetAccumulator>();
  for (const c of relevant) {
    let asset = byAsset.get(c.assetName);
    if (!asset) {
      asset = { type: null, amountByMonth: new Map(), unitsByMonth: new Map() };
      byAsset.set(c.assetName, asset);
    }
    // El tipo lo fija la última aportación leída, igual que en el original.
    asset.type = c.type ?? asset.type;
    asset.amountByMonth.set(
      c.month,
      (asset.amountByMonth.get(c.month) ?? 0) + c.amount,
    );
    asset.unitsByMonth.set(
      c.month,
      (asset.unitsByMonth.get(c.month) ?? 0) + (c.participations ?? 0),
    );
  }

  const months = [...new Set(relevant.map((c) => c.month))].sort();

  /**
   * Precio de un activo en un mes, con la misma precedencia que rr-finance:
   *
   *   1. un precio marcado como manual (salvo que venga de un "refresh", que ya
   *      no es manual de verdad),
   *   2. el precio implícito de la aportación de ese mes: euros / participaciones
   *      — es el dato más fiable porque sale de una compra que ocurrió,
   *   3. el precio suelto que haya en evolution-data,
   *   4. nada.
   */
  const priceAt = (name: string, month: string): number | null => {
    const ev = evData[`${name}___${month}`];
    if (ev?.priceIsManual && ev.priceSource !== "refresh" && ev.price != null) {
      return ev.price;
    }
    const asset = byAsset.get(name);
    const units = asset?.unitsByMonth.get(month) ?? 0;
    const amount = asset?.amountByMonth.get(month);
    if (units > 0 && amount != null) return amount / units;
    if (ev?.price != null) return ev.price;
    return null;
  };

  const assets: PortfolioAsset[] = [];
  for (const [name, asset] of byAsset) {
    let units = 0;
    let contributed = 0;
    let lastKnownPrice: number | null = null;

    // Se recorren todos los meses del conjunto, no solo los de este activo: así
    // un activo sin aportación en el último mes conserva el precio más reciente
    // que se le conozca.
    for (const month of months) {
      units += asset.unitsByMonth.get(month) ?? 0;
      contributed += asset.amountByMonth.get(month) ?? 0;
      const price = priceAt(name, month);
      if (price != null) lastKnownPrice = price;
    }

    // Un precio "actual" puesto a mano manda sobre el histórico.
    const override = evData[`${name}___current`]?.price;
    const latestPrice = override != null ? override : lastKnownPrice;

    // Valoración a mercado: todas las participaciones al último precio conocido.
    const marketValue = units * (latestPrice ?? 0);
    const pnl = marketValue - contributed;

    assets.push({
      name,
      type: asset.type,
      units,
      latestPrice,
      contributed,
      marketValue,
      pnl,
      pnlPct: contributed > 0 ? (pnl / contributed) * 100 : null,
    });
  }

  assets.sort((a, b) => b.marketValue - a.marketValue);

  const marketValue = assets.reduce((sum, a) => sum + a.marketValue, 0);
  const contributed = assets.reduce((sum, a) => sum + a.contributed, 0);
  const pnl = marketValue - contributed;

  return {
    assets,
    marketValue,
    contributed,
    pnl,
    returnPct: contributed > 0 ? (pnl / contributed) * 100 : null,
    months,
  };
}
