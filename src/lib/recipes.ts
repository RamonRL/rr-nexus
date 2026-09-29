/**
 * Recetas y productos de la compra del plan de Nutrición.
 *
 * Cada ingrediente lleva dos caras: cómo se lee en la receta ("1 pechuga
 * grande") y cuánto suma en la lista de la compra (200 g de pechuga). La
 * segunda es la que permite sacar la compra de dos o tres semanas de golpe.
 *
 * Las cantidades son de una ración, ya ajustada a la carga del día en que va
 * el plato. Los que no llevan `buy` (sal, pimienta, agua) no se compran.
 */

export type Section =
  | "Carne y pescado"
  | "Charcutería y lácteos"
  | "Fruta y verdura"
  | "Panadería"
  | "Despensa";

export type Product = {
  name: string;
  /** `check`: no se cuenta, solo se comprueba que haya en casa. */
  unit: "g" | "ml" | "ud" | "check";
  section: Section;
  /** Caduca en días: se compra semana a semana, no para toda la tanda. */
  fresh?: boolean;
  /** Tamaño del envase en la unidad del producto, y cómo se llama. */
  pack?: [number, string];
};

export const PRODUCTS = {
  // Carne y pescado
  pollo: { name: "Pechuga de pollo", unit: "g", section: "Carne y pescado", fresh: true },
  "muslo-pollo": { name: "Muslos de pollo deshuesados", unit: "ud", section: "Carne y pescado", fresh: true },
  pavo: { name: "Filetes de pechuga de pavo", unit: "g", section: "Carne y pescado", fresh: true },
  "ternera-picada": { name: "Carne picada de ternera", unit: "g", section: "Carne y pescado", fresh: true, pack: [400, "bandeja"] },
  "ternera-filete": { name: "Filetes de ternera", unit: "g", section: "Carne y pescado", fresh: true },
  hamburguesa: { name: "Hamburguesas de ternera", unit: "ud", section: "Carne y pescado", fresh: true },
  lomo: { name: "Lomo de cerdo en filetes", unit: "g", section: "Carne y pescado", fresh: true },
  solomillo: { name: "Solomillo de cerdo", unit: "g", section: "Carne y pescado", fresh: true },
  salmon: { name: "Lomos de salmón", unit: "g", section: "Carne y pescado", fresh: true },
  merluza: { name: "Lomos de merluza", unit: "g", section: "Carne y pescado", fresh: true },
  bacalao: { name: "Lomos de bacalao fresco", unit: "g", section: "Carne y pescado", fresh: true },
  lubina: { name: "Lubina en filetes", unit: "g", section: "Carne y pescado", fresh: true },
  dorada: { name: "Dorada en filetes", unit: "g", section: "Carne y pescado", fresh: true },

  // Charcutería y lácteos
  huevos: { name: "Huevos", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [12, "docena"] },
  "jamon-serrano": { name: "Jamón serrano (lonchas)", unit: "ud", section: "Charcutería y lácteos", pack: [10, "sobre"] },
  "jamon-cocido": { name: "Jamón cocido (lonchas)", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [10, "sobre"] },
  "pavo-fiambre": { name: "Fiambre de pavo (lonchas)", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [10, "sobre"] },
  bacon: { name: "Bacon en tiras", unit: "g", section: "Charcutería y lácteos", fresh: true, pack: [150, "paquete"] },
  "salmon-ahumado": { name: "Salmón ahumado", unit: "g", section: "Charcutería y lácteos", fresh: true, pack: [100, "sobre"] },
  leche: { name: "Leche", unit: "ml", section: "Charcutería y lácteos", pack: [1000, "brik"] },
  "yogur-griego": { name: "Yogur griego", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [4, "pack"] },
  "yogur-natural": { name: "Yogur natural", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [4, "pack"] },
  "queso-batido": { name: "Queso fresco batido", unit: "g", section: "Charcutería y lácteos", fresh: true, pack: [500, "tarrina"] },
  "queso-fresco": { name: "Queso fresco en porciones", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [3, "pack"] },
  "queso-lonchas": { name: "Queso en lonchas", unit: "ud", section: "Charcutería y lácteos", fresh: true, pack: [10, "sobre"] },
  "queso-untar": { name: "Queso de untar", unit: "g", section: "Charcutería y lácteos", fresh: true, pack: [200, "tarrina"] },
  mozzarella: { name: "Mozzarella (bolas)", unit: "ud", section: "Charcutería y lácteos", fresh: true },
  parmesano: { name: "Parmesano rallado", unit: "g", section: "Charcutería y lácteos", pack: [100, "bolsa"] },
  nata: { name: "Nata para cocinar", unit: "ml", section: "Charcutería y lácteos", pack: [200, "brik"] },

  // Fruta y verdura
  platano: { name: "Plátanos", unit: "ud", section: "Fruta y verdura", fresh: true },
  manzana: { name: "Manzanas", unit: "ud", section: "Fruta y verdura", fresh: true },
  pera: { name: "Peras", unit: "ud", section: "Fruta y verdura", fresh: true },
  melocoton: { name: "Melocotones", unit: "ud", section: "Fruta y verdura", fresh: true },
  mandarina: { name: "Mandarinas", unit: "ud", section: "Fruta y verdura", fresh: true },
  fruta: { name: "Fruta de temporada (piña, melón, sandía…)", unit: "ud", section: "Fruta y verdura", fresh: true },
  calabacin: { name: "Calabacines", unit: "ud", section: "Fruta y verdura", fresh: true },
  zanahoria: { name: "Zanahorias", unit: "ud", section: "Fruta y verdura", fresh: true },
  cebolla: { name: "Cebollas", unit: "ud", section: "Fruta y verdura" },
  calabaza: { name: "Calabaza (en trozos)", unit: "ud", section: "Fruta y verdura", fresh: true, pack: [4, "calabaza"] },
  patata: { name: "Patatas", unit: "ud", section: "Fruta y verdura" },
  boniato: { name: "Boniatos", unit: "ud", section: "Fruta y verdura" },
  tomate: { name: "Tomates", unit: "ud", section: "Fruta y verdura", fresh: true },
  ajo: { name: "Ajo", unit: "check", section: "Fruta y verdura" },

  // Panadería
  barra: { name: "Pan de barra (en tercios)", unit: "ud", section: "Panadería", fresh: true, pack: [3, "barra"] },
  "pan-integral": { name: "Pan integral (rebanadas)", unit: "ud", section: "Panadería", fresh: true, pack: [12, "pan"] },
  "pan-molde": { name: "Pan de molde (rebanadas)", unit: "ud", section: "Panadería", fresh: true, pack: [20, "paquete"] },
  "pan-hamburguesa": { name: "Pan de hamburguesa", unit: "ud", section: "Panadería", fresh: true, pack: [4, "paquete"] },
  bagel: { name: "Bagels", unit: "ud", section: "Panadería", pack: [4, "paquete (se congelan)"] },
  "tortillas-trigo": { name: "Tortillas de trigo", unit: "ud", section: "Panadería", pack: [8, "paquete"] },

  // Despensa
  arroz: { name: "Arroz", unit: "g", section: "Despensa", pack: [1000, "paquete"] },
  basmati: { name: "Arroz basmati", unit: "g", section: "Despensa", pack: [1000, "paquete"] },
  pasta: { name: "Pasta (macarrones, espaguetis…)", unit: "g", section: "Despensa", pack: [500, "paquete"] },
  noquis: { name: "Ñoquis", unit: "g", section: "Despensa", pack: [500, "paquete"] },
  cuscus: { name: "Cuscús", unit: "g", section: "Despensa", pack: [500, "paquete"] },
  "fideos-arroz": { name: "Fideos de arroz", unit: "g", section: "Despensa", pack: [250, "paquete"] },
  avena: { name: "Copos de avena", unit: "g", section: "Despensa", pack: [500, "paquete"] },
  cereales: { name: "Cereales de desayuno", unit: "g", section: "Despensa", pack: [375, "caja"] },
  "tortitas-arroz": { name: "Tortitas de arroz", unit: "ud", section: "Despensa", pack: [20, "paquete"] },
  lentejas: { name: "Lentejas cocidas", unit: "ud", section: "Despensa", pack: [1, "bote de 400 g"] },
  garbanzos: { name: "Garbanzos cocidos", unit: "ud", section: "Despensa", pack: [1, "bote de 400 g"] },
  "alubias-rojas": { name: "Alubias rojas cocidas", unit: "ud", section: "Despensa", pack: [1, "bote de 400 g"] },
  atun: { name: "Atún al natural", unit: "ud", section: "Despensa", pack: [3, "pack de 3 latas"] },
  "tomate-frito": { name: "Tomate frito", unit: "g", section: "Despensa", pack: [400, "brik"] },
  pesto: { name: "Pesto", unit: "g", section: "Despensa", pack: [190, "tarro"] },
  soja: { name: "Salsa de soja", unit: "check", section: "Despensa" },
  mayonesa: { name: "Mayonesa o alioli", unit: "check", section: "Despensa" },
  miel: { name: "Miel", unit: "check", section: "Despensa" },
  mermelada: { name: "Mermelada", unit: "check", section: "Despensa" },
  "crema-cacahuete": { name: "Crema de cacahuete", unit: "g", section: "Despensa", pack: [350, "tarro"] },
  nueces: { name: "Nueces peladas", unit: "g", section: "Despensa", pack: [200, "bolsa"] },
  almendras: { name: "Almendras", unit: "g", section: "Despensa", pack: [200, "bolsa"] },
  anacardos: { name: "Anacardos", unit: "g", section: "Despensa", pack: [200, "bolsa"] },
  pistachos: { name: "Pistachos pelados", unit: "g", section: "Despensa", pack: [150, "bolsa"] },
  aceite: { name: "Aceite de oliva", unit: "ml", section: "Despensa", pack: [1000, "botella"] },
  whey: { name: "Whey", unit: "check", section: "Despensa" },
  creatina: { name: "Creatina", unit: "check", section: "Despensa" },
  cafe: { name: "Café", unit: "check", section: "Despensa" },
  especias: { name: "Especias: curry, pimentón, comino, orégano, colorante", unit: "check", section: "Despensa" },
  barrita: { name: "Barritas de proteína", unit: "ud", section: "Despensa" },
  gominolas: { name: "Gominolas", unit: "check", section: "Despensa" },
  isotonica: { name: "Bebida isotónica", unit: "ud", section: "Despensa" },
} satisfies Record<string, Product>;

export type ProductId = keyof typeof PRODUCTS;

export type Ingredient = {
  qty: string;
  item: string;
  /** Lo que suma en la lista de la compra, en la unidad del producto. */
  buy?: [ProductId, number];
};

/** Un ingrediente: cómo se lee y, si se compra, cuánto suma. */
export function ing(qty: string, item: string, id?: ProductId, amount = 0): Ingredient {
  return id ? { qty, item, buy: [id, amount] } : { qty, item };
}

export type Recipe = {
  name: string;
  minutes: number;
  ingredients: Ingredient[];
  steps: string[];
  tip?: string;
};

/* ── Medidas comunes ─────────────────────────────────────────────────────── */

const CDA_ACEITE = ing("1 cucharada", "aceite de oliva", "aceite", 10);
const CDTA_ACEITE = ing("1 cucharadita", "aceite de oliva", "aceite", 5);
const ESPECIAS = (which: string) => ing("al gusto", which, "especias");
const arroz = (cdas: number) => ing(`${cdas} cucharadas colmadas`, `arroz (≈ ${cdas * 20} g crudo)`, "arroz", cdas * 20);
const pasta = (g: number) =>
  ing(g >= 120 ? "¼ de paquete de 500 g" : "⅕ de paquete de 500 g", `pasta (≈ ${g} g)`, "pasta", g);

/* ── Semana A ─────────────────────────────────────────────────────────────── */

export const REVUELTO_JAMON: Recipe = {
  name: "Revuelto de jamón con tostadas",
  minutes: 8,
  ingredients: [
    ing("3", "huevos", "huevos", 3),
    ing("3 lonchas", "jamón serrano", "jamon-serrano", 3),
    ing("2 rebanadas", "pan integral", "pan-integral", 2),
    CDTA_ACEITE,
    ing("1 taza", "café con leche", "leche", 100),
  ],
  steps: [
    "Pon el pan a tostar.",
    "Corta el jamón en tiras y pásalo 30 segundos por la sartén con el aceite, a fuego medio.",
    "Bate los huevos con una pizca de sal, échalos y remueve sin parar hasta que cuajen pero sigan jugosos, unos 2 minutos.",
    "Sírvelo sobre las tostadas.",
  ],
};

export const POLLO_CURRY: Recipe = {
  name: "Pollo al curry con arroz y calabacín",
  minutes: 25,
  ingredients: [
    ing("1 pechuga grande", "pollo (≈ 200 g)", "pollo", 200),
    ing("4 cucharadas colmadas", "arroz basmati (≈ 80 g crudo)", "basmati", 80),
    ing("½", "calabacín", "calabacin", 0.5),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("3 cucharadas", "nata para cocinar", "nata", 45),
    ESPECIAS("1 cucharada de curry"),
    CDA_ACEITE,
  ],
  steps: [
    "Cuece el arroz en el doble de su volumen de agua con sal, 12 minutos, y déjalo reposar tapado.",
    "Mientras, corta el pollo en dados, la cebolla en juliana y el calabacín en medias lunas.",
    "Sofríe la cebolla con el aceite 4 minutos. Añade el pollo y dóralo por fuera, 5 minutos.",
    "Echa el calabacín y el curry, remueve un minuto y añade la nata con un chorrito de agua.",
    "Deja que espese 5 minutos a fuego bajo y sirve con el arroz.",
  ],
};

export const LOMO_PATATA: Recipe = {
  name: "Lomo con patata al horno y zanahoria",
  minutes: 35,
  ingredients: [
    ing("2 filetes gruesos", "lomo de cerdo (≈ 200 g)", "lomo", 200),
    ing("1 grande", "patata", "patata", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    CDA_ACEITE,
    ESPECIAS("sal, pimentón y ajo en polvo"),
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Corta la patata en gajos y la zanahoria en bastones. Mézclalos en la bandeja con el aceite, sal y pimentón.",
    "Hornea 25 minutos, dándoles la vuelta a mitad.",
    "En los últimos 5 minutos, haz el lomo a la plancha con sal y ajo en polvo, 2 minutos por cada lado.",
  ],
};

export const AVENA_WHEY: Recipe = {
  name: "Avena con whey, plátano y cacahuete",
  minutes: 5,
  ingredients: [
    ing("8 cucharadas colmadas", "copos de avena (≈ 80 g)", "avena", 80),
    ing("1 vaso y medio", "leche (≈ 300 ml)", "leche", 300),
    ing("1 cazo", "whey", "whey"),
    ing("1", "plátano", "platano", 1),
    ing("1 cucharada", "crema de cacahuete", "crema-cacahuete", 15),
  ],
  steps: [
    "Pon la avena con la leche en un bol grande y mételo al microondas 2 minutos, removiendo a mitad.",
    "Deja que se enfríe un minuto y mezcla el whey (en caliente del todo se apelmaza).",
    "Corta el plátano por encima y termina con la crema de cacahuete.",
  ],
  tip: "Si vas justo: deja la avena con la leche en la nevera la noche antes y se come fría.",
};

export const BOLONESA: Recipe = {
  name: "Pasta boloñesa",
  minutes: 25,
  ingredients: [
    pasta(120),
    ing("½ bandeja de 400 g", "carne picada de ternera", "ternera-picada", 200),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("5 cucharadas", "tomate frito", "tomate-frito", 75),
    ing("2 cucharadas", "parmesano rallado", "parmesano", 15),
    CDA_ACEITE,
  ],
  steps: [
    "Pon a hervir agua con sal para la pasta.",
    "Pica la cebolla y ralla la zanahoria. Sofríelas con el aceite 5 minutos.",
    "Añade la carne, sube el fuego y desmenúzala con la cuchara hasta que pierda el rosa, 5 minutos.",
    "Echa el tomate frito, sal y orégano, y deja a fuego bajo 10 minutos.",
    "Cuece la pasta el tiempo del paquete, escúrrela y mézclala con la salsa. Parmesano por encima.",
  ],
};

export const ARROZ_SALTEADO: Recipe = {
  name: "Arroz salteado con pollo y huevo",
  minutes: 20,
  ingredients: [
    arroz(5),
    ing("1 pechuga grande", "pollo (≈ 200 g)", "pollo", 200),
    ing("2", "huevos", "huevos", 2),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("2 cucharadas", "salsa de soja", "soja"),
    CDA_ACEITE,
    ing("1", "yogur natural, de postre", "yogur-natural", 1),
  ],
  steps: [
    "Cuece el arroz 12 minutos y escúrrelo. (Mejor aún: arroz cocido del día anterior, que se saltea sin pegarse.)",
    "Corta el pollo en tiras y la zanahoria en dados pequeños.",
    "En una sartén grande con el aceite, dora el pollo 5 minutos y apártalo a un lado.",
    "Casca los huevos en el hueco libre y revuélvelos hasta que cuajen.",
    "Añade el arroz y la zanahoria, echa la soja y saltea todo junto 3 minutos a fuego fuerte.",
  ],
  tip: "Después de entrenar entra rápido: si llegas con hambre, cuece el arroz antes de irte.",
};

export const SALMON_BONIATO: Recipe = {
  name: "Salmón al horno con boniato y calabaza",
  minutes: 35,
  ingredients: [
    ing("1 lomo de pescadería", "salmón (≈ 150 g)", "salmon", 150),
    ing("1 mediano", "boniato", "boniato", 1),
    ing("1 trozo", "calabaza, del tamaño del boniato", "calabaza", 1),
    CDA_ACEITE,
    ESPECIAS("sal, pimienta y eneldo"),
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Pela el boniato y la calabaza y córtalos en dados. A la bandeja con el aceite y sal, 20 minutos.",
    "Pon el salmón en la misma bandeja con sal y pimienta, y hornea 12 minutos más.",
  ],
};

export const HAMBURGUESA_CREMA: Recipe = {
  name: "Hamburguesa en plato con crema de calabacín",
  minutes: 25,
  ingredients: [
    ing("2", "hamburguesas de ternera de carnicería (≈ 200 g)", "hamburguesa", 2),
    ing("1", "calabacín", "calabacin", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1 porción", "queso fresco", "queso-fresco", 1),
    ing("1 mediana", "patata", "patata", 1),
    CDA_ACEITE,
  ],
  steps: [
    "Crema: sofríe la cebolla con el aceite 3 minutos, añade el calabacín en trozos y la patata pelada en dados.",
    "Cubre justo con agua, sal, y cuece 15 minutos.",
    "Tritúralo con el queso: queda cremoso sin necesidad de nata.",
    "Mientras, haz las hamburguesas a la plancha, 3–4 minutos por lado.",
  ],
  tip: "La crema da para dos cenas: guarda la otra mitad.",
};

export const ARROZ_POLLO: Recipe = {
  name: "Arroz con pollo, tipo paella rápida",
  minutes: 30,
  ingredients: [
    arroz(5),
    ing("2", "muslos de pollo deshuesados", "muslo-pollo", 2),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("2 cucharadas", "tomate frito", "tomate-frito", 30),
    ESPECIAS("colorante o azafrán, y pimentón"),
    CDA_ACEITE,
  ],
  steps: [
    "Dora el pollo troceado con el aceite y sal en una sartén ancha, 5 minutos.",
    "Añade la cebolla picada y la zanahoria en dados, 3 minutos más.",
    "Echa el tomate, el pimentón y el colorante; remueve y añade el arroz.",
    "Cubre con el triple de agua caliente que de arroz y cuece 17 minutos sin remover.",
    "Reposa tapado 3 minutos.",
  ],
};

export const PASTA_ATUN: Recipe = {
  name: "Pasta con atún, tomate y mozzarella",
  minutes: 15,
  ingredients: [
    pasta(120),
    ing("2 latas pequeñas", "atún al natural", "atun", 2),
    ing("5 cucharadas", "tomate frito", "tomate-frito", 75),
    ing("½ bola", "mozzarella", "mozzarella", 0.5),
  ],
  steps: [
    "Cuece la pasta el tiempo del paquete.",
    "Escúrrela y, en la misma olla, mézclala con el tomate y el atún escurrido.",
    "Trocea la mozzarella por encima y tapa un minuto para que se funda.",
  ],
  tip: "Poca grasa a propósito: a las 21:15 tienes que correr.",
};

export const TORTILLA_QUESO: Recipe = {
  name: "Tortilla francesa con queso",
  minutes: 6,
  ingredients: [
    ing("3", "huevos", "huevos", 3),
    ing("2 lonchas", "queso", "queso-lonchas", 2),
    ing("2 rebanadas", "pan integral", "pan-integral", 2),
    CDTA_ACEITE,
    ing("1", "plátano", "platano", 1),
  ],
  steps: [
    "Bate los huevos con sal.",
    "Calienta el aceite en una sartén pequeña a fuego medio y echa el huevo.",
    "Cuando cuaje la base, pon el queso en una mitad, dobla y dale 30 segundos más.",
  ],
};

export const LENTEJAS: Recipe = {
  name: "Lentejas estofadas con lomo",
  minutes: 20,
  ingredients: [
    ing("1 bote de 400 g", "lentejas cocidas", "lentejas", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1 diente", "ajo", "ajo"),
    ing("2 cucharadas", "tomate frito", "tomate-frito", 30),
    ESPECIAS("1 cucharadita de pimentón"),
    ing("1 filete", "lomo de cerdo, a la plancha aparte", "lomo", 100),
    CDA_ACEITE,
  ],
  steps: [
    "Pica la cebolla, el ajo y la zanahoria, y sofríelos con el aceite 5 minutos.",
    "Añade el pimentón (fuera del fuego, que se quema) y el tomate.",
    "Echa las lentejas lavadas y un vaso de agua. Cuece 10 minutos a fuego bajo.",
    "Haz el filete a la plancha mientras tanto.",
  ],
  tip: "Con bote de legumbre cocida se tarda veinte minutos, no dos horas.",
};

export const WRAPS_POLLO: Recipe = {
  name: "Wraps de pollo con queso",
  minutes: 15,
  ingredients: [
    ing("3", "tortillas de trigo", "tortillas-trigo", 3),
    ing("1 pechuga grande", "pollo (≈ 200 g)", "pollo", 200),
    ing("3 lonchas", "queso", "queso-lonchas", 3),
    ing("1", "tomate", "tomate", 1),
    ing("1 cucharada", "mayonesa o alioli", "mayonesa"),
    ESPECIAS("pimentón y comino"),
  ],
  steps: [
    "Corta el pollo en tiras, sazónalo con las especias y hazlo a la plancha, 6 minutos.",
    "Calienta las tortillas 20 segundos en la sartén.",
    "Rellena con el pollo, el queso, el tomate en rodajas y la salsa, y enrolla.",
  ],
};

export const TORTITAS_AVENA: Recipe = {
  name: "Tortitas de avena",
  minutes: 15,
  ingredients: [
    ing("6 cucharadas colmadas", "copos de avena (≈ 60 g)", "avena", 60),
    ing("2", "huevos", "huevos", 2),
    ing("1", "plátano maduro", "platano", 1),
    ing("½ vaso", "leche", "leche", 100),
    ing("2 cucharadas", "miel", "miel"),
    ing("1 pieza", "fruta de temporada", "fruta", 1),
  ],
  steps: [
    "Tritura la avena, los huevos, el plátano y la leche hasta que quede una masa lisa.",
    "Calienta una sartén antiadherente a fuego medio con una gota de aceite.",
    "Echa un cazo de masa; cuando salgan burbujas arriba (1–2 minutos), dale la vuelta.",
    "Sirve con la miel y la fruta troceada.",
  ],
};

export const MERLUZA_CALABAZA: Recipe = {
  name: "Merluza con crema de calabaza",
  minutes: 30,
  ingredients: [
    ing("1 trozo grande", "calabaza", "calabaza", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1 porción", "queso fresco", "queso-fresco", 1),
    ing("2 lomos", "merluza (≈ 200 g)", "merluza", 200),
    CDA_ACEITE,
  ],
  steps: [
    "Sofríe la cebolla 3 minutos, añade la calabaza y la zanahoria peladas en trozos.",
    "Cubre justo con agua, sal, y cuece 15 minutos. Tritura con el queso.",
    "Haz la merluza a la plancha con sal, 3 minutos por lado.",
  ],
};

/* ── Semana B ─────────────────────────────────────────────────────────────── */

export const HUEVOS_BACON: Recipe = {
  name: "Huevos a la plancha con bacon y tostadas",
  minutes: 8,
  ingredients: [
    ing("3", "huevos", "huevos", 3),
    ing("3 tiras", "bacon", "bacon", 40),
    ing("2 rebanadas", "pan integral", "pan-integral", 2),
    ing("1 taza", "café con leche", "leche", 100),
  ],
  steps: [
    "Pon el pan a tostar.",
    "Haz el bacon en la sartén sin aceite, 2 minutos por lado: suelta su propia grasa.",
    "En esa misma grasa, cuaja los huevos a fuego medio, 2–3 minutos, tapando para que se haga la clara de arriba.",
  ],
};

export const PAVO_CUSCUS: Recipe = {
  name: "Pavo al ajillo con cuscús y calabacín",
  minutes: 15,
  ingredients: [
    ing("2 filetes", "pechuga de pavo (≈ 200 g)", "pavo", 200),
    ing("5 cucharadas colmadas", "cuscús (≈ 80 g)", "cuscus", 80),
    ing("½", "calabacín", "calabacin", 0.5),
    ing("2 dientes", "ajo", "ajo"),
    CDA_ACEITE,
  ],
  steps: [
    "Pon el cuscús en un bol con el mismo volumen de agua hirviendo y sal. Tápalo 5 minutos y suéltalo con un tenedor.",
    "Corta el pavo en tiras y el calabacín en dados.",
    "Dora los ajos laminados en el aceite, añade el pavo y saltea 4 minutos. Echa el calabacín y 3 minutos más.",
    "Sirve sobre el cuscús.",
  ],
};

export const BACALAO_PANADERA: Recipe = {
  name: "Bacalao al horno con patata panadera",
  minutes: 35,
  ingredients: [
    ing("1 lomo grande", "bacalao fresco (≈ 200 g)", "bacalao", 200),
    ing("1 grande", "patata", "patata", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    CDA_ACEITE,
    ESPECIAS("sal, pimentón y perejil"),
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Corta la patata en rodajas finas y la cebolla en juliana. A la bandeja con el aceite y sal, 20 minutos.",
    "Pon el bacalao encima con pimentón y hornea 10 minutos más.",
  ],
};

export const BOL_YOGUR: Recipe = {
  name: "Bol de yogur, avena y whey",
  minutes: 3,
  ingredients: [
    ing("2", "yogures griegos", "yogur-griego", 2),
    ing("6 cucharadas colmadas", "copos de avena (≈ 60 g)", "avena", 60),
    ing("1 cazo", "whey", "whey"),
    ing("1", "plátano", "platano", 1),
    ing("1 cucharada", "miel", "miel"),
  ],
  steps: [
    "Mezcla el whey con los yogures hasta que no queden grumos.",
    "Añade la avena y el plátano en rodajas, y termina con la miel.",
  ],
  tip: "Si lo preparas la noche antes, la avena se hidrata y queda como unas natillas.",
};

export const MACARRONES_POLLO: Recipe = {
  name: "Macarrones con pollo, tomate y queso",
  minutes: 20,
  ingredients: [
    pasta(120),
    ing("1 pechuga grande", "pollo (≈ 200 g)", "pollo", 200),
    ing("5 cucharadas", "tomate frito", "tomate-frito", 75),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("2 cucharadas", "parmesano rallado", "parmesano", 15),
    CDA_ACEITE,
  ],
  steps: [
    "Cuece los macarrones el tiempo del paquete.",
    "Mientras, sofríe la cebolla picada 4 minutos y añade el pollo en dados, 5 minutos.",
    "Echa el tomate y orégano, y mezcla con la pasta escurrida. Parmesano por encima.",
  ],
};

export const ARROZ_CUBANA: Recipe = {
  name: "Arroz a la cubana con lomo",
  minutes: 20,
  ingredients: [
    arroz(5),
    ing("2", "huevos", "huevos", 2),
    ing("1 filete", "lomo de cerdo (≈ 100 g)", "lomo", 100),
    ing("4 cucharadas", "tomate frito", "tomate-frito", 60),
    CDA_ACEITE,
    ing("1", "plátano, a la plancha o de postre", "platano", 1),
  ],
  steps: [
    "Cuece el arroz 12 minutos y escúrrelo.",
    "Haz el lomo a la plancha con sal, 2 minutos por lado.",
    "Fríe los huevos en el aceite.",
    "Sirve el arroz con el tomate caliente por encima, los huevos y el lomo al lado.",
  ],
  tip: "El plátano a la plancha, como en la receta de siempre, es el hidrato rápido que pide el post-entreno.",
};

export const SOLOMILLO_PURE: Recipe = {
  name: "Solomillo de cerdo con puré de patata y zanahoria",
  minutes: 25,
  ingredients: [
    ing("½ pieza", "solomillo de cerdo (≈ 200 g)", "solomillo", 200),
    ing("1 grande", "patata", "patata", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("1 chorrito", "leche", "leche", 50),
    ing("1 nuez", "mantequilla, o una cucharada de aceite", "aceite", 10),
  ],
  steps: [
    "Pela y trocea la patata y la zanahoria, y cuécelas en agua con sal 15 minutos.",
    "Mientras, corta el solomillo en medallones de dos dedos y hazlos a la plancha, 3 minutos por lado.",
    "Escurre la patata y la zanahoria y aplástalas con la leche y la mantequilla.",
  ],
};

export const TORTILLA_JAMON_CREMA: Recipe = {
  name: "Tortilla de jamón con crema de zanahoria",
  minutes: 25,
  ingredients: [
    ing("3", "huevos", "huevos", 3),
    ing("3 lonchas", "jamón serrano", "jamon-serrano", 3),
    ing("3", "zanahorias", "zanahoria", 3),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1 porción", "queso fresco", "queso-fresco", 1),
    ing("1 pequeña", "patata", "patata", 1),
    CDA_ACEITE,
  ],
  steps: [
    "Crema: sofríe la cebolla, añade la zanahoria y la patata en trozos, cubre con agua y sal y cuece 15 minutos. Tritura con el queso.",
    "Tortilla: bate los huevos, echa el jamón en tiras y cuájala en una sartén pequeña con unas gotas de aceite.",
  ],
  tip: "La crema da para dos: guárdate la mitad para el domingo.",
};

export const GARBANZOS_POLLO: Recipe = {
  name: "Garbanzos salteados con pollo y pimentón",
  minutes: 15,
  ingredients: [
    ing("1 bote de 400 g", "garbanzos cocidos", "garbanzos", 1),
    ing("1 pechuga", "pollo (≈ 150 g)", "pollo", 150),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("1", "zanahoria", "zanahoria", 1),
    ESPECIAS("pimentón y comino"),
    CDA_ACEITE,
    ing("⅓ de barra", "pan", "barra", 1),
  ],
  steps: [
    "Lava y escurre los garbanzos.",
    "Sofríe la cebolla y la zanahoria picadas 5 minutos, añade el pollo en dados y dóralo.",
    "Echa los garbanzos, el pimentón y el comino, y saltea 4 minutos a fuego fuerte hasta que se tuesten un poco.",
  ],
};

export const NOQUIS_PESTO: Recipe = {
  name: "Ñoquis al pesto con pollo",
  minutes: 12,
  ingredients: [
    ing("½ paquete de 500 g", "ñoquis", "noquis", 250),
    ing("1 pechuga", "pollo (≈ 150 g)", "pollo", 150),
    ing("2 cucharadas", "pesto", "pesto", 40),
    ing("1 cucharada", "parmesano", "parmesano", 10),
  ],
  steps: [
    "Haz el pollo en dados a la plancha con sal, 6 minutos.",
    "Cuece los ñoquis: están cuando suben a la superficie, unos 2 minutos.",
    "Escúrrelos y mézclalos con el pesto y el pollo. Parmesano por encima.",
  ],
};

export const DORADA_PATATAS: Recipe = {
  name: "Dorada al horno con patatas",
  minutes: 35,
  ingredients: [
    ing("2 filetes", "dorada (≈ 200 g)", "dorada", 200),
    ing("2 medianas", "patatas", "patata", 2),
    ing("½", "cebolla", "cebolla", 0.5),
    CDA_ACEITE,
    ing("⅓ de barra", "pan", "barra", 1),
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Patatas en rodajas y cebolla en juliana, con el aceite y sal, 25 minutos.",
    "Pon los filetes de dorada encima, con la piel hacia arriba, y 8 minutos más.",
  ],
};

export const BURGER_CASERA: Recipe = {
  name: "Hamburguesa casera con patatas al horno",
  minutes: 30,
  ingredients: [
    ing("2", "hamburguesas de ternera", "hamburguesa", 2),
    ing("2", "panes de hamburguesa", "pan-hamburguesa", 2),
    ing("2 lonchas", "queso", "queso-lonchas", 2),
    ing("1", "tomate", "tomate", 1),
    ing("1 grande", "patata", "patata", 1),
    ing("1 cucharada", "ketchup o mayonesa", "mayonesa"),
    CDA_ACEITE,
  ],
  steps: [
    "Patata en gajos con el aceite y sal, al horno a 220 °C durante 25 minutos.",
    "En los últimos 5, haz las hamburguesas a la plancha y pon el queso encima el último minuto.",
    "Monta con el pan tostado, el tomate y la salsa.",
  ],
  tip: "Es la cena más apetecible de la semana a propósito: la del viernes, después de entrenar.",
};

export const SALMON_CREMA: Recipe = {
  name: "Salmón a la plancha con crema de zanahoria",
  minutes: 10,
  ingredients: [
    ing("1 lomo", "salmón (≈ 150 g)", "salmon", 150),
    ing("½ de la del miércoles", "crema de zanahoria"),
    ing("1 rebanada", "pan integral", "pan-integral", 1),
  ],
  steps: [
    "Calienta la crema que guardaste el miércoles.",
    "Haz el salmón a la plancha, con la piel hacia abajo, 4 minutos y 2 por el otro lado.",
  ],
};

/* ── Semana C ─────────────────────────────────────────────────────────────── */

export const TERNERA_SOJA: Recipe = {
  name: "Ternera salteada con soja y arroz",
  minutes: 20,
  ingredients: [
    ing("2 filetes", "ternera (≈ 200 g)", "ternera-filete", 200),
    arroz(4),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("2 cucharadas", "salsa de soja", "soja"),
    CDA_ACEITE,
  ],
  steps: [
    "Cuece el arroz 12 minutos.",
    "Corta la ternera en tiras finas, la cebolla en juliana y la zanahoria en bastones finos.",
    "Saltea la ternera a fuego muy fuerte con el aceite, 2 minutos, y sácala.",
    "En la misma sartén, la cebolla y la zanahoria 4 minutos. Vuelve a echar la carne con la soja, un minuto.",
  ],
};

export const MERLUZA_TOMATE: Recipe = {
  name: "Merluza en salsa de tomate con patata",
  minutes: 25,
  ingredients: [
    ing("2 lomos", "merluza (≈ 200 g)", "merluza", 200),
    ing("1 grande", "patata", "patata", 1),
    ing("5 cucharadas", "tomate frito", "tomate-frito", 75),
    ing("½", "cebolla", "cebolla", 0.5),
    CDA_ACEITE,
  ],
  steps: [
    "Pela la patata, córtala en rodajas gruesas y cuécela en agua con sal, 15 minutos.",
    "Sofríe la cebolla picada, añade el tomate y un poco de agua.",
    "Mete la merluza en la salsa, tapa y deja 6 minutos a fuego bajo. Sirve con la patata.",
  ],
};

export const OVERNIGHT: Recipe = {
  name: "Avena de la noche anterior",
  minutes: 3,
  ingredients: [
    ing("8 cucharadas colmadas", "copos de avena (≈ 80 g)", "avena", 80),
    ing("1 vaso", "leche", "leche", 200),
    ing("1", "yogur griego", "yogur-griego", 1),
    ing("1 cazo", "whey", "whey"),
    ing("1", "manzana rallada o plátano", "manzana", 1),
    ing("5", "nueces", "nueces", 20),
  ],
  steps: [
    "La noche antes: mezcla la avena, la leche, el yogur y el whey en un táper.",
    "Por la mañana, añade la fruta y las nueces. Se come frío, sin tocar el fuego.",
  ],
};

export const PASTA_PESTO: Recipe = {
  name: "Pasta al pesto con pollo",
  minutes: 15,
  ingredients: [
    pasta(120),
    ing("1 pechuga grande", "pollo (≈ 200 g)", "pollo", 200),
    ing("2 cucharadas", "pesto", "pesto", 40),
    ing("1 cucharada", "parmesano", "parmesano", 10),
  ],
  steps: [
    "Cuece la pasta el tiempo del paquete.",
    "Haz el pollo en dados a la plancha con sal, 6 minutos.",
    "Mezcla la pasta escurrida con el pesto, un chorrito del agua de cocción y el pollo.",
  ],
};

export const BURRITO_BOWL: Recipe = {
  name: "Bol de arroz, ternera y alubias",
  minutes: 20,
  ingredients: [
    arroz(5),
    ing("½ bandeja de 400 g", "carne picada de ternera", "ternera-picada", 200),
    ing("½ bote", "alubias rojas cocidas", "alubias-rojas", 0.5),
    ing("1", "tomate", "tomate", 1),
    ing("2 lonchas", "queso, en tiras", "queso-lonchas", 2),
    ESPECIAS("comino, pimentón y orégano"),
    CDTA_ACEITE,
  ],
  steps: [
    "Cuece el arroz 12 minutos.",
    "Dora la carne con el aceite, las especias y sal, desmenuzándola.",
    "Añade las alubias lavadas y calienta 2 minutos.",
    "Monta el bol: arroz, carne con alubias, tomate en dados y el queso por encima.",
  ],
};

export const DORADA_BONIATO: Recipe = {
  name: "Dorada con boniato asado",
  minutes: 30,
  ingredients: [
    ing("2 filetes", "dorada (≈ 200 g)", "dorada", 200),
    ing("1 mediano", "boniato", "boniato", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    CDA_ACEITE,
  ],
  steps: [
    "Horno a 200 °C. Boniato y zanahoria en dados con aceite y sal, 20 minutos.",
    "Pon la dorada encima, con la piel hacia arriba, 8 minutos más.",
  ],
};

export const MUSLOS_CALABAZA: Recipe = {
  name: "Muslos de pollo al horno con calabaza",
  minutes: 40,
  ingredients: [
    ing("3", "muslos de pollo deshuesados", "muslo-pollo", 3),
    ing("1 trozo grande", "calabaza", "calabaza", 1),
    ing("½", "cebolla", "cebolla", 0.5),
    CDTA_ACEITE,
    ESPECIAS("pimentón, ajo en polvo y tomillo"),
  ],
  steps: [
    "Horno a 200 °C.",
    "Unta los muslos con las especias y sal. Ponlos en la bandeja con la calabaza en dados y la cebolla.",
    "35 minutos, hasta que la piel esté dorada.",
  ],
  tip: "Deja preparados dos muslos más: son el táper de mañana.",
};

export const WOK_FIDEOS: Recipe = {
  name: "Fideos de arroz salteados con ternera",
  minutes: 15,
  ingredients: [
    ing("1 nido y medio", "fideos de arroz (≈ 100 g)", "fideos-arroz", 100),
    ing("2 filetes", "ternera (≈ 200 g)", "ternera-filete", 200),
    ing("1", "zanahoria", "zanahoria", 1),
    ing("½", "calabacín", "calabacin", 0.5),
    ing("3 cucharadas", "salsa de soja", "soja"),
    CDA_ACEITE,
  ],
  steps: [
    "Hidrata los fideos en agua hirviendo 4 minutos y escúrrelos.",
    "Saltea la ternera en tiras a fuego muy fuerte, 2 minutos, y sácala.",
    "Saltea la zanahoria y el calabacín en tiras, 3 minutos.",
    "Vuelve a echar la carne, añade los fideos y la soja, y remueve un minuto.",
  ],
};

export const CUSCUS_POLLO: Recipe = {
  name: "Cuscús con pollo y calabacín",
  minutes: 15,
  ingredients: [
    ing("6 cucharadas colmadas", "cuscús (≈ 100 g)", "cuscus", 100),
    ing("1 pechuga", "pollo (≈ 150 g)", "pollo", 150),
    ing("½", "calabacín", "calabacin", 0.5),
    ESPECIAS("comino y curry"),
    CDTA_ACEITE,
  ],
  steps: [
    "Cuscús con el mismo volumen de agua hirviendo y sal, tapado 5 minutos.",
    "Saltea el pollo y el calabacín en dados con las especias, 7 minutos.",
    "Mézclalo todo.",
  ],
  tip: "Poca grasa y mucho hidrato: es la cena de antes de un entreno a las 21:15.",
};

export const CURRY_GARBANZOS: Recipe = {
  name: "Curry de garbanzos y pollo con arroz",
  minutes: 25,
  ingredients: [
    ing("½ bote", "garbanzos cocidos", "garbanzos", 0.5),
    ing("1 pechuga", "pollo (≈ 150 g)", "pollo", 150),
    arroz(4),
    ing("½", "cebolla", "cebolla", 0.5),
    ing("3 cucharadas", "tomate frito", "tomate-frito", 45),
    ing("3 cucharadas", "nata para cocinar", "nata", 45),
    ESPECIAS("1 cucharada de curry"),
    CDA_ACEITE,
  ],
  steps: [
    "Cuece el arroz 12 minutos.",
    "Sofríe la cebolla, añade el pollo en dados y dóralo.",
    "Echa el curry, el tomate, la nata y los garbanzos lavados, con un chorrito de agua. 8 minutos a fuego bajo.",
  ],
};

export const PIZZA_TORTILLA: Recipe = {
  name: "Pizza rápida en tortilla de trigo",
  minutes: 12,
  ingredients: [
    ing("2", "tortillas de trigo", "tortillas-trigo", 2),
    ing("4 cucharadas", "tomate frito", "tomate-frito", 60),
    ing("4 lonchas", "jamón cocido", "jamon-cocido", 4),
    ing("1 bola", "mozzarella", "mozzarella", 1),
    ESPECIAS("orégano"),
    ing("1", "yogur griego, de postre", "yogur-griego", 1),
  ],
  steps: [
    "Horno a 220 °C.",
    "Tomate sobre cada tortilla, el jamón, la mozzarella en trozos y orégano.",
    "8 minutos en la bandeja, hasta que el borde esté crujiente.",
  ],
};

export const LUBINA_PATATA: Recipe = {
  name: "Lubina a la plancha con patata y zanahoria",
  minutes: 20,
  ingredients: [
    ing("2 filetes", "lubina (≈ 200 g)", "lubina", 200),
    ing("1 mediana", "patata", "patata", 1),
    ing("1", "zanahoria", "zanahoria", 1),
    CDTA_ACEITE,
  ],
  steps: [
    "Pela y trocea la patata y la zanahoria. En un bol con un dedo de agua y tapado, 8 minutos al microondas.",
    "Haz la lubina a la plancha con la piel hacia abajo, 4 minutos, y uno por el otro lado.",
    "Aliña todo con el aceite y sal.",
  ],
};
