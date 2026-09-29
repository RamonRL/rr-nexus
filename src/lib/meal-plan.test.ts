import { describe, expect, it } from "vitest";
import { MEAL_PLAN } from "./meal-plan";
import { dayType, WEEK } from "./week";

describe("MEAL_PLAN", () => {
  it("tiene un día por cada día de la semana tipo", () => {
    expect(MEAL_PLAN).toHaveLength(WEEK.length);
  });

  it("pone carga alta todo día con fútbol y la víspera del partido", () => {
    WEEK.forEach((blocks, i) => {
      if (["partido", "doble", "futbol"].includes(dayType(blocks))) {
        expect(MEAL_PLAN[i].load).toBe("alta");
      }
    });
    const matchDay = WEEK.findIndex((b) => dayType(b) === "partido");
    expect(MEAL_PLAN[(matchDay + 6) % 7].load).toBe("alta");
  });
});
