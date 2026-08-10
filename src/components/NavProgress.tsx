"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useLinkStatus } from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/rr-design/components/cn";

/**
 * Una sola señal de "estoy navegando" para toda la app.
 *
 * Hace falta un contexto y no basta `useLinkStatus` a secas por dos razones. La
 * primera es que ese hook solo funciona **dentro** del subárbol de un `<Link>`,
 * y el velo que cubre el contenido vive lejos, en el `<main>`. La segunda es que
 * no todo lo que navega es un `<Link>`: la paleta ⌘K usa `router.push`, y sin un
 * canal común esa vía se quedaría sin ninguna señal.
 *
 * Se cuenta en vez de guardar un booleano porque puede haber más de una
 * navegación en vuelo —un clic mientras otra resuelve— y con un booleano la
 * primera en terminar apagaría el velo de la que sigue viva.
 */

type NavContext = {
  pending: boolean;
  /** Devuelve la función para dar de baja. Pensada para el cleanup de un efecto. */
  report: () => () => void;
};

const Ctx = createContext<NavContext | null>(null);

export function NavProgressProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);

  const report = useCallback(() => {
    setCount((n) => n + 1);
    return () => setCount((n) => Math.max(0, n - 1));
  }, []);

  const value = useMemo(() => ({ pending: count > 0, report }), [count, report]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Si hay alguna navegación en vuelo. Fuera del provider devuelve `false`, para
 * que un componente reutilizado en otro contexto no reviente.
 */
export function usePendingNav(): boolean {
  return useContext(Ctx)?.pending ?? false;
}

/** Da de alta una navegación mientras `active` sea cierto. */
function useReportNav(active: boolean): void {
  const ctx = useContext(Ctx);
  const report = ctx?.report;

  useEffect(() => {
    if (!active || !report) return;
    // `report` devuelve su propia baja, así que el cleanup del efecto la ejecuta
    // tanto al terminar la navegación como si el enlace se desmonta a medias.
    return report();
  }, [active, report]);
}

/**
 * Reporta al contexto la navegación de un `<Link>`. Se renderiza **dentro** del
 * enlace, que es el único sitio donde `useLinkStatus` tiene algo que decir.
 *
 * No pinta nada: la señal visible la ponen `NavIcon` y el velo.
 */
export function PendingBeacon() {
  const { pending } = useLinkStatus();
  useReportNav(pending);
  return null;
}

/**
 * Reporta una navegación que no pasa por un `<Link>` — la de la paleta ⌘K, que
 * llama a `router.push` dentro de una transición.
 */
export function PendingReporter({ pending }: { pending: boolean }) {
  useReportNav(pending);
  return null;
}

/**
 * El icono de un elemento de navegación, que pasa a spinner mientras carga.
 *
 * Se sustituye en vez de superponer nada porque el spinner ocupa exactamente lo
 * mismo: así la fila no se mueve, y el usuario ve que **eso** que ha pulsado es
 * lo que está trabajando.
 *
 * Recibe el icono ya renderizado como `children` y no el componente como prop.
 * No es capricho: `ModuleRow` es un componente de servidor, y una función no
 * cruza la frontera hacia el cliente — un elemento React sí. Con `children`, la
 * misma pieza sirve desde servidor y desde cliente.
 */
export function NavIcon({
  children,
  spinnerClassName,
}: {
  children: React.ReactNode;
  /** Debe igualar el tamaño del icono para que la fila no se mueva. */
  spinnerClassName?: string;
}) {
  const { pending } = useLinkStatus();
  useReportNav(pending);

  if (pending) {
    return (
      <Loader2
        aria-hidden
        className={cn(
          "shrink-0 animate-spin text-accent motion-reduce:animate-none",
          spinnerClassName ?? "size-4",
        )}
      />
    );
  }

  return <>{children}</>;
}

/**
 * Marca de carga para un elemento sin icono, como un subtab: una barra de neón
 * que barre por debajo, el mismo motivo que el splash.
 */
export function NavUnderline() {
  const { pending } = useLinkStatus();
  useReportNav(pending);

  if (!pending) return null;

  return (
    <span
      aria-hidden
      className="absolute inset-x-0 -bottom-0.5 block h-0.5 overflow-hidden"
    >
      <span className="brand-sweep absolute inset-y-0 left-0 w-1/3 rounded-full bg-accent" />
    </span>
  );
}
