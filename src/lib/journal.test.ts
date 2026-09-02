import { describe, expect, it } from "vitest";
import {
  decisionScore,
  decisionState,
  type JournalLike,
  matches,
  PROMPTS,
  promptOfDay,
  resurfaced,
} from "./journal";

const HOY = "2026-08-18";

function entry(partial: Partial<JournalLike> & { id: number; date: string }): JournalLike {
  return {
    kind: "nota",
    title: "Una entrada",
    body: null,
    reviewAt: null,
    verdict: null,
    ...partial,
  } as JournalLike;
}

describe("resurfaced", () => {
  it("encuentra el aniversario exacto", () => {
    const r = resurfaced([entry({ id: 1, date: "2026-07-19" })], HOY);
    expect(r).toHaveLength(1);
    expect(r[0].label).toBe("Hace un mes");
    expect(r[0].daysOff).toBe(0);
  });

  it("tolera hasta tres días de diferencia", () => {
    // Nadie escribe justo el día del aniversario; un hueco vacío por un día de
    // margen enseña a ignorar la sección.
    expect(resurfaced([entry({ id: 1, date: "2026-07-22" })], HOY)).toHaveLength(1);
    expect(resurfaced([entry({ id: 1, date: "2026-07-16" })], HOY)).toHaveLength(1);
  });

  it("y no cuatro", () => {
    expect(resurfaced([entry({ id: 1, date: "2026-07-23" })], HOY)).toEqual([]);
    expect(resurfaced([entry({ id: 1, date: "2026-07-15" })], HOY)).toEqual([]);
  });

  it("entre varias gana la más cercana al aniversario", () => {
    const r = resurfaced(
      [
        entry({ id: 1, date: "2026-07-21", title: "lejos" }),
        entry({ id: 2, date: "2026-07-19", title: "justo" }),
      ],
      HOY,
    );
    expect(r[0].entry.title).toBe("justo");
  });

  it("a igualdad de distancia, la más reciente", () => {
    const r = resurfaced(
      [
        entry({ id: 1, date: "2026-07-18", title: "antes" }),
        entry({ id: 2, date: "2026-07-20", title: "despues" }),
      ],
      HOY,
    );
    expect(r[0].entry.title).toBe("despues");
  });

  it("devuelve el mes y el año por separado", () => {
    const r = resurfaced(
      [entry({ id: 1, date: "2026-07-19" }), entry({ id: 2, date: "2025-08-19" })],
      HOY,
    );
    expect(r.map((x) => x.label)).toEqual(["Hace un mes", "Hace un año"]);
  });

  it("sin nada en la ventana no inventa nada", () => {
    expect(resurfaced([entry({ id: 1, date: "2026-08-17" })], HOY)).toEqual([]);
  });
});

describe("decisionState", () => {
  const ahora = 1_000_000;
  const finDeHoy = 1_050_000;

  it("una decisión con veredicto está cerrada", () => {
    expect(
      decisionState({ kind: "decision", reviewAt: 1, verdict: "acertada" }, ahora, finDeHoy),
    ).toBe("cerrada");
  });

  it("una revisión pasada está vencida", () => {
    expect(
      decisionState({ kind: "decision", reviewAt: ahora - 1, verdict: null }, ahora, finDeHoy),
    ).toBe("vencida");
  });

  it("una revisión de hoy avisa hoy", () => {
    expect(
      decisionState({ kind: "decision", reviewAt: finDeHoy - 1, verdict: null }, ahora, finDeHoy),
    ).toBe("vence-hoy");
  });

  it("una revisión futura sigue abierta", () => {
    expect(
      decisionState({ kind: "decision", reviewAt: finDeHoy + 1, verdict: null }, ahora, finDeHoy),
    ).toBe("abierta");
  });

  it("una decisión sin fecha de revisión no entra en la cola", () => {
    expect(
      decisionState({ kind: "decision", reviewAt: null, verdict: null }, ahora, finDeHoy),
    ).toBe("abierta");
  });

  it("una nota nunca se revisa, aunque traiga fecha", () => {
    expect(
      decisionState({ kind: "nota", reviewAt: ahora - 1, verdict: null }, ahora, finDeHoy),
    ).toBe("abierta");
  });
});

describe("decisionScore", () => {
  const ahora = 1_000_000;
  const finDeHoy = 1_050_000;

  const decisiones: JournalLike[] = [
    entry({ id: 1, date: "2026-01-01", kind: "decision", verdict: "acertada" }),
    entry({ id: 2, date: "2026-01-01", kind: "decision", verdict: "fallida" }),
    entry({ id: 3, date: "2026-01-01", kind: "decision", verdict: "acertada" }),
    entry({ id: 4, date: "2026-01-01", kind: "decision", verdict: "sin-datos" }),
    entry({ id: 5, date: "2026-01-01", kind: "decision", reviewAt: ahora - 1 }),
    entry({ id: 6, date: "2026-01-01", kind: "decision", reviewAt: finDeHoy + 999 }),
    entry({ id: 7, date: "2026-01-01", kind: "nota" }),
  ];

  const cerradas = new Map([
    [1, "2026-01-11"],
    [2, "2026-01-21"],
    [3, "2026-01-01"],
    [4, "2026-01-01"],
  ]);

  it("cuenta cerradas, aciertos y pendientes", () => {
    const s = decisionScore(decisiones, cerradas, ahora, finDeHoy);
    expect(s.closed).toBe(4);
    expect(s.right).toBe(2);
    expect(s.pending).toBe(1);
    expect(s.overdue).toBe(1);
  });

  it("«sin datos» no cuenta en el acierto", () => {
    // Dos de tres juzgadas, no dos de cuatro: admitir que no se sabe no puede
    // penalizar como un fallo.
    expect(decisionScore(decisiones, cerradas, ahora, finDeHoy).accuracyPct).toBe(67);
  });

  it("promedia los días hasta el cierre", () => {
    expect(decisionScore(decisiones, cerradas, ahora, finDeHoy).avgDaysToClose).toBe(8);
  });

  it("sin decisiones no divide por cero", () => {
    const s = decisionScore([], new Map(), ahora, finDeHoy);
    expect(s).toMatchObject({ closed: 0, accuracyPct: 0, avgDaysToClose: 0 });
  });
});

describe("matches", () => {
  const e = { title: "La decisión de mover el módulo", body: "Iñigo lo pidió así" };

  it("encuentra sin acentos lo escrito con acentos", () => {
    expect(matches(e, "decision")).toBe(true);
    expect(matches(e, "modulo")).toBe(true);
    expect(matches(e, "inigo")).toBe(true);
  });

  it("ignora mayúsculas y busca también en el cuerpo", () => {
    expect(matches(e, "PIDIÓ")).toBe(true);
  });

  it("una búsqueda vacía no filtra nada", () => {
    expect(matches(e, "   ")).toBe(true);
  });

  it("y lo que no está, no está", () => {
    expect(matches(e, "gimnasio")).toBe(false);
  });

  it("una entrada sin cuerpo no rompe", () => {
    expect(matches({ title: "Solo título", body: null }, "titulo")).toBe(true);
  });
});

describe("promptOfDay", () => {
  it("es estable para una misma fecha", () => {
    expect(promptOfDay("2026-08-18")).toBe(promptOfDay("2026-08-18"));
  });

  it("cambia de un día a otro", () => {
    expect(promptOfDay("2026-08-18")).not.toBe(promptOfDay("2026-08-19"));
  });

  it("siempre devuelve una de las preguntas", () => {
    for (const date of ["2026-01-01", "2026-12-31", "2024-02-29"]) {
      expect(PROMPTS).toContain(promptOfDay(date));
    }
  });
});
