import { describe, expect, it } from "vitest";
import {
  dayKeyFor,
  dayRoute,
  EMPTY_FILTER,
  formatSpan,
  hourOf,
  isOpenAt,
  type Place,
  toggleIn,
  visiblePlaces,
} from "./trip-guide";

const place = (id: string, extra: Partial<Place> = {}): Place => ({
  id,
  name: id,
  cat: "visita",
  lat: 47.37,
  lon: 8.54,
  area: "Altstadt",
  tier: "esencial",
  blurb: "",
  ...extra,
});

const PLACES: Place[] = [
  place("hotel", { cat: "base" }),
  place("fraumunster", { days: ["jue"] }),
  place("lindt", { cat: "experiencia", days: ["vie"] }),
  place("zeughaus", { cat: "comer", tier: "extra", days: ["vie", "sab"] }),
  place("kunsthaus", { cat: "museo", tier: "extra" }),
];

const ids = (list: Place[]) => list.map((p) => p.id);

describe("visiblePlaces", () => {
  it("sin filtro enseña todo", () => {
    expect(ids(visiblePlaces(PLACES, EMPTY_FILTER))).toHaveLength(PLACES.length);
  });

  it("los días se combinan con O", () => {
    const out = visiblePlaces(PLACES, { ...EMPTY_FILTER, days: ["jue", "vie"] });
    expect(ids(out)).toEqual(["hotel", "fraumunster", "lindt", "zeughaus"]);
  });

  it("las dimensiones se cruzan con Y", () => {
    const out = visiblePlaces(PLACES, { days: ["vie"], cats: ["comer"], tiers: ["extra"] });
    expect(ids(out)).toEqual(["hotel", "zeughaus"]);
  });

  it("un sitio sin días no aparece al filtrar por día", () => {
    const out = visiblePlaces(PLACES, { ...EMPTY_FILTER, days: ["sab"] });
    expect(ids(out)).not.toContain("kunsthaus");
  });

  it("el hotel se ve aunque su categoría no esté marcada", () => {
    const out = visiblePlaces(PLACES, { ...EMPTY_FILTER, cats: ["museo"] });
    expect(ids(out)).toEqual(["hotel", "kunsthaus"]);
  });
});

describe("toggleIn", () => {
  it("añade y quita sin mutar", () => {
    const base = ["jue"];
    expect(toggleIn(base, "vie")).toEqual(["jue", "vie"]);
    expect(toggleIn(base, "jue")).toEqual([]);
    expect(base).toEqual(["jue"]);
  });
});

describe("dayRoute", () => {
  it("sigue el orden de los bloques y no repite sitios seguidos", () => {
    const route = dayRoute(
      [
        { at: "09:00", kind: "traslado", title: "", place: "hotel" },
        { at: "10:00", kind: "visita", title: "", place: "fraumunster" },
        { at: "10:30", kind: "visita", title: "", place: "fraumunster" },
        { at: "12:00", kind: "comida", title: "" },
        { at: "21:00", kind: "traslado", title: "", place: "hotel" },
      ],
      PLACES,
    );
    expect(ids(route)).toEqual(["hotel", "fraumunster", "hotel"]);
  });
});

describe("isOpenAt", () => {
  const open = { jue: [11, 21.5] as [number, number], dom: null };

  it("abre en la hora de apertura y cierra justo en la de cierre", () => {
    expect(isOpenAt(open, "jue", 11)).toBe(true);
    expect(isOpenAt(open, "jue", 21.49)).toBe(true);
    expect(isOpenAt(open, "jue", 21.5)).toBe(false);
    expect(isOpenAt(open, "jue", 10.99)).toBe(false);
  });

  it("un día cerrado o sin dato es cerrado", () => {
    expect(isOpenAt(open, "dom", 12)).toBe(false);
    expect(isOpenAt(open, "vie", 12)).toBe(false);
    expect(isOpenAt(undefined, "jue", 12)).toBe(false);
  });
});

describe("formatSpan", () => {
  it("escribe las medias y la medianoche", () => {
    expect(formatSpan([11, 21.5])).toBe("11:00–21:30");
    expect(formatSpan([11, 24])).toBe("11:00–00:00");
    expect(formatSpan(null)).toBe("Cerrado");
  });
});

describe("hourOf y dayKeyFor", () => {
  it("pasa HH:MM a horas decimales", () => {
    expect(hourOf("16:36")).toBeCloseTo(16.6);
  });

  it("sitúa una fecha en el viaje", () => {
    const days = [
      { key: "jue" as const, date: "2026-12-17" },
      { key: "vie" as const, date: "2026-12-18" },
    ];
    expect(dayKeyFor("2026-12-18", days)).toBe("vie");
    expect(dayKeyFor("2026-12-21", days)).toBeNull();
  });
});
