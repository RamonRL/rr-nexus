import { describe, expect, it } from "vitest";
import {
  ACTIVITY,
  classifyClauseChange,
  clauseTargets,
  dailyMoves,
  fantasyEuros,
  formatCountdown,
  type LedgerEvent,
  type ManagerSeed,
  maxBid,
  moneyMoved,
  pointsPerMillion,
  priceDelta,
  priceTrend,
  relativeDayLabel,
  replayLedger,
  sellToBid,
  simulateClause,
  sliceByDays,
  totalEarned,
  totalSpent,
  unlockMoment,
} from "./fantasy";

const MANAGERS: ManagerSeed[] = [
  { teamId: "1", managerName: "Ramon", initialBudget: 100_000_000 },
  { teamId: "2", managerName: "Rival", initialBudget: 100_000_000 },
  { teamId: "3", managerName: "Tercero", initialBudget: 100_000_000 },
];

function ev(partial: Partial<LedgerEvent> & { eventKey: string }): LedgerEvent {
  return {
    at: 1_000,
    activityTypeId: ACTIVITY.COMPRA,
    fromTeamId: null,
    toTeamId: null,
    playerId: "p1",
    amount: null,
    ...partial,
  };
}

/** Atajo para leer la fila de un mánager por su equipo. */
function of(result: ReturnType<typeof replayLedger>, teamId: string) {
  const row = result.managers.find((m) => m.teamId === teamId);
  if (!row) throw new Error(`sin fila para el equipo ${teamId}`);
  return row;
}

describe("replayLedger", () => {
  it("sin eventos deja a todos con su presupuesto intacto", () => {
    const r = replayLedger([], MANAGERS);
    expect(r.managers).toHaveLength(3);
    for (const m of r.managers) {
      expect(m.cash).toBe(100_000_000);
      expect(m.operations).toBe(0);
      expect(m.history).toEqual([]);
    }
  });

  it("una compra al mercado solo resta al comprador", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "a:0",
          activityTypeId: ACTIVITY.COMPRA,
          toTeamId: "1",
          amount: 10_000_000,
        }),
      ],
      MANAGERS,
    );

    expect(of(r, "1").cash).toBe(90_000_000);
    expect(of(r, "1").spent.mercado).toBe(10_000_000);
    expect(of(r, "1").operations).toBe(1);
    // Nadie más se entera: el mercado no es un mánager.
    expect(of(r, "2").cash).toBe(100_000_000);
    expect(of(r, "3").cash).toBe(100_000_000);
  });

  it("una venta al mercado no tiene contraparte que pague", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "b:0",
          activityTypeId: ACTIVITY.VENTA,
          fromTeamId: "2",
          toTeamId: null,
          amount: 7_500_000,
        }),
      ],
      MANAGERS,
    );

    expect(of(r, "2").cash).toBe(107_500_000);
    expect(of(r, "2").earned.mercado).toBe(7_500_000);
    expect(of(r, "1").cash).toBe(100_000_000);
    expect(of(r, "3").cash).toBe(100_000_000);
  });

  it("un clausulazo mueve el dinero en los dos sentidos y en el correcto", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "c:0",
          activityTypeId: ACTIVITY.CLAUSULA,
          // El 2 suelta al jugador y cobra; el 1 se lo lleva y paga.
          fromTeamId: "2",
          toTeamId: "1",
          amount: 30_000_000,
        }),
      ],
      MANAGERS,
    );

    expect(of(r, "1").cash).toBe(70_000_000);
    expect(of(r, "1").spent.clausula).toBe(30_000_000);
    expect(of(r, "2").cash).toBe(130_000_000);
    expect(of(r, "2").earned.clausula).toBe(30_000_000);

    // La liga es un juego de suma cero salvo por los premios.
    const total = r.managers.reduce((s, m) => s + m.cash, 0);
    expect(total).toBe(300_000_000);
  });

  it("el premio por jornada suma pero no cuenta como operación", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "d:0",
          activityTypeId: ACTIVITY.PREMIO,
          fromTeamId: null,
          toTeamId: "3",
          playerId: null,
          amount: 1_200_000,
        }),
      ],
      MANAGERS,
    );

    expect(of(r, "3").cash).toBe(101_200_000);
    expect(of(r, "3").earned.premio).toBe(1_200_000);
    expect(of(r, "3").spent.premio).toBe(0);
    expect(of(r, "3").operations).toBe(0);
  });

  it("los tipos sin dinero se ignoran sin romper nada", () => {
    const r = replayLedger(
      [
        ev({ eventKey: "e:0", activityTypeId: ACTIVITY.BLINDAJE, toTeamId: "1" }),
        ev({ eventKey: "e:1", activityTypeId: ACTIVITY.ALINEACION, toTeamId: "1" }),
        ev({ eventKey: "e:2", activityTypeId: ACTIVITY.ALTA, toTeamId: "1" }),
      ],
      MANAGERS,
    );

    expect(of(r, "1").cash).toBe(100_000_000);
    expect(of(r, "1").operations).toBe(0);
    // Son tipos conocidos: no deben acabar en la lista de desconocidos.
    expect(r.unknownTypes).toEqual([]);
  });

  it("un tipo desconocido no descuadra la caja pero se reporta", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "f:0",
          activityTypeId: 99,
          fromTeamId: "2",
          toTeamId: "1",
          amount: 5_000_000,
        }),
        ev({
          eventKey: "f:1",
          activityTypeId: ACTIVITY.COMPRA,
          toTeamId: "1",
          amount: 1_000_000,
        }),
      ],
      MANAGERS,
    );

    // El evento raro no mueve un euro: preferimos quedarnos cortos a inventar.
    expect(of(r, "1").cash).toBe(99_000_000);
    expect(of(r, "2").cash).toBe(100_000_000);
    expect(r.unknownTypes).toEqual([99]);
  });

  it("un importe nulo o cero no genera movimiento", () => {
    const r = replayLedger(
      [
        ev({ eventKey: "g:0", toTeamId: "1", amount: null }),
        ev({ eventKey: "g:1", toTeamId: "1", amount: 0 }),
      ],
      MANAGERS,
    );

    expect(of(r, "1").cash).toBe(100_000_000);
    expect(of(r, "1").history).toEqual([]);
  });

  it("un equipo que no está en la liga no crea filas fantasma", () => {
    const r = replayLedger(
      [
        ev({
          eventKey: "h:0",
          activityTypeId: ACTIVITY.FICHAJE,
          fromTeamId: "99",
          toTeamId: "1",
          amount: 4_000_000,
        }),
      ],
      MANAGERS,
    );

    expect(r.managers).toHaveLength(3);
    expect(of(r, "1").cash).toBe(96_000_000);
  });

  it("el histórico sigue el orden cronológico aunque lleguen desordenados", () => {
    const r = replayLedger(
      [
        ev({ eventKey: "z:0", at: 300, toTeamId: "1", amount: 3_000_000 }),
        ev({ eventKey: "y:0", at: 100, toTeamId: "1", amount: 1_000_000 }),
        ev({ eventKey: "x:0", at: 200, toTeamId: "1", amount: 2_000_000 }),
      ],
      MANAGERS,
    );

    expect(of(r, "1").history).toEqual([
      { at: 100, balance: 99_000_000 },
      { at: 200, balance: 97_000_000 },
      { at: 300, balance: 94_000_000 },
    ]);
  });

  it("dos eventos del mismo segundo se ordenan de forma estable", () => {
    const build = (keys: string[]) =>
      replayLedger(
        keys.map((k, i) =>
          ev({ eventKey: k, at: 500, toTeamId: "1", amount: (i + 1) * 1_000_000 }),
        ),
        MANAGERS,
      );

    // Mismo conjunto, distinto orden de entrada: mismo resultado.
    const a = build(["m:0", "m:1"]);
    const b = build(["m:1", "m:0"]).managers;
    expect(of(a, "1").cash).toBe(of({ managers: b, unknownTypes: [] }, "1").cash);
  });

  it("el patrimonio suma la plantilla y ordena por él", () => {
    const r = replayLedger([], MANAGERS, { "2": 50_000_000, "1": 10_000_000 });

    expect(of(r, "2").netWorth).toBe(150_000_000);
    expect(of(r, "2").roiPct).toBeCloseTo(50);
    expect(of(r, "3").teamValue).toBe(0);
    // El primero de la lista es el de mayor patrimonio.
    expect(r.managers[0].teamId).toBe("2");
  });
});

describe("agregados de la tabla", () => {
  const r = replayLedger(
    [
      ev({ eventKey: "k:0", activityTypeId: ACTIVITY.COMPRA, toTeamId: "1", amount: 10_000_000 }),
      ev({
        eventKey: "k:1",
        activityTypeId: ACTIVITY.CLAUSULA,
        fromTeamId: "1",
        toTeamId: "2",
        amount: 20_000_000,
      }),
      ev({
        eventKey: "k:2",
        activityTypeId: ACTIVITY.PREMIO,
        toTeamId: "1",
        amount: 500_000,
      }),
    ],
    MANAGERS,
    { "1": 40_000_000 },
  );

  it("suma gastos e ingresos por sus cubos", () => {
    expect(totalSpent(of(r, "1"))).toBe(10_000_000);
    expect(totalEarned(of(r, "1"))).toBe(20_500_000);
  });

  it("la puja máxima añade un quinto de la plantilla a la caja", () => {
    const m = of(r, "1");
    // La plantilla vale 40 M en este escenario: un 20% son 8 M.
    expect(m.teamValue).toBe(40_000_000);
    expect(maxBid(m)).toBe(m.cash + 8_000_000);
    expect(maxBid(m, 0)).toBe(m.cash);
  });

  it("el dinero movido no cuenta los premios", () => {
    // 10 M del 1 comprando + 20 M del 2 clausulando.
    expect(moneyMoved(r.managers)).toBe(30_000_000);
  });
});

describe("classifyClauseChange", () => {
  it("una cláusula congelada no cuesta nada", () => {
    // Caso real: jugador de plantilla inicial con el suelo muy por encima del
    // precio. Su cláusula no se movió en siete días seguidos.
    const c = classifyClauseChange({
      clauseBefore: 15_618_000,
      clauseAfter: 15_618_000,
      priceAfter: 8_669_000,
    });
    expect(c.rise).toBe(0);
    expect(c.manual).toBe(0);
    expect(c.cost).toBe(0);
  });

  it("una cláusula que solo sigue al precio no cuesta nada", () => {
    // Jugador recién comprado: cláusula clavada a su valor, y el valor sube.
    const c = classifyClauseChange({
      clauseBefore: 3_300_000,
      clauseAfter: 3_363_000,
      priceAfter: 3_363_000,
    });
    expect(c.rise).toBe(63_000);
    expect(c.automatic).toBe(63_000);
    expect(c.manual).toBe(0);
    expect(c.cost).toBe(0);
  });

  it("un refuerzo a mano cuesta la mitad de lo que sube", () => {
    // El ejemplo de Ramon: sube 4,5 M ⇒ pagó 2,25 M. Al día siguiente la
    // cláusula sigue asomando sobre el precio, que es lo que lo confirma.
    const c = classifyClauseChange({
      clauseBefore: 15_618_000,
      clauseAfter: 20_118_000,
      priceAfter: 8_669_000,
      next: { clause: 20_118_000, price: 8_800_000 },
    });
    expect(c.rise).toBe(4_500_000);
    expect(c.manual).toBe(4_500_000);
    expect(c.cost).toBe(2_250_000);
    expect(c.confirmed).toBe(true);
  });

  it("no cobra un refuerzo que la foto siguiente desmiente", () => {
    // El caso real de Raphinha el 14 de agosto: la cláusula iba por delante del
    // precio que teníamos guardado, y al día siguiente volvía a estar clavada
    // al precio. No hubo suelo nuevo, había un precio sin capturar.
    const c = classifyClauseChange({
      clauseBefore: 79_483_184,
      clauseAfter: 81_979_595,
      priceAfter: 79_071_373,
      next: { clause: 83_511_000, price: 83_511_000 },
    });
    expect(c.manual).toBe(2_496_411);
    expect(c.confirmed).toBe(false);
    expect(c.cost).toBe(0);
  });

  it("sin foto siguiente el refuerzo espera, no se cobra", () => {
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 14_000_000,
      priceAfter: 9_000_000,
    });
    expect(c.manual).toBe(4_000_000);
    expect(c.confirmed).toBe(false);
    expect(c.cost).toBe(0);
  });

  it("lo que no cobra nada no necesita confirmación", () => {
    const c = classifyClauseChange({
      clauseBefore: 3_300_000,
      clauseAfter: 3_363_000,
      priceAfter: 3_363_000,
    });
    expect(c.confirmed).toBe(true);
    expect(c.cost).toBe(0);
  });

  it("separa la parte automática de la reforzada cuando van juntas", () => {
    // El precio sube a 4 M (la cláusula habría llegado sola ahí) y además la
    // deja en 6 M: solo los 2 M de exceso se cobran.
    const c = classifyClauseChange({
      clauseBefore: 3_000_000,
      clauseAfter: 6_000_000,
      priceAfter: 4_000_000,
      next: { clause: 6_000_000, price: 4_100_000 },
    });
    expect(c.rise).toBe(3_000_000);
    expect(c.automatic).toBe(1_000_000);
    expect(c.manual).toBe(2_000_000);
    expect(c.cost).toBe(1_000_000);
  });

  it("una cláusula que baja no cobra ni abona nada", () => {
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 9_000_000,
      priceAfter: 9_000_000,
    });
    expect(c.rise).toBe(-1_000_000);
    expect(c.manual).toBe(0);
    expect(c.cost).toBe(0);
  });

  it("un exceso por debajo del margen es ruido, no un refuerzo", () => {
    // El desfase real entre el precio cerrado del día y el que el juego servía
    // a la hora de la foto: medio por ciento. Sin margen, cada jugador de la
    // liga aparecía reforzando su cláusula todos los días.
    const c = classifyClauseChange({
      clauseBefore: 79_071_373,
      clauseAfter: 79_483_184,
      priceAfter: 79_071_373,
      tolerance: 79_071_373 * 0.02,
      next: { clause: 83_511_000, price: 83_000_000 },
    });
    expect(c.manual).toBe(0);
    expect(c.cost).toBe(0);
  });

  it("con el precio de la misma lectura no hay margen que valga", () => {
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 10_000_500,
      priceAfter: 10_000_000,
      next: { clause: 10_000_500, price: 10_000_000 },
    });
    expect(c.manual).toBe(500);
    expect(c.cost).toBe(250);
  });

  it("un importe impar se redondea al euro", () => {
    const c = classifyClauseChange({
      clauseBefore: 1_000_000,
      clauseAfter: 1_000_001,
      priceAfter: 0,
      next: { clause: 1_000_001, price: 0 },
    });
    expect(c.manual).toBe(1);
    expect(c.cost).toBe(1);
  });
});

describe("refuerzos en el libro mayor", () => {
  it("el coste del refuerzo se resta de la caja y va a su cubo", () => {
    const r = replayLedger([], MANAGERS, {}, [
      { teamId: "1", at: 100, cost: 2_250_000 },
    ]);
    expect(of(r, "1").cash).toBe(97_750_000);
    expect(of(r, "1").spent.refuerzo).toBe(2_250_000);
    // No es una operación de mercado: no cuenta como tal.
    expect(of(r, "1").operations).toBe(0);
    expect(of(r, "1").history).toEqual([{ at: 100, balance: 97_750_000 }]);
  });

  it("un refuerzo de coste cero no ensucia el histórico", () => {
    const r = replayLedger([], MANAGERS, {}, [{ teamId: "1", at: 100, cost: 0 }]);
    expect(of(r, "1").cash).toBe(100_000_000);
    expect(of(r, "1").history).toEqual([]);
  });

  it("un refuerzo de un equipo desconocido se ignora", () => {
    const r = replayLedger([], MANAGERS, {}, [
      { teamId: "99", at: 100, cost: 5_000_000 },
    ]);
    expect(r.managers).toHaveLength(3);
    expect(of(r, "1").cash).toBe(100_000_000);
  });

  it("el refuerzo cuenta como gasto en el total", () => {
    const r = replayLedger(
      [ev({ eventKey: "a:0", activityTypeId: ACTIVITY.COMPRA, toTeamId: "1", amount: 1_000_000 })],
      MANAGERS,
      {},
      [{ teamId: "1", at: 200, cost: 500_000 }],
    );
    expect(totalSpent(of(r, "1"))).toBe(1_500_000);
    expect(of(r, "1").cash).toBe(98_500_000);
  });
});

describe("sellToBid", () => {
  it("no hay que vender nada si ya alcanza", () => {
    expect(sellToBid(10_000_000, 10_000_000)).toBe(0);
    expect(sellToBid(9_000_000, 10_000_000)).toBe(0);
  });

  it("faltar ocho millones obliga a vender diez", () => {
    // Vender resta de la plantilla lo que suma a la caja, y la puja cuenta un
    // quinto de la plantilla: cada euro vendido aporta 0,80 de poder de puja.
    expect(sellToBid(28_000_000, 20_000_000)).toBe(10_000_000);
  });

  it("redondea al alza: quedarse un euro corto es quedarse corto", () => {
    expect(sellToBid(10_000_001, 10_000_000)).toBe(2);
  });

  it("con otra tasa de liquidación cambia la cuenta", () => {
    // Al 25%, cada euro vendido aporta 0,75.
    expect(sellToBid(28_000_000, 20_000_000, 0.25)).toBe(10_666_667);
    // Sin penalización, vender lo que falta basta.
    expect(sellToBid(28_000_000, 20_000_000, 0)).toBe(8_000_000);
  });

  it("una tasa del cien por cien no tiene solución", () => {
    expect(sellToBid(28_000_000, 20_000_000, 1)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("priceTrend", () => {
  it("subir más que ayer es alcista", () => {
    expect(priceTrend(3_000_000, 2_000_000)).toBe("alcista");
  });

  it("subir menos que ayer es bajista aunque siga subiendo", () => {
    expect(priceTrend(1_000_000, 2_000_000)).toBe("bajista");
  });

  it("bajar menos que ayer es alcista aunque siga bajando", () => {
    expect(priceTrend(-1_000_000, -3_000_000)).toBe("alcista");
  });

  it("bajar más que ayer es bajista", () => {
    expect(priceTrend(-3_000_000, -1_000_000)).toBe("bajista");
  });

  it("moverse igual que ayer no marca dirección", () => {
    expect(priceTrend(0, 0)).toBe("plana");
    expect(priceTrend(500_000, 500_000)).toBe("plana");
  });

  it("pasar de bajar a subir es alcista", () => {
    expect(priceTrend(200_000, -400_000)).toBe("alcista");
  });
});

describe("clauseTargets", () => {
  const NOW = 1_000_000;
  const squad = [
    { playerId: "a", teamId: "2", buyoutClause: 30_000_000, buyoutClauseLockedUntil: NOW + 86_400 },
    { playerId: "b", teamId: "2", buyoutClause: 10_000_000, buyoutClauseLockedUntil: null },
    { playerId: "c", teamId: "3", buyoutClause: 5_000_000, buyoutClauseLockedUntil: NOW - 10 },
    { playerId: "d", teamId: "1", buyoutClause: 90_000_000, buyoutClauseLockedUntil: null },
    { playerId: "e", teamId: "3", buyoutClause: null, buyoutClauseLockedUntil: null },
  ];

  it("excluye la plantilla propia y a quien no tiene cláusula", () => {
    const out = clauseTargets(squad, { nowSec: NOW, excludeTeamId: "1" });
    expect(out.map((t) => t.playerId)).toEqual(["c", "b", "a"]);
  });

  it("una cláusula ya vencida cuenta como abierta", () => {
    const [first] = clauseTargets(squad, { nowSec: NOW, excludeTeamId: "1" });
    expect(first.playerId).toBe("c");
    expect(first.unlocked).toBe(true);
    expect(first.secondsToUnlock).toBe(0);
  });

  it("las bloqueadas van después y con su cuenta atrás", () => {
    const out = clauseTargets(squad, { nowSec: NOW, excludeTeamId: "1" });
    const a = out.find((t) => t.playerId === "a")!;
    expect(a.unlocked).toBe(false);
    expect(a.secondsToUnlock).toBe(86_400);
  });

  it("marca lo que el presupuesto no alcanza", () => {
    const out = clauseTargets(squad, {
      nowSec: NOW,
      excludeTeamId: "1",
      budget: 12_000_000,
    });
    expect(out.find((t) => t.playerId === "b")!.affordable).toBe(true);
    expect(out.find((t) => t.playerId === "a")!.affordable).toBe(false);
  });

  it("sin presupuesto no descarta a nadie", () => {
    const out = clauseTargets(squad, { nowSec: NOW });
    expect(out.every((t) => t.affordable)).toBe(true);
  });
});

describe("precios", () => {
  const series = [
    { date: "2026-08-01", marketValue: 10_000_000 },
    { date: "2026-08-02", marketValue: 11_000_000 },
    { date: "2026-08-03", marketValue: 12_000_000 },
  ];

  it("compara con el día anterior por defecto", () => {
    expect(priceDelta(series)).toEqual({
      abs: 1_000_000,
      pct: (1_000_000 / 11_000_000) * 100,
    });
  });

  it("admite ventanas más largas", () => {
    const d = priceDelta(series, 2);
    expect(d.abs).toBe(2_000_000);
    expect(d.pct).toBeCloseTo(20);
  });

  it("una ventana mayor que la serie se queda en el punto más antiguo", () => {
    expect(priceDelta(series, 99).abs).toBe(2_000_000);
  });

  it("con menos de dos puntos devuelve cero, nunca NaN", () => {
    expect(priceDelta([])).toEqual({ abs: 0, pct: 0 });
    expect(priceDelta([series[0]])).toEqual({ abs: 0, pct: 0 });
  });

  it("ordena la serie aunque llegue desordenada", () => {
    const revuelta = [series[2], series[0], series[1]];
    expect(priceDelta(revuelta).abs).toBe(1_000_000);
  });

  it("la variación diaria va del más reciente al más antiguo", () => {
    const moves = dailyMoves(series);
    expect(moves.map((m) => m.date)).toEqual(["2026-08-03", "2026-08-02"]);
    expect(moves[0].delta).toBe(1_000_000);
    expect(moves[0].marketValue).toBe(12_000_000);
  });

  it("el día más antiguo no aparece: no hay con qué compararlo", () => {
    expect(dailyMoves(series).some((m) => m.date === "2026-08-01")).toBe(false);
    expect(dailyMoves([series[0]])).toEqual([]);
    expect(dailyMoves([])).toEqual([]);
  });

  it("respeta el límite y ordena aunque llegue revuelta", () => {
    expect(dailyMoves(series, 1)).toHaveLength(1);
    expect(dailyMoves([series[2], series[0], series[1]], 1)[0].date).toBe("2026-08-03");
  });

  it("compara contra el día anterior CON DATO, no contra la fecha anterior", () => {
    // Falta el 2 de agosto: el 3 debe restar contra el 1, no contra un hueco.
    const conHueco = [
      { date: "2026-08-01", marketValue: 10_000_000 },
      { date: "2026-08-03", marketValue: 12_000_000 },
    ];
    expect(dailyMoves(conHueco)[0].delta).toBe(2_000_000);
  });

  it("etiqueta los días relativos a hoy", () => {
    const hoy = "2026-08-04";
    expect(relativeDayLabel("2026-08-04", hoy)).toBe("Hoy");
    expect(relativeDayLabel("2026-08-03", hoy)).toBe("Ayer");
    expect(relativeDayLabel("2026-08-02", hoy)).toContain("2");
    // Cruzar el cambio de mes no puede romper el cálculo de "ayer".
    expect(relativeDayLabel("2026-07-31", "2026-08-01")).toBe("Ayer");
  });

  it("puntos por millón", () => {
    expect(pointsPerMillion(60, 20_000_000)).toBe(3);
    expect(pointsPerMillion(25, 5_000_000)).toBe(5);
    expect(pointsPerMillion(10, 0)).toBe(0);
  });
});

describe("sliceByDays", () => {
  const HOY = "2026-08-11";
  const serie = [
    { date: "2026-07-01", value: 1 },
    { date: "2026-08-01", value: 2 },
    { date: "2026-08-09", value: 3 },
    { date: "2026-08-10", value: 4 },
    { date: "2026-08-11", value: 5 },
  ];

  it("sin rango devuelve todo", () => {
    expect(sliceByDays(serie, null, HOY)).toHaveLength(5);
  });

  it("recorta por fecha, no por número de puntos", () => {
    // Una ventana de siete días empieza el 5 de agosto: entran los tres últimos.
    expect(sliceByDays(serie, 7, HOY).map((p) => p.value)).toEqual([3, 4, 5]);
  });

  it("una ventana de N días no puede enseñar N+1 días", () => {
    // El off-by-one que tenía: pedir 7 y ver 8 puntos porque el corte incluía
    // también el octavo día hacia atrás.
    const ocho = Array.from({ length: 8 }, (_, i) => ({
      date: `2026-08-${String(4 + i).padStart(2, "0")}`,
      value: i,
    }));
    expect(sliceByDays(ocho, 7, HOY)).toHaveLength(7);
    expect(sliceByDays(ocho, 8, HOY)).toHaveLength(8);
    expect(sliceByDays(ocho, 3, HOY).map((p) => p.date)).toEqual([
      "2026-08-09",
      "2026-08-10",
      "2026-08-11",
    ]);
  });

  it("un rango más ancho entra más historia", () => {
    expect(sliceByDays(serie, 30, HOY).map((p) => p.value)).toEqual([2, 3, 4, 5]);
  });

  it("varios puntos del mismo día cuentan como un día", () => {
    // Es el caso de la caja: tres operaciones el mismo día.
    const caja = [
      { date: "2026-07-01", value: 100 },
      { date: "2026-08-11", value: 90 },
      { date: "2026-08-11", value: 80 },
      { date: "2026-08-11", value: 70 },
    ];
    expect(sliceByDays(caja, 7, HOY).map((p) => p.value)).toEqual([90, 80, 70]);
  });

  it("si el recorte deja menos de dos puntos devuelve la serie entera", () => {
    // Con un solo punto en rango no hay línea que dibujar; mejor pasarse que
    // enseñar un hueco vacío.
    const dispersa = [
      { date: "2026-01-01", value: 1 },
      { date: "2026-08-11", value: 2 },
    ];
    expect(sliceByDays(dispersa, 7, HOY)).toHaveLength(2);
  });

  it("una serie de menos de dos puntos se devuelve tal cual", () => {
    expect(sliceByDays([{ date: HOY, value: 1 }], 7, HOY)).toHaveLength(1);
    expect(sliceByDays([], 7, HOY)).toHaveLength(0);
  });
});

describe("formato", () => {
  it("los millones llevan siempre dos decimales", () => {
    expect(fantasyEuros(12_300_000)).toBe("12,30 M");
    expect(fantasyEuros(-4_000_000)).toBe("-4,00 M");
    expect(fantasyEuros(100_000_000)).toBe("100,00 M");
    // Dos cifras que con un decimal se veían iguales ahora se distinguen.
    expect(fantasyEuros(15_618_000)).toBe("15,62 M");
    expect(fantasyEuros(15_649_000)).toBe("15,65 M");
  });

  it("los miles y las unidades se quedan sin decimales", () => {
    expect(fantasyEuros(250_000)).toBe("250 k");
    expect(fantasyEuros(-123_400)).toBe("-123 k");
    // Justo por debajo del millón se queda en miles y redondea a "1000 k".
    // Es una ventana de quinientos euros y se prefiere así a meter una rama
    // que decida el umbral después de redondear.
    expect(fantasyEuros(999_999)).toBe("1000 k");
    expect(fantasyEuros(750)).toBe("750");
    expect(fantasyEuros(0)).toBe("0");
  });

  it("la cuenta atrás usa la unidad que toca", () => {
    expect(formatCountdown(0)).toBe("abierta");
    expect(formatCountdown(-5)).toBe("abierta");
    expect(formatCountdown(90)).toBe("1 min");
    expect(formatCountdown(7_200)).toBe("2 h");
    expect(formatCountdown(172_800)).toBe("2 d");
  });

  it("añade la segunda unidad cuando la hay", () => {
    // 13 días y 4 horas: sin las horas, medio centenar de cláusulas del mismo
    // día salían todas iguales y no se sabía cuál se abre antes.
    expect(formatCountdown(13 * 86_400 + 4 * 3_600)).toBe("13 d 4 h");
    expect(formatCountdown(2 * 3_600 + 35 * 60)).toBe("2 h 35 min");
  });

  it("calla la unidad menor cuando es cero", () => {
    expect(formatCountdown(3 * 86_400)).toBe("3 d");
    expect(formatCountdown(5 * 3_600)).toBe("5 h");
  });

  it("los minutos sueltos no se redondean a cero", () => {
    // Un "0 min" se leería como "ya abierta", que es lo contrario.
    expect(formatCountdown(30)).toBe("1 min");
    expect(formatCountdown(59)).toBe("1 min");
  });
});

describe("unlockMoment", () => {
  // Verano en Madrid: UTC+2.
  const ahora = Math.floor(new Date("2026-08-17T10:00:00Z").getTime() / 1000);

  it("una cláusula ya vencida está abierta", () => {
    expect(unlockMoment(ahora - 1, ahora)).toBe("abierta");
    expect(unlockMoment(null, ahora)).toBe("abierta");
  });

  it("nombra hoy con su hora local, segundos incluidos", () => {
    // Los segundos no son adorno: el juego fija la ventana en el instante de la
    // adquisición, así que cada tanda de jugadores abre en un segundo distinto.
    const at = Math.floor(new Date("2026-08-17T16:30:02Z").getTime() / 1000);
    expect(unlockMoment(at, ahora)).toBe("hoy 18:30:02");
  });

  it("nombra mañana", () => {
    const at = Math.floor(new Date("2026-08-18T16:35:49Z").getTime() / 1000);
    expect(unlockMoment(at, ahora)).toBe("mañana 18:35:49");
  });

  it("más allá de mañana fecha el día", () => {
    const at = Math.floor(new Date("2026-08-20T16:30:02Z").getTime() / 1000);
    // El formato corto de es-ES abrevia el día de la semana y el mes.
    expect(unlockMoment(at, ahora)).toBe("jue, 20 ago · 18:30:02");
  });

  it("la medianoche local de mañana no se cuenta como hoy", () => {
    // 22:10 UTC del 17 son las 00:10 del 18 en Madrid: el error clásico.
    const at = Math.floor(new Date("2026-08-17T22:10:07Z").getTime() / 1000);
    expect(unlockMoment(at, ahora)).toBe("mañana 00:10:07");
  });

  it("en invierno cambia el desplazamiento y la etiqueta no", () => {
    const enero = Math.floor(new Date("2026-01-17T10:00:00Z").getTime() / 1000);
    const at = Math.floor(new Date("2026-01-17T17:30:41Z").getTime() / 1000);
    expect(unlockMoment(at, enero)).toBe("hoy 18:30:41");
  });
});

describe("classifyClauseChange · precio de la misma lectura", () => {
  it("cobra en el momento, sin esperar a la foto de mañana", () => {
    // Es lo que permite que el saldo esté al día al abrir la app: con el precio
    // leído junto a la cláusula, la diferencia no puede venir de un dato rancio.
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 14_000_000,
      priceAfter: 9_000_000,
      exactPrice: true,
    });
    expect(c.manual).toBe(4_000_000);
    expect(c.confirmed).toBe(true);
    expect(c.cost).toBe(2_000_000);
  });
});

describe("classifyClauseChange · refuerzo que se lleva un clausulazo", () => {
  // El caso de Ramon: la foto decía 10 M y esa tarde se lo llevaron por 15 M.
  // El importe pagado es la cláusula real en el momento del robo.
  const price = 10_200_000;

  it("cobra al dueño anterior lo que subió antes de perderlo", () => {
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 15_000_000,
      priceAfter: price,
      exactPrice: true,
      tolerance: price * 0.02,
    });
    expect(c.manual).toBe(4_800_000);
    expect(c.cost).toBe(2_400_000);
  });

  it("no cobra nada si la cláusula solo había seguido al precio", () => {
    // Mismo robo por 15 M, pero el jugador se había puesto a valer 15 M: la
    // cláusula llegó ahí sola y su dueño no pagó un euro.
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 15_000_000,
      priceAfter: 15_000_000,
      exactPrice: true,
      tolerance: 15_000_000 * 0.02,
    });
    expect(c.manual).toBe(0);
    expect(c.cost).toBe(0);
  });

  it("el margen se traga el ruido de comparar contra el precio del día", () => {
    const c = classifyClauseChange({
      clauseBefore: 10_000_000,
      clauseAfter: 10_150_000,
      priceAfter: 10_000_000,
      exactPrice: true,
      tolerance: 10_000_000 * 0.02,
    });
    expect(c.cost).toBe(0);
  });
});

describe("simulateClause", () => {
  const base = { cash: 20_000_000, squadValue: 300_000_000, playerValue: 30_000_000 };

  it("resta la cláusula de la caja y suma el jugador a la plantilla", () => {
    const s = simulateClause({ ...base, clause: 35_000_000 });
    expect(s.cashAfter).toBe(-15_000_000);
    expect(s.squadValueAfter).toBe(330_000_000);
  });

  it("la puja máxima no baja lo mismo que la caja", () => {
    // 20 + 20% de 300 = 80 antes. Después: (20−35) + 20% de 330 = 51.
    const s = simulateClause({ ...base, clause: 35_000_000 });
    expect(s.maxBidBefore).toBe(80_000_000);
    expect(s.maxBidAfter).toBe(51_000_000);
  });

  it("dice que llega cuando la puja máxima cubre la cláusula", () => {
    const s = simulateClause({ ...base, clause: 70_000_000 });
    expect(s.affordable).toBe(true);
    expect(s.mustSell).toBe(0);
  });

  it("y cuánto vender cuando no llega", () => {
    // Faltan 20 M de puja y vender solo aporta el 80% de lo vendido.
    const s = simulateClause({ ...base, clause: 100_000_000 });
    expect(s.affordable).toBe(false);
    expect(s.mustSell).toBe(25_000_000);
  });
});
