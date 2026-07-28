"use client";

import { useActionState } from "react";
import { KeyRound, LogIn, ShieldAlert, User } from "lucide-react";
import { type LoginState, loginAction } from "@/app/login/actions";

/**
 * El formulario en sí. Las etiquetas son eyebrows mono y el campo entero se
 * ilumina en accent al recibir el foco (`focus-within`), en vez de un anillo
 * suelto alrededor del input: así el label y el icono participan del estado.
 */
export function LoginForm({ from }: { from: string }) {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    loginAction,
    {},
  );

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-5">
      <input type="hidden" name="from" value={from} />

      <Field
        name="username"
        label="Usuario"
        icon={<User className="size-4" />}
        autoComplete="username"
        autoFocus
      />
      <Field
        name="password"
        label="Contraseña"
        type="password"
        icon={<KeyRound className="size-4" />}
        autoComplete="current-password"
      />

      {state.error ? (
        <p
          role="alert"
          className="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.14em] text-danger"
        >
          <ShieldAlert className="size-4 shrink-0" />
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="group mt-1 flex items-center justify-between gap-3 rounded-md bg-primary px-5 py-3 text-primary-foreground shadow-accent outline-none transition-[transform,opacity] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:translate-y-0 disabled:opacity-60"
      >
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.28em]">
          {isPending ? "Verificando" : "Entrar"}
        </span>
        <LogIn className="size-4 transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:translate-x-0.5" />
      </button>
    </form>
  );
}

function Field({
  name,
  label,
  icon,
  type = "text",
  autoComplete,
  autoFocus,
}: {
  name: string;
  label: string;
  icon: React.ReactNode;
  type?: string;
  autoComplete?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="group/field flex flex-col gap-2">
      <span className="font-mono text-[0.6rem] uppercase tracking-[0.32em] text-muted-foreground transition-colors duration-150 group-focus-within/field:text-accent">
        {label}
      </span>
      <span className="flex items-center gap-3 rounded-md border border-border bg-surface-2 px-3.5 transition-colors duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-within:border-accent focus-within:bg-surface-3">
        <span className="text-muted-foreground transition-colors duration-150 group-focus-within/field:text-accent">
          {icon}
        </span>
        <input
          name={name}
          type={type}
          required
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          spellCheck={false}
          className="w-full bg-transparent py-3 text-foreground outline-none placeholder:text-muted-foreground"
        />
      </span>
    </label>
  );
}
