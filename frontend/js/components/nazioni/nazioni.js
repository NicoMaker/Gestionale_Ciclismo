import { esc } from "../../core/html.js";
import { apiGet, apiPost, apiPut, apiDelete } from "../../core/api.js";
import {
  apriModal,
  chiudiModal,
  mostraToast,
  bandiera,
  attivaCampoRicerca,
  erroreDaResponse,
} from "../../core/utils.js";
import { socket } from "../../core/socket.js";
import { icona } from "../../core/icone.js";
import {
  htmlThSelezione,
  htmlTdSelezione,
  htmlBarraSelezione,
  montaSelezioneMultipla,
  azioneElimina,
} from "../selezione-multipla/selezione-multipla.js";

let nazioniCorrenti = [];
let queryCorrente = "";
let selezione = null;

function disegna(tbody) {
  const filtrate = nazioniCorrenti.filter(
    (n) =>
      !queryCorrente ||
      n.nome.toLowerCase().includes(queryCorrente) ||
      (n.codice_iso2 || "").toLowerCase().includes(queryCorrente),
  );
  tbody.innerHTML =
    filtrate
      .map(
        (n) => `
    <tr>
      ${htmlTdSelezione(n.id)}
      <td>${esc(n.nome)}</td>
      <td><span class="bandiera">${bandiera(n.codice_iso2, 28)}</span></td>
      <td class="td-azioni">
        <button class="btn-icon" title="modifica" data-modifica="${esc(JSON.stringify(n))}">${icona("modifica")}</button>
        <button class="btn-icon danger" title="elimina" data-elimina="${n.id}">${icona("elimina")}</button>
      </td>
    </tr>
  `,
      )
      .join("") ||
    `<tr><td colspan="4" class="stato-vuoto">${queryCorrente ? "Nessuna nazione trovata" : "Nessuna nazione inserita"}</td></tr>`;

  selezione?.aggiorna();
  tbody
    .querySelectorAll("[data-modifica]")
    .forEach((b) =>
      b.addEventListener("click", () =>
        apriForm(JSON.parse(b.dataset.modifica)),
      ),
    );
  tbody
    .querySelectorAll("[data-elimina]")
    .forEach((b) =>
      b.addEventListener("click", () => eliminaNazione(+b.dataset.elimina)),
    );
}

async function ricarica(tbody) {
  nazioniCorrenti = await apiGet("/api/nazioni");
  disegna(tbody);
}

function apriForm(nazioneEsistente) {
  const n = nazioneEsistente || {};
  const codiceIniziale = (n.codice_iso2 || "").toUpperCase();
  apriModal(`
    <h2>${nazioneEsistente ? "Modifica nazione" : "Nuova nazione"}</h2>
    <div class="field"><label>Nome</label><input id="n_nome" value="${esc(n.nome ?? "")}"></div>
    <div class="field">
      <label>Codice ISO2</label>
      <input id="n_codice" maxlength="2" placeholder="es. IT" value="${codiceIniziale}" style="text-transform:uppercase">
      <small style="color:#74758a;font-size:12px;display:block;margin-top:4px;">Due lettere maiuscole (es. IT, FR, ES). La bandiera viene generata automaticamente.</small>
    </div>
    <div class="field" id="n_anteprima" style="display:${codiceIniziale.length === 2 ? "block" : "none"};">
      <label>Anteprima bandiera</label>
      <div>${bandiera(codiceIniziale, 56)}</div>
    </div>
    <div class="modal-actions">
      <button class="btn-secondary" id="n_annulla">annulla</button>
      <button class="btn-primary" id="n_salva">${nazioneEsistente ? "salva modifiche" : "salva"}</button>
    </div>
  `);
  const inputCodice = document.getElementById("n_codice");
  const anteprima = document.getElementById("n_anteprima");
  inputCodice.addEventListener("input", () => {
    const val = inputCodice.value.trim().toUpperCase();
    inputCodice.value = val;
    if (val.length === 2) {
      anteprima.style.display = "block";
      anteprima.querySelector("div").innerHTML = bandiera(val, 56);
    } else {
      anteprima.style.display = "none";
    }
  });
  document.getElementById("n_annulla").addEventListener("click", chiudiModal);
  document
    .getElementById("n_salva")
    .addEventListener("click", () => salvaNazione(nazioneEsistente));
}

async function salvaNazione(nazioneEsistente) {
  const body = {
    nome: document.getElementById("n_nome").value.trim(),
    codice_iso2: document.getElementById("n_codice").value.trim().toUpperCase(),
  };
  if (!body.nome || body.codice_iso2.length !== 2) {
    mostraToast("Nome e codice ISO2 (2 lettere) sono obbligatori");
    return;
  }
  const res = nazioneEsistente
    ? await apiPut("/api/nazioni/" + nazioneEsistente.id, body)
    : await apiPost("/api/nazioni", body);
  if (res.ok) {
    chiudiModal();
    mostraToast(nazioneEsistente ? "Nazione modificata" : "Nazione aggiunta");
  } else
    mostraToast(
      await erroreDaResponse(
        res,
        "Errore nel salvataggio (nome o codice già usati?)",
      ),
    );
}

async function eliminaNazione(id) {
  if (
    !confirm(
      "Eliminare questa nazione? Verrà spostata nel cestino per 15 giorni (non è possibile se è ancora usata da corridori o squadre).",
    )
  )
    return;
  const res = await apiDelete("/api/nazioni/" + id);
  if (res.ok) mostraToast("Nazione spostata nel cestino");
  else
    mostraToast(
      await erroreDaResponse(res, "Impossibile eliminare la nazione"),
    );
}

export function init(container) {
  const corpo = document.createElement("div");
  corpo.innerHTML = `
    <div class="subtab-head">
      <div class="search-box">${icona("cerca")}<input type="text" class="search-input" placeholder="cerca nazione o codice..." autocomplete="off"></div>
      <button class="btn-secondary btn-piccolo" id="btnNuovaNazione">${icona("aggiungi")}nuova nazione</button>
    </div>
    ${htmlBarraSelezione()}
    <div class="table-wrap">
      <table>
        <thead><tr>${htmlThSelezione()}<th>Nazione</th><th>Bandiera</th><th class="th-azioni"></th></tr></thead>
        <tbody id="tabellaNazioni"></tbody>
      </table>
    </div>
  `;
  container.appendChild(corpo);
  corpo
    .querySelector("#btnNuovaNazione")
    .addEventListener("click", () => apriForm(null));
  const tbody = corpo.querySelector("#tabellaNazioni");
  selezione = montaSelezioneMultipla(corpo, {
    azioni: {
      elimina: azioneElimina(
        "/api/nazioni",
        "nazioni",
        (id) => nazioniCorrenti.find((n) => n.id === id)?.nome ?? `#${id}`,
      ),
    },
    dopo: () => ricarica(tbody),
  });
  attivaCampoRicerca(corpo, (q) => {
    queryCorrente = q;
    disegna(tbody);
  });
  socket.on("nazioni:aggiornate", () => ricarica(tbody));
  ricarica(tbody);
}
