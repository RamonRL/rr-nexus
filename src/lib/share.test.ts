import { describe, expect, it } from "vitest";
import { isShareToken } from "./share";

const KEY = "k7Qx2mN9pLr4vT8wZ1cB";

describe("isShareToken", () => {
  it("acepta la clave buena", () => {
    expect(isShareToken(KEY, KEY)).toBe(true);
  });

  it("rechaza otra clave, aunque se parezca o sea de otra longitud", () => {
    expect(isShareToken(KEY.slice(0, -1) + "X", KEY)).toBe(false);
    expect(isShareToken(KEY.slice(0, 5), KEY)).toBe(false);
    expect(isShareToken("", KEY)).toBe(false);
  });

  it("sin clave configurada, o con una demasiado corta, no comparte nada", () => {
    expect(isShareToken("", undefined)).toBe(false);
    expect(isShareToken("corta", "corta")).toBe(false);
  });
});
