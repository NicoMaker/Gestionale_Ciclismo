// Maglie da ciclista disegnate in SVG: quelle di squadra (colore sociale +
// motivo) e quelle di leader delle classifiche. Nessuna immagine esterna.
import { esc, coloreSicuro } from "./html.js";

const SAGOMA =
  "M23 6 L12 10 L3 24 L13 31 L17 26 L16 58 Q32 62 48 58 L47 26 L51 31 L61 24 L52 10 L41 6 Q32 13 23 6 Z";
const MANICHE = "M12 10 L3 24 L13 31 L19 22 L20 9 Z M52 10 L61 24 L51 31 L45 22 L44 9 Z";
const COLLO = "M23 6 Q32 13 41 6";
const POLSINI = "M3.8 22.8 L13.8 29.8 M60.2 22.8 L50.2 29.8";

// Motivi delle maglie di squadra: ricevono il colore secondario
const MOTIVI = [
  (c) => `<path d="M0 28H64V38H0Z" fill="${c}"/>`, // fascia
  (c) => `<path d="${MANICHE}" fill="${c}"/>`, // maniche
  (c) => `<path d="M23 0H29V64H23Z M35 0H41V64H35Z" fill="${c}"/>`, // pali
  (c) => `<path d="M10 52L46 6H58L22 60Z" fill="${c}"/>`, // banda diagonale
  (c) => `<path d="M0 22H64V28H0Z M0 36H64V42H0Z M0 50H64V56H0Z" fill="${c}"/>`, // cerchiata
  (c) => `<path d="M32 0H64V64H32Z" fill="${c}"/>`, // metà e metà
  (c) => `<path d="M14 18L32 34L50 18V29L32 45L14 29Z" fill="${c}"/>`, // chevron
  (c) => `<path d="M0 0H64V24L32 32L0 24Z" fill="${c}"/>`, // spalle
];

// Maglie ufficiali di una corsa a tappe all'italiana: rosa (generale),
// ciclamino (punti), azzurra (montagna), bianca (giovani). Il simbolo al petto
// è un pittogramma originale che ricorda la classifica a cui appartiene.
export const MAGLIE_LEADER = {
  generale: { breve: "Generale", nome: "Maglia rosa", corto: "Rosa", classifica: "Classifica generale", colore: "#f2799f", dettaglio: "#ffffff", simbolo: "stella" },
  punti: { breve: "Punti", nome: "Maglia ciclamino", corto: "Ciclamino", classifica: "Classifica a punti", colore: "#8e2c86", dettaglio: "#ffffff", simbolo: "fulmine" },
  montagna: { breve: "Montagna", nome: "Maglia azzurra", corto: "Azzurra", classifica: "Gran premio della montagna", colore: "#2a8fd6", dettaglio: "#ffffff", simbolo: "monte" },
  giovani: { breve: "Giovani", nome: "Maglia bianca", corto: "Bianca", classifica: "Classifica giovani", colore: "#fafafa", dettaglio: "#1d2230", simbolo: "germoglio" },
  squadre: { breve: "Squadre", nome: "Miglior squadra", corto: "Squadre", classifica: "Classifica a squadre", colore: "#f2b705", dettaglio: "#1d2230", simbolo: "scudo" },
};

// pittogrammi disegnati a mano per il petto (centrati in 32,20)
const SIMBOLI = {
  stella: "M32 12l2.6 5.4 5.9.8-4.3 4.1 1 5.9L32 25.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z",
  fulmine: "M34 11L26 22h5l-2 9 8-12h-5z",
  monte: "M24 29l6.5-12 3.5 6 2-3 5 9z",
  germoglio: "M32 30V21M32 21c0-5 3-8 8-8 0 5-3 8-8 8zM32 24c0-4-2.5-6.5-7-6.5 0 4 2.5 6.5 7 6.5z",
  scudo: "M32 12l8 3v7c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9v-7z",
};

// nero o bianco, quello che si legge meglio sopra il colore dato
function contrasto(hex) {
  let h = hex.slice(1);
  if (h.length < 6) h = [...h].map((x) => x + x).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#1d2230" : "#ffffff";
}

let progressivo = 0;

function svg({ base, secondario, interno = "", numero, titolo, taglia, simbolo }) {
  const id = `maglia-${++progressivo}`;
  const testo = numero
    ? `<circle cx="32" cy="35" r="10.5" fill="#fff" stroke="#1d2230" stroke-width="1"/>
       <text x="32" y="39" text-anchor="middle" font-size="11" font-weight="800" fill="#1d2230">${esc(numero)}</text>`
    : "";
  return `<svg class="maglia" viewBox="0 0 64 64" width="${taglia}" height="${taglia}" role="img" aria-label="${esc(titolo)}">
    <title>${esc(titolo)}</title>
    <defs><clipPath id="${id}"><path d="${SAGOMA}"/></clipPath>
      <linearGradient id="${id}-l" x1="0" x2="1">
        <stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity=".14"/>
        <stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/>
      </linearGradient></defs>
    <g clip-path="url(#${id})">
      <rect width="64" height="64" fill="${base}"/>${interno}
      <rect width="64" height="64" fill="url(#${id}-l)"/>
      <path d="${POLSINI}" stroke="${secondario}" stroke-width="3"/>
      <path d="M16 55.5 Q32 59.5 48 55.5" fill="none" stroke="${secondario}" stroke-width="3"/>
    </g>
    <path d="${SAGOMA}" fill="none" stroke="#1d2230" stroke-opacity=".45" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="${COLLO}" fill="none" stroke="${secondario}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 13V${numero ? 24 : 56}" stroke="${secondario}" stroke-opacity=".55" stroke-width=".9"/>
    ${simbolo && !numero ? `<path d="${SIMBOLI[simbolo]}" fill="${secondario}" fill-opacity=".92" stroke="${secondario}" stroke-width="1.6" stroke-linejoin="round"/>` : ""}
    ${testo}</svg>`;
}

/** Maglia della squadra: il motivo dipende dall'id, il colore è quello sociale. */
export function magliaSquadra(squadra, { taglia = 40, numero } = {}) {
  const base = coloreSicuro(squadra?.colore ?? squadra?.squadra_colore);
  const secondario = contrasto(base);
  const id = Number(squadra?.squadra_id ?? squadra?.id) || 0;
  return svg({
    base,
    secondario,
    interno: squadra ? MOTIVI[id % MOTIVI.length](secondario) : "",
    numero,
    titolo: `Maglia ${squadra?.squadra_nome ?? squadra?.nome ?? ""}`.trim(),
    taglia,
  });
}

/** Maglia di leader: "generale" | "punti" | "montagna" | "giovani" | "squadre". */
export function magliaLeader(tipo, { taglia = 40, numero, titolo } = {}) {
  const m = MAGLIE_LEADER[tipo];
  return svg({
    base: m.colore,
    secondario: m.dettaglio,
    numero,
    titolo: titolo ?? m.nome,
    taglia,
    simbolo: m.simbolo,
  });
}
