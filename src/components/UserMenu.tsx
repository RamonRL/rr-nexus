"use client";

import Link from "next/link";
import { ChevronDown, Download, LogOut, Settings2 } from "lucide-react";
import { logoutAction } from "@/app/session-actions";
import { useMenu } from "@/components/useMenu";
import { cn } from "@/rr-design/components/cn";

export function UserMenu({ username }: { username: string }) {
  const { open, setOpen, ref } = useMenu<HTMLDivElement>();
  const initials = username.slice(0, 2).toUpperCase();

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menú de ${username}`}
        className="flex items-center gap-1.5 rounded-md p-0.5 outline-none transition-colors duration-150 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="grid size-8 place-items-center rounded-md bg-accent font-mono text-[0.68rem] font-bold tracking-[0.06em] text-accent-foreground">
          {initials}
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="rise-in absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-md border border-border bg-surface shadow-[var(--shadow-elev-2)]"
        >
          <div className="border-b border-border bg-surface-2 px-4 py-3">
            <p className="font-mono text-[0.55rem] uppercase tracking-[0.28em] text-muted-foreground">
              Sesión activa
            </p>
            <p className="mt-1 truncate font-display text-lg leading-none">{username}</p>
          </div>

          <MenuLink href="/ajustes" icon={<Settings2 className="size-4" />} onClick={() => setOpen(false)}>
            Ajustes
          </MenuLink>
          <MenuLink href="/instalar" icon={<Download className="size-4" />} onClick={() => setOpen(false)}>
            Instalar la app
          </MenuLink>

          <form action={logoutAction} className="border-t border-border">
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-mono text-[0.68rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:bg-danger/10 hover:text-danger focus-visible:bg-danger/10 focus-visible:text-danger"
            >
              <LogOut className="size-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-2.5 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-muted-foreground outline-none transition-colors duration-150 hover:bg-surface-2 hover:text-foreground focus-visible:bg-surface-2 focus-visible:text-foreground"
    >
      {icon}
      {children}
    </Link>
  );
}
