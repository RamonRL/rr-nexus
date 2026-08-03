import type { Metadata } from "next";
import { SessionRoot, type StartablePlan } from "@/components/gym/SessionRoot";
import { getCatalogPlan, getRoutinePlan, getRoutines } from "@/db/gym-queries";
import { today } from "@/lib/today";

export const metadata: Metadata = {
  title: "Sesión",
  description: "Entrenamiento en curso.",
};

/**
 * La pantalla de entrenamiento.
 *
 * El servidor resuelve **todos** los planes de golpe, no el de la rutina elegida:
 * así, al pulsar "empezar", no hace falta ni una petición más. Son tres rutinas
 * de siete ejercicios; el coste es despreciable y a cambio se puede arrancar una
 * sesión con el móvil en modo avión.
 */
export default async function SesionPage() {
  const day = today();
  const [routines, catalog] = await Promise.all([getRoutines(), getCatalogPlan()]);

  const plans: StartablePlan[] = await Promise.all(
    routines.map(async (routine) => {
      const { routineId, name, plan } = await getRoutinePlan(routine.slug);
      return { slug: routine.slug, routineId, name, notes: routine.notes, plan };
    }),
  );

  return <SessionRoot plans={plans} catalog={catalog} today={day} />;
}
