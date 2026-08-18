/**
 * Lógica pura del módulo Fantasy. Sin red, sin base de datos, sin `Date.now()`
 * escondido: todo entra por parámetro y todo es testeable.
 *
 * Aquí vive la pieza central del módulo — **la reconstrucción del dinero de cada
 * participante a partir del libro mayor**. La API de LaLiga Fantasy solo sabe
 * decir el saldo del equipo propio, así que el dinero de los rivales no se pide:
 * se deduce reproduciendo cronológicamente todo lo que ha pasado en la liga.
 * Como la liga se captura desde su primer día, la reconstrucción es exacta y no
 * una estimación.
 */

/* ── Tipos de actividad ──────────────────────────────────────────────────── */

/**
 * Los `activityTypeId` que manda el feed. No son un enum del API documentado:
 * están deducidos del cliente de escritorio de la comunidad y confirmados
 * contra la liga real. Por eso el replay nunca asume que la lista está completa
 * — un tipo desconocido se ignora y se reporta, jamás descuadra la caja.
 */
export const ACTIVITY = {
  /** Compró en el mercado diario. */
  COMPRA: 1,
  /** Blindó a un jugador (sube la cláusula viendo un anuncio). No mueve dinero. */
  BLINDAJE: 4,
  /** Premio por los puntos de la jornada. */
  PREMIO: 6,
  /** Alineación incorrecta. No mueve dinero. */
  ALINEACION: 7,
  /** Nuevo miembro en la liga. No mueve dinero. */
  ALTA: 9,
  /** Fichaje directo entre mánagers. */
  FICHAJE: 31,
  /** Clausulazo. */
  CLAUSULA: 32,
  /** Vendió. */
  VENTA: 33,
} as const;

/** En qué cubo de la contabilidad cae cada tipo. */
export type LedgerBucket =
  | "mercado"
  | "fichaje"
  | "clausula"
  | "premio"
  /**
   * Lo pagado por reforzar cláusulas a mano. No sale del feed de actividad —
   * el juego no lo publica— sino de comparar las fotos diarias de plantilla.
   */
  | "refuerzo";

const BUCKETS: Record<number, LedgerBucket> = {
  [ACTIVITY.COMPRA]: "mercado",
  [ACTIVITY.VENTA]: "mercado",
  [ACTIVITY.FICHAJE]: "fichaje",
  [ACTIVITY.CLAUSULA]: "clausula",
  [ACTIVITY.PREMIO]: "premio",
};

/** Tipos que existen y a propósito no mueven un euro. */
const SIN_DINERO = new Set<number>([
  ACTIVITY.BLINDAJE,
  ACTIVITY.ALINEACION,
  ACTIVITY.ALTA,
]);

/* ── Entrada ─────────────────────────────────────────────────────────────── */

/**
 * Un evento ya normalizado por la capa de ingesta.
 *
 * La invariante que lo hace simple, y que la ingesta debe respetar sin
 * excepción: **`fromTeamId` es quien suelta al jugador y por tanto cobra;
 * `toTeamId` es quien lo recibe y por tanto paga.** Cualquiera de los dos puede
 * ser nulo cuando la contraparte es el mercado. Con esa única regla, el signo
 * del dinero no depende del tipo de evento, que es justo donde biwenger-tracker
 * acumulaba ramas y donde se cuelan los errores.
 */
export type LedgerEvent = {
  eventKey: string;
  /** Epoch en segundos. */
  at: number;
  activityTypeId: number;
  /** Quien suelta al jugador: cobra. Nulo si es el mercado. */
  fromTeamId: string | null;
  /** Quien recibe al jugador: paga. Nulo si se vende al mercado. */
  toTeamId: string | null;
  playerId: string | null;
  /** Euros, siempre positivo. El signo lo pone la dirección, no el importe. */
  amount: number | null;
};

export type ManagerSeed = {
  teamId: string;
  managerName: string;
  initialBudget: number;
};

/* ── Salida ──────────────────────────────────────────────────────────────── */

export type BalancePoint = { at: number; balance: number };

export type ManagerLedger = {
  teamId: string;
  managerName: string;
  initialBudget: number;
  /** Gastado y cobrado, desglosado por cubo. */
  spent: Record<LedgerBucket, number>;
  earned: Record<LedgerBucket, number>;
  /** Presupuesto inicial + todo lo cobrado − todo lo gastado. */
  cash: number;
  /** Valor de la plantilla. Se inyecta aparte: no sale del libro mayor. */
  teamValue: number;
  /** Caja + plantilla. */
  netWorth: number;
  /** Rentabilidad sobre el presupuesto inicial, en porcentaje. */
  roiPct: number;
  /**
   * Operaciones de compraventa. Los premios por jornada **no** cuentan: no son
   * una decisión del mánager y contarlos inflaría a todo el mundo por igual.
   */
  operations: number;
  /** Caja después de cada movimiento, para la gráfica de evolución. */
  history: BalancePoint[];
};

export type LedgerResult = {
  managers: ManagerLedger[];
  /**
   * Tipos de actividad que aparecieron en el feed y no están mapeados. Se
   * exponen para poder pintarlos como aviso: significa que el módulo se está
   * dejando dinero sin contabilizar y hay que ampliar el mapa.
   */
  unknownTypes: number[];
};

function emptyBuckets(): Record<LedgerBucket, number> {
  return { mercado: 0, fichaje: 0, clausula: 0, premio: 0, refuerzo: 0 };
}

/* ── El replay ───────────────────────────────────────────────────────────── */

/**
 * Reproduce el libro mayor en orden cronológico y devuelve la contabilidad de
 * cada mánager.
 *
 * `teamValues` es opcional porque el valor de plantilla viene de la
 * clasificación, no de los eventos: sin él las cifras de caja siguen siendo
 * correctas y solo el patrimonio queda igual a la caja.
 */
export function replayLedger(
  events: LedgerEvent[],
  managers: ManagerSeed[],
  teamValues: Record<string, number> = {},
  /**
   * Refuerzos de cláusula ya clasificados, con su coste. Entran aparte porque
   * no vienen del feed: se deducen de las fotos diarias de plantilla.
   */
  clauseCosts: { teamId: string; at: number; cost: number }[] = [],
): LedgerResult {
  const acc = new Map<
    string,
    {
      seed: ManagerSeed;
      spent: Record<LedgerBucket, number>;
      earned: Record<LedgerBucket, number>;
      cash: number;
      operations: number;
      history: BalancePoint[];
    }
  >();

  for (const seed of managers) {
    acc.set(seed.teamId, {
      seed,
      spent: emptyBuckets(),
      earned: emptyBuckets(),
      cash: seed.initialBudget,
      operations: 0,
      history: [],
    });
  }

  const unknown = new Set<number>();

  // Orden estable: por instante y, a igualdad, por clave del evento. Dos
  // operaciones del mismo segundo son habituales al cerrar el mercado, y sin el
  // desempate la gráfica de evolución saldría distinta en cada ejecución.
  const ordered = [...events].sort(
    (a, b) => a.at - b.at || a.eventKey.localeCompare(b.eventKey),
  );

  for (const ev of ordered) {
    if (SIN_DINERO.has(ev.activityTypeId)) continue;

    const bucket = BUCKETS[ev.activityTypeId];
    if (!bucket) {
      unknown.add(ev.activityTypeId);
      continue;
    }

    const amount = ev.amount ?? 0;
    if (amount <= 0) continue;

    // El premio de jornada es la excepción a la invariante, y lo es porque no
    // hay jugador de por medio: nadie lo suelta, lo pone la liga. Así que aquí
    // `toTeamId` es el que cobra, no el que paga.
    if (bucket === "premio") {
      const winner = ev.toTeamId ? acc.get(ev.toTeamId) : undefined;
      if (winner) {
        winner.earned.premio += amount;
        winner.cash += amount;
        winner.history.push({ at: ev.at, balance: winner.cash });
      }
      continue;
    }

    // Quien recibe al jugador, paga.
    const payer = ev.toTeamId ? acc.get(ev.toTeamId) : undefined;
    if (payer) {
      payer.spent[bucket] += amount;
      payer.cash -= amount;
      payer.history.push({ at: ev.at, balance: payer.cash });
      payer.operations += 1;
    }

    // Quien lo suelta, cobra. Puede no haber nadie: el mercado no es un mánager.
    const payee = ev.fromTeamId ? acc.get(ev.fromTeamId) : undefined;
    if (payee) {
      payee.earned[bucket] += amount;
      payee.cash += amount;
      payee.history.push({ at: ev.at, balance: payee.cash });
      payee.operations += 1;
    }
  }

  // Los refuerzos se aplican después de los eventos: no compiten por el orden
  // porque no son operaciones de mercado, son un cargo del día.
  for (const raise of [...clauseCosts].sort((a, b) => a.at - b.at)) {
    if (raise.cost <= 0) continue;
    const m = acc.get(raise.teamId);
    if (!m) continue;
    m.spent.refuerzo += raise.cost;
    m.cash -= raise.cost;
    m.history.push({ at: raise.at, balance: m.cash });
  }

  const rows: ManagerLedger[] = [...acc.values()].map((m) => {
    const teamValue = teamValues[m.seed.teamId] ?? 0;
    const netWorth = m.cash + teamValue;
    return {
      teamId: m.seed.teamId,
      managerName: m.seed.managerName,
      initialBudget: m.seed.initialBudget,
      spent: m.spent,
      earned: m.earned,
      cash: m.cash,
      teamValue,
      netWorth,
      roiPct:
        m.seed.initialBudget === 0
          ? 0
          : ((netWorth - m.seed.initialBudget) / m.seed.initialBudget) * 100,
      operations: m.operations,
      history: m.history,
    };
  });

  rows.sort(
    (a, b) =>
      b.netWorth - a.netWorth ||
      b.cash - a.cash ||
      a.managerName.localeCompare(b.managerName, "es"),
  );

  return { managers: rows, unknownTypes: [...unknown].sort((a, b) => a - b) };
}

/** Total gastado por un mánager, sumando todos los cubos. */
export function totalSpent(m: ManagerLedger): number {
  return m.spent.mercado + m.spent.fichaje + m.spent.clausula + m.spent.refuerzo;
}

/** Total ingresado, premios incluidos. */
export function totalEarned(m: ManagerLedger): number {
  return (
    m.earned.mercado + m.earned.fichaje + m.earned.clausula + m.earned.premio
  );
}

/**
 * Puja máxima teórica: la caja más la parte de la plantilla que se podría
 * liquidar para financiar una operación. Es una orientación, no una regla del
 * juego — sirve para saber de un vistazo quién puede permitirse un clausulazo.
 */
export function maxBid(m: ManagerLedger, liquidationRate = 0.2): number {
  return Math.round(m.cash + liquidationRate * m.teamValue);
}

/**
 * Cuánto hay que vender para poder pujar por algo que hoy no alcanzas.
 *
 * No basta con vender lo que falta. Al vender un jugador entra su valor en
 * caja **pero sale de la plantilla**, y la puja máxima cuenta un quinto de la
 * plantilla: cada euro vendido solo aporta ochenta céntimos de poder de puja.
 *
 * De ahí que faltar ocho millones obligue a vender diez.
 */
export type ClauseSimulation = {
  clause: number;
  cashBefore: number;
  cashAfter: number;
  maxBidBefore: number;
  maxBidAfter: number;
  /** Lo que habría que vender **antes** de poder pagarla. 0 si ya llega. */
  mustSell: number;
  /** Si la puja máxima actual cubre la cláusula. */
  affordable: boolean;
  /** Valor de plantilla después: el jugador entra por su precio de mercado. */
  squadValueAfter: number;
};

/**
 * Qué pasa con tu dinero si pagas una cláusula.
 *
 * Las tres cifras que hacen falta para decidir ya existían por separado —caja,
 * puja máxima, cuánto vender— y calcularlas de cabeza antes de cada golpe es
 * justo el tipo de resta en la que uno se equivoca con prisa. Aquí salen juntas
 * y del mismo sitio.
 *
 * El detalle que no es obvio: la puja máxima **no** baja lo mismo que la caja.
 * Pagar 15 M quita 15 M de caja pero mete al jugador en la plantilla, y la
 * plantilla presta el 20 % de su valor a la puja. Así que un clausulazo a precio
 * de mercado deja la capacidad de pujar en 15 M − 20 % del precio del jugador,
 * no en 15 M menos. Sin eso, la pantalla exageraría el daño.
 */
export function simulateClause({
  cash,
  squadValue,
  clause,
  playerValue,
  liquidationRate = 0.2,
}: {
  cash: number;
  squadValue: number;
  clause: number;
  /** Precio de mercado del jugador: es lo que suma a tu plantilla. */
  playerValue: number;
  liquidationRate?: number;
}): ClauseSimulation {
  const maxBidBefore = Math.round(cash + liquidationRate * squadValue);
  const cashAfter = cash - clause;
  const squadValueAfter = squadValue + playerValue;

  return {
    clause,
    cashBefore: cash,
    cashAfter,
    maxBidBefore,
    maxBidAfter: Math.round(cashAfter + liquidationRate * squadValueAfter),
    mustSell: sellToBid(clause, maxBidBefore, liquidationRate),
    affordable: clause <= maxBidBefore,
    squadValueAfter,
  };
}

export function sellToBid(
  target: number,
  currentMaxBid: number,
  liquidationRate = 0.2,
): number {
  const shortfall = target - currentMaxBid;
  if (shortfall <= 0) return 0;

  // Con una tasa del 100% vender no aportaría nada y no habría cifra posible.
  const gainPerEuro = 1 - liquidationRate;
  if (gainPerEuro <= 0) return Number.POSITIVE_INFINITY;

  // Se redondea al alza: quedarse un euro corto es quedarse corto.
  return Math.ceil(shortfall / gainPerEuro);
}

export type PriceTrend = "alcista" | "bajista" | "plana";

/**
 * Si el precio de un jugador está acelerando o frenando.
 *
 * Es la segunda derivada, y una sola comparación cubre los dos casos que
 * importan: un jugador que sube **más** que ayer es alcista, y uno que baja
 * **menos** que ayer también — porque −1 es mayor que −3. Sin esto, la columna
 * de variación diaria dice cuánto se movió pero no si el movimiento está
 * ganando o perdiendo fuerza, que es lo que decide si conviene esperar.
 */
export function priceTrend(deltaToday: number, deltaYesterday: number): PriceTrend {
  if (deltaToday > deltaYesterday) return "alcista";
  if (deltaToday < deltaYesterday) return "bajista";
  return "plana";
}

/** Dinero total movido en la liga. No cuenta los premios: no salen de nadie. */
export function moneyMoved(managers: ManagerLedger[]): number {
  return managers.reduce((sum, m) => sum + totalSpent(m), 0);
}

/* ── Cláusulas ───────────────────────────────────────────────────────────── */

export type SquadRow = {
  playerId: string;
  teamId: string;
  buyoutClause: number | null;
  /** Epoch en segundos en que deja de estar blindada, o nulo si nunca lo estuvo. */
  buyoutClauseLockedUntil: number | null;
};

export type ClauseTarget = {
  playerId: string;
  teamId: string;
  buyoutClause: number;
  lockedUntil: number | null;
  /** Si la cláusula se puede pagar ya. */
  unlocked: boolean;
  /** Segundos que faltan para poder pagarla. 0 si ya está abierta. */
  secondsToUnlock: number;
  /** Si el dinero disponible da para pagarla. */
  affordable: boolean;
};

/**
 * Jugadores rivales ordenados por cuándo quedan clausulables.
 *
 * Es la pantalla que biwenger-tracker nunca tuvo: responde a "a quién puedo
 * llevarme, cuándo y por cuánto". Los que ya están abiertos van primero, y
 * dentro de cada grupo manda el precio.
 */
export function clauseTargets(
  squad: SquadRow[],
  options: { nowSec: number; budget?: number; excludeTeamId?: string },
): ClauseTarget[] {
  const { nowSec, budget, excludeTeamId } = options;

  return squad
    .filter((r) => r.teamId !== excludeTeamId && r.buyoutClause != null)
    .map((r) => {
      const lockedUntil = r.buyoutClauseLockedUntil;
      const remaining = lockedUntil ? Math.max(0, lockedUntil - nowSec) : 0;
      const clause = r.buyoutClause as number;
      return {
        playerId: r.playerId,
        teamId: r.teamId,
        buyoutClause: clause,
        lockedUntil: lockedUntil ?? null,
        unlocked: remaining === 0,
        secondsToUnlock: remaining,
        affordable: budget == null ? true : clause <= budget,
      };
    })
    .sort(
      (a, b) => a.secondsToUnlock - b.secondsToUnlock || a.buyoutClause - b.buyoutClause,
    );
}

/* ── Precios ─────────────────────────────────────────────────────────────── */

export type PricePoint = { date: string; marketValue: number; bids?: number | null };

/**
 * Variación de precio en los últimos `days` días de la serie, en euros y en
 * porcentaje. Devuelve ceros si no hay dos puntos que comparar, nunca `NaN`:
 * una división entre cero pintada en una tabla es peor que un cero honesto.
 */
export function priceDelta(
  series: PricePoint[],
  days = 1,
): { abs: number; pct: number } {
  if (series.length < 2) return { abs: 0, pct: 0 };
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted[sorted.length - 1];
  const prev = sorted[Math.max(0, sorted.length - 1 - days)];
  const abs = last.marketValue - prev.marketValue;
  const pct = prev.marketValue === 0 ? 0 : (abs / prev.marketValue) * 100;
  return { abs, pct };
}

/* ── Refuerzo de cláusula ────────────────────────────────────────────────── */

/**
 * Por cada euro pagado, la cláusula sube dos. Así que el coste de un refuerzo
 * es la mitad de lo que ha subido la cláusula.
 */
export const CLAUSE_PAYMENT_RATIO = 2;

export type ClauseChange = {
  /** Cuánto ha subido la cláusula en total. */
  rise: number;
  /** La parte que se explica sola porque el jugador vale más. Gratis. */
  automatic: number;
  /** La parte que alguien ha pagado por subirla. */
  manual: number;
  /** Lo que le costó al dueño: la mitad de la parte manual. */
  cost: number;
  /**
   * Si la foto del día siguiente respalda que ese refuerzo fue real.
   * Mientras sea `false` no se cobra: ver la nota larga en la función.
   */
  confirmed: boolean;
};

/**
 * Distingue una cláusula que sube sola de una que alguien ha reforzado pagando.
 *
 * **La ley del juego, deducida de siete días de capturas reales:** la cláusula
 * es `máx(precio del jugador, un suelo fijado al adquirirlo)`. De ahí que un
 * jugador de la plantilla inicial tenga la cláusula congelada durante días —su
 * suelo está muy por encima de su precio— mientras que uno recién comprado la
 * tenga clavada a su valor y suba con él.
 *
 * Por tanto la base contra la que medir es `máx(precio de hoy, cláusula de
 * ayer)`: es lo máximo que la cláusula puede valer hoy sin que nadie haya
 * pagado. Todo lo que la supere es un refuerzo, y **solo eso** se cobra.
 *
 * El primer modelo que escribí suponía que la cláusula crecía proporcional al
 * precio, y era falso: detectaba refuerzos en los mismos jugadores todos los
 * días y habría cobrado millones que nadie pagó.
 *
 * ## Por qué hace falta mirar al día siguiente
 *
 * La comparación de arriba se cae si el precio que tenemos guardado va por
 * detrás del que el juego ya está usando. Pasó dos veces: la foto de plantilla
 * se tomó con la cláusula ya actualizada mientras la fila de precio era todavía
 * la de la víspera, y aparecieron veinte "refuerzos" el mismo día, en cuatro
 * equipos distintos, todos proporcionales al precio. Nadie había pagado nada.
 *
 * El discriminante está en la foto siguiente: **un refuerzo pagado deja un
 * suelo por encima del mercado**, así que al día siguiente la cláusula sigue
 * asomando sobre el precio. Si al día siguiente vuelve a estar clavada al
 * precio, lo que vimos no era un suelo nuevo: era la cláusula persiguiendo un
 * precio que no habíamos capturado.
 *
 * El sesgo es deliberado. Puede tragarse un refuerzo real al que el precio
 * alcance en un solo día, pero no cobra nunca de más, y ese es el error que
 * importa: restarle a alguien un dinero que no gastó descuadra la contabilidad
 * entera de la liga.
 *
 * Esa espera de un día **desaparece** cuando el precio viene de la misma lectura
 * que la cláusula (`exactPrice`), que es el caso desde que la foto de plantilla
 * guarda el suyo: entonces los dos números son del mismo instante, la diferencia
 * es real y se cobra en el momento. Es lo que permite que los saldos estén al día
 * al abrir la app y no mañana.
 */
export function classifyClauseChange({
  clauseBefore,
  clauseAfter,
  priceAfter,
  next = null,
  tolerance = 0,
  exactPrice = false,
}: {
  clauseBefore: number;
  clauseAfter: number;
  /** Precio del jugador el día de la cláusula nueva. */
  priceAfter: number;
  /**
   * Margen por debajo del cual un exceso no cuenta como refuerzo.
   *
   * Vale cero cuando el precio se leyó en la misma respuesta que la cláusula,
   * que es el caso bueno. Para los días archivados antes de guardar ese dato hay
   * que comparar contra el valor **cerrado** del día, y ese va medio punto
   * porcentual por detrás del que el juego usaba a esa hora: sin margen, cada
   * jugador de la liga aparecía reforzando su cláusula en unos miles de euros
   * todos los días.
   */
  tolerance?: number;
  /**
   * La foto siguiente del mismo jugador con el mismo dueño. `null` cuando
   * todavía no existe: un refuerzo sin confirmar no se cobra, solo espera.
   */
  next?: { clause: number; price: number } | null;
  /**
   * Si `priceAfter` se leyó en la **misma respuesta** que la cláusula.
   *
   * Cuando lo es, no hay nada que confirmar: los dos números salen del mismo
   * instante y del mismo sitio, así que su diferencia es real y se cobra en el
   * momento. La confirmación al día siguiente existe solo para los días en que
   * el precio venía de otra fuente y podía ir por detrás.
   */
  exactPrice?: boolean;
}): ClauseChange {
  const rise = clauseAfter - clauseBefore;

  // Techo de lo que la cláusula puede valer hoy sin intervención del dueño.
  const baseline = Math.max(priceAfter, clauseBefore);
  const excess = clauseAfter - baseline;
  const manual = excess > tolerance ? excess : 0;

  // Sin nada que cobrar no hay nada que confirmar; con el precio de la misma
  // lectura, tampoco: la diferencia no puede venir de un precio rancio.
  const confirmed =
    manual === 0 || exactPrice ? true : next != null && next.clause > next.price;

  return {
    rise,
    // Una bajada de cláusula no es "automático negativo": es que el precio ha
    // caído por debajo del suelo, y eso no mueve dinero en ningún sentido.
    automatic: rise - manual,
    manual,
    cost: confirmed ? Math.round(manual / CLAUSE_PAYMENT_RATIO) : 0,
    confirmed,
  };
}

/**
 * Recorta una serie a los últimos `days` días.
 *
 * El corte es **por fecha y no por número de puntos**: la serie de caja tiene
 * varios puntos el mismo día —uno por operación—, así que quedarse con "los
 * últimos siete" no daría siete días.
 *
 * Si el recorte deja menos de dos puntos devuelve la serie entera: una gráfica
 * necesita dos puntos para ser una línea, y es mejor enseñar más de lo pedido
 * que un hueco vacío por haber elegido un rango demasiado corto.
 *
 * `days` nulo significa todo el histórico.
 */
export function sliceByDays<T extends { date: string }>(
  series: T[],
  days: number | null,
  today: string,
): T[] {
  if (days == null || series.length < 2) return series;

  // «Siete días» son hoy y los seis anteriores, no hoy y los siete anteriores:
  // pedir una ventana de siete y ver ocho puntos es el off-by-one clásico.
  const cut = new Date(`${today}T12:00:00Z`);
  cut.setUTCDate(cut.getUTCDate() - (days - 1));
  const from = cut.toISOString().slice(0, 10);

  const inRange = series.filter((p) => p.date >= from);
  return inRange.length >= 2 ? inRange : series;
}

export type DailyMove = {
  date: string;
  /** Precio al cerrar ese día. */
  marketValue: number;
  /** Diferencia con el día anterior del que haya dato. */
  delta: number;
};

/**
 * La variación día a día, del más reciente al más antiguo.
 *
 * Se compara contra el **día anterior con dato**, no contra la fecha natural
 * anterior: la serie tiene huecos (un jugador que entra a mitad de temporada no
 * tiene precio antes, y algunos días el API devuelve menos jugadores). Restar
 * contra un hueco daría una variación falsa de golpe.
 *
 * El día más antiguo de la serie nunca aparece, porque no hay nada con lo que
 * compararlo — inventarle un cero sería mentir.
 */
export function dailyMoves(series: PricePoint[], limit = 10): DailyMove[] {
  if (series.length < 2) return [];

  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const moves: DailyMove[] = [];

  for (let i = sorted.length - 1; i > 0 && moves.length < limit; i -= 1) {
    moves.push({
      date: sorted[i].date,
      marketValue: sorted[i].marketValue,
      delta: sorted[i].marketValue - sorted[i - 1].marketValue,
    });
  }

  return moves;
}

/**
 * Etiqueta de un día en relación a hoy: "Hoy", "Ayer" o la fecha corta.
 *
 * `today` entra por parámetro para que la función sea pura: leer el reloj aquí
 * dentro haría que el mismo dato se pintara distinto según cuándo se renderice.
 */
export function relativeDayLabel(iso: string, today: string): string {
  if (iso === today) return "Hoy";

  // Mediodía UTC para que restar un día no se cruce con el cambio de hora.
  const previous = new Date(`${today}T12:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  if (iso === previous.toISOString().slice(0, 10)) return "Ayer";

  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

/**
 * Puntos por millón de euros. La métrica de eficiencia que decide un fichaje:
 * un jugador de 20 M€ con 60 puntos rinde peor que uno de 5 M€ con 25.
 */
export function pointsPerMillion(points: number, marketValue: number): number {
  if (!marketValue) return 0;
  return points / (marketValue / 1_000_000);
}

/* ── Formato ─────────────────────────────────────────────────────────────── */

/**
 * Euros del fantasy. Las cifras son de millones y se leen en tablas densas, así
 * que se abrevian: `12,3 M` en vez de `12.300.000 €`.
 */
export function fantasyEuros(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    // Dos decimales **siempre**, incluso cuando son ceros: en una columna de
    // millones, "100,00 M" y "12,30 M" alinean la coma y la de miles; "100 M"
    // frente a "12,3 M" no, y una tabla de dinero se lee por la coma.
    //
    // Con un solo decimal, además, dos cláusulas que difieren en cientos de
    // miles salían idénticas en pantalla — y en esta sección esa diferencia es
    // dinero de verdad.
    return `${new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 1_000_000)} M`;
  }
  if (abs >= 1_000) {
    return `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(value / 1_000)} k`;
  }
  return new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(value);
}

/**
 * Cuenta atrás legible para el desbloqueo de una cláusula o el cierre de una puja.
 *
 * Muestra **las dos unidades más significativas**: "13 d 4 h" en vez de "13 d".
 * Con solo los días, cuarenta y siete jugadores con la misma fecha salían todos
 * como "13 d" y no había forma de saber cuál se abre antes — que es justo la
 * pregunta que se le hace a esta columna. La unidad menor se calla cuando es
 * cero, para no escribir "2 d 0 h".
 */
const MADRID = "Europe/Madrid";

const UNLOCK_TIME = new Intl.DateTimeFormat("es-ES", {
  timeZone: MADRID,
  hour: "2-digit",
  minute: "2-digit",
  // Con segundos, y no por precisión decorativa: el juego fija la ventana en el
  // instante en que el jugador fue adquirido, así que los segundos son reales y
  // distintos para cada tanda —18:30:02, 18:35:49— y son los que deciden si
  // llegas a una cláusula o te la quitan por delante.
  second: "2-digit",
  hour12: false,
});

const UNLOCK_DAY = new Intl.DateTimeFormat("es-ES", {
  timeZone: MADRID,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const MADRID_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: MADRID,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** `YYYY-MM-DD` de un instante, en el reloj de Madrid. */
function madridDate(at: Date): string {
  const parts = MADRID_PARTS.formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/**
 * El día y la hora exactos en que se abre una cláusula.
 *
 * La cuenta atrás dice si corre prisa; esto dice a qué hora poner la alarma, y
 * son dos preguntas distintas. "2 d 3 h" obliga a hacer la suma mentalmente —y a
 * volver a hacerla cada vez que se mira la pantalla—, que es exactamente el
 * trabajo que una app así debería quitarte.
 *
 * Hoy y mañana se nombran en vez de fecharse: son los dos casos en los que de
 * verdad vas a actuar, y "mañana 18:30" se entiende sin mirar el calendario. El
 * día siguiente se calcula sobre la fecha ya en hora de Madrid y no sumando
 * 86.400 segundos, que en el domingo del cambio de hora se salta un día.
 */
export function unlockMoment(lockedUntil: number | null, nowSec: number): string {
  if (lockedUntil == null || lockedUntil <= nowSec) return "abierta";

  const when = new Date(lockedUntil * 1000);
  const time = UNLOCK_TIME.format(when);

  const todayIso = madridDate(new Date(nowSec * 1000));
  const whenIso = madridDate(when);
  if (whenIso === todayIso) return `hoy ${time}`;

  const next = new Date(`${todayIso}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  if (whenIso === next.toISOString().slice(0, 10)) return `mañana ${time}`;

  return `${UNLOCK_DAY.format(when)} · ${time}`;
}

export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "abierta";

  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3_600);
  if (d >= 1) return h > 0 ? `${d} d ${h} h` : `${d} d`;

  const m = Math.floor((seconds % 3_600) / 60);
  if (h >= 1) return m > 0 ? `${h} h ${m} min` : `${h} h`;

  // Menos de un minuto sigue siendo "1 min": un cero aquí se leería como
  // "ya está abierta", que es exactamente lo contrario.
  return `${Math.max(1, m)} min`;
}
