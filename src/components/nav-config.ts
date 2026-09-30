import {
  BookOpen,
  Briefcase,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  House,
  Library,
  LayoutDashboard,
  Mountain,
  NotebookPen,
  Plane,
  Repeat,
  Salad,
  Settings2,
  Shirt,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/**
 * La única fuente de verdad de la navegación de RR Nexus.
 *
 * De aquí salen el sidebar, la barra inferior del móvil, el drawer, la paleta
 * de comandos, las cabeceras de módulo y el marcador de "sistemas" del panel.
 * Añadir un módulo es añadir una entrada aquí, no tocar cinco ficheros.
 */

/** En qué punto del roadmap está el módulo. Se pinta como StatusPill. */
export type ModuleStatus = "activo" | "en-curso" | "planificado";

/** Sistemas que viven fuera de nexus y se integran por puente de datos. */
export type ExternalSystem = "rr-finance" | "rr-academy" | "rr-coworker";

export type NavItem = {
  href: string;
  /** Etiqueta corta, la del sidebar. */
  label: string;
  icon: LucideIcon;
  /**
   * Nombre de la variable CSS con el hue del módulo, definida en el skin.
   * Se consume como `style={{ "--mod": "var(<colorVar>)" }}`; nunca un hex.
   */
  colorVar: string;
  status: ModuleStatus;
  /** Eyebrow de la cabecera del módulo. Corto y en mayúsculas al pintarse. */
  eyebrow: string;
  /** Qué hace o hará el módulo, en la voz del producto. Sin relleno. */
  blurb: string;
  /** Si está presente, el módulo es la cara en nexus de una app externa. */
  external?: ExternalSystem;
  /** Aparece en la barra inferior del móvil, donde solo caben cuatro. */
  primary?: boolean;
};

export type NavGroup = {
  /** Vacío en el grupo de cabecera: el panel no necesita etiqueta. */
  eyebrow: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    eyebrow: "",
    items: [
      {
        href: "/",
        label: "Panel",
        icon: LayoutDashboard,
        colorVar: "--module-panel",
        status: "activo",
        eyebrow: "Personal life operating system",
        blurb: "El estado de todos los sistemas en una pantalla.",
        primary: true,
      },
    ],
  },
  {
    eyebrow: "Cuerpo",
    items: [
      {
        href: "/gimnasio",
        label: "Gimnasio",
        icon: Dumbbell,
        colorVar: "--module-gimnasio",
        status: "activo",
        eyebrow: "Entrenamiento",
        blurb:
          "Rutinas, sesiones y series. El registro de cada entrenamiento y la progresión de carga por ejercicio, para saber si de verdad estoy subiendo o llevo tres meses en el mismo sitio.",
        primary: true,
      },
      {
        href: "/nutricion",
        label: "Nutrición",
        icon: Salad,
        colorVar: "--module-nutricion",
        status: "en-curso",
        eyebrow: "Alimentación",
        blurb:
          "Comidas del día, macros y recetas que repito. El objetivo no es contar calorías toda la vida, es tener a mano lo que ya sé que funciona y una lista de la compra que se escriba sola.",
      },
      {
        href: "/salud",
        label: "Salud",
        icon: HeartPulse,
        colorVar: "--module-salud",
        status: "en-curso",
        eyebrow: "Constantes",
        blurb:
          "Peso, sueño, medidas y analíticas. Series largas en el tiempo, porque una medida aislada no dice nada y la tendencia lo dice todo.",
      },
    ],
  },
  {
    eyebrow: "Mente",
    items: [
      {
        href: "/habitos",
        label: "Hábitos",
        icon: Repeat,
        colorVar: "--module-habitos",
        status: "activo",
        eyebrow: "Disciplina",
        blurb:
          "Lo que hago todos los días. Marcar, ver la racha y ver las semanas flojas sin excusas.",
      },
      {
        href: "/objetivos",
        label: "Objetivos",
        icon: Target,
        colorVar: "--module-objetivos",
        status: "en-curso",
        eyebrow: "Metas",
        blurb:
          "Pocas metas por trimestre, cada una con una cifra que se puede comprobar. Sin métrica no es un objetivo, es un deseo.",
      },
      {
        href: "/diario",
        label: "Diario",
        icon: NotebookPen,
        colorVar: "--module-diario",
        status: "activo",
        eyebrow: "Registro",
        blurb:
          "Decisiones, errores y cosas aprendidas, con fecha. Sirve para releer en seis meses y ver si el criterio ha mejorado.",
      },
    ],
  },
  {
    eyebrow: "Recursos",
    items: [
      {
        href: "/finanzas",
        label: "Finanzas",
        icon: Wallet,
        colorVar: "--module-finanzas",
        status: "activo",
        eyebrow: "Patrimonio",
        blurb:
          "Cuentas, movimientos e inversiones. El detalle vive en rr-finance; aquí está el resumen que necesito de un vistazo.",
        external: "rr-finance",
        primary: true,
      },
      {
        href: "/formacion",
        label: "Formación",
        icon: GraduationCap,
        colorVar: "--module-formacion",
        status: "activo",
        eyebrow: "Aprendizaje",
        blurb:
          "Cursos en marcha y progreso real. El contenido vive en rr-academy; aquí está por dónde iba y qué toca seguir.",
        external: "rr-academy",
      },
      {
        href: "/trabajo",
        label: "Trabajo",
        icon: Briefcase,
        colorVar: "--module-trabajo",
        status: "en-curso",
        eyebrow: "Puesto de mando",
        blurb:
          "Tickets, bloqueos y plan de carrera. Vive en rr-coworker, que todavía es solo local: por eso desde aquí solo hay enlace y no datos.",
        external: "rr-coworker",
      },
      {
        href: "/fantasy",
        label: "Fantasy",
        icon: Shirt,
        colorVar: "--module-fantasy",
        status: "en-curso",
        eyebrow: "La liga",
        blurb:
          "La contabilidad de la liga de LaLiga Fantasy: quién tiene cuánto, qué se ha gastado en cada fichaje y qué cláusulas rivales están a punto de caer. La app oficial no recuerda nada de eso; aquí se archiva día a día.",
        primary: true,
      },
    ],
  },
  {
    eyebrow: "Vida",
    items: [
      {
        href: "/colecciones",
        label: "Colecciones",
        icon: Library,
        colorVar: "--module-colecciones",
        status: "activo",
        eyebrow: "Álbumes",
        blurb:
          "Los álbumes de cromos, con su checklist. Qué llevas pegado, qué te falta y la lista lista para copiar y mandar.",
      },
      {
        href: "/lecturas",
        label: "Lecturas",
        icon: BookOpen,
        colorVar: "--module-lecturas",
        status: "planificado",
        eyebrow: "Biblioteca",
        blurb:
          "Libros, series y pendientes. Qué estoy leyendo, qué abandoné y por qué — eso último es la parte útil.",
      },
      {
        href: "/viajes",
        label: "Viajes",
        icon: Plane,
        colorVar: "--module-viajes",
        status: "activo",
        eyebrow: "Rutas",
        blurb:
          "Cada viaje con su itinerario día a día, las ideas que aún no tienen hueco y lo que ya está reservado.",
      },
      {
        href: "/hogar",
        label: "Hogar",
        icon: House,
        colorVar: "--module-hogar",
        status: "planificado",
        eyebrow: "Casa",
        blurb:
          "Suscripciones, mantenimiento e inventario. Sobre todo las suscripciones: es donde se escapa el dinero sin que nadie lo mire.",
      },
      {
        href: "/el-plan",
        label: "El Plan",
        icon: Mountain,
        colorVar: "--module-el-plan",
        status: "en-curso",
        eyebrow: "Suiza",
        blurb:
          "La mudanza a la Suiza francófona: trabajo para los dos, francés, vivienda y el papeleo. Un año o año y medio para tenerlo todo encajado.",
      },
    ],
  },
];

/** Ajustes va aparte, al pie del sidebar: es del sistema, no un módulo de vida. */
export const settingsItem: NavItem = {
  href: "/ajustes",
  label: "Ajustes",
  icon: Settings2,
  colorVar: "--module-panel",
  status: "activo",
  eyebrow: "Sistema",
  blurb: "Sesión, estado de los puentes de datos e instalación.",
};

export const allNavItems: NavItem[] = navGroups.flatMap((g) => g.items);

/** Todo lo direccionable, incluido Ajustes — para la paleta y para resolver rutas. */
export const allRoutes: NavItem[] = [...allNavItems, settingsItem];

/** Los módulos "de vida": los que se listan en el marcador de sistemas del panel. */
export const moduleItems: NavItem[] = allNavItems.filter((i) => i.href !== "/");

/** Busca un módulo por su href. Lanza si no existe: sería un error de programación. */
export function moduleByHref(href: string): NavItem {
  const item = allRoutes.find((i) => i.href === href);
  if (!item) throw new Error(`nav-config no tiene el módulo ${href}`);
  return item;
}

/**
 * Para un pathname, el item de navegación que coincide más profundamente.
 * `/` solo hace match exacto; el resto por prefijo, ganando el href más largo
 * (así `/gimnasio/rutinas/fuerza` activa Gimnasio y no el Panel).
 */
export function activeHref(pathname: string): string {
  const matches = allRoutes
    .map((i) => i.href)
    .filter((href) => (href === "/" ? pathname === "/" : pathname.startsWith(href)))
    .sort((a, b) => b.length - a.length);
  return matches[0] ?? "/";
}

/** El item activo completo, para cabeceras y breadcrumbs. */
export function activeItem(pathname: string): NavItem {
  const href = activeHref(pathname);
  return allRoutes.find((i) => i.href === href) ?? allRoutes[0];
}

/** Nombre legible de la sección actual (cabecera móvil, breadcrumb). */
export function sectionLabel(pathname: string): string {
  return activeItem(pathname).label;
}
