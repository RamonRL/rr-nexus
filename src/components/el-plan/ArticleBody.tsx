import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/rr-design/components/cn";

/**
 * El cuerpo de un artículo de El Plan. Mismo principio que `EntryBody` del
 * diario (markdown plano, sin HTML embebido, estilado elemento por elemento),
 * pero pensado para lectura larga: tipografía algo mayor, tablas (con
 * remark-gfm, la única pieza que EntryBody no necesitaba), y las citas en
 * bloque (`>`) como el aviso de "verificar más adelante" — mismo patrón visual
 * que la nota de `BridgeUnavailable`.
 */
export function ArticleBody({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-3xl font-editorial text-[0.95rem] leading-relaxed text-foreground/85",
        "[&_p]:mt-4 [&_p:first-child]:mt-0",
        "[&_strong]:font-semibold [&_strong]:text-foreground",
        "[&_em]:italic",
        "[&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-5",
        "[&_li]:mt-1.5",
        "[&_a]:text-accent [&_a]:underline [&_a]:decoration-accent/40 [&_a:hover]:decoration-accent",
        "[&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-xs",
        "[&_h2]:mt-10 [&_h2]:border-t [&_h2]:border-border [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-foreground",
        "[&>:first-child]:mt-0 [&>:first-child]:border-t-0 [&>:first-child]:pt-0",
        "[&_h3]:mt-6 [&_h3]:font-mono [&_h3]:text-[0.65rem] [&_h3]:uppercase [&_h3]:tracking-[0.2em] [&_h3]:text-muted-foreground",
        "[&_hr]:my-8 [&_hr]:border-border",
        "[&_blockquote]:mt-5 [&_blockquote]:border-l-2 [&_blockquote]:border-accent/40 [&_blockquote]:pl-4 [&_blockquote]:text-sm [&_blockquote]:text-muted-foreground",
        "[&_blockquote_p]:mt-2 [&_blockquote_ul]:mt-2",
        "[&_table]:mt-4 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm",
        "[&_th]:border-b [&_th]:border-border [&_th]:py-2 [&_th]:pr-4 [&_th]:text-left [&_th]:font-mono [&_th]:text-[0.6rem] [&_th]:uppercase [&_th]:tracking-[0.14em] [&_th]:text-muted-foreground",
        "[&_td]:border-b [&_td]:border-border/60 [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top",
        "[&_p:last-of-type]:text-xs [&_p:last-of-type]:text-muted-foreground/70",
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm]}>{children}</Markdown>
    </div>
  );
}
