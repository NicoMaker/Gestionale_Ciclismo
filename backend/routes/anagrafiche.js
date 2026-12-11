// Nazioni, squadre, tappe e sponsor: CRUD con cestino e controllo dipendenze
const express = require("express");
const { all } = require("../db/database");
const { ErroreHttp } = require("../lib/errori");
const creaCrud = require("./crud");

const conta = (tabella, colonna, messaggio) => [
  `SELECT COUNT(*) AS n FROM ${tabella} WHERE ${colonna} = ?`,
  `Impossibile eliminare: ${messaggio}`,
];

function richiedi(body, campi, messaggio) {
  if (campi.some((c) => !String(body[c] ?? "").trim()))
    throw new ErroreHttp(400, messaggio);
}

const SELECT_NAZIONI =
  "SELECT id, nome, UPPER(TRIM(codice_iso2)) AS codice_iso2 FROM nazioni";

function nazioni(io) {
  const router = express.Router();
  // Autocomplete: /api/nazioni/ricerca?q=ita
  router.get("/ricerca", (req, res) => {
    const q = `%${String(req.query.q ?? "").toLowerCase()}%`;
    res.json(
      all(
        `${SELECT_NAZIONI} WHERE lower(nome) LIKE ? OR lower(codice_iso2) LIKE ? ORDER BY nome LIMIT 15`,
        q,
        q,
      ),
    );
  });
  router.use(
    creaCrud(io, {
      tabella: "nazioni",
      colonne: ["nome", "codice_iso2"],
      evento: "nazioni:aggiornate",
      elenco: `${SELECT_NAZIONI} ORDER BY nome`,
      dettaglio: `${SELECT_NAZIONI} WHERE id = ?`,
      mancante: "Nazione non trovata",
      prepara: (body) => {
        richiedi(
          body,
          ["nome", "codice_iso2"],
          "nome e codice_iso2 sono obbligatori",
        );
        const codice = String(body.codice_iso2).trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(codice))
          throw new ErroreHttp(
            400,
            "codice_iso2 deve essere di 2 lettere (es. IT)",
          );
        return { nome: String(body.nome).trim(), codice_iso2: codice };
      },
      cestino: [
        conta(
          "corridori",
          "nazione_id",
          "ci sono corridori con questa nazionalità.",
        ),
        conta(
          "squadre",
          "nazione_id",
          "ci sono squadre con questa nazionalità.",
        ),
      ],
    }),
  );
  return router;
}

const squadre = (io) =>
  creaCrud(io, {
    tabella: "squadre",
    colonne: ["nome", "nazione_id", "colore"],
    evento: "squadre:aggiornate",
    mancante: "Squadra non trovata",
    elenco: `
      SELECT s.*, n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice,
             (SELECT COUNT(*) FROM corridori c WHERE c.squadra_id = s.id) AS numero_corridori,
             (SELECT COUNT(*) FROM corridori c WHERE c.squadra_id = s.id AND COALESCE(c.ritirato, 0) = 0) AS numero_corridori_in_gara
      FROM squadre s
      LEFT JOIN nazioni n ON s.nazione_id = n.id
      ORDER BY s.nome`,
    prepara: (body) => {
      richiedi(body, ["nome"], "Il nome è obbligatorio");
      const colore = body.colore || "#e6197f";
      // il colore finisce in attributi style: solo esadecimali
      if (!/^#[0-9a-f]{3,8}$/i.test(colore))
        throw new ErroreHttp(400, "Colore non valido (atteso es. #e6197f)");
      return { ...body, colore };
    },
    cestino: [
      conta(
        "corridori",
        "squadra_id",
        "ci sono corridori collegati a questa squadra. Riassegnali o eliminali prima.",
      ),
      conta(
        "staff_tecnico",
        "squadra_id",
        "ci sono membri dello staff tecnico collegati a questa squadra.",
      ),
      conta(
        "veicoli_squadra",
        "squadra_id",
        "ci sono veicoli collegati a questa squadra.",
      ),
      conta(
        "squadra_sponsor",
        "squadra_id",
        "ci sono sponsor collegati a questa squadra.",
      ),
      conta(
        "hotel",
        "squadra_id",
        "ci sono alloggi collegati a questa squadra.",
      ),
    ],
  });

const tappe = (io) =>
  creaCrud(io, {
    tabella: "tappe",
    colonne: [
      "numero_tappa",
      "nome",
      "partenza",
      "arrivo",
      "distanza_km",
      "dislivello_m",
      "tipo",
      "data",
      "stato",
      "abbuoni_attivi",
    ],
    evento: "tappe:aggiornate",
    ordine: "numero_tappa",
    mancante: "Tappa non trovata",
    prepara: (body) => {
      richiedi(
        body,
        ["numero_tappa", "nome", "partenza", "arrivo"],
        "numero_tappa, nome, partenza e arrivo sono obbligatori",
      );
      return {
        ...body,
        tipo: body.tipo || "pianura",
        stato: body.stato || "programmata",
        abbuoni_attivi: [false, 0, "0"].includes(body.abbuoni_attivi) ? 0 : 1,
      };
    },
    cestino: [
      conta(
        "risultati",
        "tappa_id",
        "la tappa ha già risultati di arrivo registrati.",
      ),
      conta(
        "tappe_percorso",
        "tappa_id",
        "la tappa ha punti di percorso (sprint/GPM) registrati.",
      ),
      conta(
        "traguardi_volanti",
        "tappa_id",
        "la tappa ha traguardi volanti registrati.",
      ),
      conta(
        "gpm_risultati",
        "tappa_id",
        "la tappa ha risultati GPM registrati.",
      ),
      conta("penalita", "tappa_id", "la tappa ha penalità registrate."),
      conta(
        "controlli_antidoping",
        "tappa_id",
        "la tappa ha controlli antidoping registrati.",
      ),
      conta("hotel", "tappa_id", "la tappa ha alloggi registrati."),
      conta("meteo_tappa", "tappa_id", "la tappa ha un meteo registrato."),
      conta(
        "media_accreditati",
        "tappa_id",
        "la tappa ha media accreditati collegati.",
      ),
      conta(
        "comunicati_stampa",
        "tappa_id",
        "la tappa ha comunicati stampa collegati.",
      ),
    ],
  });

const sponsor = (io) =>
  creaCrud(io, {
    tabella: "sponsor",
    colonne: ["nome", "settore", "sito_web"],
    evento: "sponsor:aggiornati",
    ordine: "nome",
    mancante: "Sponsor non trovato",
    prepara: (body) => (
      richiedi(body, ["nome"], "Il nome è obbligatorio"),
      body
    ),
    cestino: [
      conta(
        "squadra_sponsor",
        "sponsor_id",
        "lo sponsor è collegato a una o più squadre.",
      ),
    ],
  });

module.exports = { nazioni, squadre, tappe, sponsor, conta, richiedi };
