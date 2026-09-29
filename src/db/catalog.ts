import type { EQUIPMENT, MOVEMENT_PATTERNS, MUSCLE_GROUPS } from "./schema";

/**
 * El catálogo inicial de ejercicios y las rutinas de partida.
 *
 * Vive aparte del seed porque no son "datos de ejemplo": son la base de
 * conocimiento del módulo. El seed los inserta, pero también sirven de
 * referencia para dar de alta ejercicios nuevos con los mismos criterios.
 *
 * Los `slug` van sin acentos ni eñes porque forman parte de las URL
 * (`/gimnasio/ejercicios/press-banca`). Los nombres sí llevan su ortografía.
 *
 * `restSec` es una sugerencia por ejercicio, no un dogma: un básico pesado
 * necesita tres minutos y un curl no, y tener que corregirlo a mano en cada
 * serie sería exactamente el tipo de friccción que hace abandonar una app.
 */

export type CatalogExercise = {
  slug: string;
  name: string;
  muscleGroup: (typeof MUSCLE_GROUPS)[number];
  pattern: (typeof MOVEMENT_PATTERNS)[number];
  equipment: (typeof EQUIPMENT)[number];
  /** El peso registrado es lastre, no carga total. */
  isBodyweight?: boolean;
  restSec: number;
};

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // ── Pecho ────────────────────────────────────────────────────────────────
  { slug: "press-banca", name: "Press banca", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "barra", restSec: 180 },
  { slug: "press-banca-inclinado", name: "Press banca inclinado", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "barra", restSec: 180 },
  { slug: "press-banca-declinado", name: "Press banca declinado", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "barra", restSec: 150 },
  { slug: "press-mancuernas", name: "Press con mancuernas", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "mancuernas", restSec: 150 },
  { slug: "press-inclinado-mancuernas", name: "Press inclinado con mancuernas", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "mancuernas", restSec: 150 },
  { slug: "press-pecho-maquina", name: "Press de pecho en máquina", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "maquina", restSec: 120 },
  { slug: "aperturas-mancuernas", name: "Aperturas con mancuernas", muscleGroup: "pecho", pattern: "aislamiento", equipment: "mancuernas", restSec: 90 },
  { slug: "cruces-polea", name: "Cruces en polea", muscleGroup: "pecho", pattern: "aislamiento", equipment: "polea", restSec: 90 },
  { slug: "pec-deck", name: "Pec deck", muscleGroup: "pecho", pattern: "aislamiento", equipment: "maquina", restSec: 90 },
  { slug: "fondos-paralelas", name: "Fondos en paralelas", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "peso-corporal", isBodyweight: true, restSec: 150 },
  { slug: "flexiones", name: "Flexiones", muscleGroup: "pecho", pattern: "empuje-horizontal", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },

  // ── Espalda ──────────────────────────────────────────────────────────────
  { slug: "dominadas", name: "Dominadas", muscleGroup: "espalda", pattern: "traccion-vertical", equipment: "peso-corporal", isBodyweight: true, restSec: 180 },
  { slug: "dominadas-supinas", name: "Dominadas supinas", muscleGroup: "espalda", pattern: "traccion-vertical", equipment: "peso-corporal", isBodyweight: true, restSec: 150 },
  { slug: "jalon-al-pecho", name: "Jalón al pecho", muscleGroup: "espalda", pattern: "traccion-vertical", equipment: "polea", restSec: 120 },
  { slug: "jalon-agarre-neutro", name: "Jalón con agarre neutro", muscleGroup: "espalda", pattern: "traccion-vertical", equipment: "polea", restSec: 120 },
  { slug: "remo-barra", name: "Remo con barra", muscleGroup: "espalda", pattern: "traccion-horizontal", equipment: "barra", restSec: 180 },
  { slug: "remo-mancuerna", name: "Remo con mancuerna", muscleGroup: "espalda", pattern: "traccion-horizontal", equipment: "mancuernas", restSec: 120 },
  { slug: "remo-polea-baja", name: "Remo en polea baja", muscleGroup: "espalda", pattern: "traccion-horizontal", equipment: "polea", restSec: 120 },
  { slug: "remo-maquina", name: "Remo en máquina", muscleGroup: "espalda", pattern: "traccion-horizontal", equipment: "maquina", restSec: 120 },
  { slug: "remo-t", name: "Remo en T", muscleGroup: "espalda", pattern: "traccion-horizontal", equipment: "barra", restSec: 150 },
  { slug: "pullover-polea", name: "Pullover en polea", muscleGroup: "espalda", pattern: "aislamiento", equipment: "polea", restSec: 90 },
  { slug: "encogimientos", name: "Encogimientos de hombros", muscleGroup: "espalda", pattern: "aislamiento", equipment: "mancuernas", restSec: 90 },
  { slug: "hiperextensiones", name: "Hiperextensiones", muscleGroup: "espalda", pattern: "bisagra", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },

  // ── Hombros ──────────────────────────────────────────────────────────────
  { slug: "press-militar", name: "Press militar", muscleGroup: "hombros", pattern: "empuje-vertical", equipment: "barra", restSec: 180 },
  { slug: "press-militar-mancuernas", name: "Press militar con mancuernas", muscleGroup: "hombros", pattern: "empuje-vertical", equipment: "mancuernas", restSec: 150 },
  { slug: "press-arnold", name: "Press Arnold", muscleGroup: "hombros", pattern: "empuje-vertical", equipment: "mancuernas", restSec: 120 },
  { slug: "press-hombro-maquina", name: "Press de hombro en máquina", muscleGroup: "hombros", pattern: "empuje-vertical", equipment: "maquina", restSec: 120 },
  { slug: "elevaciones-laterales", name: "Elevaciones laterales", muscleGroup: "hombros", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "elevaciones-frontales", name: "Elevaciones frontales", muscleGroup: "hombros", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "elevaciones-posteriores", name: "Elevaciones posteriores", muscleGroup: "hombros", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "face-pull", name: "Face pull", muscleGroup: "hombros", pattern: "aislamiento", equipment: "polea", restSec: 75 },

  // ── Bíceps ───────────────────────────────────────────────────────────────
  { slug: "curl-barra", name: "Curl con barra", muscleGroup: "biceps", pattern: "aislamiento", equipment: "barra", restSec: 90 },
  { slug: "curl-mancuernas", name: "Curl con mancuernas", muscleGroup: "biceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "curl-martillo", name: "Curl martillo", muscleGroup: "biceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "curl-inclinado", name: "Curl inclinado", muscleGroup: "biceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "curl-predicador", name: "Curl predicador", muscleGroup: "biceps", pattern: "aislamiento", equipment: "maquina", restSec: 75 },
  { slug: "curl-polea", name: "Curl en polea", muscleGroup: "biceps", pattern: "aislamiento", equipment: "polea", restSec: 75 },
  { slug: "curl-concentrado", name: "Curl concentrado", muscleGroup: "biceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 60 },

  // ── Tríceps ──────────────────────────────────────────────────────────────
  { slug: "press-frances", name: "Press francés", muscleGroup: "triceps", pattern: "aislamiento", equipment: "barra", restSec: 90 },
  { slug: "extension-polea", name: "Extensión en polea", muscleGroup: "triceps", pattern: "aislamiento", equipment: "polea", restSec: 75 },
  { slug: "extension-polea-cuerda", name: "Extensión en polea con cuerda", muscleGroup: "triceps", pattern: "aislamiento", equipment: "polea", restSec: 75 },
  { slug: "extension-sobre-cabeza", name: "Extensión sobre la cabeza", muscleGroup: "triceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 75 },
  { slug: "patada-triceps", name: "Patada de tríceps", muscleGroup: "triceps", pattern: "aislamiento", equipment: "mancuernas", restSec: 60 },
  { slug: "fondos-banco", name: "Fondos en banco", muscleGroup: "triceps", pattern: "empuje-horizontal", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },

  // ── Cuádriceps ───────────────────────────────────────────────────────────
  { slug: "sentadilla", name: "Sentadilla", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "barra", restSec: 210 },
  { slug: "sentadilla-frontal", name: "Sentadilla frontal", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "barra", restSec: 180 },
  { slug: "sentadilla-goblet", name: "Sentadilla goblet", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "kettlebell", restSec: 120 },
  { slug: "prensa", name: "Prensa de piernas", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "maquina", restSec: 150 },
  { slug: "hack-squat", name: "Hack squat", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "maquina", restSec: 150 },
  { slug: "extension-cuadriceps", name: "Extensión de cuádriceps", muscleGroup: "cuadriceps", pattern: "aislamiento", equipment: "maquina", restSec: 90 },
  { slug: "zancadas", name: "Zancadas", muscleGroup: "cuadriceps", pattern: "zancada", equipment: "mancuernas", restSec: 120 },
  { slug: "bulgaras", name: "Zancadas búlgaras", muscleGroup: "cuadriceps", pattern: "zancada", equipment: "mancuernas", restSec: 120 },
  { slug: "step-up", name: "Subida al cajón", muscleGroup: "cuadriceps", pattern: "zancada", equipment: "mancuernas", restSec: 90 },
  { slug: "salto-cajon", name: "Salto al cajón", muscleGroup: "cuadriceps", pattern: "sentadilla", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },

  // ── Femoral ──────────────────────────────────────────────────────────────
  { slug: "peso-muerto", name: "Peso muerto", muscleGroup: "femoral", pattern: "bisagra", equipment: "barra", restSec: 240 },
  { slug: "peso-muerto-hexagonal", name: "Peso muerto con barra hexagonal", muscleGroup: "femoral", pattern: "bisagra", equipment: "barra", restSec: 180 },
  { slug: "peso-muerto-rumano", name: "Peso muerto rumano", muscleGroup: "femoral", pattern: "bisagra", equipment: "barra", restSec: 180 },
  { slug: "peso-muerto-piernas-rigidas", name: "Peso muerto a piernas rígidas", muscleGroup: "femoral", pattern: "bisagra", equipment: "barra", restSec: 180 },
  { slug: "buenos-dias", name: "Buenos días", muscleGroup: "femoral", pattern: "bisagra", equipment: "barra", restSec: 150 },
  { slug: "curl-femoral-tumbado", name: "Curl femoral tumbado", muscleGroup: "femoral", pattern: "aislamiento", equipment: "maquina", restSec: 90 },
  { slug: "curl-nordico", name: "Curl nórdico", muscleGroup: "femoral", pattern: "aislamiento", equipment: "peso-corporal", isBodyweight: true, restSec: 120 },
  { slug: "curl-femoral-sentado", name: "Curl femoral sentado", muscleGroup: "femoral", pattern: "aislamiento", equipment: "maquina", restSec: 90 },

  // ── Glúteo ───────────────────────────────────────────────────────────────
  { slug: "hip-thrust", name: "Hip thrust", muscleGroup: "gluteo", pattern: "bisagra", equipment: "barra", restSec: 150 },
  { slug: "puente-gluteo", name: "Puente de glúteo", muscleGroup: "gluteo", pattern: "bisagra", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },
  { slug: "patada-gluteo-polea", name: "Patada de glúteo en polea", muscleGroup: "gluteo", pattern: "aislamiento", equipment: "polea", restSec: 75 },
  { slug: "abduccion-maquina", name: "Abducción en máquina", muscleGroup: "gluteo", pattern: "aislamiento", equipment: "maquina", restSec: 75 },

  // ── Gemelo ───────────────────────────────────────────────────────────────
  { slug: "gemelos-de-pie", name: "Elevación de gemelos de pie", muscleGroup: "gemelo", pattern: "aislamiento", equipment: "maquina", restSec: 75 },
  { slug: "gemelos-sentado", name: "Elevación de gemelos sentado", muscleGroup: "gemelo", pattern: "aislamiento", equipment: "maquina", restSec: 75 },
  { slug: "gemelos-prensa", name: "Gemelos en prensa", muscleGroup: "gemelo", pattern: "aislamiento", equipment: "maquina", restSec: 75 },

  // ── Core ─────────────────────────────────────────────────────────────────
  { slug: "plancha", name: "Plancha", muscleGroup: "core", pattern: "core", equipment: "peso-corporal", isBodyweight: true, restSec: 60 },
  { slug: "plancha-lateral", name: "Plancha lateral", muscleGroup: "core", pattern: "core", equipment: "peso-corporal", isBodyweight: true, restSec: 60 },
  { slug: "elevacion-piernas-colgado", name: "Elevación de piernas colgado", muscleGroup: "core", pattern: "core", equipment: "peso-corporal", isBodyweight: true, restSec: 90 },
  { slug: "rueda-abdominal", name: "Rueda abdominal", muscleGroup: "core", pattern: "core", equipment: "peso-corporal", isBodyweight: true, restSec: 75 },
  { slug: "crunch-polea", name: "Crunch en polea", muscleGroup: "core", pattern: "core", equipment: "polea", restSec: 75 },
  { slug: "plancha-copenhague", name: "Plancha Copenhague", muscleGroup: "core", pattern: "core", equipment: "peso-corporal", isBodyweight: true, restSec: 60 },
  { slug: "pallof-press", name: "Pallof press", muscleGroup: "core", pattern: "core", equipment: "polea", restSec: 60 },

  // ── Antebrazo ────────────────────────────────────────────────────────────
  { slug: "curl-muneca", name: "Curl de muñeca", muscleGroup: "antebrazo", pattern: "aislamiento", equipment: "mancuernas", restSec: 60 },
  { slug: "paseo-granjero", name: "Paseo del granjero", muscleGroup: "antebrazo", pattern: "aislamiento", equipment: "mancuernas", restSec: 90 },
];

export type CatalogRoutineExercise = {
  slug: string;
  sets: number;
  repsMin: number;
  repsMax: number;
};

export type CatalogRoutine = {
  slug: string;
  name: string;
  notes: string;
  exercises: CatalogRoutineExercise[];
};

/**
 * Torso / pierna, montado alrededor del fútbol (entreno martes, jueves y
 * viernes; partido el domingo). Tres reglas:
 *
 * 1. **La pierna se junta con el fútbol, no se reparte.** Una sola sesión de
 *    pierna, el martes por la mañana, doce horas antes del entreno: el día duro
 *    se hace más duro y el resto de la semana queda limpio. Es cinco días antes
 *    del partido, y el fútbol ya pone el volumen de pierna que falta.
 * 2. **Fuerza, no fatiga.** En pierna, pocas repeticiones pesadas y lejos del
 *    fallo (dos o tres en recámara). Los saltos van primero, frescos. El nórdico
 *    y la Copenhague son el seguro de isquio y aductor de un central.
 * 3. **La hipertrofia vive arriba.** Dos torsos completos, lunes y miércoles,
 *    que no tocan las piernas. El jueves es opcional y solo core y brazos. El
 *    viernes no hay gimnasio: es entreno por la noche y partido en dos días.
 *
 * Progresión doble: cuando cierras el extremo alto del rango en todas las
 * series, sube el peso. Cada cinco semanas, una de descarga con la mitad de
 * series.
 */
export const ROUTINE_CATALOG: CatalogRoutine[] = [
  {
    slug: "torso-a",
    name: "Torso A",
    notes:
      "Lunes, el día después del partido. Prioridad empuje. Si llegas muy cargado, quita una serie a todo, pero no te saltes la sesión.",
    exercises: [
      { slug: "press-banca", sets: 4, repsMin: 6, repsMax: 8 },
      { slug: "dominadas", sets: 4, repsMin: 6, repsMax: 10 },
      { slug: "press-militar-mancuernas", sets: 3, repsMin: 8, repsMax: 10 },
      { slug: "remo-mancuerna", sets: 3, repsMin: 10, repsMax: 12 },
      { slug: "elevaciones-laterales", sets: 3, repsMin: 12, repsMax: 15 },
      { slug: "extension-polea-cuerda", sets: 3, repsMin: 10, repsMax: 12 },
      { slug: "curl-inclinado", sets: 3, repsMin: 10, repsMax: 12 },
    ],
  },
  {
    slug: "pierna-futbol",
    name: "Pierna",
    notes:
      "Martes por la mañana, con entreno a las 20:00. Saltos: 3 reps de máxima intención, bajando del cajón. Hexagonal y búlgaras con 2-3 reps en recámara, nunca al fallo. Búlgaras y Copenhague, reps por pierna.",
    exercises: [
      { slug: "salto-cajon", sets: 4, repsMin: 3, repsMax: 3 },
      { slug: "peso-muerto-hexagonal", sets: 4, repsMin: 4, repsMax: 6 },
      { slug: "bulgaras", sets: 3, repsMin: 6, repsMax: 8 },
      { slug: "hip-thrust", sets: 3, repsMin: 8, repsMax: 10 },
      { slug: "curl-nordico", sets: 3, repsMin: 4, repsMax: 6 },
      { slug: "gemelos-de-pie", sets: 3, repsMin: 10, repsMax: 15 },
      { slug: "plancha-copenhague", sets: 2, repsMin: 6, repsMax: 10 },
    ],
  },
  {
    slug: "torso-b",
    name: "Torso B",
    notes: "Miércoles, sin fútbol. Prioridad tracción: espalda ancha para los duelos.",
    exercises: [
      { slug: "remo-barra", sets: 4, repsMin: 6, repsMax: 8 },
      { slug: "press-inclinado-mancuernas", sets: 4, repsMin: 8, repsMax: 10 },
      { slug: "jalon-agarre-neutro", sets: 3, repsMin: 10, repsMax: 12 },
      { slug: "fondos-paralelas", sets: 3, repsMin: 8, repsMax: 12 },
      { slug: "face-pull", sets: 3, repsMin: 12, repsMax: 15 },
      { slug: "curl-barra", sets: 3, repsMin: 8, repsMax: 10 },
      { slug: "extension-sobre-cabeza", sets: 3, repsMin: 10, repsMax: 12 },
    ],
  },
  {
    slug: "core-brazos",
    name: "Core y brazos",
    notes:
      "Jueves, opcional, con entreno a las 21:15. Cero pierna. El core de un central trabaja contra la rotación y el empujón, no solo haciendo crunch. Plancha lateral en segundos por lado.",
    exercises: [
      { slug: "pallof-press", sets: 3, repsMin: 10, repsMax: 12 },
      { slug: "rueda-abdominal", sets: 3, repsMin: 8, repsMax: 12 },
      { slug: "elevacion-piernas-colgado", sets: 3, repsMin: 10, repsMax: 15 },
      { slug: "crunch-polea", sets: 3, repsMin: 10, repsMax: 15 },
      { slug: "plancha-lateral", sets: 2, repsMin: 30, repsMax: 45 },
      { slug: "curl-martillo", sets: 3, repsMin: 10, repsMax: 12 },
      { slug: "elevaciones-laterales", sets: 3, repsMin: 15, repsMax: 20 },
    ],
  },
];
