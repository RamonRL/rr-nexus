import { describe, expect, it } from "vitest";
import { dayType, WEEK, weekdayIndex } from "./week";

describe("weekdayIndex", () => {
  it("pone el lunes en 0 y el domingo en 6", () => {
    expect(weekdayIndex("2026-09-28")).toBe(0);
    expect(weekdayIndex("2026-10-04")).toBe(6);
  });
});

describe("dayType", () => {
  it("clasifica la semana tipo", () => {
    expect(WEEK.map(dayType)).toEqual([
      "gimnasio",
      "doble",
      "gimnasio",
      "doble",
      "futbol",
      "descanso",
      "partido",
    ]);
  });
});
