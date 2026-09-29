import { describe, expect, it } from "vitest";
import { cycleWeek, MEAL_PLANS } from "./meal-plan";
import { shoppingList } from "./shopping";

const office = [false, false, false, false, false];
const home = [true, true, true, true, true];

const amountOf = (lines: { id: string; amount: number | null }[], id: string) =>
  lines.find((l) => l.id === id)?.amount ?? 0;

describe("cycleWeek", () => {
  it("rota A, B, C por semanas desde el 28 de septiembre de 2026", () => {
    expect(cycleWeek("2026-09-28")).toBe(0);
    expect(cycleWeek("2026-10-04")).toBe(0);
    expect(cycleWeek("2026-10-05")).toBe(1);
    expect(cycleWeek("2026-10-12")).toBe(2);
    expect(cycleWeek("2026-10-19")).toBe(0);
    expect(cycleWeek("2026-09-21")).toBe(2);
  });
});

describe("MEAL_PLANS", () => {
  it("rellena cada toma de cada día en las tres semanas", () => {
    for (const week of MEAL_PLANS) {
      expect(week).toHaveLength(7);
      for (const day of week) for (const meal of day.meals) expect(meal.dish).toBeTruthy();
    }
  });
});

describe("shoppingList", () => {
  it("no compra la comida de los días de cantina", () => {
    const atOffice = shoppingList([{ cycle: 0, homeLunch: office }]);
    const atHome = shoppingList([{ cycle: 0, homeLunch: home }]);
    // La boloñesa del martes es el único plato de la semana A con carne picada.
    expect(amountOf(atOffice.fresh[0], "ternera-picada")).toBe(0);
    expect(amountOf(atHome.fresh[0], "ternera-picada")).toBe(200);
  });

  it("suma lo que aguanta para toda la tanda y separa lo fresco por semana", () => {
    const one = shoppingList([{ cycle: 0, homeLunch: office }]);
    const two = shoppingList([
      { cycle: 0, homeLunch: office },
      { cycle: 0, homeLunch: office },
    ]);
    expect(amountOf(two.pantry, "avena")).toBe(2 * amountOf(one.pantry, "avena"));
    expect(two.fresh).toHaveLength(2);
    expect(amountOf(two.fresh[1], "platano")).toBe(amountOf(one.fresh[0], "platano"));
  });
});
