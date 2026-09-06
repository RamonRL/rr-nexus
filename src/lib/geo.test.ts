import { describe, expect, it } from "vitest";
import { FRAME, VIEW } from "../components/viajes/formentera-geo";
import { edgeMarker, isShortMapLink, parseLatLon, project } from "./geo";

/** Sitios de Formentera que sé dónde caen, para comprobar la proyección. */
const FAR_DE_LA_MOLA = { lat: 38.6598, lon: 1.5847 };
const CAP_DE_BARBARIA = { lat: 38.6416, lon: 1.3898 };
const LA_SAVINA = { lat: 38.7325, lon: 1.409 };

describe("project", () => {
  it("mete los extremos de la isla dentro del lienzo", () => {
    for (const place of [FAR_DE_LA_MOLA, CAP_DE_BARBARIA, LA_SAVINA]) {
      const { x, y } = project(place, FRAME);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(VIEW.w);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(VIEW.h);
    }
  });

  it("pone el faro de la Mola al este y el cabo de Barbaria al suroeste", () => {
    const mola = project(FAR_DE_LA_MOLA, FRAME);
    const barbaria = project(CAP_DE_BARBARIA, FRAME);
    expect(mola.x).toBeGreaterThan(VIEW.w * 0.9);
    expect(barbaria.x).toBeLessThan(VIEW.w * 0.1);
    expect(barbaria.y).toBeGreaterThan(VIEW.h * 0.9);
  });

  it("conserva el orden: más al norte es menos y, más al este es más x", () => {
    const savina = project(LA_SAVINA, FRAME);
    const barbaria = project(CAP_DE_BARBARIA, FRAME);
    expect(savina.y).toBeLessThan(barbaria.y);
    expect(project(FAR_DE_LA_MOLA, FRAME).x).toBeGreaterThan(savina.x);
  });
});

describe("parseLatLon", () => {
  it("lee el enlace normal de Google Maps", () => {
    expect(
      parseLatLon("https://www.google.com/maps/place/Cala+Saona/@38.6937,1.3877,17z/data=!4m6"),
    ).toEqual({ lat: 38.6937, lon: 1.3877 });
  });

  it("lee las coordenadas escondidas en el data de Google", () => {
    expect(parseLatLon("https://maps.google.com/?data=!3m1!4b1!3d38.6879!4d1.4324")).toEqual({
      lat: 38.6879,
      lon: 1.4324,
    });
  });

  it("lee el parámetro q de un enlace compartido", () => {
    expect(parseLatLon("https://maps.google.com/?q=38.7325,1.4090")).toEqual({
      lat: 38.7325,
      lon: 1.409,
    });
  });

  it("lee un par escrito a mano", () => {
    expect(parseLatLon("38.6879, 1.4324")).toEqual({ lat: 38.6879, lon: 1.4324 });
    expect(parseLatLon("  38.6879 1.4324  ")).toEqual({ lat: 38.6879, lon: 1.4324 });
  });

  it("no se inventa nada con un enlace corto ni con texto suelto", () => {
    expect(parseLatLon("https://maps.app.goo.gl/aBcD1234")).toBeNull();
    expect(parseLatLon("Cala Saona")).toBeNull();
    expect(parseLatLon("")).toBeNull();
    expect(parseLatLon(null)).toBeNull();
  });

  it("rechaza valores imposibles, que es como se cuela un lat/lon invertido", () => {
    expect(parseLatLon("200.5, 1.4324")).toBeNull();
    expect(parseLatLon("38.6879, 999.0")).toBeNull();
  });

  it("reconoce el enlace corto para poder avisar", () => {
    expect(isShortMapLink("https://maps.app.goo.gl/aBcD1234")).toBe(true);
    expect(isShortMapLink("https://www.google.com/maps/@38.6,1.4,17z")).toBe(false);
  });
});

describe("edgeMarker", () => {
  const view = { w: 100, h: 100 };

  it("no marca nada si el punto está dentro", () => {
    expect(edgeMarker({ x: 50, y: 50 }, view)).toBeNull();
    expect(edgeMarker({ x: 0, y: 100 }, view)).toBeNull();
  });

  it("recorta contra el borde de arriba lo que queda al norte", () => {
    const edge = edgeMarker({ x: 50, y: -400 }, view, 10);
    expect(edge?.y).toBeCloseTo(10);
    expect(edge?.x).toBeCloseTo(50);
  });

  it("guarda la dirección real del sitio", () => {
    // Al noroeste: hacia la izquierda (x negativa) y hacia arriba (y negativa).
    const edge = edgeMarker({ x: -300, y: -300 }, view, 10);
    expect(edge!.x).toBeLessThan(50);
    expect(edge!.y).toBeLessThan(50);
    expect(edge!.angle).toBeCloseTo(-135);
  });
});
