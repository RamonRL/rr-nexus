/**
 * Contrato común de todos los puentes de datos.
 *
 * La regla es que un puente **nunca lanza**. Un sistema operativo personal no
 * puede quedarse en blanco porque a Render le haya dado un arranque en frío o
 * porque falte una variable de entorno. Se devuelve el motivo y la UI pinta un
 * estado honesto — nunca una cifra inventada ni un cero que parezca real.
 */
export type BridgeFailure = {
  ok: false;
  reason: "not_configured" | "http_error" | "network_error";
  detail?: string;
};

export type BridgeResult<T> = ({ ok: true } & T) | BridgeFailure;

/** Timeout generoso: la API de rr-finance vive en el plan gratuito de Render y
 * el primer golpe tras un rato de inactividad puede tardar más de diez segundos
 * en levantar el contenedor. Cortar a los 8 s daría un falso negativo constante. */
export const COLD_START_TIMEOUT_MS = 15_000;

/** Los datos de los puentes se refrescan cada cinco minutos, no en cada carga. */
export const BRIDGE_REVALIDATE_SECONDS = 300;

/** Texto corto para el motivo, para pintarlo en /ajustes. */
export function failureLabel(failure: BridgeFailure): string {
  switch (failure.reason) {
    case "not_configured":
      return "Sin configurar";
    case "http_error":
      return `Respuesta inesperada${failure.detail ? ` · ${failure.detail}` : ""}`;
    case "network_error":
      return `Sin conexión${failure.detail ? ` · ${failure.detail}` : ""}`;
  }
}
