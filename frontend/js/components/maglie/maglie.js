// Pagina "Maglie": per ogni maglia chi la indossa, con i dati della classifica
// (tempo, distacco, punti, GPM, età) e i primi inseguitori.
import { esc } from "../../core/html.js";
import { apiGet } from "../../core/api.js";
import { socket } from "../../core/socket.js";
import { magliaLeader, magliaSquadra, MAGLIE_LEADER } from "../../core/maglie.js";
import { suCambioLeader } from "../../core/leader.js";
import { htmlLogoCorsa, CORSA, edizione } from "../../core/corsa.js";
import { bandiera } from "../../core/utils.js";
import { medaglia } from "../../core/icone.js";

const FONTI = {
  generale: "/api/risultati/classifica-tempo",
  punti: "/api/risultati/classifica-generale",
  montagna: "/api/risultati/classifica-montagna",
  giovani: "/api/risultati/classifica-giovani",
  squadre: "/api/risultati/classifica-squadre",
};
const fmt = (n) => Number(n || 0).toLocaleString("it-IT");

let container = null;
let dati = {};

// i numeri che contano per ciascuna maglia: [etichetta, valore]
function metriche(tipo, r) {
  switch (tipo) {
    case "generale":
      return [
        ["Tempo", r.tempo_totale],
        ["Distacco", r.distacco],
        ["Tappe", r.tappe_disputate],
        ["Abbuoni", `${fmt(r.abbuono_secondi)} s`],
      ];
    case "punti":
      return [["Punti", fmt(r.punti_totali)], ["Tappe", r.tappe_disputate]];
    case "montagna":
      return [["Punti GPM", fmt(r.punti_totali)], ["GPM", r.gpm_disputati]];
    case "giovani":
      return [["Tempo", r.tempo_totale], ["Distacco", r.distacco], ["Età", r.eta]];
    default:
      return [["Tempo", r.tempo_totale], ["Distacco", r.distacco], ["Corridori", r.corridori_contati]];
  }
}

const nomeDi = (tipo, r) => (tipo === "squadre" ? r.squadra_nome : `${r.nome} ${r.cognome}`);
const sottoDi = (tipo, r) => (tipo === "squadre" ? "" : r.squadra_nome || "");

function inseguitori(tipo, lista) {
  const campo = tipo === "punti" || tipo === "montagna" ? "punti_totali" : null;
  return lista
    .slice(1, 5)
    .map(
      (r, i) => `<li class="${i < 2 ? `podio-${i + 2}` : ""}"><span class="pos">${medaglia(i + 2) ?? i + 2}</span><span class="chi">${esc(nomeDi(tipo, r))}<small>${esc(sottoDi(tipo, r))}</small></span>
      <b>${campo ? `${fmt(r[campo])} pt` : esc(r.distacco)}</b></li>`,
    )
    .join("");
}

function scheda(tipo) {
  const m = MAGLIE_LEADER[tipo];
  const lista = dati[tipo] ?? [];
  const l = lista[0];
  const metr = l
    ? metriche(tipo, l).map(([e, v]) => `<div><small>${e}</small><b>${esc(String(v ?? "—"))}</b></div>`).join("")
    : "";
  const naz = l?.nazione_codice ? bandiera(l.nazione_codice, 16) : "";
  return `<article class="maglia-card" data-tipo="${tipo}" style="--maglia:${tipo === "squadre" && l?.squadra_colore ? l.squadra_colore : m.colore}">
    <header>
      ${tipo === "squadre" && l ? magliaSquadra(l, { taglia: 84 }) : magliaLeader(tipo, { taglia: 84, numero: l?.numero_pettorale })}
      <div><span class="eyebrow">${esc(m.classifica)}</span><h3>${esc(m.nome)}</h3></div>
    </header>
    ${
      l
        ? `<div class="maglia-leader"><b>${naz}${esc(nomeDi(tipo, l))}</b><small>${esc(sottoDi(tipo, l))}</small></div>
           <div class="maglia-dati">${metr}</div>
           ${lista.length > 1 ? `<ol class="maglia-insegue">${inseguitori(tipo, lista)}</ol>` : ""}`
        : `<p class="testo-soft">Sarà assegnata dopo la prima tappa conclusa.</p>`
    }
  </article>`;
}

function render() {
  if (!container) return;
  const { anno, numero } = edizione();
  container.innerHTML = `
    <div class="giro-hero">
      ${htmlLogoCorsa(96)}
      <div><span class="eyebrow">${numero}ª EDIZIONE · ${anno}</span><h1>${esc(CORSA.nome)}</h1>
      <p>Le maglie della corsa e chi le indossa oggi, con tempi, punti e distacchi.</p></div>
    </div>
    <div class="maglie-griglia">${Object.keys(MAGLIE_LEADER).map(scheda).join("")}</div>`;
}

async function carica() {
  const voci = await Promise.all(
    Object.entries(FONTI).map(async ([t, u]) => [t, await apiGet(u).catch(() => [])]),
  );
  dati = Object.fromEntries(voci);
  render();
}

export function init(cont) {
  container = cont;
  render();
  carica();
  suCambioLeader(carica);
  for (const e of ["tappe:aggiornate", "risultati:aggiornati", "corridori:aggiornati"])
    socket.on(e, carica);
}
