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
 * Todo va en raciones de mano, sin báscula:
 * - **Palma** de proteína: una pieza del tamaño y grosor de la palma (≈ 30 g
 *   de proteína). Un cazo de whey cuenta como una palma.
 * - **Puño** de hidrato: arroz o pasta cocidos, patata o boniato (≈ 40 g).
 *   Dos rebanadas de pan cuentan como un puño.
 * - **Pulgar** de grasa: una cucharada de aceite o un puñado pequeño de frutos
 *   secos.
 *
 * Si no coincide con la despensa (se marcó algo nuevo como "no"), se reescribe
 * aquí: es texto para leer, no una fórmula.
 */

export type Load = "alta" | "media";

export const LOAD_GUIDE: Record<Load, { label: string; carbs: string; kcal: string }> = {
  alta: {
    label: "Carga alta",
    carbs: "2–3 puños de hidrato en comida y cena, y pan o fruta en el resto",
    kcal: "≈ 3.200 kcal",
  },
  media: {
    label: "Carga media",
    carbs: "1–2 puños en comida y cena; fruta en las tomas pequeñas",
    kcal: "≈ 2.800 kcal",
  },
};

export type Meal = {
  slot: string;
  time: string;
  dish: string;
  /** Alternativa para los días de oficina, cuando se come en la cantina. */
  cantina?: string;
  note?: string;
};

export type DayPlan = { load: Load; focus: string; meals: Meal[] };

/** Plátano y café antes del gimnasio: igual los cuatro días que se va. */
const PRE_GYM: Meal = {
  slot: "Antes del gym",
  time: "06:30",
  dish: "Café y un plátano",
  note: "Creatina, 5 g, en el desayuno: todos los días, entrenes o no.",
};

/** Índice 0 = lunes, como `WEEK`. */
export const MEAL_PLAN: DayPlan[] = [
  {
    load: "media",
    focus: "Recuperar el partido. Proteína alta y el hidrato justo.",
    meals: [
      PRE_GYM,
      {
        slot: "Desayuno",
        time: "08:00",
        dish: "Tres huevos revueltos con jamón serrano, dos tostadas de pan integral y café con leche",
      },
      { slot: "Media mañana", time: "11:00", dish: "Yogur griego con nueces y una pera" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Pollo al curry con arroz basmati y calabacín salteado",
        cantina: "Crema o puré de primero y carne con patata de segundo. Yogur de postre.",
      },
      { slot: "Merienda", time: "17:30", dish: "Tostada con queso fresco batido y miel, y una manzana" },
      {
        slot: "Cena",
        time: "19:30",
        dish: "Lomo de cerdo con patata al horno y zanahoria",
        note: "Antes del combo, o a la vuelta si se alarga.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Pierna por la mañana, entreno a las 20:00. El día más exigente.",
    meals: [
      PRE_GYM,
      {
        slot: "Desayuno",
        time: "08:00",
        dish: "Avena con leche, un cazo de whey, plátano y crema de cacahuete",
      },
      { slot: "Media mañana", time: "11:00", dish: "Bocadillo pequeño de pavo" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Pasta boloñesa (ternera picada, tomate frito, zanahoria y cebolla) con parmesano",
        cantina: "Pasta de primero, pollo o pescado con guarnición de segundo, y pan. Fruta.",
      },
      {
        slot: "Pre-entreno",
        time: "17:30",
        dish: "Bocadillo de jamón cocido en pan blanco y un plátano",
        note: "Poca grasa y poca fibra: que esté digerido a las 20:00.",
      },
      {
        slot: "Cena",
        time: "21:45",
        dish: "Arroz salteado con pollo, huevo y salsa de soja. Yogur de postre",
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
        dish: "Yogur griego con cereales y almendras, y dos tostadas con pavo",
      },
      { slot: "Media mañana", time: "11:00", dish: "Un melocotón y un puñado de anacardos" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Salmón al horno con boniato y calabaza asada",
        cantina: "Verdura o puré de primero y pescado con patata o arroz de segundo. Fruta.",
      },
      { slot: "Merienda", time: "17:30", dish: "Barrita de proteína y una mandarina", note: "A la salida del piano." },
      {
        slot: "Cena",
        time: "21:00",
        dish: "Hamburguesa de ternera en plato, crema de calabacín y un puño de patata",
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
        dish: "Bagel con queso de untar y salmón ahumado, más un yogur griego",
      },
      { slot: "Media mañana", time: "11:00", dish: "Sándwich de pavo y queso fresco" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Arroz con pollo y zanahoria, tipo paella rápida",
        cantina: "Pasta de primero, carne magra de segundo y pan. Fruta.",
      },
      { slot: "Merienda", time: "17:30", dish: "Sándwich mixto y una pera" },
      {
        slot: "Cena temprana",
        time: "19:15",
        dish: "Pasta con atún, tomate frito y mozzarella",
        note: "Dos horas antes del entreno: hidrato de sobra, poca grasa.",
      },
      {
        slot: "Post-entreno",
        time: "22:45",
        dish: "Batido de leche, whey y plátano, o yogur griego con cereales",
        note: "Ligero para poder dormir, pero no te acuestes sin él.",
      },
    ],
  },
  {
    load: "alta",
    focus: "Sin gimnasio. Entreno a las 20:00, partido en dos días.",
    meals: [
      {
        slot: "Desayuno",
        time: "07:45",
        dish: "Tortilla francesa de tres huevos con queso, dos tostadas y un plátano",
      },
      { slot: "Media mañana", time: "11:00", dish: "Yogur griego con miel y pistachos" },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Lentejas estofadas con zanahoria y cebolla, y un filete de lomo",
        cantina: "Pasta o legumbre de primero y pescado de segundo. Fruta.",
      },
      {
        slot: "Pre-entreno",
        time: "17:30",
        dish: "Tortitas de arroz con crema de cacahuete y miel, y un yogur",
      },
      {
        slot: "Cena",
        time: "21:45",
        dish: "Wraps de pollo con queso y tomate, y fruta",
      },
    ],
  },
  {
    load: "alta",
    focus: "Víspera del partido: cargar hidrato con comida conocida. Nada nuevo, nada pesado.",
    meals: [
      {
        slot: "Desayuno",
        time: "10:00",
        dish: "Tortitas de avena con miel y fruta, y un café con leche",
      },
      {
        slot: "Comida",
        time: "14:30",
        dish: "Un plato grande de arroz o pasta con proteína",
        note: "Paella, pasta al pesto con pollo… lo que haya, con base de hidrato.",
      },
      { slot: "Merienda", time: "18:00", dish: "Tostadas con mermelada y un yogur" },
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
        dish: "Tres o cuatro tostadas de pan blanco con miel o mermelada, dos huevos o pavo, y café",
        note: "Tres horas antes. El café también es la cafeína del partido.",
      },
      {
        slot: "Antes del partido",
        time: "11:00",
        dish: "Un plátano o un puñado de gominolas",
        note: "En el descanso, isotónica o gominolas.",
      },
      {
        slot: "Comida",
        time: "14:00",
        dish: "Comida libre con base de hidrato y proteína",
        note: "Paella, cocido, lasaña, pasta… Es el mejor momento de la semana para lo que te apetezca.",
      },
      { slot: "Merienda", time: "18:00", dish: "Yogur griego con fruta y frutos secos" },
      {
        slot: "Cena",
        time: "21:00",
        dish: "Tortilla de patatas o pescado blanco con crema de calabaza",
      },
    ],
  },
];

/** Las reglas que no dependen del día. */
export const RULES: { title: string; body: string }[] = [
  {
    title: "En la cantina",
    body: "El segundo siempre es la proteína: carne o pescado, una palma y media. Los días de carga alta, pasta de primero y pan; los de carga media, crema o gazpacho y pide guarnición de patata o arroz. De postre, yogur o fruta; el flan, cuando haya partido cerca.",
  },
  {
    title: "Verdura",
    body: "Tu lista es corta, así que se usa mucho: crema de calabaza, calabacín o zanahoria, y tomate y cebolla en los sofritos. La fruta hace el resto: dos o tres piezas al día.",
  },
  {
    title: "Suplementos",
    body: "Creatina 5 g al día, siempre, con cualquier comida. Whey cuando no llegues a la palma de proteína de una toma. Coca-Cola Zero, hasta las 17:00 los días de entreno si quieres dormir.",
  },
  {
    title: "Agua y cubatas",
    body: "Tres litros al día, uno más los días de fútbol. El cubata ocasional, nunca la víspera del partido, y con agua y una cena con proteína esa noche.",
  },
];
