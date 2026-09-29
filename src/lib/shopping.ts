import { MEAL_PLANS } from "./meal-plan";
import { PRODUCTS, type ProductId, type Section } from "./recipes";

/**
 * La lista de la compra de una tanda de semanas.
 *
 * Suma los ingredientes de cada toma del plan, salvo la comida de los días de
 * oficina (esa la pone la cantina). Lo que aguanta se agrupa para toda la
 * tanda; lo fresco se separa por semana, porque el pescado de dentro de quince
 * días no se compra hoy.
 */

export type ShoppingWeek = {
  /** Semana del ciclo: 0 = A. */
  cycle: number;
  /** Lunes a viernes: `true` si ese día se come en casa. */
  homeLunch: boolean[];
};

export type Line = {
  id: ProductId;
  name: string;
  section: Section;
  /** `null` en los productos que solo se comprueban. */
  amount: number | null;
  label: string;
};

export type ShoppingList = { pantry: Line[]; fresh: Line[][] };

type Totals = Map<ProductId, number>;

function add(totals: Totals, id: ProductId, amount: number) {
  totals.set(id, (totals.get(id) ?? 0) + amount);
}

export function shoppingList(weeks: ShoppingWeek[]): ShoppingList {
  const pantry: Totals = new Map();
  const fresh: Totals[] = weeks.map(() => new Map());

  weeks.forEach((week, w) => {
    MEAL_PLANS[week.cycle].forEach((day, d) => {
      for (const meal of day.meals) {
        if (meal.cantina && !week.homeLunch[d]) continue;
        const ingredients = meal.recipe?.ingredients ?? meal.items ?? [];
        for (const { buy } of ingredients) {
          if (!buy) continue;
          const [id, amount] = buy;
          const product = PRODUCTS[id];
          add("fresh" in product && product.fresh ? fresh[w] : pantry, id, amount);
        }
      }
    });
  });

  return { pantry: toLines(pantry), fresh: fresh.map(toLines) };
}

const SECTION_ORDER: Section[] = [
  "Carne y pescado",
  "Charcutería y lácteos",
  "Fruta y verdura",
  "Panadería",
  "Despensa",
];

function toLines(totals: Totals): Line[] {
  return [...totals]
    .map(([id, raw]) => {
      const p = PRODUCTS[id];
      if (p.unit === "check") {
        return { id, name: p.name, section: p.section, amount: null, label: "que haya en casa" };
      }
      // Media cebolla aquí y media allá: se compra la entera.
      const amount = p.unit === "ud" ? Math.ceil(raw) : raw;
      return { id, name: p.name, section: p.section, amount, label: format(amount, p) };
    })
    .sort(
      (a, b) =>
        SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) ||
        a.name.localeCompare(b.name, "es"),
    );
}

function format(amount: number, p: (typeof PRODUCTS)[ProductId]): string {
  const base =
    p.unit === "g"
      ? amount >= 1000
        ? `${(amount / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} kg`
        : `${Math.round(amount)} g`
      : p.unit === "ml"
        ? `${(amount / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} L`
        : `${amount}`;
  if (!("pack" in p)) return base;
  const [size, name] = p.pack;
  const packs = Math.ceil(amount / size);
  // Un nombre compuesto no se pluraliza: "2 × pack de 3 latas".
  const packLabel = name.includes(" ") ? `${packs} × ${name}` : `${packs} ${name}${packs > 1 ? "s" : ""}`;
  // Cuando el envase es la propia unidad (un bote), la cifra ya lo dice.
  return size === 1 ? packLabel : `${base} · ${packLabel}`;
}
