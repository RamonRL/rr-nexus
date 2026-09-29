/**
 * El plan de comidas de la semana tipo, escrito a mano sobre la despensa
 * marcada en Nutrición y sobre el horario de `week.ts`.
 *
 * La idea que lo ordena: **la proteína no se mueve, los hidratos siguen a la
 * carga.** Unos 175 g de proteína todos los días (2 g/kg), repartidos en cuatro
 * o cinco tomas. Los hidratos suben los días de fútbol, la víspera del partido
 * y el propio partido, y bajan donde solo hay torso. Es recomposición: ganar
 * fuerza y músculo arriba sin coger el peso que frena al correr.
 *
 * Las cantidades van en medidas de cocina, sin báscula: piezas, lonchas,
 * cucharadas soperas y fracciones de paquete. Cada receta trae ya la cantidad
 * de una ración para la carga de su día.
 *
 * Si no coincide con la despensa (se marcó algo nuevo como "no"), se reescribe
 * aquí: es texto para leer, no una fórmula.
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

export type Ingredient = { qty: string; item: string };

export type Recipe = {
  name: string;
  minutes: number;
  ingredients: Ingredient[];
  steps: string[];
  tip?: string;
};

export type Meal = {
  slot: string;
  time: string;
  /** El plato con sus cantidades, tal como se lee en la lista. */
  dish: string;
  /** Si tiene elaboración, el plato abre su receta. */
  recipe?: Recipe;
  /** Alternativa para los días de oficina, cuando se come en la cantina. */
  cantina?: string;
  note?: string;
};

export type DayPlan = { load: Load; focus: string; meals: Meal[] };

/* ── Recetas ────────────────────────────────────────────────────────────── */

const REVUELTO: Recipe = {
  name: "Revuelto de jamón con tostadas",
  minutes: 8,
  ingredients: [
    { qty: "3", item: "huevos" },
    { qty: "3 lonchas", item: "jamón serrano" },
    { qty: "2 rebanadas", item: "pan integral" },
    { qty: "1 cucharadita", item: "aceite de oliva" },
    { qty: "1 taza", item: "café con leche" },
  ],
  steps: [
    "Pon el pan a tostar.",
    "Corta el jamón en tiras y pásalo 30 segundos por la sartén con el aceite, a fuego medio.",
    "Bate los huevos con una pizca de sal, échalos y remueve sin parar hasta que cuajen pero sigan jugosos, unos 2 minutos.",
    "Sírvelo sobre las tostadas.",
  ],
};

const POLLO_CURRY: Recipe = {
  name: "Pollo al curry con arroz y calabacín",
  minutes: 25,
  ingredients: [
    { qty: "1 pechuga grande", item: "pollo (≈ 200 g)" },
    { qty: "4 cucharadas colmadas", item: "arroz basmati (≈ 80 g crudo)" },
    { qty: "½", item: "calabacín" },
    { qty: "½", item: "cebolla" },
    { qty: "3 cucharadas", item: "nata para cocinar" },
    { qty: "1 cucharada", item: "curry en polvo" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Cuece el arroz en el doble de su volumen de agua con sal, 12 minutos, y déjalo reposar tapado.",
    "Mientras, corta el pollo en dados, la cebolla en juliana y el calabacín en medias lunas.",
    "Sofríe la cebolla con el aceite 4 minutos. Añade el pollo y dóralo por fuera, 5 minutos.",
    "Echa el calabacín y el curry, remueve un minuto y añade la nata con un chorrito de agua.",
    "Deja que espese 5 minutos a fuego bajo y sirve con el arroz.",
  ],
  tip: "Haz doble y guarda la mitad: sirve de táper para otro día.",
};

const LOMO_PATATA: Recipe = {
  name: "Lomo con patata al horno y zanahoria",
  minutes: 35,
  ingredients: [
    { qty: "2 filetes gruesos", item: "lomo de cerdo (≈ 200 g)" },
    { qty: "1 grande", item: "patata (≈ 250 g)" },
    { qty: "1", item: "zanahoria" },
    { qty: "1 cucharada", item: "aceite de oliva" },
    { qty: "al gusto", item: "sal, pimentón y ajo en polvo" },
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Corta la patata en gajos y la zanahoria en bastones. Mézclalos en la bandeja con el aceite, sal y pimentón.",
    "Hornea 25 minutos, dándoles la vuelta a mitad.",
    "En los últimos 5 minutos, haz el lomo a la plancha con sal y ajo en polvo, 2 minutos por cada lado.",
  ],
};

const AVENA: Recipe = {
  name: "Avena con whey, plátano y cacahuete",
  minutes: 5,
  ingredients: [
    { qty: "8 cucharadas colmadas", item: "copos de avena (≈ 80 g)" },
    { qty: "1 vaso y medio", item: "leche (≈ 300 ml)" },
    { qty: "1 cazo", item: "whey" },
    { qty: "1", item: "plátano" },
    { qty: "1 cucharada", item: "crema de cacahuete" },
  ],
  steps: [
    "Pon la avena con la leche en un bol grande y mételo al microondas 2 minutos, removiendo a mitad.",
    "Deja que se enfríe un minuto y mezcla el whey (en caliente del todo se apelmaza).",
    "Corta el plátano por encima y termina con la crema de cacahuete.",
  ],
  tip: "Si vas justo: deja la avena con la leche en la nevera la noche antes y se come fría.",
};

const BOLONESA: Recipe = {
  name: "Pasta boloñesa",
  minutes: 25,
  ingredients: [
    { qty: "¼ de paquete de 500 g", item: "pasta (≈ 120 g)" },
    { qty: "½ bandeja de 400 g", item: "carne picada de ternera" },
    { qty: "½", item: "cebolla" },
    { qty: "1", item: "zanahoria" },
    { qty: "5 cucharadas", item: "tomate frito" },
    { qty: "2 cucharadas", item: "parmesano rallado" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Pon a hervir agua con sal para la pasta.",
    "Pica la cebolla y ralla la zanahoria. Sofríelas con el aceite 5 minutos.",
    "Añade la carne, sube el fuego y desmenúzala con la cuchara hasta que pierda el rosa, 5 minutos.",
    "Echa el tomate frito, sal y orégano, y deja a fuego bajo 10 minutos.",
    "Cuece la pasta el tiempo del paquete, escúrrela y mézclala con la salsa. Parmesano por encima.",
  ],
  tip: "La salsa aguanta tres días en la nevera: con la otra media bandeja, tienes la del jueves.",
};

const ARROZ_SALTEADO: Recipe = {
  name: "Arroz salteado con pollo y huevo",
  minutes: 20,
  ingredients: [
    { qty: "5 cucharadas colmadas", item: "arroz blanco (≈ 100 g crudo)" },
    { qty: "1 pechuga grande", item: "pollo (≈ 200 g)" },
    { qty: "2", item: "huevos" },
    { qty: "1", item: "zanahoria" },
    { qty: "2 cucharadas", item: "salsa de soja" },
    { qty: "1 cucharada", item: "aceite de oliva" },
    { qty: "1", item: "yogur natural, de postre" },
  ],
  steps: [
    "Cuece el arroz 12 minutos y escúrrelo. (Mejor aún: usa arroz cocido del día anterior, que se saltea sin pegarse.)",
    "Corta el pollo en tiras y la zanahoria en dados pequeños.",
    "En una sartén grande con el aceite, dora el pollo 5 minutos y apártalo a un lado.",
    "Casca los huevos en el hueco libre y revuélvelos hasta que cuajen.",
    "Añade el arroz y la zanahoria, echa la soja y saltea todo junto 3 minutos a fuego fuerte.",
  ],
  tip: "Después de entrenar entra rápido: si llegas con hambre, cuece el arroz antes de irte.",
};

const SALMON_HORNO: Recipe = {
  name: "Salmón al horno con boniato y calabaza",
  minutes: 35,
  ingredients: [
    { qty: "1 lomo de pescadería", item: "salmón (≈ 150 g)" },
    { qty: "1 mediano", item: "boniato" },
    { qty: "1 trozo del tamaño del boniato", item: "calabaza" },
    { qty: "1 cucharada", item: "aceite de oliva" },
    { qty: "al gusto", item: "sal, pimienta y eneldo o limón" },
  ],
  steps: [
    "Enciende el horno a 200 °C.",
    "Pela el boniato y la calabaza y córtalos en dados. A la bandeja con el aceite y sal, 20 minutos.",
    "Pon el salmón en la misma bandeja con sal y pimienta, y hornea 12 minutos más.",
  ],
};

const HAMBURGUESA_CREMA: Recipe = {
  name: "Hamburguesa en plato con crema de calabacín",
  minutes: 25,
  ingredients: [
    { qty: "2 de las de carnicería", item: "hamburguesas de ternera (≈ 200 g)" },
    { qty: "1", item: "calabacín" },
    { qty: "½", item: "cebolla" },
    { qty: "1 porción", item: "queso fresco para la crema (o 1 quesito)" },
    { qty: "1 mediana", item: "patata" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Crema: sofríe la cebolla con el aceite 3 minutos, añade el calabacín en trozos y la patata pelada en dados.",
    "Cubre justo con agua, sal, y cuece 15 minutos.",
    "Tritúralo con el queso: queda cremoso sin necesidad de nata.",
    "Mientras, haz las hamburguesas a la plancha, 3–4 minutos por lado.",
  ],
  tip: "La crema da para dos cenas: guarda la otra mitad para el domingo.",
};

const ARROZ_POLLO: Recipe = {
  name: "Arroz con pollo, tipo paella rápida",
  minutes: 30,
  ingredients: [
    { qty: "5 cucharadas colmadas", item: "arroz (≈ 100 g crudo)" },
    { qty: "2", item: "muslos de pollo deshuesados, o 1 pechuga" },
    { qty: "1", item: "zanahoria" },
    { qty: "½", item: "cebolla" },
    { qty: "2 cucharadas", item: "tomate frito" },
    { qty: "1 pizca", item: "colorante o azafrán, y pimentón" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Dora el pollo troceado con el aceite y sal en una sartén ancha, 5 minutos.",
    "Añade la cebolla picada y la zanahoria en dados, 3 minutos más.",
    "Echa el tomate, el pimentón y el colorante; remueve y añade el arroz.",
    "Cubre con el triple de agua caliente que de arroz y cuece 17 minutos sin remover.",
    "Reposa tapado 3 minutos.",
  ],
};

const PASTA_ATUN: Recipe = {
  name: "Pasta con atún, tomate y mozzarella",
  minutes: 15,
  ingredients: [
    { qty: "¼ de paquete de 500 g", item: "pasta (≈ 120 g)" },
    { qty: "2 latas pequeñas", item: "atún al natural" },
    { qty: "5 cucharadas", item: "tomate frito" },
    { qty: "½ bola", item: "mozzarella" },
  ],
  steps: [
    "Cuece la pasta el tiempo del paquete.",
    "Escúrrela y, en la misma olla, mézclala con el tomate y el atún escurrido.",
    "Trocea la mozzarella por encima y tapa un minuto para que se funda.",
  ],
  tip: "Poca grasa a propósito: a las 21:15 tienes que correr.",
};

const TORTILLA_QUESO: Recipe = {
  name: "Tortilla francesa con queso",
  minutes: 6,
  ingredients: [
    { qty: "3", item: "huevos" },
    { qty: "1 loncha gruesa", item: "queso curado, o 2 de mozzarella" },
    { qty: "2 rebanadas", item: "pan" },
    { qty: "1 cucharadita", item: "aceite de oliva" },
    { qty: "1", item: "plátano" },
  ],
  steps: [
    "Bate los huevos con sal.",
    "Calienta el aceite en una sartén pequeña a fuego medio y echa el huevo.",
    "Cuando cuaje la base, pon el queso en una mitad, dobla y dale 30 segundos más.",
  ],
};

const LENTEJAS: Recipe = {
  name: "Lentejas estofadas con lomo",
  minutes: 20,
  ingredients: [
    { qty: "1 bote de 400 g", item: "lentejas cocidas" },
    { qty: "1", item: "zanahoria" },
    { qty: "½", item: "cebolla" },
    { qty: "1 diente", item: "ajo" },
    { qty: "2 cucharadas", item: "tomate frito" },
    { qty: "1 cucharadita", item: "pimentón" },
    { qty: "1 filete", item: "lomo de cerdo, a la plancha aparte" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Pica la cebolla, el ajo y la zanahoria, y sofríelos con el aceite 5 minutos.",
    "Añade el pimentón (fuera del fuego, que se quema) y el tomate.",
    "Echa las lentejas lavadas y un vaso de agua. Cuece 10 minutos a fuego bajo.",
    "Haz el filete a la plancha mientras tanto.",
  ],
  tip: "Con bote de legumbre cocida se tarda veinte minutos, no dos horas.",
};

const WRAPS: Recipe = {
  name: "Wraps de pollo con queso",
  minutes: 15,
  ingredients: [
    { qty: "3", item: "tortillas de trigo" },
    { qty: "1 pechuga grande", item: "pollo (≈ 200 g)" },
    { qty: "3 lonchas", item: "queso" },
    { qty: "1", item: "tomate" },
    { qty: "1 cucharada", item: "mayonesa o alioli" },
    { qty: "al gusto", item: "especias (pimentón, comino)" },
  ],
  steps: [
    "Corta el pollo en tiras, sazónalo con las especias y hazlo a la plancha, 6 minutos.",
    "Calienta las tortillas 20 segundos en la sartén.",
    "Rellena con el pollo, el queso, el tomate en rodajas y la salsa, y enrolla.",
  ],
};

const TORTITAS: Recipe = {
  name: "Tortitas de avena",
  minutes: 15,
  ingredients: [
    { qty: "6 cucharadas colmadas", item: "copos de avena (≈ 60 g)" },
    { qty: "2", item: "huevos" },
    { qty: "1", item: "plátano maduro" },
    { qty: "½ vaso", item: "leche" },
    { qty: "2 cucharadas", item: "miel" },
    { qty: "1 pieza", item: "fruta: melocotón, piña o melón" },
  ],
  steps: [
    "Tritura la avena, los huevos, el plátano y la leche hasta que quede una masa lisa.",
    "Calienta una sartén antiadherente a fuego medio con una gota de aceite.",
    "Echa un cazo de masa; cuando salgan burbujas arriba (1–2 minutos), dale la vuelta.",
    "Sirve con la miel y la fruta troceada.",
  ],
};

const CREMA_CALABAZA: Recipe = {
  name: "Merluza con crema de calabaza",
  minutes: 30,
  ingredients: [
    { qty: "1 trozo grande", item: "calabaza (≈ ¼ de una mediana)" },
    { qty: "1", item: "zanahoria" },
    { qty: "½", item: "cebolla" },
    { qty: "1 porción", item: "queso fresco o 1 quesito" },
    { qty: "2 lomos", item: "merluza (≈ 200 g)" },
    { qty: "1 cucharada", item: "aceite de oliva" },
  ],
  steps: [
    "Sofríe la cebolla 3 minutos, añade la calabaza y la zanahoria peladas en trozos.",
    "Cubre justo con agua, sal, y cuece 15 minutos. Tritura con el queso.",
    "Haz la merluza a la plancha con sal, 3 minutos por lado.",
  ],
  tip: "Si queda crema del miércoles, úsala y solo haces el pescado.",
};

/* ── La semana ──────────────────────────────────────────────────────────── */

/** Plátano y café antes del gimnasio: igual los cuatro días que se va. */
const PRE_GYM: Meal = {
  slot: "Antes del gym",
  time: "06:30",
  dish: "Café y un plátano",
  note: "Creatina, 5 g (una cucharadita rasa), en el desayuno: todos los días.",
};

const CANTINA_ALTA =
  "De primero, un plato de pasta. De segundo, el plato entero de carne o pescado. Dos panecillos y fruta.";
const CANTINA_MEDIA =
  "De primero, crema o gazpacho. De segundo, carne o pescado con guarnición de patata o arroz. Un panecillo y yogur o fruta.";

/** Índice 0 = lunes, como `WEEK`. */
export const MEAL_PLAN: DayPlan[] = [
  {
    load: "media",
    focus: "Recuperar el partido. Proteína alta y el hidrato justo.",
    meals: [
      PRE_GYM,
      { slot: "Desayuno", time: "08:00", dish: "Revuelto de 3 huevos con jamón y 2 tostadas", recipe: REVUELTO },
      { slot: "Media mañana", time: "11:00", dish: "1 yogur griego, 5 nueces y 1 pera" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Pollo al curry con arroz basmati y calabacín",
        recipe: POLLO_CURRY,
        cantina: CANTINA_MEDIA,
      },
      {
        slot: "Merienda",
        time: "17:30",
        dish: "1 tostada con ½ tarrina de queso batido y un hilo de miel, y 1 manzana",
      },
      {
        slot: "Cena",
        time: "19:30",
        dish: "Lomo con patata al horno y zanahoria",
        recipe: LOMO_PATATA,
        note: "Antes del combo, o a la vuelta si se alarga.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Pierna por la mañana, entreno a las 20:00. El día más exigente.",
    meals: [
      PRE_GYM,
      { slot: "Desayuno", time: "08:00", dish: "Avena con whey, plátano y crema de cacahuete", recipe: AVENA },
      { slot: "Media mañana", time: "11:00", dish: "Bocadillo de ⅓ de barra con 4 lonchas de pavo" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Pasta boloñesa con parmesano",
        recipe: BOLONESA,
        cantina: CANTINA_ALTA,
      },
      {
        slot: "Pre-entreno",
        time: "17:30",
        dish: "Bocadillo de ⅓ de barra con 4 lonchas de jamón cocido, y 1 plátano",
        note: "Poca grasa y poca fibra: que esté digerido a las 20:00.",
      },
      {
        slot: "Cena",
        time: "21:45",
        dish: "Arroz salteado con pollo y huevo. 1 yogur de postre",
        recipe: ARROZ_SALTEADO,
        note: "Es la comida que más recupera de la semana: no la recortes.",
      },
    ],
  },
  {
    load: "media",
    focus: "Torso y descanso de fútbol.",
    meals: [
      PRE_GYM,
      {
        slot: "Desayuno",
        time: "08:00",
        dish: "1 yogur griego con 3 cucharadas de cereales y 10 almendras, y 2 tostadas con 3 lonchas de pavo",
      },
      { slot: "Media mañana", time: "11:00", dish: "1 melocotón y 12 anacardos" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Salmón al horno con boniato y calabaza",
        recipe: SALMON_HORNO,
        cantina: CANTINA_MEDIA,
      },
      {
        slot: "Merienda",
        time: "17:30",
        dish: "1 barrita de proteína y 1 mandarina",
        note: "A la salida del piano.",
      },
      {
        slot: "Cena",
        time: "21:00",
        dish: "Hamburguesa en plato con crema de calabacín",
        recipe: HAMBURGUESA_CREMA,
      },
    ],
  },
  {
    load: "alta",
    focus: "Entreno tarde, a las 21:15: se cena antes y se recupera después.",
    meals: [
      { ...PRE_GYM, note: "Solo si vas al Core y brazos. Si no, desayuna directamente." },
      {
        slot: "Desayuno",
        time: "08:00",
        dish: "1 bagel con 2 cucharadas de queso de untar y 1 sobre de salmón ahumado (100 g), y 1 yogur griego",
      },
      {
        slot: "Media mañana",
        time: "11:00",
        dish: "Sándwich de 2 rebanadas de pan de molde, 3 lonchas de pavo y 1 porción de queso fresco",
      },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Arroz con pollo, tipo paella rápida",
        recipe: ARROZ_POLLO,
        cantina: CANTINA_ALTA,
      },
      {
        slot: "Merienda",
        time: "17:30",
        dish: "Sándwich mixto (2 rebanadas, 2 lonchas de jamón cocido, 2 de queso) y 1 pera",
      },
      {
        slot: "Cena temprana",
        time: "19:15",
        dish: "Pasta con atún, tomate y mozzarella",
        recipe: PASTA_ATUN,
        note: "Dos horas antes del entreno: hidrato de sobra, poca grasa.",
      },
      {
        slot: "Post-entreno",
        time: "22:45",
        dish: "Batido de 1 vaso de leche, 1 cazo de whey y 1 plátano",
        note: "Ligero para poder dormir, pero no te acuestes sin él.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Sin gimnasio. Entreno a las 20:00, partido en dos días.",
    meals: [
      { slot: "Desayuno", time: "07:45", dish: "Tortilla francesa de 3 huevos con queso, 2 tostadas y 1 plátano", recipe: TORTILLA_QUESO },
      { slot: "Media mañana", time: "11:00", dish: "1 yogur griego con 1 cucharada de miel y 15 pistachos" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Lentejas estofadas con un filete de lomo",
        recipe: LENTEJAS,
        cantina: "De primero, pasta o legumbre. De segundo, pescado. Dos panecillos y fruta.",
      },
      {
        slot: "Pre-entreno",
        time: "17:30",
        dish: "4 tortitas de arroz con 1 cucharada de crema de cacahuete y miel, y 1 yogur",
      },
      { slot: "Cena", time: "21:45", dish: "Wraps de pollo con queso, y fruta", recipe: WRAPS },
    ],
  },
  {
    load: "alta",
    focus: "Víspera del partido: cargar hidrato con comida conocida. Nada nuevo, nada pesado.",
    meals: [
      { slot: "Desayuno", time: "10:00", dish: "Tortitas de avena con miel y fruta, y café con leche", recipe: TORTITAS },
      {
        slot: "Comida",
        time: "14:30",
        dish: "Un plato grande de arroz o pasta con proteína",
        note: "Paella, pasta al pesto con pollo… lo que haya, con base de hidrato.",
      },
      { slot: "Merienda", time: "18:00", dish: "2 tostadas con mermelada y 1 yogur" },
      {
        slot: "Cena",
        time: "21:00",
        dish: "Arroz blanco o pasta con pollo, pavo o pescado blanco",
        note: "Sin legumbre, sin fritos, sin cubata. Si el partido es hoy a las 18:00, esto va el viernes.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Partido a las 12:00. Llegar lleno de glucógeno y rellenarlo después.",
    meals: [
      {
        slot: "Desayuno",
        time: "09:00",
        dish: "4 tostadas de pan blanco con miel o mermelada, 2 huevos a la plancha y café",
        note: "Tres horas antes. El café también es la cafeína del partido.",
      },
      {
        slot: "Antes del partido",
        time: "11:00",
        dish: "1 plátano o un puñado de gominolas",
        note: "En el descanso, media botella de isotónica o gominolas.",
      },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Comida libre con base de hidrato y proteína",
        note: "Paella, cocido, lasaña, pasta… Es el mejor momento de la semana para lo que te apetezca.",
      },
      { slot: "Merienda", time: "18:00", dish: "1 yogur griego con 1 pieza de fruta y 10 almendras" },
      { slot: "Cena", time: "21:00", dish: "Merluza con crema de calabaza", recipe: CREMA_CALABAZA },
    ],
  },
];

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
