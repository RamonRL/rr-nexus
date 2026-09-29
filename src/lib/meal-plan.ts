import type { IsoDate } from "./metrics";
import * as R from "./recipes";
import { ing, type Ingredient, type Recipe } from "./recipes";
import { weekdayIndex } from "./week";

/**
 * El plan de comidas: tres semanas (A, B y C) que se alternan solas.
 *
 * La idea que lo ordena: **la proteína no se mueve, los hidratos siguen a la
 * carga.** Unos 175 g de proteína todos los días (2 g/kg), repartidos en cuatro
 * o cinco tomas. Los hidratos suben los días de fútbol, la víspera del partido
 * y el propio partido, y bajan donde solo hay torso. Es recomposición: ganar
 * fuerza y músculo arriba sin coger el peso que frena al correr.
 *
 * Se escribe en dos capas para no repetir lo que no cambia:
 * - `FRAMES`: por día de la semana, la carga, el foco y las tomas con su hora.
 *   Sale del horario de `week.ts` y es igual las tres semanas.
 * - `WEEKS`: por semana y día, el plato de cada toma, en el mismo orden.
 *
 * Todo está escrito a mano sobre la despensa marcada en Nutrición. Si se marca
 * algo nuevo como "no", se reescribe aquí.
 */

export type Load = "alta" | "media";

export const LOAD_GUIDE: Record<Load, { label: string; carbs: string; kcal: string }> = {
  alta: {
    label: "Carga alta",
    carbs: "Plato lleno de arroz o pasta en comida y cena, y pan o fruta en el resto",
    kcal: "≈ 3.300 kcal",
  },
  media: {
    label: "Carga media",
    carbs: "Ración normal de arroz, pasta o patata en comida y cena; fruta en el resto",
    kcal: "≈ 2.700 kcal",
  },
};

export type Meal = {
  slot: string;
  time: string;
  /** El plato con sus cantidades, tal como se lee en la lista. */
  dish: string;
  /** Si tiene elaboración, el plato abre su receta. */
  recipe?: Recipe;
  /** Lo que se compra para un plato sin receta. */
  items?: Ingredient[];
  /** Alternativa para los días de oficina, cuando se come en la cantina. */
  cantina?: string;
  note?: string;
};

export type DayPlan = { load: Load; focus: string; meals: Meal[] };

type Slot = { slot: string; time: string; note?: string; lunch?: boolean };
type Frame = { load: Load; focus: string; slots: Slot[] };
type Dish = Pick<Meal, "dish" | "recipe" | "items" | "note">;

const CANTINA: Record<Load, string> = {
  alta: "De primero, un plato de pasta. De segundo, el plato entero de carne o pescado. Dos panecillos y fruta.",
  media:
    "De primero, crema o gazpacho. De segundo, carne o pescado con guarnición de patata o arroz. Un panecillo y yogur o fruta.",
};

const GYM: Slot = {
  slot: "Antes del gym",
  time: "06:30",
  note: "Creatina, 5 g (una cucharadita rasa), en el desayuno: todos los días.",
};

/* ── La estructura de cada día ────────────────────────────────────────────── */

const FRAMES: Frame[] = [
  {
    load: "media",
    focus: "Recuperar el partido. Proteína alta y el hidrato justo.",
    slots: [
      GYM,
      { slot: "Desayuno", time: "08:00" },
      { slot: "Media mañana", time: "11:00" },
      { slot: "Comida", time: "14:00", lunch: true },
      { slot: "Merienda", time: "17:30" },
      { slot: "Cena", time: "19:30", note: "Antes del combo, o a la vuelta si se alarga." },
    ],
  },
  {
    load: "alta",
    focus: "Pierna por la mañana, entreno a las 20:00. El día más exigente.",
    slots: [
      GYM,
      { slot: "Desayuno", time: "08:00" },
      { slot: "Media mañana", time: "11:00" },
      { slot: "Comida", time: "14:00", lunch: true },
      { slot: "Pre-entreno", time: "17:30", note: "Poca grasa y poca fibra: que esté digerido a las 20:00." },
      { slot: "Cena", time: "21:45", note: "Es la comida que más recupera de la semana: no la recortes." },
    ],
  },
  {
    load: "media",
    focus: "Torso y descanso de fútbol.",
    slots: [
      GYM,
      { slot: "Desayuno", time: "08:00" },
      { slot: "Media mañana", time: "11:00" },
      { slot: "Comida", time: "14:00", lunch: true },
      { slot: "Merienda", time: "17:30", note: "A la salida del piano." },
      { slot: "Cena", time: "21:00" },
    ],
  },
  {
    load: "alta",
    focus: "Entreno tarde, a las 21:15: se cena antes y se recupera después.",
    slots: [
      { ...GYM, note: "Solo si vas al Core y brazos. Si no, desayuna directamente." },
      { slot: "Desayuno", time: "08:00" },
      { slot: "Media mañana", time: "11:00" },
      { slot: "Comida", time: "14:00", lunch: true },
      { slot: "Merienda", time: "17:30" },
      { slot: "Cena temprana", time: "19:15", note: "Dos horas antes del entreno: hidrato de sobra, poca grasa." },
      { slot: "Post-entreno", time: "22:45", note: "Ligero para poder dormir, pero no te acuestes sin él." },
    ],
  },
  {
    load: "alta",
    focus: "Sin gimnasio. Entreno a las 20:00, partido en dos días.",
    slots: [
      { slot: "Desayuno", time: "07:45" },
      { slot: "Media mañana", time: "11:00" },
      { slot: "Comida", time: "14:00", lunch: true },
      { slot: "Pre-entreno", time: "17:30", note: "Poca grasa y poca fibra: que esté digerido a las 20:00." },
      { slot: "Cena", time: "21:45" },
    ],
  },
  {
    load: "alta",
    focus: "Víspera del partido: cargar hidrato con comida conocida. Nada nuevo, nada pesado.",
    slots: [
      { slot: "Desayuno", time: "10:00" },
      { slot: "Comida", time: "14:30" },
      { slot: "Merienda", time: "18:00" },
      {
        slot: "Cena",
        time: "21:00",
        note: "Sin legumbre, sin fritos, sin cubata. Si el partido es hoy a las 18:00, esto va el viernes.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Partido a las 12:00. Llegar lleno de glucógeno y rellenarlo después.",
    slots: [
      { slot: "Desayuno", time: "09:00", note: "Tres horas antes. El café también es la cafeína del partido." },
      { slot: "Antes del partido", time: "11:00", note: "En el descanso, media botella de isotónica o gominolas." },
      {
        slot: "Comida",
        time: "14:00",
        note: "Es el mejor momento de la semana para lo que te apetezca.",
      },
      { slot: "Merienda", time: "18:00" },
      { slot: "Cena", time: "21:00" },
    ],
  },
];

/* ── Tomas que se repiten ─────────────────────────────────────────────────── */

const cafePlatano: Dish = {
  dish: "Café y un plátano",
  items: [ing("1", "plátano", "platano", 1), ing("1", "café", "cafe"), ing("5 g", "creatina", "creatina")],
};

const simple = (dish: string, ...items: Ingredient[]): Dish => ({ dish, items });

const yogurNuecesPera = simple(
  "1 yogur griego, 5 nueces y 1 pera",
  ing("1", "yogur griego", "yogur-griego", 1),
  ing("5", "nueces", "nueces", 20),
  ing("1", "pera", "pera", 1),
);
const bocadilloPavo = simple(
  "Bocadillo de ⅓ de barra con 4 lonchas de pavo",
  ing("⅓", "barra", "barra", 1),
  ing("4", "lonchas de pavo", "pavo-fiambre", 4),
);
const preBocadillo = simple(
  "Bocadillo de ⅓ de barra con 4 lonchas de jamón cocido, y 1 plátano",
  ing("⅓", "barra", "barra", 1),
  ing("4", "lonchas de jamón cocido", "jamon-cocido", 4),
  ing("1", "plátano", "platano", 1),
);
const preTortitas = simple(
  "4 tortitas de arroz con 1 cucharada de crema de cacahuete y miel, y 1 yogur",
  ing("4", "tortitas de arroz", "tortitas-arroz", 4),
  ing("1 cucharada", "crema de cacahuete", "crema-cacahuete", 15),
  ing("1 hilo", "miel", "miel"),
  ing("1", "yogur natural", "yogur-natural", 1),
);
const batido = simple(
  "Batido de 1 vaso de leche, 1 cazo de whey y 1 plátano",
  ing("1 vaso", "leche", "leche", 200),
  ing("1 cazo", "whey", "whey"),
  ing("1", "plátano", "platano", 1),
);
const barritaMandarina = simple(
  "1 barrita de proteína y 1 mandarina",
  ing("1", "barrita de proteína", "barrita", 1),
  ing("1", "mandarina", "mandarina", 1),
);
const sandwichMixto = simple(
  "Sándwich mixto (2 rebanadas, 2 lonchas de jamón cocido, 2 de queso) y 1 pera",
  ing("2", "rebanadas de pan de molde", "pan-molde", 2),
  ing("2", "lonchas de jamón cocido", "jamon-cocido", 2),
  ing("2", "lonchas de queso", "queso-lonchas", 2),
  ing("1", "pera", "pera", 1),
);
const yogurMielPistachos = simple(
  "1 yogur griego con 1 cucharada de miel y 15 pistachos",
  ing("1", "yogur griego", "yogur-griego", 1),
  ing("1 cucharada", "miel", "miel"),
  ing("15", "pistachos", "pistachos", 10),
);
const tostadasMermelada = simple(
  "2 tostadas con mermelada y 1 yogur",
  ing("2", "rebanadas de pan de molde", "pan-molde", 2),
  ing("", "mermelada", "mermelada"),
  ing("1", "yogur natural", "yogur-natural", 1),
);
const desayunoPartido = simple(
  "4 tostadas de pan blanco con miel o mermelada, 2 huevos a la plancha y café",
  ing("4", "rebanadas de pan de molde", "pan-molde", 4),
  ing("2", "huevos", "huevos", 2),
  ing("", "miel", "miel"),
);
const antesPartido = simple(
  "1 plátano o un puñado de gominolas",
  ing("1", "plátano", "platano", 1),
  ing("1", "isotónica para el descanso", "isotonica", 1),
  ing("", "gominolas", "gominolas"),
);
const yogurFrutaAlmendras = simple(
  "1 yogur griego con 1 pieza de fruta y 10 almendras",
  ing("1", "yogur griego", "yogur-griego", 1),
  ing("1", "fruta", "fruta", 1),
  ing("10", "almendras", "almendras", 12),
);
const tostadaQuesoBatido = simple(
  "1 tostada con ½ tarrina de queso batido y un hilo de miel, y 1 manzana",
  ing("1", "rebanada de pan integral", "pan-integral", 1),
  ing("½ tarrina", "queso batido", "queso-batido", 150),
  ing("1", "manzana", "manzana", 1),
);

/** Las referencias del finde: un tipo de plato, no una receta. No entran en la compra. */
const cargaSabado: Dish = {
  dish: "Un plato grande de arroz o pasta con proteína",
  note: "Paella, pasta al pesto con pollo… lo que haya, con base de hidrato.",
};
const cenaSabado: Dish = { dish: "Arroz blanco o pasta con pollo, pavo o pescado blanco" };
const comidaLibre: Dish = { dish: "Comida libre con base de hidrato y proteína: paella, cocido, lasaña, pasta…" };

/* ── Las tres semanas ─────────────────────────────────────────────────────── */

const WEEKS: Dish[][][] = [
  // ── Semana A ─────────────────────────────────────────────────────────────
  [
    [
      cafePlatano,
      { dish: "Revuelto de 3 huevos con jamón y 2 tostadas", recipe: R.REVUELTO_JAMON },
      yogurNuecesPera,
      { dish: "Pollo al curry con arroz basmati y calabacín", recipe: R.POLLO_CURRY },
      tostadaQuesoBatido,
      { dish: "Lomo con patata al horno y zanahoria", recipe: R.LOMO_PATATA },
    ],
    [
      cafePlatano,
      { dish: "Avena con whey, plátano y crema de cacahuete", recipe: R.AVENA_WHEY },
      bocadilloPavo,
      { dish: "Pasta boloñesa con parmesano", recipe: R.BOLONESA },
      preBocadillo,
      { dish: "Arroz salteado con pollo y huevo. 1 yogur de postre", recipe: R.ARROZ_SALTEADO },
    ],
    [
      cafePlatano,
      simple(
        "1 yogur griego con 3 cucharadas de cereales y 10 almendras, y 2 tostadas con 3 lonchas de pavo",
        ing("1", "yogur griego", "yogur-griego", 1),
        ing("3 cucharadas", "cereales", "cereales", 30),
        ing("10", "almendras", "almendras", 12),
        ing("2", "rebanadas de pan integral", "pan-integral", 2),
        ing("3", "lonchas de pavo", "pavo-fiambre", 3),
      ),
      simple("1 melocotón y 12 anacardos", ing("1", "melocotón", "melocoton", 1), ing("12", "anacardos", "anacardos", 18)),
      { dish: "Salmón al horno con boniato y calabaza", recipe: R.SALMON_BONIATO },
      barritaMandarina,
      { dish: "Hamburguesa en plato con crema de calabacín", recipe: R.HAMBURGUESA_CREMA },
    ],
    [
      cafePlatano,
      simple(
        "1 bagel con 2 cucharadas de queso de untar y 1 sobre de salmón ahumado, y 1 yogur griego",
        ing("1", "bagel", "bagel", 1),
        ing("2 cucharadas", "queso de untar", "queso-untar", 30),
        ing("1 sobre", "salmón ahumado", "salmon-ahumado", 100),
        ing("1", "yogur griego", "yogur-griego", 1),
      ),
      simple(
        "Sándwich de 2 rebanadas de pan de molde, 3 lonchas de pavo y 1 porción de queso fresco",
        ing("2", "rebanadas de pan de molde", "pan-molde", 2),
        ing("3", "lonchas de pavo", "pavo-fiambre", 3),
        ing("1", "porción de queso fresco", "queso-fresco", 1),
      ),
      { dish: "Arroz con pollo, tipo paella rápida", recipe: R.ARROZ_POLLO },
      sandwichMixto,
      { dish: "Pasta con atún, tomate y mozzarella", recipe: R.PASTA_ATUN },
      batido,
    ],
    [
      { dish: "Tortilla francesa de 3 huevos con queso, 2 tostadas y 1 plátano", recipe: R.TORTILLA_QUESO },
      yogurMielPistachos,
      { dish: "Lentejas estofadas con un filete de lomo", recipe: R.LENTEJAS },
      preTortitas,
      { dish: "Wraps de pollo con queso, y fruta", recipe: R.WRAPS_POLLO },
    ],
    [
      { dish: "Tortitas de avena con miel y fruta, y café con leche", recipe: R.TORTITAS_AVENA },
      cargaSabado,
      tostadasMermelada,
      cenaSabado,
    ],
    [
      desayunoPartido,
      antesPartido,
      comidaLibre,
      yogurFrutaAlmendras,
      { dish: "Merluza con crema de calabaza", recipe: R.MERLUZA_CALABAZA },
    ],
  ],

  // ── Semana B ─────────────────────────────────────────────────────────────
  [
    [
      cafePlatano,
      { dish: "Huevos a la plancha con bacon y 2 tostadas", recipe: R.HUEVOS_BACON },
      simple("1 yogur griego y 1 manzana", ing("1", "yogur griego", "yogur-griego", 1), ing("1", "manzana", "manzana", 1)),
      { dish: "Pavo al ajillo con cuscús y calabacín", recipe: R.PAVO_CUSCUS },
      yogurMielPistachos,
      { dish: "Bacalao al horno con patata panadera", recipe: R.BACALAO_PANADERA },
    ],
    [
      cafePlatano,
      { dish: "Bol de 2 yogures griegos con avena, whey y plátano", recipe: R.BOL_YOGUR },
      bocadilloPavo,
      { dish: "Macarrones con pollo, tomate y queso", recipe: R.MACARRONES_POLLO },
      preBocadillo,
      { dish: "Arroz a la cubana con lomo", recipe: R.ARROZ_CUBANA },
    ],
    [
      cafePlatano,
      simple(
        "4 tortitas de arroz con crema de cacahuete, y batido de leche con whey",
        ing("4", "tortitas de arroz", "tortitas-arroz", 4),
        ing("1 cucharada", "crema de cacahuete", "crema-cacahuete", 15),
        ing("1 vaso", "leche", "leche", 200),
        ing("1 cazo", "whey", "whey"),
      ),
      simple("1 pera y 10 almendras", ing("1", "pera", "pera", 1), ing("10", "almendras", "almendras", 12)),
      { dish: "Solomillo con puré de patata y zanahoria", recipe: R.SOLOMILLO_PURE },
      barritaMandarina,
      { dish: "Tortilla de jamón con crema de zanahoria", recipe: R.TORTILLA_JAMON_CREMA },
    ],
    [
      cafePlatano,
      simple(
        "2 tostadas con queso batido y 3 lonchas de jamón serrano, y 1 plátano",
        ing("2", "rebanadas de pan integral", "pan-integral", 2),
        ing("3 cucharadas", "queso batido", "queso-batido", 100),
        ing("3", "lonchas de jamón serrano", "jamon-serrano", 3),
        ing("1", "plátano", "platano", 1),
      ),
      simple(
        "1 yogur griego con 3 cucharadas de cereales",
        ing("1", "yogur griego", "yogur-griego", 1),
        ing("3 cucharadas", "cereales", "cereales", 30),
      ),
      { dish: "Garbanzos salteados con pollo y pimentón", recipe: R.GARBANZOS_POLLO },
      sandwichMixto,
      { dish: "Ñoquis al pesto con pollo", recipe: R.NOQUIS_PESTO },
      batido,
    ],
    [
      simple(
        "Bocadillo de ⅓ de barra con tortilla francesa de 2 huevos, y 1 plátano",
        ing("⅓", "barra", "barra", 1),
        ing("2", "huevos", "huevos", 2),
        ing("1", "plátano", "platano", 1),
      ),
      yogurNuecesPera,
      { dish: "Dorada al horno con patatas", recipe: R.DORADA_PATATAS },
      preTortitas,
      { dish: "Hamburguesa casera con patatas al horno", recipe: R.BURGER_CASERA },
    ],
    [
      { dish: "Tortitas de avena con miel y fruta, y café con leche", recipe: R.TORTITAS_AVENA },
      cargaSabado,
      tostadasMermelada,
      cenaSabado,
    ],
    [
      desayunoPartido,
      antesPartido,
      comidaLibre,
      yogurFrutaAlmendras,
      { dish: "Salmón a la plancha con crema de zanahoria", recipe: R.SALMON_CREMA },
    ],
  ],

  // ── Semana C ─────────────────────────────────────────────────────────────
  [
    [
      cafePlatano,
      { dish: "Revuelto de 3 huevos con jamón y 2 tostadas", recipe: R.REVUELTO_JAMON },
      simple("1 yogur griego y 1 melocotón", ing("1", "yogur griego", "yogur-griego", 1), ing("1", "melocotón", "melocoton", 1)),
      { dish: "Ternera salteada con soja y arroz", recipe: R.TERNERA_SOJA },
      tostadaQuesoBatido,
      { dish: "Merluza en salsa de tomate con patata", recipe: R.MERLUZA_TOMATE },
    ],
    [
      cafePlatano,
      { dish: "Avena de la noche anterior con yogur, whey y fruta", recipe: R.OVERNIGHT },
      bocadilloPavo,
      { dish: "Pasta al pesto con pollo", recipe: R.PASTA_PESTO },
      preBocadillo,
      { dish: "Bol de arroz, ternera y alubias", recipe: R.BURRITO_BOWL },
    ],
    [
      cafePlatano,
      simple(
        "Bol de leche con 5 cucharadas de cereales y 1 cazo de whey, y 1 plátano",
        ing("1 vaso", "leche", "leche", 250),
        ing("5 cucharadas", "cereales", "cereales", 50),
        ing("1 cazo", "whey", "whey"),
        ing("1", "plátano", "platano", 1),
      ),
      simple("1 manzana y 12 anacardos", ing("1", "manzana", "manzana", 1), ing("12", "anacardos", "anacardos", 18)),
      { dish: "Dorada con boniato asado", recipe: R.DORADA_BONIATO },
      barritaMandarina,
      { dish: "Muslos de pollo al horno con calabaza", recipe: R.MUSLOS_CALABAZA },
    ],
    [
      cafePlatano,
      simple(
        "1 bagel con 3 lonchas de pavo y 2 de queso, y 1 yogur griego",
        ing("1", "bagel", "bagel", 1),
        ing("3", "lonchas de pavo", "pavo-fiambre", 3),
        ing("2", "lonchas de queso", "queso-lonchas", 2),
        ing("1", "yogur griego", "yogur-griego", 1),
      ),
      yogurMielPistachos,
      { dish: "Fideos de arroz salteados con ternera", recipe: R.WOK_FIDEOS },
      sandwichMixto,
      { dish: "Cuscús con pollo y calabacín", recipe: R.CUSCUS_POLLO },
      batido,
    ],
    [
      { dish: "Tortilla francesa de 3 huevos con queso, 2 tostadas y 1 plátano", recipe: R.TORTILLA_QUESO },
      simple("1 yogur griego y 1 pera", ing("1", "yogur griego", "yogur-griego", 1), ing("1", "pera", "pera", 1)),
      { dish: "Curry de garbanzos y pollo con arroz", recipe: R.CURRY_GARBANZOS },
      preTortitas,
      { dish: "Pizza rápida en tortilla de trigo", recipe: R.PIZZA_TORTILLA },
    ],
    [
      { dish: "Tortitas de avena con miel y fruta, y café con leche", recipe: R.TORTITAS_AVENA },
      cargaSabado,
      tostadasMermelada,
      cenaSabado,
    ],
    [
      desayunoPartido,
      antesPartido,
      comidaLibre,
      yogurFrutaAlmendras,
      { dish: "Lubina a la plancha con patata y zanahoria", recipe: R.LUBINA_PATATA },
    ],
  ],
];

export const WEEK_LABELS = ["A", "B", "C"] as const;

/** Cada semana del ciclo, día a día, con los platos puestos sobre su estructura. */
export const MEAL_PLANS: DayPlan[][] = WEEKS.map((week) =>
  FRAMES.map((frame, d) => ({
    load: frame.load,
    focus: frame.focus,
    meals: frame.slots.map((s, i) => {
      const dish = week[d][i];
      return {
        slot: s.slot,
        time: s.time,
        ...dish,
        note: dish.note ?? s.note,
        cantina: s.lunch ? CANTINA[frame.load] : undefined,
      };
    }),
  })),
);

/** El lunes con el que arranca la semana A. Las demás se cuentan desde aquí. */
const CYCLE_START: IsoDate = "2026-09-28";

/** Qué semana del ciclo (0 = A) toca en una fecha. */
export function cycleWeek(date: IsoDate): number {
  const monday = Date.parse(`${date}T12:00:00Z`) / 86_400_000 - weekdayIndex(date);
  const start = Date.parse(`${CYCLE_START}T12:00:00Z`) / 86_400_000;
  const weeks = Math.round((monday - start) / 7);
  return ((weeks % 3) + 3) % 3;
}

/** Las reglas que no dependen del día. */
export const RULES: { title: string; body: string }[] = [
  {
    title: "Cómo medir sin báscula",
    body: "El arroz y la avena, en cucharadas soperas colmadas (una de arroz ≈ 20 g crudo; una de avena ≈ 10 g). La pasta, por fracción del paquete de 500 g. La carne y el pescado, por pieza: en la carnicería y la pescadería pide filetes o lomos de unos 150–200 g, y así ya viene medido. El aceite, en cucharadas.",
  },
  {
    title: "En la cantina",
    body: "El segundo siempre es la proteína, y entero. Los días de carga alta, pasta de primero y dos panecillos; los de carga media, crema o gazpacho y guarnición de patata o arroz. De postre, yogur o fruta; el flan, cuando haya partido cerca.",
  },
  {
    title: "Verdura",
    body: "Tu lista es corta, así que se usa mucho: crema de calabaza, calabacín o zanahoria, y tomate y cebolla en los sofritos. La fruta hace el resto: dos o tres piezas al día.",
  },
  {
    title: "Suplementos, agua y cubatas",
    body: "Creatina 5 g al día, siempre. Whey cuando una toma se quede corta de proteína. Coca-Cola Zero, hasta las 17:00 los días de entreno. Tres litros de agua, uno más con fútbol. El cubata ocasional, nunca la víspera del partido.",
  },
];
