// Esperienza mobile: tabelle come schede (etichette dalle intestazioni) e barra di navigazione in basso.
const contenuto = document.querySelector(".content");

// ---- etichette per la vista a schede ----
function etichetta(tabella) {
  const th = [...tabella.querySelectorAll("thead th")].map((h) => h.textContent.trim());
  tabella.querySelectorAll("tbody tr").forEach((tr) => {
    [...tr.children].forEach((td, i) => {
      if (td.colSpan > 1 || td.dataset.label !== undefined) return;
      td.dataset.label = th[i] ?? "";
    });
  });
}
let timer;
const aggiorna = () => {
  clearTimeout(timer);
  timer = setTimeout(() => document.querySelectorAll(".content table").forEach(etichetta), 60);
};
if (contenuto) {
  new MutationObserver(aggiorna).observe(contenuto, { childList: true, subtree: true });
  aggiorna();
}

// ---- barra in basso (solo telefono, via CSS) ----
const VOCI = [
  ["dashboard", "Home", '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" stroke-linejoin="round"/>'],
  ["classifiche-maglie", "Maglie", '<path d="M8 3 4 6l-2 5 4 2v8h12v-8l4-2-2-5-4-3-2 2h-4z" stroke-linejoin="round"/>'],
  ["classifiche-tempo", "Classifiche", '<path d="M5 20V13M12 20V6M19 20V10" stroke-linecap="round"/>'],
  ["risultati-arrivo", "Arrivi", '<path d="M5 21V4M5 4h13l-3 4 3 4H5" stroke-linejoin="round" stroke-linecap="round"/>'],
  ["menu", "Menu", '<path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/>'],
];
const barra = document.createElement("nav");
barra.className = "barra-mobile";
barra.setAttribute("aria-label", "Navigazione rapida");
barra.innerHTML = VOCI.map(
  ([v, nome, d]) => `<button type="button" data-vai="${v}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${d}</svg><span>${nome}</span></button>`,
).join("");
document.body.appendChild(barra);

barra.addEventListener("click", (e) => {
  const b = e.target.closest("[data-vai]");
  if (!b) return;
  if (b.dataset.vai === "menu") document.getElementById("menuToggle")?.click();
  else document.querySelector(`.nav-item[data-view="${b.dataset.vai}"]`)?.click();
});

const evidenzia = () => {
  const attiva = document.querySelector(".nav-item.active")?.dataset.view ?? "";
  barra.querySelectorAll("[data-vai]").forEach((b) => {
    const v = b.dataset.vai;
    const on = v === attiva || (v === "classifiche-tempo" && attiva.startsWith("classifiche-") && attiva !== "classifiche-maglie") || (v === "risultati-arrivo" && attiva.startsWith("risultati-"));
    b.classList.toggle("on", on);
  });
};
new MutationObserver(evidenzia).observe(document.querySelector(".nav"), { attributes: true, subtree: true, attributeFilter: ["class"] });
evidenzia();
