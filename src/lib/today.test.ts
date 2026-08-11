import { describe, expect, it } from "vitest";
import { dayStartSeconds, today } from "./today";

/**
 * `today` y `dayStartSeconds` son las dos únicas piezas del proyecto que
 * traducen entre fechas y el reloj de Madrid, y de ellas depende que un día
 * natural empiece donde debe. Se prueban con instantes fijos, no con el reloj.
 */

describe("today", () => {
  it("a las 23:30 UTC de verano ya es el día siguiente en Madrid", () => {
    expect(today(new Date("2026-08-10T23:30:00Z"))).toBe("2026-08-11");
  });

  it("a las 23:30 UTC de invierno también, con una hora menos de margen", () => {
    expect(today(new Date("2026-01-10T23:30:00Z"))).toBe("2026-01-11");
  });

  it("justo antes de medianoche local sigue siendo el día de antes", () => {
    expect(today(new Date("2026-08-10T21:59:00Z"))).toBe("2026-08-10");
  });
});

describe("dayStartSeconds", () => {
  it("en verano el día empieza a las 22:00 UTC del día anterior", () => {
    expect(dayStartSeconds("2026-08-11")).toBe(
      Math.floor(new Date("2026-08-10T22:00:00Z").getTime() / 1000),
    );
  });

  it("en invierno empieza a las 23:00 UTC del día anterior", () => {
    expect(dayStartSeconds("2026-01-11")).toBe(
      Math.floor(new Date("2026-01-10T23:00:00Z").getTime() / 1000),
    );
  });

  it("el corte y el día que nombra son coherentes entre sí", () => {
    // Un instante un segundo después del corte ya pertenece a ese día.
    const start = dayStartSeconds("2026-08-11");
    expect(today(new Date((start + 1) * 1000))).toBe("2026-08-11");
    // Y uno antes, al anterior. Es el invariante que evita el off-by-one.
    expect(today(new Date((start - 1) * 1000))).toBe("2026-08-10");
  });

  it("días consecutivos distan exactamente un día natural", () => {
    expect(dayStartSeconds("2026-08-12") - dayStartSeconds("2026-08-11")).toBe(86_400);
  });
});
