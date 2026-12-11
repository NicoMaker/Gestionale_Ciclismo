// Identità della corsa: nome, edizione, emblema e fascia in alto con le maglie.
// Per cambiare nome o logo basta toccare questo file e img/logo-corsa.svg.
import { esc } from "./html.js";
import { cache } from "./state.js";
import { annoRiferimentoGara } from "./utils.js";
import { leader, suCambioLeader } from "./leader.js";
import { magliaLeader, magliaSquadra, MAGLIE_LEADER } from "./maglie.js";

export const CORSA = {
  nome: "Giro d'Italia",
  logo: "/img/logo-corsa.svg",
  // prima edizione: l'edizione corrente si ricava dall'anno delle tappe
  primoAnno: 1909,
};

const LOGO = (taglia) =>
  `<img class="logo-corsa" src="${CORSA.logo}" width="${taglia}" height="${taglia}" alt="Emblema ${esc(CORSA.nome)}" />`;
export const htmlLogoCorsa = LOGO;

export function edizione() {
  const anno = annoRiferimentoGara(cache.tappe);
  // il Giro non si è disputato in 1915-1918 e 1941-1945: 109ª edizione nel 2026
  const saltati = (anno > 1918 ? 4 : anno > 1915 ? anno - 1915 : 0) + (anno > 1945 ? 5 : anno > 1941 ? anno - 1941 : 0);
  return { anno, numero: anno - CORSA.primoAnno + 1 - saltati };
}

const TIPI = ["generale", "punti", "montagna", "giovani"];

function render(el) {
  const { anno, numero } = edizione();
  const maglie = TIPI.map((t) => {
    const l = leader[t];
    const chi = l ? `${l.nome} ${l.cognome}` : "da assegnare";
    return `<li title="${esc(MAGLIE_LEADER[t].nome)} — ${esc(chi)}">${magliaLeader(t, { taglia: 30 })}
      <span><small>${esc(MAGLIE_LEADER[t].corto)} · ${esc(MAGLIE_LEADER[t].breve)}</small><b>${esc(l ? l.cognome : "—")}</b></span></li>`;
  }).join("");
  el.innerHTML = `${LOGO(46)}
    <div class="giro-titolo"><b>${esc(CORSA.nome)}</b><span>${numero}ª edizione · ${anno}</span></div>
    <ul class="giro-maglie" aria-label="Chi indossa le maglie">${maglie}</ul>`;
}

export function avviaFascia() {
  const el = document.getElementById("giroBanda");
  if (!el) return;
  const aggiorna = () => render(el);
  aggiorna();
  suCambioLeader(aggiorna);
  document.querySelectorAll(".brand-logo").forEach((n) => (n.innerHTML = LOGO(40)));
  // nel menu le voci delle classifiche mostrano la maglia vera
  const voci = { "classifiche-maglie": "generale", "classifiche-tempo": "generale", "classifiche-punti": "punti", "classifiche-giovani": "giovani", "classifiche-montagna": "montagna", "classifiche-squadre": "squadre" };
  for (const [vista, tipo] of Object.entries(voci)) {
    const icona = document.querySelector(`.nav-item[data-view="${vista}"] svg`);
    if (icona) icona.outerHTML = magliaLeader(tipo, { taglia: 22 }).replace('class="maglia"', 'class="maglia nav-icon"');
  }
}

const VISTE_MAGLIA = {
  "classifiche-tempo": "generale",
  "classifiche-punti": "punti",
  "classifiche-giovani": "giovani",
  "classifiche-montagna": "montagna",
  "classifiche-squadre": "squadre",
};

/** Veste una pagina di classifica con i colori e la maglia della sua classifica. */
export function decoraClassifica(vista) {
  const tipo = VISTE_MAGLIA[vista];
  const sezione = document.getElementById("view-" + vista);
  if (!tipo || !sezione) return;
  const m = MAGLIE_LEADER[tipo];
  sezione.dataset.maglia = tipo;
  sezione.style.setProperty("--maglia", m.colore);
  sezione.style.setProperty("--su-maglia", m.dettaglio);
  const hero = document.createElement("div");
  hero.className = "maglia-hero";
  sezione.prepend(hero);
  const disegna = () => {
    const l = leader[tipo];
    const chi = tipo === "squadre" ? l?.squadra_nome : l && `${l.nome} ${l.cognome}`;
    const squadre = tipo === "squadre";
    if (squadre && l?.squadra_colore) {
      const h = l.squadra_colore.replace("#", "");
      const f = h.length === 3 ? [...h].map((x) => x + x).join("") : h;
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
      sezione.style.setProperty("--maglia", l.squadra_colore);
      sezione.style.setProperty("--su-maglia", r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#1d2230" : "#ffffff");
    }
    hero.innerHTML = `${squadre && l ? magliaSquadra(l, { taglia: 78 }) : magliaLeader(tipo, { taglia: 78 })}
      <div><span>${esc(m.classifica)}</span><h2>${squadre ? "Classifica a squadre" : esc(m.nome)}</h2>
      <p>${chi ? `In testa: <b>${esc(chi)}</b>` : "Sarà assegnata dopo la prima tappa conclusa"}</p></div>
      ${htmlLogoCorsa(54)}`;
  };
  disegna();
  suCambioLeader(disegna);
}

// Gruppo → colore e descrizione di ogni sezione non-classifica
const GRUPPI = {
  Tappe: "#2f7fd8", Corridori: "#d81b74", Squadre: "#f08a1c", Risultati: "#12a37a",
  Ritiri: "#e14b4b", Regolamento: "#7048d8", "Altre funzionalità": "#0e8fa8",
};
const DESCRIZIONI = {
  "tappe-elenco": "Il calendario della corsa: distanze, dislivelli, tipo e stato di ogni tappa.",
  "tappe-percorso": "Traguardi volanti e gran premi della montagna lungo il percorso.",
  "tappe-meteo": "Le condizioni meteo previste tappa per tappa.",
  "corridori-elenco": "L'anagrafica dei corridori, con maglia, squadra, età e stato di gara.",
  "corridori-biciclette": "Le biciclette assegnate a squadre e corridori.",
  "squadre-elenco": "Tutte le squadre con la rosa, i colori sociali e le maglie vinte.",
  "squadre-staff": "Direttori sportivi, meccanici, medici e il resto dello staff.",
  "squadre-veicoli": "I veicoli al seguito di ogni squadra.",
  "squadre-sponsor": "Gli sponsor e le squadre che supportano.",
  "squadre-alloggi": "Gli alloggi di squadre e staff per ogni tappa.",
  "risultati-arrivo": "L'ordine d'arrivo di ogni tappa: tempi, distacchi e punti.",
  "risultati-traguardi": "I punti conquistati ai traguardi volanti.",
  "risultati-gpm": "I punti conquistati sui gran premi della montagna.",
  "classifiche-tipi": "I tipi di classifica disponibili in gara.",
  ritiri: "I corridori ritirati, con tappa, motivo e note.",
  "regolamento-penalita": "Penalità in tempo e in punti assegnate dalla giuria.",
  "regolamento-antidoping": "I controlli antidoping e i loro esiti.",
  "regolamento-abbuoni": "Gli abbuoni in secondi per chi arriva nelle prime posizioni.",
  "stampa-media": "I media accreditati alla corsa.",
  "stampa-comunicati": "I comunicati stampa della corsa.",
  nazioni: "Le nazioni dei corridori e delle squadre.",
  cestino: "Gli elementi eliminati si possono ripristinare entro 15 giorni.",
};

export function decoraSezione(vista) {
  const sezione = document.getElementById("view-" + vista);
  const bottone = document.querySelector(`.nav-item[data-view="${vista}"]`);
  if (!sezione || !bottone || vista === "dashboard" || vista.startsWith("classifiche-") && vista !== "classifiche-tipi") return;
  let gruppo = "Altre funzionalità";
  for (let e = bottone.previousElementSibling; e; e = e.previousElementSibling)
    if (e.classList.contains("nav-title")) { gruppo = e.textContent.trim(); break; }
  const nome = Object.keys(GRUPPI).find((g) => g.toLowerCase() === gruppo.toLowerCase());
  const colore = GRUPPI[nome] ?? GRUPPI["Altre funzionalità"];
  sezione.style.setProperty("--sezione", colore);
  sezione.classList.add("sezione-moderna");
  const hero = document.createElement("div");
  hero.className = "sezione-hero";
  const etichetta = bottone.querySelector("span")?.textContent.trim() ?? "";
  hero.innerHTML = `<span class="sezione-icona">${bottone.querySelector("svg")?.outerHTML ?? ""}</span>
    <div><span class="eyebrow">${esc(gruppo.toUpperCase())}</span><h2>${esc(etichetta)}</h2>
    <p>${esc(DESCRIZIONI[vista] ?? "")}</p></div>${htmlLogoCorsa(44)}`;
  sezione.prepend(hero);
  // alcune sezioni ridisegnano tutto il contenuto dopo il caricamento: l'intestazione resta
  new MutationObserver(() => {
    if (!hero.isConnected) sezione.prepend(hero);
  }).observe(sezione, { childList: true });
}
