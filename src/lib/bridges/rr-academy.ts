import "server-only";
import {
  BRIDGE_REVALIDATE_SECONDS,
  type BridgeResult,
  COLD_START_TIMEOUT_MS,
} from "./result";

/**
 * Puente con rr-academy.
 *
 * Es el puente fácil: rr-academy ya expone `/api/public/progress`, un endpoint de
 * solo lectura protegido por bearer token y excluido a propósito de su propio
 * middleware de sesión. Se creó exactamente para esto (lo consume también el plan
 * de carrera de rr-coworker), así que aquí no hay que tocar nada de la otra app.
 *
 * El token de `RR_ACADEMY_PROGRESS_TOKEN` tiene que coincidir con el
 * `PROGRESS_API_TOKEN` de la instancia de rr-academy a la que se apunta. Ojo:
 * el de la desplegada en Vercel y el del `.env.local` de desarrollo pueden ser
 * distintos.
 */
export type AcademyCourse = {
  slug: string;
  title: string;
  description: string;
  level: string;
  topic: string;
  tags: string[];
  estimatedHours: number;
  status: string;
  href: string;
  done: number;
  total: number;
  pct: number;
};

export type AcademyResult = BridgeResult<{ courses: AcademyCourse[] }>;

export async function fetchAcademyProgress(): Promise<AcademyResult> {
  const baseUrl = process.env.RR_ACADEMY_URL;
  const token = process.env.RR_ACADEMY_PROGRESS_TOKEN;

  if (!baseUrl || !token) return { ok: false, reason: "not_configured" };

  const root = baseUrl.replace(/\/+$/, "");

  try {
    const res = await fetch(`${root}/api/public/progress`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(COLD_START_TIMEOUT_MS),
      next: { revalidate: BRIDGE_REVALIDATE_SECONDS },
    });

    if (!res.ok) {
      return { ok: false, reason: "http_error", detail: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as { courses?: AcademyCourse[] };
    return { ok: true, courses: data.courses ?? [] };
  } catch (err) {
    return {
      ok: false,
      reason: "network_error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Resumen para el panel: cuántos cursos hay en marcha y cuál toca seguir. */
export function summarizeAcademy(courses: AcademyCourse[]) {
  const started = courses.filter((c) => c.done > 0);
  const finished = courses.filter((c) => c.total > 0 && c.done >= c.total);
  const inProgress = started.filter((c) => c.done < c.total);

  // "Lo siguiente" es el curso empezado más avanzado: el que cuesta menos cerrar.
  const next = [...inProgress].sort((a, b) => b.pct - a.pct)[0] ?? null;

  const totalLessons = courses.reduce((sum, c) => sum + c.total, 0);
  const doneLessons = courses.reduce((sum, c) => sum + c.done, 0);

  return {
    courses: courses.length,
    inProgress: inProgress.length,
    finished: finished.length,
    next,
    pct: totalLessons === 0 ? 0 : Math.round((doneLessons / totalLessons) * 100),
  };
}
