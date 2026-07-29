import { describe, expect, it } from "vitest";
import {
  computePortfolio,
  type DcaContribution,
  EMPTY_PORTFOLIO,
  type EvolutionData,
} from "./portfolio";

/** Aportación mínima, para no repetir campos opcionales en cada caso. */
function c(
  assetName: string,
  month: string,
  amount: number,
  participations: number,
  type = "Indexed Fund",
): DcaContribution {
  return { assetName, month, amount, participations, type };
}

describe("computePortfolio", () => {
  it("sin aportaciones devuelve la cartera vacía", () => {
    expect(computePortfolio([], {})).toEqual(EMPTY_PORTFOLIO);
  });

  it("un activo y un mes: el precio se deduce de la propia compra", () => {
    // 1.000 € por 100 participaciones -> 10 €/participación.
    const p = computePortfolio([c("Fondo", "2026-02", 1000, 100)], {});
    expect(p.assets).toHaveLength(1);
    expect(p.assets[0].units).toBe(100);
    expect(p.assets[0].latestPrice).toBe(10);
    expect(p.marketValue).toBe(1000);
    expect(p.contributed).toBe(1000);
    expect(p.pnl).toBe(0);
    expect(p.returnPct).toBe(0);
  });

  it("valora TODAS las participaciones al precio del último mes", () => {
    // Ésta es la semántica que importa: es una valoración a mercado, no la suma
    // de lo que costó cada compra.
    const p = computePortfolio(
      [
        c("Fondo", "2026-02", 1000, 100), // a 10 €
        c("Fondo", "2026-03", 1200, 100), // a 12 €
      ],
      {},
    );
    expect(p.assets[0].units).toBe(200);
    expect(p.assets[0].latestPrice).toBe(12);
    expect(p.marketValue).toBe(2400); // 200 x 12, no 1000 + 1200
    expect(p.contributed).toBe(2200);
    expect(p.pnl).toBeCloseTo(200, 10);
    expect(p.returnPct).toBeCloseTo((200 / 2200) * 100, 10);
  });

  it("agrega varias aportaciones del mismo activo y mes", () => {
    const p = computePortfolio(
      [c("Fondo", "2026-02", 600, 60), c("Fondo", "2026-02", 400, 40)],
      {},
    );
    expect(p.assets[0].units).toBe(100);
    expect(p.assets[0].latestPrice).toBe(10); // 1000 / 100
    expect(p.marketValue).toBe(1000);
  });

  it("excluye lo aportado antes del mes de arranque", () => {
    const p = computePortfolio(
      [c("Fondo", "2026-01", 5000, 500), c("Fondo", "2026-02", 1000, 100)],
      {},
      "2026-02",
    );
    expect(p.assets[0].units).toBe(100);
    expect(p.contributed).toBe(1000);
    expect(p.months).toEqual(["2026-02"]);
  });

  it("un precio manual manda sobre el implícito de la compra", () => {
    const ev: EvolutionData = {
      "Fondo___2026-02": { price: 15, priceIsManual: true },
    };
    const p = computePortfolio([c("Fondo", "2026-02", 1000, 100)], ev);
    expect(p.assets[0].latestPrice).toBe(15);
    expect(p.marketValue).toBe(1500);
  });

  it("un precio manual que viene de un refresh NO manda", () => {
    // priceIsManual queda a true tras un refresh automático, pero entonces ya no
    // es un ajuste del usuario y el implícito de la compra es mejor dato.
    const ev: EvolutionData = {
      "Fondo___2026-02": { price: 15, priceIsManual: true, priceSource: "refresh" },
    };
    const p = computePortfolio([c("Fondo", "2026-02", 1000, 100)], ev);
    expect(p.assets[0].latestPrice).toBe(10);
    expect(p.marketValue).toBe(1000);
  });

  it("el precio 'current' manda sobre todo el histórico", () => {
    const ev: EvolutionData = { "Fondo___current": { price: 20 } };
    const p = computePortfolio(
      [c("Fondo", "2026-02", 1000, 100), c("Fondo", "2026-03", 1200, 100)],
      ev,
    );
    expect(p.assets[0].latestPrice).toBe(20);
    expect(p.marketValue).toBe(4000); // 200 x 20
  });

  it("usa un precio suelto de evolution-data si la compra no lo implica", () => {
    // Aportación sin participaciones: no hay precio implícito posible.
    const ev: EvolutionData = { "Oro___2026-02": { price: 74.62 } };
    const p = computePortfolio(
      [{ assetName: "Oro", month: "2026-02", amount: 1376.36, participations: 0, type: "Gold" }],
      ev,
    );
    expect(p.assets[0].latestPrice).toBe(74.62);
    expect(p.assets[0].units).toBe(0);
    expect(p.marketValue).toBe(0);
    expect(p.contributed).toBeCloseTo(1376.36, 10);
  });

  it("un activo sin ningún precio vale 0 pero conserva lo aportado", () => {
    const p = computePortfolio(
      [{ assetName: "Misterio", month: "2026-02", amount: 500, participations: 0 }],
      {},
    );
    expect(p.assets[0].latestPrice).toBeNull();
    expect(p.marketValue).toBe(0);
    expect(p.contributed).toBe(500);
    expect(p.pnl).toBe(-500);
  });

  it("un activo sin compra en el último mes conserva su precio conocido", () => {
    const p = computePortfolio(
      [
        c("Quieto", "2026-02", 1000, 100), // 10 €, y no vuelve a aportarse
        c("Activo", "2026-03", 1200, 100),
      ],
      {},
    );
    const quieto = p.assets.find((a) => a.name === "Quieto")!;
    expect(quieto.latestPrice).toBe(10);
    expect(quieto.marketValue).toBe(1000);
  });

  it("ordena los activos por valor de mercado descendente", () => {
    const p = computePortfolio(
      [
        c("Pequeño", "2026-02", 100, 10),
        c("Grande", "2026-02", 5000, 500),
        c("Medio", "2026-02", 1000, 100),
      ],
      {},
    );
    expect(p.assets.map((a) => a.name)).toEqual(["Grande", "Medio", "Pequeño"]);
  });

  it("sin nada aportado la rentabilidad es null, no 0 %", () => {
    const p = computePortfolio(
      [{ assetName: "Regalo", month: "2026-02", amount: 0, participations: 10 }],
      { "Regalo___2026-02": { price: 5 } },
    );
    expect(p.contributed).toBe(0);
    expect(p.returnPct).toBeNull();
    expect(p.assets[0].pnlPct).toBeNull();
  });

  /**
   * Caso de integración con la forma real de los datos: cuatro activos, tres
   * meses, precios `___current` en unos y precio heredado del histórico en
   * otros, y una posición en pérdidas. Las cifras son sintéticas y redondas a
   * propósito, para que los totales esperados se puedan comprobar a mano y para
   * no meter el patrimonio real de nadie en un fichero versionado.
   *
   * El algoritmo se contrastó contra los datos reales de rr-finance el 29 de
   * julio de 2026: daba 14.979,34 € de valor de mercado y 13.476,36 € aportados,
   * exactamente las cifras que muestra su HomePage. Si esa comprobación se
   * repite algún día y ya no cuadra, lo que ha cambiado es el algoritmo de allí.
   */
  it("caso de integración con varios activos, meses y overrides", () => {
    const contributions: DcaContribution[] = [
      // Global: 500 a 10 € y 50 a 12 €; se valora todo a 12,50 (override).
      c("Fondo global", "2026-02", 5000, 500),
      c("Fondo global", "2026-03", 600, 50),
      // Emergentes: solo compra en febrero; hereda su precio implícito de 10 €.
      c("Fondo emergentes", "2026-02", 1000, 100),
      // Cripto: compra en marzo, con override al alza.
      { assetName: "Cripto", month: "2026-03", amount: 500, participations: 0.01, type: "Crypto" },
      // Oro: comprado a 80 €, ahora a 75 €. Una posición en pérdidas.
      { assetName: "Oro", month: "2026-02", amount: 800, participations: 10, type: "Gold" },
    ];
    const ev: EvolutionData = {
      "Fondo global___current": { price: 12.5 },
      "Cripto___current": { price: 60000 },
      "Oro___current": { price: 75 },
    };

    const p = computePortfolio(contributions, ev);

    const byName = new Map(p.assets.map((a) => [a.name, a]));
    expect(byName.get("Fondo global")!.units).toBe(550);
    expect(byName.get("Fondo global")!.marketValue).toBeCloseTo(6875, 10); // 550 x 12,50
    expect(byName.get("Fondo emergentes")!.latestPrice).toBe(10);
    expect(byName.get("Fondo emergentes")!.marketValue).toBeCloseTo(1000, 10);
    expect(byName.get("Cripto")!.marketValue).toBeCloseTo(600, 10); // 0,01 x 60.000
    expect(byName.get("Oro")!.marketValue).toBeCloseTo(750, 10); // 10 x 75
    expect(byName.get("Oro")!.pnl).toBeCloseTo(-50, 10);

    // Ordenados por valor: global, emergentes, oro, cripto.
    expect(p.assets.map((a) => a.name)).toEqual([
      "Fondo global",
      "Fondo emergentes",
      "Oro",
      "Cripto",
    ]);

    expect(p.marketValue).toBeCloseTo(9225, 10); // 6875 + 1000 + 750 + 600
    expect(p.contributed).toBeCloseTo(7900, 10); // 5600 + 1000 + 800 + 500
    expect(p.pnl).toBeCloseTo(1325, 10);
    expect(p.returnPct).toBeCloseTo((1325 / 7900) * 100, 10);
    expect(p.months).toEqual(["2026-02", "2026-03"]);
  });
});
