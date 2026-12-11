// Chi indossa quale maglia in questo momento
import { apiGet } from "./api.js";
import { socket } from "./socket.js";
import { magliaLeader, magliaSquadra, MAGLIE_LEADER } from "./maglie.js";
import { cache } from "./state.js";

const FONTI = {
  generale: "/api/risultati/classifica-tempo",
  punti: "/api/risultati/classifica-generale",
  montagna: "/api/risultati/classifica-montagna",
  giovani: "/api/risultati/classifica-giovani",
  squadre: "/api/risultati/classifica-squadre",
};

export const leader = { generale: null, punti: null, montagna: null, giovani: null, squadre: null };
const ascoltatori = new Set();

export async function caricaLeader() {
  await Promise.all(
    Object.entries(FONTI).map(async ([tipo, url]) => {
      leader[tipo] = (await apiGet(url).catch(() => []))[0] ?? null;
    }),
  );
  ascoltatori.forEach((f) => f());
}

export function suCambioLeader(funzione) {
  ascoltatori.add(funzione);
}

export const maglieCorridore = (corridoreId) =>
  ["generale", "punti", "montagna", "giovani"].filter((t) => leader[t]?.id === corridoreId);

export const maglieSquadra = (squadraId, rosa) => [
  ...(leader.squadre?.squadra_id === squadraId ? ["squadre"] : []),
  ...rosa.flatMap((c) => maglieCorridore(c.id)),
];

/** Fila di maglie di leader con il nome di chi le indossa nel tooltip. */
export const htmlMaglieLeader = (tipi, taglia = 26) =>
  tipi
    .map((t) => {
      const l = leader[t];
      const chi = t === "squadre" ? l?.squadra_nome : l && `${l.nome} ${l.cognome}`;
      return magliaLeader(t, { taglia, titolo: `${MAGLIE_LEADER[t].nome}${chi ? " — " + chi : ""}` });
    })
    .join("");

let timer;
for (const evento of ["risultati", "penalita", "gpm-risultati", "traguardi-volanti", "corridori", "tappe", "abbuoni"]) {
  socket.on(`${evento}:${evento === "tappe" ? "aggiornate" : "aggiornati"}`, () => {
    clearTimeout(timer);
    timer = setTimeout(caricaLeader, 150);
  });
}

const PRIORITA = ["generale", "punti", "montagna", "giovani"];

/**
 * La maglia che un corridore indossa: quella di leader più importante, se ne
 * ha una, altrimenti quella della sua squadra.
 */
export function magliaCorridore(corridoreId, squadraId, opzioni = {}) {
  const primo = PRIORITA.find((t) => leader[t]?.id === corridoreId);
  const chi = opzioni.numero ? ` — n. ${opzioni.numero}` : "";
  if (primo)
    return magliaLeader(primo, { ...opzioni, titolo: MAGLIE_LEADER[primo].nome + chi });
  const squadra = cache.squadre.find((s) => s.id === squadraId);
  return magliaSquadra(squadra, opzioni);
}

/** Maglia in una classifica: il primo veste la maglia della classifica, gli altri quella della propria squadra. */
export function magliaPosizione(tipo, posizione, corridore, opzioni = {}) {
  if (posizione === 1) return magliaLeader(tipo, opzioni);
  return magliaDiSquadra(corridore.squadra_id, opzioni);
}

/** Maglia nei colori della squadra (mai quella di leader). */
export function magliaDiSquadra(squadraId, opzioni = {}) {
  return magliaSquadra(cache.squadre.find((s) => s.id === squadraId), opzioni);
}
