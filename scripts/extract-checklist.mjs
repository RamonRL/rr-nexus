import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { dirname, resolve } from "node:path";

/**
 * Saca la lista de cromos de los PDF de checklist de Panini y la deja en JSON.
 *
 * Sin dependencias: los PDF de la Liga Este llevan el texto en streams Flate, y
 * `zlib` más un troceo por los operadores de posición lo devuelve entero. Meter
 * un parser de PDF entero para leer cuatro páginas dos veces al año no se paga.
 *
 * Se queda en el repo porque **faltan ediciones por salir**: cuando llegue la
 * tercera, se le pasa su PDF y añade sus cromos sin tocar lo ya marcado.
 *
 *   node scripts/extract-checklist.mjs <pdf-base> <pdf-2a> [salida.json]
 */

/** Las cabeceras de bloque, que no se adivinan: `UF10` también va en mayúsculas. */
const TEAMS = [
  "DEPORTIVO ALAVÉS",
  "ATHLETIC CLUB DE BILBAO",
  "ATLÉTICO DE MADRID",
  "FC BARCELONA",
  "REAL BETIS",
  "RC CELTA DE VIGO",
  "DEPORTIVO",
  "ELCHE CF",
  "RCD ESPANYOL",
  "GETAFE CF",
  "LEVANTE UD",
  "REAL MADRID CF",
  "MALAGA CF",
  "OSASUNA",
  "RACING DE SANTANDER",
  "RAYO VALLECANO",
  "REAL SOCIEDAD",
  "SEVILLA",
  "VALENCIA",
  "VILLARREAL",
];

const SPECIALS = [
  "ÚLTIMOS FICHAJES",
  "ADN / LALIGA PRIME",
  "LALIGA FANTASY",
  "DRAFT 23",
  "DRAFT 23 KROMIX",
  "EXTRA STICKER BRONCE",
  "EXTRA STICKER PLATA",
  "EXTRA STICKER ORO",
];

const HEADERS = new Set([...TEAMS, ...SPECIALS]);

/**
 * Las demarcaciones que el PDF imprime bajo el nombre.
 *
 * «Escudo» **no** está aquí a propósito: es el nombre del cromo número 1 de cada
 * equipo, no una demarcación, y meterlo dejaba a los veinte escudos sin nombre.
 */
const ROLES = new Set(["entrenador", "portero", "defensa", "medio", "delantero"]);

const BS = String.fromCharCode(92);

/** Deshace los escapes de una cadena literal de PDF (octales incluidos). */
function unescapePdf(raw) {
  let out = "";
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i] !== BS) {
      out += raw[i];
      continue;
    }
    const next = raw[i + 1] ?? "";
    if (next >= "0" && next <= "7") {
      out += String.fromCharCode(parseInt(raw.substr(i + 1, 3), 8));
      i += 3;
    } else {
      out += next === "n" ? " " : next;
      i += 1;
    }
  }
  return out;
}

/** Los streams Flate del documento que contienen texto dibujado. */
function textStreams(file) {
  const buf = readFileSync(file);
  const raw = buf.toString("latin1");
  const streams = [];

  let cursor = 0;
  while (true) {
    const objAt = raw.indexOf(" obj", cursor);
    if (objAt < 0) break;
    const objEnd = raw.indexOf("endobj", objAt);
    if (objEnd < 0) break;

    const head = raw.slice(objAt, Math.min(objEnd, objAt + 2000));
    const streamAt = head.indexOf("stream");
    const length = head.match(/[/]Length[ ]+([0-9]+)/);

    if (streamAt >= 0 && length && head.includes("FlateDecode")) {
      // El largo se lee del diccionario: buscar "endstream" a ojo parte los
      // streams cuyo binario contiene esa palabra, y ahí se pierden páginas.
      let from = objAt + streamAt + 6;
      if (buf[from] === 13) from += 1;
      if (buf[from] === 10) from += 1;
      try {
        const text = inflateSync(buf.subarray(from, from + Number(length[1]))).toString(
          "latin1",
        );
        if (text.includes("BT")) streams.push(text);
      } catch {
        // Imágenes y metadatos: no llevan texto y no importan.
      }
    }
    cursor = objEnd + 6;
  }
  return streams;
}

/**
 * Las celdas de texto de un stream, en el orden en que se dibujan.
 *
 * Cada celda de la tabla es un bloque de texto propio, así que se corta por los
 * operadores de posición. Dentro de un `[...] TJ` solo cuentan las cadenas: los
 * números son interletraje y colarlos deja nombres como
 * `Lamine Yamal (Bar)10.3 (celona)`.
 */
function cellsOf(stream) {
  const cells = [];
  let cell = "";
  let literal = "";
  let depth = 0;
  let token = "";

  const flush = () => {
    if (cell.trim()) cells.push(cell.trim());
    cell = "";
  };

  for (let i = 0; i < stream.length; i += 1) {
    const c = stream[i];

    if (depth === 0 && c === "(") {
      depth = 1;
      literal = "";
      token = "";
      continue;
    }

    if (depth > 0) {
      if (c === BS) {
        literal += c + (stream[i + 1] ?? "");
        i += 1;
        continue;
      }
      if (c === "(") depth += 1;
      else if (c === ")") {
        depth -= 1;
        if (depth === 0) {
          cell += unescapePdf(literal);
          continue;
        }
      }
      literal += c;
      continue;
    }

    if (c === " " || c === "\n" || c === "\r") {
      if (["Td", "TD", "Tm", "T*", "BT", "ET"].includes(token)) flush();
      token = "";
    } else {
      token += c;
    }
  }
  flush();
  return cells;
}

function cells(file) {
  return textStreams(file)
    .flatMap(cellsOf)
    .filter((c) => c !== "es-ES");
}

/**
 * Los códigos del álbum: `7`, `18A`, `UF12`, los `K1`–`K23` de la serie Kromix
 * y los `13BIS` que la segunda edición intercala en las plantillas. El `BIS` va
 * antes que la letra suelta en la alternancia, o `13BIS` casaría como `13B` y el
 * resto se pegaría al nombre del cromo anterior.
 */
const isCode = (c) => /^(?:[0-9]{1,3}(?:BIS|[A-Z])?|UF[0-9]{1,2}|K[0-9]{1,2})$/.test(c);

/**
 * Convierte la ristra de celdas en cromos.
 *
 * El PDF va soltando cabecera, código, nombre y demarcación en ese orden, pero
 * con huecos: hay cromos sin nombre —el álbum los publica en blanco— y hay
 * bloques enteros sin numerar, donde el cromo es «Extra Sticker» + jugador. Se
 * cierra el cromo anterior en cuanto aparece el siguiente código o cabecera.
 */
function parse(file, edition) {
  const list = cells(file);
  const items = [];
  let section = null;
  let current = null;

  const close = () => {
    if (current) items.push(current);
    current = null;
  };

  for (const cell of list) {
    if (HEADERS.has(cell)) {
      close();
      section = cell;
      continue;
    }
    if (!section) continue;

    if (isCode(cell)) {
      close();
      current = { code: cell, section, name: null, role: null, edition };
      continue;
    }

    // En los bloques sin numerar no hay código que separe un cromo del
    // siguiente: el separador es el rótulo «Extra Sticker» que los encabeza.
    if (cell === "Extra") {
      close();
      continue;
    }
    if (cell === "Sticker") continue;

    if (!current) {
      current = { code: null, section, name: cell, role: null, edition };
      continue;
    }

    if (ROLES.has(cell.toLowerCase())) current.role = cell.toLowerCase();
    else if (current.name == null) current.name = cell;
    // Un nombre largo parte en dos celdas al saltar de línea: «Rodri Mendoza
    // (Atlético de» + «Madrid)». Se pega en vez de tirarse.
    else current.name = `${current.name} ${cell}`;
  }
  close();

  return items;
}

/** Los códigos de los bloques sin numerar: ORO-1, ORO-2… */
function codeUnnumbered(items) {
  const seen = new Map();
  for (const item of items) {
    if (item.code) continue;
    const prefix = item.section
      .replace("EXTRA STICKER ", "")
      .replace("DRAFT 23 ", "")
      .split(" ")[0]
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toUpperCase()
      .slice(0, 6);
    const n = (seen.get(prefix) ?? 0) + 1;
    seen.set(prefix, n);
    item.code = `${prefix}-${n}`;
  }
}

const [, , basePdf, secondPdf, outArg] = process.argv;
if (!basePdf || !secondPdf) {
  console.error("uso: node scripts/extract-checklist.mjs <pdf-base> <pdf-2a> [salida]");
  process.exit(1);
}

const base = parse(basePdf, "base");
const second = parse(secondPdf, "2a");

// Los códigos de los bloques sin numerar se asignan **antes** de fusionar: si no,
// todos comparten la clave `sección|null` y se machacan entre ellos.
codeUnnumbered(base);
codeUnnumbered(second);

/**
 * La segunda edición repite los 476 de la base y añade los últimos fichajes.
 * Lo repetido se funde: gana el nombre más reciente, porque las plantillas
 * cambian entre ediciones y el álbum reimprime con el dato bueno.
 */
const byCode = new Map();
for (const item of base) byCode.set(`${item.section}|${item.code}`, item);
for (const item of second) {
  const key = `${item.section}|${item.code}`;
  const previous = byCode.get(key);
  if (!previous) {
    byCode.set(key, item);
    continue;
  }
  if (item.name && item.name !== previous.name) previous.name = item.name;
  if (item.role) previous.role = item.role;
}

const items = [...byCode.values()];
// «2ªed» es un rótulo de la maqueta que la línea siguiente arrastra al nombre.
for (const item of items) {
  if (item.name) item.name = item.name.replace(/s*2ªeds*$/i, "").trim();
}
items.forEach((item, i) => {
  item.position = i;
  item.sectionKind = TEAMS.includes(item.section) ? "equipo" : "especial";
});

/* ── La validación, que es la mitad del script ───────────────────────────── */

const numbered = items.filter((i) => /^[0-9]/.test(i.code) && i.edition === "base");
const perSection = new Map();
for (const item of numbered) {
  perSection.set(item.section, (perSection.get(item.section) ?? 0) + 1);
}

const EXPECTED = {
  "DEPORTIVO ALAVÉS": 21,
  "ATHLETIC CLUB DE BILBAO": 23,
  "ATLÉTICO DE MADRID": 22,
  "FC BARCELONA": 21,
  "REAL BETIS": 21,
  "RC CELTA DE VIGO": 22,
  DEPORTIVO: 21,
  "ELCHE CF": 22,
  "RCD ESPANYOL": 20,
  "GETAFE CF": 20,
  "LEVANTE UD": 21,
  "REAL MADRID CF": 23,
  "MALAGA CF": 21,
  OSASUNA: 22,
  "RACING DE SANTANDER": 22,
  "RAYO VALLECANO": 20,
  "REAL SOCIEDAD": 21,
  SEVILLA: 21,
  VALENCIA: 22,
  VILLARREAL: 23,
  "ADN / LALIGA PRIME": 15,
  "LALIGA FANTASY": 9,
  "DRAFT 23": 23,
};

const problems = [];
for (const [section, expected] of Object.entries(EXPECTED)) {
  const got = perSection.get(section) ?? 0;
  if (got !== expected) problems.push(`${section}: ${got} cromos, esperaba ${expected}`);
}
if (numbered.length !== 476) {
  problems.push(`numerados de la edición base: ${numbered.length}, esperaba 476`);
}

// Un cromo se identifica por sección **y** código: cada equipo numera del 1 al
// 20, así que el 7 del Alavés y el 7 del Betis son cromos distintos.
const keys = items.map((i) => `${i.section}|${i.code}`);
const duplicated = keys.filter((key, i) => keys.indexOf(key) !== i);
if (duplicated.length > 0) {
  problems.push(`repetidos: ${[...new Set(duplicated)].slice(0, 8).join(" · ")}`);
}

if (problems.length > 0) {
  // Mejor no sembrar nada que sembrar un catálogo a medias: una checklist con
  // cromos de menos miente sobre lo que te falta.
  console.error("La extracción no cuadra con el PDF:");
  for (const p of problems) console.error("  ·", p);
  process.exit(1);
}

const out = resolve(outArg ?? "src/db/data/liga-este-2026-27.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  `${JSON.stringify(
    {
      slug: "liga-este-2026-27",
      name: "LaLiga Este 2026-27",
      publisher: "Panini",
      season: "2026-27",
      banner: "/colecciones/liga-este-2026-27.webp",
      items,
    },
    null,
    2,
  )}\n`,
);

console.log(`${items.length} cromos · ${numbered.length} numerados de la base → ${out}`);
for (const [section, n] of perSection) console.log(`  ${section}: ${n}`);
const extras = items.filter((i) => !/^[0-9]/.test(i.code));
console.log(`  sin numerar: ${extras.length}`);
