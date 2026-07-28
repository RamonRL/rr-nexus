"use client";

/**
 * Reveal — scroll-triggered entrance using the `.reveal` utilities from
 * theme.css. Wrap any block; it fades/slides in when it enters the viewport.
 * Stagger siblings via the `delay` prop. Respects prefers-reduced-motion
 * (handled in CSS: .reveal collapses to visible).
 *
 *   <Reveal><Card/></Reveal>
 *   {items.map((it, i) => <Reveal key={it.id} direction="up" delay={i * 60}>…</Reveal>)}
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "./cn";

type Direction = "up" | "down" | "left" | "right" | "scale" | "fade";

export function Reveal({
  children,
  direction = "up",
  delay = 0,
  className,
  once = true,
}: {
  children: React.ReactNode;
  direction?: Direction;
  delay?: number;
  className?: string;
  once?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          if (once) io.disconnect();
        } else if (!once) {
          setVisible(false);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once]);

  return (
    <div
      ref={ref}
      className={cn("reveal", `reveal-${direction}`, visible && "is-visible", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
