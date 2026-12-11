import { esc } from "../../core/html.js";
import { apiPost, apiPut, apiDelete } from "../../core/api.js";
import {
  apriModal,
  chiudiModal,
  mostraToast,
  htmlCampoRicerca,
  attivaCampoRicerca,
  erroreDaResponse,
  formattaDataIt,
} from "../../core/utils.js";
import { cache, caricaTappe } from "../../core/state.js";
import { socket } from "../../core/socket.js";
import { montaListaConForm } from "../tabella-dati/tabella-dati.js";
import { icona, iconaValore } from "../../core/icone.js";

import {
  htmlThSelezione,
  htmlTdSelezione,
  htmlBarraSelezione,
  montaSelezioneMultipla,
  azioneElimina,
} from "../selezione-multipla/selezione-multipla.js";

let queryCorrente = "";
let selezione = null;

function renderElenco(corpo) {
  corpo.innerHTML = `
    <div class="subtab-head">
      ${htmlCampoRicerca("cerca tappa, città o tipo...")}
      <button class="btn-secondary btn-piccolo" id="btnNuovaTappa">${icona("aggiungi")}nuova tappa</button>
    </div>
    ${htmlBarraSelezione()}
    <div class="table-wrap">
      <table>
        <thead><tr>${htmlThSelezione()}<th>#</th><th>Nome</th><th>Percorso</th><th>Km</th><th>Dislivello</th><th>Tipo</th><th>Data</th><th>Stato</th><th class="th-azioni"></th></tr></thead>
        <tbody id="tabellaTappe"></tbody>
      </table>
    </div>
  `;

  document
    .getElementById("btnNuovaTappa")
    .addEventListener("click", () => apriFormTappa(null));
  selezione = montaSelezioneMultipla(corpo, {
    azioni: {
      elimina: azioneElimina("/api/tappe", "tappe", (id) => {
        const t = cache.tappe.find((x) => x.id === id);
        return t ? `Tappa ${t.numero_tappa} — ${t.nome}` : `#${id}`;
      }),
    },
    dopo: () => ricaricaElenco(),
  });
  attivaCampoRicerca(corpo, (q) => {
    queryCorrente = q;
    disegnaElenco();
  });
  ricaricaElenco();
}

function disegnaElenco() {
  const tbody = document.getElementById("tabellaTappe");
  if (!tbody) return;
  const filtrate = cache.tappe.filter((t) => {
    if (!queryCorrente) return true;
    return `${t.nome} ${t.partenza} ${t.arrivo} ${t.tipo} ${t.stato}`
      .toLowerCase()
      .includes(queryCorrente);
  });
  tbody.innerHTML =
    filtrate
      .map(
        (t) => `
    <tr>
      ${htmlTdSelezione(t.id)}
      <td><span class="badge badge-numero">${t.numero_tappa}</span></td>
      <td><strong>${esc(t.nome)}</strong></td>
      <td>${esc(t.partenza)} → ${esc(t.arrivo)}</td>
      <td>${t.distanza_km ?? "—"} km</td>
      <td>${t.dislivello_m ?? "—"} m</td>
      <td><span class="badge badge-${t.tipo}">${iconaValore(t.tipo)}${t.tipo}</span></td>
      <td>${formattaDataIt(t.data)}</td>
      <td><span class="badge badge-${t.stato}">${iconaValore(t.stato)}${t.stato.replace("_", " ")}</span></td>
      <td class="td-azioni">
        <button class="btn-icon" title="avvia diretta" data-diretta="${t.id}">${icona("diretta")}</button>
        <button class="btn-icon" title="modifica" data-modifica="${t.id}">${icona("modifica")}</button>
        <button class="btn-icon danger" title="elimina" data-elimina="${t.id}">${icona("elimina")}</button>
      </td>
    </tr>
  `,
      )
      .join("") ||
    `<tr><td colspan="10" class="stato-vuoto">${queryCorrente ? "Nessuna tappa trovata" : "Nessuna tappa inserita"}</td></tr>`;

  selezione?.aggiorna();
  tbody
    .querySelectorAll("[data-diretta]")
    .forEach((b) =>
      b.addEventListener("click", () => avviaDiretta(+b.dataset.diretta)),
    );
  tbody.querySelectorAll("[data-modifica]").forEach((b) =>
    b.addEventListener("click", () => {
      const t = cache.tappe.find((t) => t.id === +b.dataset.modifica);
      if (t) apriFormTappa(t);
    }),
  );
  tbody
    .querySelectorAll("[data-elimina]")
    .forEach((b) =>
      b.addEventListener("click", () => eliminaTappa(+b.dataset.elimina)),
    );
}

async function ricaricaElenco() {
  await caricaTappe();
  disegnaElenco();
}

function apriFormTappa(tappaEsistente) {
  const t = tappaEsistente || {};
  apriModal(`
    <h2>${tappaEsistente ? "Modifica tappa" : "Nuova tappa"}</h2>
    <div class="field-row">
      <div class="field"><label>Numero tappa</label><input type="number" id="f_numero" min="1" value="${t.numero_tappa ?? ""}"></div>
      <div class="field"><label>Tipo</label>
        <select id="f_tipo">
          ${["pianura", "collina", "montagna", "cronometro"].map((v) => `<option value="${v}" ${t.tipo === v ? "selected" : ""}>${v[0].toUpperCase() + v.slice(1)}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="field"><label>Nome tappa</label><input id="f_nome" placeholder="es. Roma – Napoli" value="${esc(t.nome ?? "")}"></div>
    <div class="field-row">
      <div class="field"><label>Partenza</label><input id="f_partenza" value="${esc(t.partenza ?? "")}"></div>
      <div class="field"><label>Arrivo</label><input id="f_arrivo" value="${esc(t.arrivo ?? "")}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Distanza (km)</label><input type="number" step="0.1" id="f_distanza" value="${t.distanza_km ?? ""}"></div>
      <div class="field"><label>Dislivello (m)</label><input type="number" id="f_dislivello" value="${t.dislivello_m ?? ""}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Data</label><input type="date" id="f_data" value="${t.data ?? ""}"></div>
      <div class="field"><label>Stato</label>
        <select id="f_stato">
          ${["programmata", "in_corso", "conclusa"].map((v) => `<option value="${v}" ${t.stato === v ? "selected" : ""}>${v.replace("_", " ")}</option>`).join("")}
        </select>
      </div>
    </div>
    <label class="campo-checkbox">
      <input type="checkbox" id="f_abbuoni" ${t.abbuoni_attivi === 0 ? "" : "checked"}>
      Assegna abbuoni ai primi 3 di tappa (10/6/4 secondi in classifica generale)
    </label>
    <div class="modal-actions">
      <button class="btn-secondary" id="f_annulla">annulla</button>
      <button class="btn-primary" id="f_salva">${tappaEsistente ? "salva modifiche" : "salva tappa"}</button>
    </div>
  `);
  document.getElementById("f_annulla").addEventListener("click", chiudiModal);
  document
    .getElementById("f_salva")
    .addEventListener("click", () => salvaTappa(tappaEsistente));
}

async function salvaTappa(tappaEsistente) {
  const body = {
    numero_tappa: +document.getElementById("f_numero").value,
    nome: document.getElementById("f_nome").value,
    partenza: document.getElementById("f_partenza").value,
    arrivo: document.getElementById("f_arrivo").value,
    distanza_km: +document.getElementById("f_distanza").value || null,
    dislivello_m: +document.getElementById("f_dislivello").value || null,
    tipo: document.getElementById("f_tipo").value,
    data: document.getElementById("f_data").value || null,
    stato: document.getElementById("f_stato").value,
    abbuoni_attivi: document.getElementById("f_abbuoni").checked,
  };
  if (!body.numero_tappa || !body.nome || !body.partenza || !body.arrivo) {
    mostraToast("Compila numero, nome, partenza e arrivo");
    return;
  }
  const res = tappaEsistente
    ? await apiPut("/api/tappe/" + tappaEsistente.id, body)
    : await apiPost("/api/tappe", body);
  if (res.ok) {
    chiudiModal();
    mostraToast(tappaEsistente ? "Tappa modificata" : "Tappa creata");
  } else mostraToast(await erroreDaResponse(res, "Errore nel salvataggio"));
}

async function eliminaTappa(id) {
  if (
    !confirm(
      "Eliminare questa tappa? Verrà spostata nel cestino per 15 giorni.",
    )
  )
    return;
  const res = await apiDelete("/api/tappe/" + id);
  if (res.ok) mostraToast("Tappa spostata nel cestino");
  else
    mostraToast(await erroreDaResponse(res, "Impossibile eliminare la tappa"));
}

function avviaDiretta(tappaId) {
  const t = cache.tappe.find((t) => t.id === tappaId);
  socket.emit("tappa:avvia-diretta", tappaId);
  mostraToast(`Diretta avviata: tappa ${t.numero_tappa}`);
}

function renderPercorso(corpo) {
  montaListaConForm(corpo, {
    titolo: "Percorso di tappa",
    apiPath: "/api/tappe-percorso",
    colonne: [
      { key: "tappa_id", label: "Tappa", type: "tappa" },
      { key: "km", label: "Km", type: "number" },
      {
        key: "tipo",
        label: "Tipo",
        type: "select",
        opzioni: ["sprint", "gpm"],
      },
      { key: "nome_luogo", label: "Luogo", type: "text" },
      { key: "categoria", label: "Categoria", type: "text" },
    ],
  });
}

function renderMeteo(corpo) {
  montaListaConForm(corpo, {
    titolo: "Meteo di tappa",
    apiPath: "/api/meteo-tappa",
    colonne: [
      { key: "tappa_id", label: "Tappa", type: "tappa" },
      { key: "temperatura", label: "Temperatura (°C)", type: "number" },
      {
        key: "condizione",
        label: "Condizione",
        type: "select",
        opzioni: ["sereno", "nuvoloso", "pioggia", "vento_forte", "neve"],
      },
      { key: "vento_kmh", label: "Vento (km/h)", type: "number" },
    ],
  });
}

// Ogni sotto-funzionalità che prima era una sotto-scheda di "Tappe" ora è
// una voce di navbar a sé stante, con il proprio init: si vede solo quella,
// senza schede annidate.
export function initElenco(container) {
  renderElenco(container);
  socket.on("tappe:aggiornate", ricaricaElenco);
}

export function initPercorso(container) {
  renderPercorso(container);
}

export function initMeteo(container) {
  renderMeteo(container);
}
