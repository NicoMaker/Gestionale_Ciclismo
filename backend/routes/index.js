const express = require("express");
const creaCrud = require("./crud");
const { nazioni, squadre, tappe, sponsor } = require("./anagrafiche");
const { verificaAmmesso } = require("../lib/ritiri");

const ammesso = (body) => (verificaAmmesso(body), body);

// [percorso, tabella, colonne, ordinamento, validazione]
const TABELLE_SEMPLICI = [
  [
    "staff-tecnico",
    "staff_tecnico",
    ["nome", "cognome", "ruolo", "squadra_id"],
    "cognome",
  ],
  [
    "tappe-percorso",
    "tappe_percorso",
    ["tappa_id", "km", "tipo", "nome_luogo", "categoria"],
    "km",
  ],
  ["classifiche-tipo", "classifiche_tipo", ["nome", "descrizione"], "nome"],
  [
    "traguardi-volanti",
    "traguardi_volanti",
    ["tappa_id", "corridore_id", "posizione", "punti"],
    "posizione",
    ammesso,
  ],
  [
    "gpm-risultati",
    "gpm_risultati",
    ["tappa_id", "corridore_id", "posizione", "punti"],
    "posizione",
    ammesso,
  ],
  ["abbuoni", "abbuoni_classifica", ["posizione", "secondi"], "posizione"],
  [
    "penalita",
    "penalita",
    ["corridore_id", "tappa_id", "motivo", "secondi", "punti"],
  ],
  [
    "biciclette",
    "biciclette",
    ["corridore_id", "marca", "modello", "telaio"],
    "marca",
  ],
  ["squadra-sponsor", "squadra_sponsor", ["squadra_id", "sponsor_id", "tipo"]],
  [
    "veicoli-squadra",
    "veicoli_squadra",
    ["squadra_id", "tipo", "targa", "modello"],
  ],
  [
    "hotel",
    "hotel",
    ["tappa_id", "squadra_id", "nome", "citta", "indirizzo"],
    "citta",
  ],
  [
    "meteo-tappa",
    "meteo_tappa",
    ["tappa_id", "temperatura", "condizione", "vento_kmh"],
  ],
  [
    "media-accreditati",
    "media_accreditati",
    ["nome", "testata", "tipo", "tappa_id"],
    "nome",
  ],
  [
    "comunicati-stampa",
    "comunicati_stampa",
    ["titolo", "contenuto", "data", "tappa_id"],
    "data",
  ],
];

module.exports = (io) => {
  const api = express.Router();
  api.use("/nazioni", nazioni(io));
  api.use("/squadre", squadre(io));
  api.use("/tappe", tappe(io));
  api.use("/sponsor", sponsor(io));
  api.use("/corridori", require("./corridori")(io));
  api.use("/risultati", require("./risultati")(io));
  api.use("/cestino", require("./cestino")(io));
  api.use("/controlli-antidoping", require("./antidoping")(io));
  for (const [
    percorso,
    tabella,
    colonne,
    ordine,
    prepara,
  ] of TABELLE_SEMPLICI) {
    api.use(
      `/${percorso}`,
      creaCrud(io, {
        tabella,
        colonne,
        ordine,
        prepara,
        evento: `${percorso}:aggiornati`,
      }),
    );
  }
  return api;
};
