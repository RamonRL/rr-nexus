import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Pencil, Plus } from "lucide-react";
import { RoutineEditor } from "@/components/gym/RoutineEditor";
import { Eyebrow } from "@/components/patterns/Eyebrow";
import { getExercises, getRoutines } from "@/db/gym-queries";

export const metadata: Metadata = {
  title: "Rutinas",
  description: "Crear y ajustar las rutinas de entrenamiento.",
};

/**
 * Gestión de rutinas. Con `?editar=slug` se edita una, y con `?nueva` se crea.
 * Se usa la query en vez de una ruta anidada porque es la misma pantalla con el
 * mismo contexto: no merece una URL propia ni una navegación completa.
 */
export default async function RutinasPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string; nueva?: string }>;
}) {
  const params = await searchParams;
  const [routines, catalog] = await Promise.all([getRoutines(), getExercises()]);

  const editing =
    params.editar != null ? routines.find((r) => r.slug === params.editar) : undefined;
  const creating = params.nueva !== undefined;

  if (creating || editing) {
    return (
      <div className="flex flex-col gap-8">
        <div>
          <Link
            href="/gimnasio/rutinas"
            className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-3.5" />
            Rutinas
          </Link>
          <h1 className="mt-4 font-display text-4xl sm:text-5xl">
            {editing ? editing.name : "Nueva rutina"}
          </h1>
          <p className="mt-2 max-w-xl font-editorial text-muted-foreground">
            El orden es el que seguirás en el gimnasio. El peso no se define aquí:
            se precarga solo de la última vez que hiciste cada ejercicio.
          </p>
        </div>

        <RoutineEditor routine={editing ?? null} catalog={catalog} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href="/gimnasio"
          className="inline-flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft className="size-3.5" />
          Gimnasio
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-4xl sm:text-5xl">Rutinas</h1>
          <Link
            href="/gimnasio/rutinas?nueva"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-primary-foreground shadow-accent outline-none transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-px focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none"
          >
            <Plus className="size-3.5" />
            Nueva rutina
          </Link>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <Eyebrow>Activas · {routines.length}</Eyebrow>
        {routines.map((routine) => (
          <article
            key={routine.slug}
            className="rounded-lg border border-border bg-surface"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-display text-xl leading-none">
                  {routine.name}
                </span>
                {routine.notes ? (
                  <span className="mt-1 block truncate font-editorial text-xs text-muted-foreground">
                    {routine.notes}
                  </span>
                ) : null}
              </span>
              <Link
                href={`/gimnasio/rutinas?editar=${routine.slug}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 font-mono text-[0.58rem] uppercase tracking-[0.18em] text-muted-foreground outline-none transition-colors duration-150 hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Pencil className="size-3" />
                Editar
              </Link>
            </div>

            <ol className="divide-y divide-border/50">
              {routine.exercises.map((exercise, i) => (
                <li
                  key={exercise.exerciseId}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-2"
                >
                  <span className="tabular w-5 font-mono text-[0.58rem] text-muted-foreground/50">
                    {i + 1}
                  </span>
                  <Link
                    href={`/gimnasio/ejercicios/${exercise.slug}`}
                    className="min-w-0 truncate text-sm text-foreground outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {exercise.name}
                    <span className="ml-2 font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground/60">
                      {exercise.muscleGroup}
                    </span>
                  </Link>
                  <span className="tabular shrink-0 font-mono text-[0.6rem] text-muted-foreground">
                    {exercise.targetSets} × {exercise.targetRepsMin}–{exercise.targetRepsMax}
                  </span>
                </li>
              ))}
              {routine.exercises.length === 0 ? (
                <li className="px-4 py-4 font-editorial text-sm text-muted-foreground">
                  Sin ejercicios todavía.
                </li>
              ) : null}
            </ol>
          </article>
        ))}

        {routines.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-10 text-center font-editorial text-sm text-muted-foreground">
            No hay rutinas. Crea la primera y define en qué orden entrenas.
          </p>
        ) : null}
      </section>
    </div>
  );
}
