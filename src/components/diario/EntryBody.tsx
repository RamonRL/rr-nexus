import Markdown from "react-markdown";
import { cn } from "@/rr-design/components/cn";

/**
 * El cuerpo de una entrada, renderizado.
 *
 * Se escribe en texto plano y se lee con formato: negritas, listas, citas y
 * enlaces. Sin `rehype-raw`, así que el HTML embebido no se interpreta y no hay
 * nada que sanear — el markdown de `react-markdown` a secas es seguro por
 * omisión, y esa es media razón para usarlo en vez de un parser propio.
 *
 * Los estilos van elemento por elemento en vez de con un plugin de tipografía:
 * son seis reglas y así el texto usa la fuente editorial del sistema en lugar de
 * la de un tema ajeno.
 */
export function EntryBody({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-2xl font-editorial text-sm leading-relaxed text-muted-foreground",
        "[&_p]:mt-2.5 [&_p:first-child]:mt-0",
        "[&_strong]:font-semibold [&_strong]:text-foreground",
        "[&_em]:italic",
        "[&_ul]:mt-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mt-2.5 [&_ol]:list-decimal [&_ol]:pl-5",
        "[&_li]:mt-1",
        "[&_a]:text-accent [&_a]:underline [&_a]:decoration-accent/40 [&_a:hover]:decoration-accent",
        "[&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-xs",
        "[&_blockquote]:mt-2.5 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3",
        "[&_h1]:mt-4 [&_h1]:font-display [&_h1]:text-xl [&_h1]:text-foreground",
        "[&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-lg [&_h2]:text-foreground",
        "[&_h3]:mt-3 [&_h3]:font-mono [&_h3]:text-[0.62rem] [&_h3]:uppercase [&_h3]:tracking-[0.2em]",
        "[&_hr]:my-4 [&_hr]:border-border",
        className,
      )}
    >
      <Markdown>{children}</Markdown>
    </div>
  );
}
