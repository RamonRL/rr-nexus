import { describe, expect, it } from "vitest";
import {
  byTime,
  dayLabel,
  itinerary,
  matchesTripItem,
  nextUp,
  summarize,
  type TripItem,
  tripDays,
} from "./trips";

function it_(partial: Partial<TripItem> & { id: number; title: string }): TripItem {
  return {
    kind: "plan",
    area: null,
    notes: null,
    link: null,
    lat: null,
    lon: null,
    date: null,
    startsAt: null,
    endsAt: null,
    booked: false,
    reference: null,
    price: null,
    done: false,
    position: 0,
    ...partial,
  } as TripItem;
}

describe("tripDays", () => {
  it("cubre el rango del viaje", () => {
    expect(tripDays("2026-09-07", "2026-09-10", [])).toEqual([
      "2026-09-07",
      "2026-09-08",
      "2026-09-09",
      "2026-09-10",
    ]);
  });

  it("no pierde un plan que cae fuera del rango", () => {
    // Las fechas de un viaje se ajustan tarde; un plan huérfano no puede
    // desaparecer de la pantalla sin avisar.
    const days = tripDays("2026-09-07", "2026-09-08", [
      it_({ id: 1, title: "Vuelta antes", date: "2026-09-06" }),
      it_({ id: 2, title: "Un día más", date: "2026-09-11" }),
    ]);
    expect(days).toEqual(["2026-09-06", "2026-09-07", "2026-09-08", "2026-09-11"]);
  });

  it("sin fechas de viaje se apoya en lo programado", () => {
    expect(tripDays(null, null, [it_({ id: 1, title: "x", date: "2026-09-09" })])).toEqual([
      "2026-09-09",
    ]);
  });

  it("un rango invertido no cuelga la página", () => {
    expect(tripDays("2026-09-10", "2026-09-07", [])).toEqual(["2026-09-10"]);
  });

  it("las ideas sin fecha no crean días", () => {
    expect(tripDays(null, null, [it_({ id: 1, title: "Cala Saona" })])).toEqual([]);
  });
});

describe("byTime", () => {
  it("ordena por hora", () => {
    const items = [
      it_({ id: 1, title: "Cena", startsAt: "21:00", date: "2026-09-07" }),
      it_({ id: 2, title: "Ferry", startsAt: "09:30", date: "2026-09-07" }),
    ];
    expect([...items].sort(byTime).map((i) => i.title)).toEqual(["Ferry", "Cena"]);
  });

  it("lo que no tiene hora va al final, no al principio", () => {
    // Un plan suelto no puede adelantar al ferry de las nueve y media.
    const items = [
      it_({ id: 1, title: "Playa", date: "2026-09-07" }),
      it_({ id: 2, title: "Ferry", startsAt: "09:30", date: "2026-09-07" }),
    ];
    expect([...items].sort(byTime).map((i) => i.title)).toEqual(["Ferry", "Playa"]);
  });

  it("a igualdad de hora manda la posición", () => {
    const items = [
      it_({ id: 1, title: "B", startsAt: "10:00", position: 2 }),
      it_({ id: 2, title: "A", startsAt: "10:00", position: 1 }),
    ];
    expect([...items].sort(byTime).map((i) => i.title)).toEqual(["A", "B"]);
  });
});

describe("itinerary", () => {
  it("reparte cada cosa en su día y deja los días vacíos", () => {
    const items = [
      it_({ id: 1, title: "Ferry", date: "2026-09-07", startsAt: "09:30" }),
      it_({ id: 2, title: "Idea suelta" }),
    ];
    const days = tripDays("2026-09-07", "2026-09-08", items);
    const plan = itinerary(items, days);
    expect(plan.map((d) => d.items.length)).toEqual([1, 0]);
    expect(plan[0].items[0].title).toBe("Ferry");
  });
});

describe("dayLabel", () => {
  const hoy = "2026-09-07";

  it("nombra hoy, mañana y ayer", () => {
    expect(dayLabel("2026-09-07", hoy)).toBe("Hoy");
    expect(dayLabel("2026-09-08", hoy)).toBe("Mañana");
    expect(dayLabel("2026-09-06", hoy)).toBe("Ayer");
  });

  it("el resto lleva su fecha larga y no se corre de día", () => {
    // Formateado en UTC: con hora local se iría un día al oeste de Greenwich.
    expect(dayLabel("2026-09-12", hoy)).toBe("sábado, 12 de septiembre");
  });
});

describe("nextUp", () => {
  const items = [
    it_({ id: 1, title: "Ferry", date: "2026-09-07", startsAt: "09:30" }),
    it_({ id: 2, title: "Comida", date: "2026-09-07", startsAt: "14:00" }),
    it_({ id: 3, title: "Playa", date: "2026-09-07" }),
    it_({ id: 4, title: "Vuelta", date: "2026-09-10", startsAt: "07:00" }),
  ];

  it("da lo primero que queda por delante", () => {
    expect(nextUp(items, { date: "2026-09-07", time: "10:00" })?.item.title).toBe("Comida");
  });

  it("lo ya hecho no cuenta", () => {
    const hechos = items.map((i) => (i.id === 2 ? { ...i, done: true } : i));
    expect(nextUp(hechos, { date: "2026-09-07", time: "10:00" })?.item.title).toBe("Playa");
  });

  it("las ideas sin fecha nunca son lo siguiente", () => {
    expect(nextUp([it_({ id: 9, title: "Cala Saona" })], { date: "2026-09-07", time: "08:00" })).toBeNull();
  });

  it("pasado el viaje no queda nada", () => {
    expect(nextUp(items, { date: "2026-09-20", time: "08:00" })).toBeNull();
  });
});

describe("summarize", () => {
  it("separa lo planificado de lo que solo es una idea", () => {
    const items = [
      it_({ id: 1, title: "Ferry", date: "2026-09-07", booked: true }),
      it_({ id: 2, title: "Hotel", date: "2026-09-07", booked: true, done: true }),
      it_({ id: 3, title: "Cala Saona" }),
      it_({ id: 4, title: "Es Caló" }),
    ];
    expect(summarize(items, ["2026-09-07"])).toEqual({
      planned: 2,
      ideas: 2,
      booked: 2,
      done: 1,
      days: 1,
    });
  });
});

describe("matchesTripItem", () => {
  const item = it_({ id: 1, title: "Cala Saona", area: "Poniente", notes: "Buen atardecer" });

  it("busca sin acentos en título, zona y notas", () => {
    expect(matchesTripItem(item, "saona")).toBe(true);
    expect(matchesTripItem(item, "poniente")).toBe(true);
    expect(matchesTripItem(item, "atardecer")).toBe(true);
  });

  it("una búsqueda vacía no filtra", () => {
    expect(matchesTripItem(item, "  ")).toBe(true);
  });

  it("y lo que no está, no está", () => {
    expect(matchesTripItem(item, "illetes")).toBe(false);
  });
});
