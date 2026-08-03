import { describe, expect, it } from "vitest";
import {
  countsAsWork,
  detectRecords,
  e1rmSeries,
  epley1RM,
  formatDuration,
  formatMinutes,
  type GymSet,
  hasAnyRecord,
  type HistorySet,
  isNewRecord,
  NO_RECORDS,
  nextTargetWeight,
  roundToPlate,
  sessionsPerWeek,
  sessionVolume,
  setVolume,
  topSet,
  volumeByDate,
  volumeByMuscle,
  weekStreak,
  workingSetCount,
} from "./gym";

/** Serie efectiva, para no repetir `kind` en cada caso. */
function s(reps: number | null, weightKg: number | null, kind: GymSet["kind"] = "efectiva"): GymSet {
  return { reps, weightKg, kind };
}

/** Serie con fecha. */
function h(date: string, reps: number, weightKg: number, kind: GymSet["kind"] = "efectiva"): HistorySet {
  return { date, reps, weightKg, kind };
}

describe("countsAsWork", () => {
  it("el calentamiento no cuenta; todo lo demás sí", () => {
    expect(countsAsWork("calentamiento")).toBe(false);
    expect(countsAsWork("efectiva")).toBe(true);
    expect(countsAsWork("fallo")).toBe(true);
    expect(countsAsWork("dropset")).toBe(true);
  });
});

describe("epley1RM", () => {
  it("con una repetición devuelve el peso tal cual", () => {
    // Epley daría 82,67; sería absurdo cuando el dato ya es un 1RM real.
    expect(epley1RM(80, 1)).toBe(80);
  });

  it("aplica la fórmula por encima de una repetición", () => {
    // 72,5 x (1 + 8/30) = 91,83
    expect(epley1RM(72.5, 8)).toBeCloseTo(91.833, 3);
    // 100 x (1 + 5/30) = 116,67
    expect(epley1RM(100, 5)).toBeCloseTo(116.667, 3);
  });

  it("permite comparar series que a simple vista no se comparan", () => {
    // El caso que justifica la función entera: 5x80 es más fuerte que 8x72,5.
    expect(epley1RM(80, 5)).toBeGreaterThan(epley1RM(72.5, 8));
  });

  it("sin peso o sin repeticiones es cero, no NaN", () => {
    expect(epley1RM(0, 10)).toBe(0);
    expect(epley1RM(80, 0)).toBe(0);
    expect(epley1RM(-5, 5)).toBe(0);
    expect(epley1RM(80, -3)).toBe(0);
  });
});

describe("volumen", () => {
  it("una serie es repeticiones por peso", () => {
    expect(setVolume(8, 72.5)).toBe(580);
  });

  it("los nulos y los ceros valen cero", () => {
    expect(setVolume(null, 72.5)).toBe(0);
    expect(setVolume(8, null)).toBe(0);
    expect(setVolume(0, 72.5)).toBe(0);
    expect(setVolume(8, 0)).toBe(0);
  });

  it("el calentamiento NO cuenta para el volumen de la sesión", () => {
    const sets = [
      s(8, 40, "calentamiento"),
      s(5, 60, "calentamiento"),
      s(8, 80),
      s(8, 80),
    ];
    // Solo las dos efectivas: 2 x 8 x 80 = 1280.
    expect(sessionVolume(sets)).toBe(1280);
  });

  it("el fallo y el dropset sí cuentan", () => {
    expect(sessionVolume([s(8, 80, "fallo"), s(12, 40, "dropset")])).toBe(640 + 480);
  });

  it("cuenta las series efectivas sin los calentamientos", () => {
    const sets = [s(8, 40, "calentamiento"), s(8, 80), s(8, 80), s(6, 80, "fallo")];
    expect(workingSetCount(sets)).toBe(3);
  });

  it("una sesión de solo peso corporal suma cero tonelaje pero tiene series", () => {
    const sets = [s(12, 0), s(10, 0)];
    expect(sessionVolume(sets)).toBe(0);
    expect(workingSetCount(sets)).toBe(2);
  });
});

describe("formatDuration", () => {
  it("por debajo de una hora usa m:ss", () => {
    expect(formatDuration(88)).toBe("1:28");
    expect(formatDuration(725)).toBe("12:05");
  });

  it("a partir de la hora usa h:mm:ss", () => {
    expect(formatDuration(3735)).toBe("1:02:15");
    expect(formatDuration(3600)).toBe("1:00:00");
  });

  it("los saltos exactos de minuto", () => {
    expect(formatDuration(59)).toBe("0:59");
    expect(formatDuration(60)).toBe("1:00");
    expect(formatDuration(3599)).toBe("59:59");
  });

  it("cero y negativos son 0:00 — un cronómetro nunca va hacia atrás", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(-30)).toBe("0:00");
  });

  it("descarta los decimales", () => {
    expect(formatDuration(88.7)).toBe("1:28");
  });
});

describe("formatMinutes", () => {
  it("por debajo de la hora, minutos", () => {
    expect(formatMinutes(2880)).toBe("48 min");
  });

  it("por encima, horas y minutos", () => {
    expect(formatMinutes(4320)).toBe("1 h 12 min");
  });

  it("una hora justa no dice '1 h 0 min'", () => {
    expect(formatMinutes(3600)).toBe("1 h");
  });
});

describe("volumeByMuscle", () => {
  it("agrupa y ordena por tonelaje descendente", () => {
    const sets = [
      { ...s(8, 80), muscleGroup: "pecho" },
      { ...s(8, 80), muscleGroup: "pecho" },
      { ...s(10, 30), muscleGroup: "triceps" },
    ];
    const result = volumeByMuscle(sets);
    expect(result).toEqual([
      { muscleGroup: "pecho", volume: 1280, sets: 2 },
      { muscleGroup: "triceps", volume: 300, sets: 1 },
    ]);
  });

  it("excluye los calentamientos también aquí", () => {
    const sets = [
      { ...s(8, 40, "calentamiento"), muscleGroup: "pecho" },
      { ...s(8, 80), muscleGroup: "pecho" },
    ];
    expect(volumeByMuscle(sets)).toEqual([
      { muscleGroup: "pecho", volume: 640, sets: 1 },
    ]);
  });

  it("las series sin grupo van a 'otros', no se pierden", () => {
    // Las filas heredadas de texto libre no tienen ejercicio del catálogo.
    const sets = [{ ...s(8, 50), muscleGroup: null }, { ...s(8, 50) }];
    const result = volumeByMuscle(sets);
    expect(result).toEqual([{ muscleGroup: "otros", volume: 800, sets: 2 }]);
  });
});

describe("detectRecords", () => {
  const history: HistorySet[] = [
    h("2026-06-01", 8, 70),
    h("2026-06-08", 8, 72.5),
    h("2026-06-15", 5, 80),
    h("2026-06-22", 12, 60),
  ];

  it("encuentra el peso más alto", () => {
    const r = detectRecords(history);
    expect(r.bestWeight).toMatchObject({ value: 80, reps: 5, date: "2026-06-15" });
  });

  it("el mejor 1RM estimado puede no ser el peso más alto", () => {
    const r = detectRecords(history);
    // 5x80 -> 93,3 gana a 8x72,5 -> 91,8 y a 12x60 -> 84.
    expect(r.bestE1rm?.date).toBe("2026-06-15");
    expect(r.bestE1rm?.value).toBeCloseTo(93.333, 3);
  });

  it("el mejor tonelaje por serie es otra cosa distinta", () => {
    const r = detectRecords(history);
    // 12x60 = 720 gana a 8x72,5 = 580 y a 5x80 = 400.
    expect(r.bestVolume).toMatchObject({ value: 720, date: "2026-06-22" });
  });

  it("ante empate gana la fecha más antigua: igualar no es mejorar", () => {
    const r = detectRecords([h("2026-06-01", 5, 100), h("2026-07-01", 5, 100)]);
    expect(r.bestWeight?.date).toBe("2026-06-01");
  });

  it("no le afecta el orden de entrada", () => {
    const shuffled = [history[2], history[0], history[3], history[1]];
    expect(detectRecords(shuffled).bestWeight?.date).toBe("2026-06-15");
  });

  it("ignora calentamientos y series incompletas", () => {
    const r = detectRecords([
      h("2026-06-01", 3, 120, "calentamiento"),
      { date: "2026-06-02", reps: null, weightKg: 100, kind: "efectiva" },
      { date: "2026-06-03", reps: 5, weightKg: null, kind: "efectiva" },
      h("2026-06-04", 8, 70),
    ]);
    expect(r.bestWeight?.value).toBe(70);
  });

  it("sin histórico usable no hay récords", () => {
    expect(detectRecords([])).toEqual(NO_RECORDS);
    expect(detectRecords([h("2026-06-01", 12, 0)])).toEqual(NO_RECORDS);
  });
});

describe("isNewRecord", () => {
  const records = detectRecords([h("2026-06-01", 8, 72.5)]);

  it("más peso es récord de peso", () => {
    const r = isNewRecord(s(5, 75), records);
    expect(r.weight).toBe(true);
  });

  it("igualar no es batir", () => {
    const r = isNewRecord(s(8, 72.5), records);
    expect(r.weight).toBe(false);
    expect(r.e1rm).toBe(false);
    expect(hasAnyRecord(r)).toBe(false);
  });

  it("se puede batir el 1RM estimado sin batir el peso", () => {
    // 10x72,5 -> 96,7 supera 8x72,5 -> 91,8, con el mismo peso.
    const r = isNewRecord(s(10, 72.5), records);
    expect(r.weight).toBe(false);
    expect(r.e1rm).toBe(true);
    expect(hasAnyRecord(r)).toBe(true);
  });

  it("un calentamiento nunca es récord, por muy pesado que sea", () => {
    const r = isNewRecord(s(5, 200, "calentamiento"), records);
    expect(hasAnyRecord(r)).toBe(false);
  });

  it("sin récords previos, la primera serie válida lo bate todo", () => {
    const r = isNewRecord(s(8, 50), NO_RECORDS);
    expect(r).toEqual({ weight: true, e1rm: true, volume: true });
  });

  it("una serie a peso corporal no dispara récords de carga", () => {
    const r = isNewRecord(s(15, 0), NO_RECORDS);
    expect(hasAnyRecord(r)).toBe(false);
  });
});

describe("volumeByDate", () => {
  it("suma el tonelaje de cada día sin contar calentamientos", () => {
    const map = volumeByDate([
      h("2026-06-01", 8, 40, "calentamiento"),
      h("2026-06-01", 8, 80),
      h("2026-06-01", 8, 80),
      h("2026-06-03", 5, 100),
    ]);
    expect(map.get("2026-06-01")).toBe(1280);
    expect(map.get("2026-06-03")).toBe(500);
    expect(map.has("2026-06-02")).toBe(false);
  });
});

describe("sessionsPerWeek", () => {
  it("incluye las semanas a cero para que el hueco se vea", () => {
    // 2026-08-03 es lunes. Semanas: 07-20, 07-27, 08-03.
    const dates = ["2026-07-20", "2026-07-22", "2026-08-03"];
    const result = sessionsPerWeek(dates, "2026-08-03", 3);
    expect(result).toEqual([
      { weekStart: "2026-07-20", sessions: 2 },
      { weekStart: "2026-07-27", sessions: 0 },
      { weekStart: "2026-08-03", sessions: 1 },
    ]);
  });

  it("agrupa por semana ISO, con el domingo en su semana", () => {
    // 2026-08-02 es domingo: pertenece a la semana del 07-27.
    const result = sessionsPerWeek(["2026-08-02"], "2026-08-03", 2);
    expect(result).toEqual([
      { weekStart: "2026-07-27", sessions: 1 },
      { weekStart: "2026-08-03", sessions: 0 },
    ]);
  });
});

describe("weekStreak", () => {
  /** Genera `count` fechas dentro de la semana que empieza en `monday`. */
  function week(monday: string, count: number): string[] {
    return Array.from({ length: count }, (_, i) => {
      const d = new Date(`${monday}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }

  it("cuenta las semanas consecutivas que llegan al mínimo", () => {
    const dates = [
      ...week("2026-07-13", 4),
      ...week("2026-07-20", 4),
      ...week("2026-07-27", 4),
    ];
    // La semana en curso (08-03) está vacía, pero no rompe la racha.
    expect(weekStreak(dates, "2026-08-03", 3)).toBe(3);
  });

  it("la semana en curso suma en cuanto llega al mínimo", () => {
    const dates = [...week("2026-07-27", 4), ...week("2026-08-03", 3)];
    expect(weekStreak(dates, "2026-08-05", 3)).toBe(2);
  });

  it("una semana por debajo del mínimo rompe la racha", () => {
    const dates = [
      ...week("2026-07-13", 4),
      ...week("2026-07-20", 1), // floja
      ...week("2026-07-27", 4),
    ];
    expect(weekStreak(dates, "2026-08-03", 3)).toBe(1);
  });

  it("sin fechas la racha es cero", () => {
    expect(weekStreak([], "2026-08-03", 3)).toBe(0);
  });

  it("respeta el mínimo que se le pase", () => {
    const dates = week("2026-07-27", 2);
    expect(weekStreak(dates, "2026-08-03", 3)).toBe(0);
    expect(weekStreak(dates, "2026-08-03", 2)).toBe(1);
  });
});

describe("nextTargetWeight", () => {
  it("propone subir cuando se cierra el rango alto en todas las series", () => {
    const last = [s(12, 60), s(12, 60), s(12, 60)];
    expect(nextTargetWeight(last, 12)).toEqual({ weightKg: 62.5, suggestUp: true });
  });

  it("mantiene el peso si alguna serie se quedó corta", () => {
    const last = [s(12, 60), s(12, 60), s(10, 60)];
    expect(nextTargetWeight(last, 12)).toEqual({ weightKg: 60, suggestUp: false });
  });

  it("se fija en el peso más alto de la última vez", () => {
    // Series ascendentes: la referencia es 80, no 70.
    const last = [s(8, 70), s(8, 80)];
    expect(nextTargetWeight(last, 8)).toEqual({ weightKg: 82.5, suggestUp: true });
  });

  it("ignora los calentamientos al buscar la referencia", () => {
    const last = [s(3, 100, "calentamiento"), s(8, 70), s(8, 70)];
    expect(nextTargetWeight(last, 8)?.weightKg).toBe(72.5);
  });

  it("respeta el incremento que se le pase y redondea a disco", () => {
    const last = [s(12, 24), s(12, 24)];
    expect(nextTargetWeight(last, 12, 2)).toEqual({ weightKg: 26.25, suggestUp: true });
  });

  it("sin histórico devuelve null y decide el llamante", () => {
    expect(nextTargetWeight([], 12)).toBeNull();
    expect(nextTargetWeight([s(3, 100, "calentamiento")], 12)).toBeNull();
  });
});

describe("roundToPlate", () => {
  it("redondea a incrementos de 1,25 kg", () => {
    expect(roundToPlate(71.3)).toBe(71.25);
    expect(roundToPlate(72.4)).toBe(72.5);
    expect(roundToPlate(60)).toBe(60);
  });
});

describe("topSet", () => {
  it("devuelve la serie de más peso", () => {
    expect(topSet([s(8, 70), s(5, 85), s(10, 60)])).toEqual(s(5, 85));
  });

  it("ante empate de peso gana la de más repeticiones", () => {
    expect(topSet([s(6, 80), s(9, 80)])).toEqual(s(9, 80));
  });

  it("ignora calentamientos", () => {
    expect(topSet([s(3, 120, "calentamiento"), s(8, 80)])).toEqual(s(8, 80));
  });

  it("sin series útiles devuelve null", () => {
    expect(topSet([])).toBeNull();
    expect(topSet([s(3, 120, "calentamiento")])).toBeNull();
  });
});

describe("e1rmSeries", () => {
  it("guarda el mejor 1RM estimado de cada día, ordenado", () => {
    const series = e1rmSeries([
      h("2026-06-08", 8, 70),
      h("2026-06-01", 8, 72.5),
      h("2026-06-01", 5, 80), // mejor del día 1
    ]);
    expect(series).toHaveLength(2);
    expect(series[0].date).toBe("2026-06-01");
    expect(series[0].e1rm).toBeCloseTo(93.333, 3);
    expect(series[1].date).toBe("2026-06-08");
  });

  it("no incluye días sin series útiles", () => {
    expect(e1rmSeries([h("2026-06-01", 3, 100, "calentamiento")])).toEqual([]);
    expect(e1rmSeries([h("2026-06-01", 12, 0)])).toEqual([]);
  });
});
