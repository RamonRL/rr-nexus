import { describe, expect, it } from "vitest";
import {
  addDays,
  computeStreak,
  daysBetween,
  deriveGoalProgress,
  lastNDays,
  longestStreak,
  trend,
  weekDates,
  weeklyAdherence,
  weekStart,
} from "./metrics";

describe("aritmética de fechas", () => {
  it("suma y resta días cruzando meses y años", () => {
    expect(addDays("2026-07-29", 1)).toBe("2026-07-30");
    expect(addDays("2026-07-31", 1)).toBe("2026-08-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("cruza el 29 de febrero de un año bisiesto", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    // 2026 no es bisiesto.
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("cuenta la diferencia en días con signo", () => {
    expect(daysBetween("2026-07-30", "2026-07-29")).toBe(1);
    expect(daysBetween("2026-07-29", "2026-07-30")).toBe(-1);
    expect(daysBetween("2026-07-29", "2026-07-29")).toBe(0);
    expect(daysBetween("2026-08-01", "2026-07-29")).toBe(3);
  });

  it("no se descuadra en un cambio de hora (se opera en UTC)", () => {
    // Último domingo de marzo de 2026: en España se adelanta el reloj.
    expect(daysBetween("2026-03-30", "2026-03-29")).toBe(1);
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    // Último domingo de octubre: se atrasa.
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
  });

  it("lastNDays devuelve n fechas terminando en la dada, de vieja a nueva", () => {
    expect(lastNDays("2026-07-29", 3)).toEqual([
      "2026-07-27",
      "2026-07-28",
      "2026-07-29",
    ]);
    expect(lastNDays("2026-07-29", 1)).toEqual(["2026-07-29"]);
  });
});

describe("semanas ISO", () => {
  // 2026-07-29 es miércoles; su lunes es el 27.
  it("el lunes de una semana es él mismo", () => {
    expect(weekStart("2026-07-27")).toBe("2026-07-27");
  });

  it("un día intermedio retrocede a su lunes", () => {
    expect(weekStart("2026-07-29")).toBe("2026-07-27");
  });

  it("el domingo pertenece a la semana que empieza el lunes anterior", () => {
    // Éste es el caso que rompe la implementación naíf con getUTCDay() === 0.
    expect(weekStart("2026-08-02")).toBe("2026-07-27");
  });

  it("weekDates da los siete días de lunes a domingo", () => {
    expect(weekDates("2026-08-02")).toEqual([
      "2026-07-27",
      "2026-07-28",
      "2026-07-29",
      "2026-07-30",
      "2026-07-31",
      "2026-08-01",
      "2026-08-02",
    ]);
  });
});

describe("computeStreak", () => {
  it("sin datos no hay racha", () => {
    expect(computeStreak([], "2026-07-29")).toBe(0);
  });

  it("cuenta los días consecutivos que acaban hoy", () => {
    const done = ["2026-07-27", "2026-07-28", "2026-07-29"];
    expect(computeStreak(done, "2026-07-29")).toBe(3);
  });

  it("mantiene la racha si hoy aún no está marcado pero ayer sí", () => {
    // La regla que hace que el número siga sirviendo por la mañana.
    const done = ["2026-07-27", "2026-07-28"];
    expect(computeStreak(done, "2026-07-29")).toBe(2);
  });

  it("se rompe cuando pasa un día entero sin marcar", () => {
    const done = ["2026-07-26", "2026-07-27"];
    expect(computeStreak(done, "2026-07-29")).toBe(0);
  });

  it("ignora los tramos antiguos y solo cuenta el vivo", () => {
    const done = [
      "2026-06-01",
      "2026-06-02",
      "2026-06-03",
      "2026-06-04",
      "2026-07-28",
      "2026-07-29",
    ];
    expect(computeStreak(done, "2026-07-29")).toBe(2);
  });

  it("no cuenta dos veces una fecha duplicada", () => {
    const done = ["2026-07-29", "2026-07-29", "2026-07-28"];
    expect(computeStreak(done, "2026-07-29")).toBe(2);
  });

  it("acepta un Set igual que un array", () => {
    const done = new Set(["2026-07-28", "2026-07-29"]);
    expect(computeStreak(done, "2026-07-29")).toBe(2);
  });
});

describe("longestStreak", () => {
  it("encuentra el tramo más largo del histórico", () => {
    const done = [
      "2026-06-01",
      "2026-06-02",
      "2026-06-03",
      "2026-06-04",
      "2026-07-28",
      "2026-07-29",
    ];
    expect(longestStreak(done)).toBe(4);
  });

  it("un solo día es una racha de uno", () => {
    expect(longestStreak(["2026-07-29"])).toBe(1);
  });

  it("sin datos es cero", () => {
    expect(longestStreak([])).toBe(0);
  });

  it("no le afecta el orden de entrada", () => {
    expect(longestStreak(["2026-07-29", "2026-07-27", "2026-07-28"])).toBe(3);
  });
});

describe("weeklyAdherence", () => {
  it("cuenta solo los días de la semana en curso", () => {
    // La semana del 2026-07-29 va del 27 al 2 de agosto: el 26 queda fuera.
    const done = ["2026-07-26", "2026-07-27", "2026-07-29"];
    expect(weeklyAdherence(done, "2026-07-29", 7)).toEqual({
      done: 2,
      target: 7,
      pct: 29,
    });
  });

  it("un objetivo de 3 se cumple al 100% con 3 días", () => {
    const done = ["2026-07-27", "2026-07-28", "2026-07-29"];
    expect(weeklyAdherence(done, "2026-07-29", 3)).toMatchObject({ pct: 100 });
  });

  it("pasarse del objetivo no da más del 100%", () => {
    const done = weekDates("2026-07-29");
    expect(weeklyAdherence(done, "2026-07-29", 3).pct).toBe(100);
  });

  it("un objetivo de 0 no revienta con una división por cero", () => {
    expect(weeklyAdherence([], "2026-07-29", 0)).toEqual({
      done: 0,
      target: 1,
      pct: 0,
    });
  });
});

describe("trend", () => {
  it("una serie descendente baja", () => {
    expect(trend([84, 83.5, 83, 82.4]).direction).toBe("baja");
  });

  it("una serie ascendente sube", () => {
    expect(trend([80, 80.6, 81.2, 82]).direction).toBe("sube");
  });

  it("una oscilación pequeña es estable, no una tendencia", () => {
    // ±100 g en una balanza no es una tendencia de peso.
    expect(trend([82.0, 82.1, 82.0, 82.1]).direction).toBe("estable");
  });

  it("con menos de dos puntos no se pronuncia", () => {
    expect(trend([82])).toEqual({ direction: "estable", delta: 0 });
    expect(trend([])).toEqual({ direction: "estable", delta: 0 });
  });
});

describe("deriveGoalProgress", () => {
  it("progreso normal hacia arriba", () => {
    expect(deriveGoalProgress(5, 10)).toEqual({ pct: 50, complete: false });
    expect(deriveGoalProgress(10, 10)).toEqual({ pct: 100, complete: true });
  });

  it("no baja de 0 ni pasa de 100", () => {
    expect(deriveGoalProgress(-3, 10).pct).toBe(0);
    expect(deriveGoalProgress(30, 10).pct).toBe(100);
  });

  it("una meta descendente se cumple al bajar del objetivo", () => {
    // Bajar de 84 kg a 78: a 81 va por la mitad; a 77 está cumplida.
    expect(deriveGoalProgress(81, 78, 84)).toEqual({ pct: 50, complete: false });
    expect(deriveGoalProgress(77, 78, 84).complete).toBe(true);
  });

  it("un objetivo igual al inicio no divide por cero", () => {
    expect(deriveGoalProgress(5, 5, 5)).toEqual({ pct: 100, complete: true });
    expect(deriveGoalProgress(4, 5, 5)).toEqual({ pct: 0, complete: false });
  });
});
