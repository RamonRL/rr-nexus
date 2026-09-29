import { describe, expect, it } from "vitest";
import { MEAL_PLANS } from "./meal-plan";
import { dayType, WEEK } from "./week";

describe("MEAL_PLANS", () => {
  it("tiene un día por cada día de la semana tipo", () => {
    for (const week of MEAL_PLANS) expect(week).toHaveLength(WEEK.length);
  });

  it("pone carga alta todo día con fútbol y la víspera del partido", () => {
    const plan = MEAL_PLANS[0];
    WEEK.forEach((blocks, i) => {
      if (["partido", "doble", "futbol"].includes(dayType(blocks))) {
        expect(plan[i].load).toBe("alta");
      }
    });
    const matchDay = WEEK.findIndex((b) => dayType(b) === "partido");
    expect(plan[(matchDay + 6) % 7].load).toBe("alta");
  });
});
