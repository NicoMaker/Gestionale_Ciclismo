import { esc } from "../../core/html.js";
import { apiGet } from "../../core/api.js";
import {
  htmlCampoRicerca,
  attivaCampoRicerca,
  bandiera,
} from "../../core/utils.js";
import { magliaLeader, magliaSquadra } from "../../core/maglie.js";
import { cache } from "../../core/state.js";
import { socket } from "../../core/socket.js";
import { montaListaConForm } from "../tabella-dati/tabella-dati.js";
import { medaglia } from "../../core/icone.js";
import {
  templateClassificaSquadre,
  renderTeamSummary,
} from "./classifica-squadre.js";

// stato di ciascuna scheda: query di ricerca corrente + ultimo elenco caricato
const stato = {
  tempo: { query: "", dati: [] },
  punti: { query: "", dati: [] },
  giovani: { query: "", dati: [] },
  montagna: { query: "", dati: [] },
  squadre: { query: "", dati: [] },
};

// primo in classifica: la maglia di quella classifica; tutti gli altri: la maglia della propria squadra
function magliaRiga(tipo, pos, r) {
  const opz = { taglia: 36, numero: r.numero_pettorale };
  if (pos === 1) return magliaLeader(tipo, opz);
  const sq = cache.squadre.find((s) => s.id === r.squadra_id) ?? { colore: r.squadra_colore, id: r.squadra_id, nome: r.squadra_nome };
  return magliaSquadra(sq, opz);
}

// squadra con la propria maglia: anche chi guida la classifica mostra a quale squadra appartiene
function cellaSquadra(r) {
  if (!r.squadra_nome) return "—";
  const sq = cache.squadre.find((s) => s.id === r.squadra_id) ?? { colore: r.squadra_colore, id: r.squadra_id, nome: r.squadra_nome };
  return `<span class="cella-maglia">${magliaSquadra(sq, { taglia: 26 })}<span>${esc(r.squadra_nome)}</span></span>`;
}

// bandiera inline davanti al nome, se il corridore/la squadra ha una nazione nota
function bandieraInline(codiceIso2) {
  return codiceIso2 ? `${bandiera(codiceIso2, 16)} ` : "";
}

function bannerMaglia(leader, tipo, etichetta) {
  if (!leader) return "";
  const nomeSquadra = esc(leader.squadra_nome ?? "—");
  const nomeCompleto = leader.nome
    ? `${esc(leader.nome)} ${esc(leader.cognome)}`
    : esc(leader.squadra_nome);
  const sottotitolo = leader.nome
    ? nomeSquadra
    : `${leader.corridori_contati ?? 0} corridori in classifica`;
  return `
    <div class="banner-maglia">
      ${magliaLeader(tipo, { taglia: 64, numero: leader.numero_pettorale })}
      <div>
        <strong>${bandieraInline(leader.nazione_codice)}${nomeCompleto}</strong>
        <span class="maglia-label">indossa la ${etichetta} — ${sottotitolo}</span>
      </div>
    </div>
  `;
}

/* ---------------------------------------------------------------------
 * Classifica generale a tempo (maglia rosa)
 * ------------------------------------------------------------------- */
async function renderTempo(corpo) {
  corpo.innerHTML = `
    <div class="subtab-head">${htmlCampoRicerca("cerca corridore o squadra...")}</div>
    <div id="bannerTempo"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Pos.</th><th>Corridore</th><th>Squadra</th><th>Tappe</th><th>Abbuono</th><th>Tempo totale</th><th>Distacco</th></tr></thead>
        <tbody id="tabellaClassificaTempo"></tbody>
      </table>
    </div>
  `;
  attivaCampoRicerca(corpo, (q) => {
    stato.tempo.query = q;
    disegnaTempo();
  });
  await ricaricaTempo();
}

function disegnaTempo() {
  const tbody = document.getElementById("tabellaClassificaTempo");
  const banner = document.getElementById("bannerTempo");
  if (!tbody) return;
  const { dati, query } = stato.tempo;
  if (banner)
    banner.innerHTML = bannerMaglia(
      dati[0],
      "generale",
      "maglia rosa",
    );
  const filtrati = dati.filter((r) => {
    if (!query) return true;
    return `${r.nome} ${r.cognome} ${r.squadra_nome ?? ""}`
      .toLowerCase()
      .includes(query);
  });
  tbody.innerHTML =
    filtrati
      .map((r) => {
        const pos = dati.indexOf(r) + 1;
        const m = medaglia(pos);
        return `
    <tr class="${pos <= 3 ? `riga-podio podio-${pos}` : ""}">
      <td>${m ? `<span class="medaglia-podio">${m}</span>` : pos}</td>
      <td><span class="cella-maglia">${magliaRiga("generale", pos, r)}<strong>${bandieraInline(r.nazione_codice)}${esc(r.nome)} ${esc(r.cognome)}</strong></span></td>
      <td>${cellaSquadra(r)}</td>
      <td>${r.tappe_disputate}</td>
      <td>${r.abbuono_secondi ? `<span class="badge badge-abbuono" title="Secondi guadagnati per posizioni di tappa">-${r.abbuono_secondi}s</span>` : "—"}</td>
      <td><span class="badge badge-codice">${r.tempo_totale}</span></td>
      <td>${r.distacco}</td>
    </tr>
  `;
      })
      .join("") ||
    `<tr><td colspan="7" class="stato-vuoto">${query ? "Nessun corridore trovato" : "Nessun dato disponibile"}</td></tr>`;
}

async function ricaricaTempo() {
  stato.tempo.dati = await apiGet("/api/risultati/classifica-tempo");
  disegnaTempo();
}

/* ---------------------------------------------------------------------
 * Classifica a punti (maglia ciclamino)
 * ------------------------------------------------------------------- */
async function renderPunti(corpo) {
  corpo.innerHTML = `
    <div class="subtab-head">${htmlCampoRicerca("cerca corridore o squadra...")}</div>
    <div id="bannerPunti"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Pos.</th><th>Corridore</th><th>Squadra</th><th>Tappe</th><th>Punti totali</th></tr></thead>
        <tbody id="tabellaClassificaPunti"></tbody>
      </table>
    </div>
  `;
  attivaCampoRicerca(corpo, (q) => {
    stato.punti.query = q;
    disegnaPunti();
  });
  await ricaricaPunti();
}

function disegnaPunti() {
  const tbody = document.getElementById("tabellaClassificaPunti");
  const banner = document.getElementById("bannerPunti");
  if (!tbody) return;
  const { dati, query } = stato.punti;
  if (banner)
    banner.innerHTML = bannerMaglia(
      dati[0],
      "punti",
      "maglia ciclamino",
    );
  const filtrati = dati.filter((r) => {
    if (!query) return true;
    return `${r.nome} ${r.cognome} ${r.squadra_nome ?? ""}`
      .toLowerCase()
      .includes(query);
  });
  tbody.innerHTML =
    filtrati
      .map((r) => {
        const pos = dati.indexOf(r) + 1;
        const m = medaglia(pos);
        return `
    <tr class="${pos <= 3 ? `riga-podio podio-${pos}` : ""}">
      <td>${m ? `<span class="medaglia-podio">${m}</span>` : pos}</td>
      <td><span class="cella-maglia">${magliaRiga("punti", pos, r)}<strong>${bandieraInline(r.nazione_codice)}${esc(r.nome)} ${esc(r.cognome)}</strong></span></td>
      <td>${cellaSquadra(r)}</td>
      <td>${r.tappe_disputate}</td>
      <td><span class="badge badge-punti">${r.punti_totali ?? 0}</span></td>
    </tr>
  `;
      })
      .join("") ||
    `<tr><td colspan="5" class="stato-vuoto">${query ? "Nessun corridore trovato" : "Nessun dato disponibile"}</td></tr>`;
}

async function ricaricaPunti() {
  stato.punti.dati = await apiGet("/api/risultati/classifica-generale");
  disegnaPunti();
}

/* ---------------------------------------------------------------------
 * Classifica giovani (maglia bianca) — under 25 in base all'anno di corsa
 * ------------------------------------------------------------------- */
async function renderGiovani(corpo) {
  corpo.innerHTML = `
    <div class="subtab-head">${htmlCampoRicerca("cerca corridore o squadra...")}</div>
    <div id="bannerGiovani"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Pos.</th><th>Corridore</th><th>Squadra</th><th>Età</th><th>Tempo totale</th><th>Distacco</th></tr></thead>
        <tbody id="tabellaClassificaGiovani"></tbody>
      </table>
    </div>
  `;
  attivaCampoRicerca(corpo, (q) => {
    stato.giovani.query = q;
    disegnaGiovani();
  });
  await ricaricaGiovani();
}

function disegnaGiovani() {
  const tbody = document.getElementById("tabellaClassificaGiovani");
  const banner = document.getElementById("bannerGiovani");
  if (!tbody) return;
  const { dati, query } = stato.giovani;
  if (banner)
    banner.innerHTML = bannerMaglia(
      dati[0],
      "giovani",
      "maglia bianca",
    );
  const filtrati = dati.filter((r) => {
    if (!query) return true;
    return `${r.nome} ${r.cognome} ${r.squadra_nome ?? ""}`
      .toLowerCase()
      .includes(query);
  });
  tbody.innerHTML =
    filtrati
      .map((r) => {
        const pos = dati.indexOf(r) + 1;
        const m = medaglia(pos);
        return `
    <tr class="${pos <= 3 ? `riga-podio podio-${pos}` : ""}">
      <td>${m ? `<span class="medaglia-podio">${m}</span>` : pos}</td>
      <td><span class="cella-maglia">${magliaRiga("giovani", pos, r)}<strong>${bandieraInline(r.nazione_codice)}${esc(r.nome)} ${esc(r.cognome)}</strong></span></td>
      <td>${cellaSquadra(r)}</td>
      <td>${r.eta}</td>
      <td><span class="badge badge-codice">${r.tempo_totale}</span></td>
      <td>${r.distacco}</td>
    </tr>
  `;
      })
      .join("") ||
    `<tr><td colspan="6" class="stato-vuoto">${query ? "Nessun corridore trovato" : "Nessun corridore under 25 in classifica"}</td></tr>`;
}

async function ricaricaGiovani() {
  stato.giovani.dati = await apiGet("/api/risultati/classifica-giovani");
  disegnaGiovani();
}

/* ---------------------------------------------------------------------
 * Classifica scalatori / GPM (maglia azzurra)
 * ------------------------------------------------------------------- */
async function renderMontagna(corpo) {
  corpo.innerHTML = `
    <div class="subtab-head">${htmlCampoRicerca("cerca corridore o squadra...")}</div>
    <div id="bannerMontagna"></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Pos.</th><th>Corridore</th><th>Squadra</th><th>GPM disputati</th><th>Punti scalatore</th></tr></thead>
        <tbody id="tabellaClassificaMontagna"></tbody>
      </table>
    </div>
  `;
  attivaCampoRicerca(corpo, (q) => {
    stato.montagna.query = q;
    disegnaMontagna();
  });
  await ricaricaMontagna();
}

function disegnaMontagna() {
  const tbody = document.getElementById("tabellaClassificaMontagna");
  const banner = document.getElementById("bannerMontagna");
  if (!tbody) return;
  const { dati, query } = stato.montagna;
  if (banner)
    banner.innerHTML = bannerMaglia(
      dati[0],
      "montagna",
      "maglia della classifica scalatori (GPM)",
    );
  const filtrati = dati.filter((r) => {
    if (!query) return true;
    return `${r.nome} ${r.cognome} ${r.squadra_nome ?? ""}`
      .toLowerCase()
      .includes(query);
  });
  tbody.innerHTML =
    filtrati
      .map((r) => {
        const pos = dati.indexOf(r) + 1;
        const m = medaglia(pos);
        return `
    <tr class="${pos <= 3 ? `riga-podio podio-${pos}` : ""}">
      <td>${m ? `<span class="medaglia-podio">${m}</span>` : pos}</td>
      <td><span class="cella-maglia">${magliaRiga("montagna", pos, r)}<strong>${bandieraInline(r.nazione_codice)}${esc(r.nome)} ${esc(r.cognome)}</strong></span></td>
      <td>${cellaSquadra(r)}</td>
      <td>${r.gpm_disputati}</td>
      <td><span class="badge badge-gpm">${r.punti_totali ?? 0}</span></td>
    </tr>
  `;
      })
      .join("") ||
    `<tr><td colspan="5" class="stato-vuoto">${query ? "Nessun corridore trovato" : "Nessun GPM ancora disputato"}</td></tr>`;
}

async function ricaricaMontagna() {
  stato.montagna.dati = await apiGet("/api/risultati/classifica-montagna");
  disegnaMontagna();
}

/* ---------------------------------------------------------------------
 * Classifica a squadre — somma dei tempi di tutti i corridori della squadra
 * ------------------------------------------------------------------- */
async function renderSquadre(corpo) {
  corpo.innerHTML = templateClassificaSquadre();
  const ricerca = corpo.querySelector("#ricercaClassificaSquadre");
  ricerca?.addEventListener("input", (event) => {
    stato.squadre.query = event.target.value.trim().toLowerCase();
    disegnaSquadre();
  });
  await ricaricaSquadre();
}

function disegnaSquadre() {
  const tbody = document.getElementById("tabellaClassificaSquadre");
  const summary = document.getElementById("summaryClassificaSquadre");
  if (!tbody) return;
  const { dati, query } = stato.squadre;
  renderTeamSummary(summary, dati[0], dati.length);
  const filtrati = dati.filter((r) => {
    if (!query) return true;
    return `${r.squadra_nome} ${r.nazione_nome ?? ""}`
      .toLowerCase()
      .includes(query);
  });
  tbody.innerHTML =
    filtrati
      .map((r) => {
        const pos = dati.indexOf(r) + 1;
        const m = medaglia(pos);
        return `
    <tr class="${pos <= 3 ? `riga-podio podio-${pos}` : ""}">
      <td>${m ? `<span class="medaglia-podio">${m}</span>` : pos}</td>
      <td>
        <span class="cella-maglia">${magliaSquadra(r, { taglia: 36 })}
        <strong>${bandieraInline(r.nazione_codice)}${esc(r.squadra_nome)}</strong></span>
      </td>
      <td>${r.corridori_contati}</td>
      <td><span class="badge badge-codice">${r.tempo_totale}</span></td>
      <td>${r.distacco}</td>
    </tr>
  `;
      })
      .join("") ||
    `<tr><td colspan="5" class="stato-vuoto">${query ? "Nessuna squadra trovata" : "Nessun dato disponibile"}</td></tr>`;
}

async function ricaricaSquadre() {
  stato.squadre.dati = await apiGet("/api/risultati/classifica-squadre");
  disegnaSquadre();
}

function renderTipiClassifica(corpo) {
  montaListaConForm(corpo, {
    titolo: "Tipo di classifica",
    apiPath: "/api/classifiche-tipo",
    colonne: [
      { key: "nome", label: "Nome", type: "text" },
      { key: "descrizione", label: "Descrizione", type: "text" },
    ],
  });
}

// Ognuna delle vecchie sotto-schede di "Classifiche" è ora una voce di
// navbar indipendente con il proprio init. La sotto-scheda "Ritiri" (che
// era identica a quella duplicata dentro Risultati) è confluita nella
// pagina unica components/ritiri/ritiri.js.
export function initTempo(container) {
  renderTempo(container);
  socket.on("risultati:aggiornati", ricaricaTempo);
  socket.on("penalita:aggiornati", ricaricaTempo);
}

export function initPunti(container) {
  renderPunti(container);
  socket.on("risultati:aggiornati", ricaricaPunti);
  socket.on("penalita:aggiornati", ricaricaPunti);
}

export function initGiovani(container) {
  renderGiovani(container);
  socket.on("risultati:aggiornati", ricaricaGiovani);
}

export function initMontagna(container) {
  renderMontagna(container);
  socket.on("gpm-risultati:aggiornati", ricaricaMontagna);
}

export function initSquadre(container) {
  renderSquadre(container);
  socket.on("risultati:aggiornati", ricaricaSquadre);
}

export function initTipi(container) {
  renderTipiClassifica(container);
}
