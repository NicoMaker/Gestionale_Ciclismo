// Escape per tutto ciò che arriva dal database e finisce in innerHTML
const MAPPA = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => MAPPA[c]);

// Testo leggibile di un frammento HTML (per ricerche ed etichette)
export const testoDa = (frammento) =>
  new DOMParser().parseFromString(String(frammento ?? ""), "text/html").body.textContent.trim();

export const coloreSicuro = (c, riserva = "#e6197f") =>
  /^#[0-9a-f]{3,8}$/i.test(c ?? "") ? c : riserva;
