const express = require("express");
const { run } = require("../db/database");
const { ErroreHttp, nonTrovato } = require("../lib/errori");
const creaCrud = require("./crud");
const { conta, richiedi } = require("./anagrafiche");

const MOTIVI_RITIRO = [
  "infortunio",
  "abbandono",
  "squalifica",
  "doping",
  "altro",
];

module.exports = (io) => {
  const router = express.Router();
  const aggiorna = (sql, parametri, tipo, id) => {
    if (!run(sql, ...parametri, id).changes)
      throw nonTrovato("Corridore non trovato");
    io.emit("corridori:aggiornati", { tipo, id });
  };

  // Ritiro: il corridore non è più selezionabile per le tappe successive ed
  // esce dalle classifiche, ma resta in anagrafica con il suo storico.
  // COALESCE conserva la data originale quando si corregge un ritiro.
  router.post("/:id/ritira", (req, res) => {
    const { ritirato_tappa_numero, motivo_ritiro, note_ritiro } =
      req.body ?? {};
    if (!motivo_ritiro)
      throw new ErroreHttp(400, "Il motivo del ritiro è obbligatorio");
    if (!MOTIVI_RITIRO.includes(motivo_ritiro))
      throw new ErroreHttp(400, "Motivo del ritiro non valido");
    aggiorna(
      `UPDATE corridori SET ritirato = 1, ritirato_tappa_numero = ?, motivo_ritiro = ?,
         note_ritiro = ?, ritirato_il = COALESCE(ritirato_il, CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [ritirato_tappa_numero || null, motivo_ritiro, note_ritiro || null],
      "ritirato",
      req.params.id,
    );
    res.json({ ok: true });
  });

  // Riammissione: annulla un ritiro inserito per errore
  router.post("/:id/riammetti", (req, res) => {
    aggiorna(
      `UPDATE corridori SET ritirato = 0, ritirato_tappa_numero = NULL,
         motivo_ritiro = NULL, note_ritiro = NULL, ritirato_il = NULL
       WHERE id = ?`,
      [],
      "riammesso",
      req.params.id,
    );
    res.json({ ok: true });
  });

  router.use(
    creaCrud(io, {
      tabella: "corridori",
      colonne: [
        "nome",
        "cognome",
        "numero_pettorale",
        "nazione_id",
        "squadra_id",
        "data_nascita",
      ],
      evento: "corridori:aggiornati",
      mancante: "Corridore non trovato",
      elenco: `
        SELECT c.*, s.nome AS squadra_nome, s.colore AS squadra_colore,
               sn.codice_iso2 AS squadra_nazione_codice, sn.nome AS squadra_nazione_nome,
               n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice
        FROM corridori c
        LEFT JOIN squadre s ON c.squadra_id = s.id
        LEFT JOIN nazioni sn ON s.nazione_id = sn.id
        LEFT JOIN nazioni n ON c.nazione_id = n.id
        ORDER BY c.cognome, c.nome`,
      prepara: (body) => (
        richiedi(body, ["nome", "cognome"], "Nome e cognome sono obbligatori"),
        body
      ),
      cestino: [
        conta(
          "risultati",
          "corridore_id",
          "il corridore è iscritto a uno o più risultati di tappa.",
        ),
        conta(
          "traguardi_volanti",
          "corridore_id",
          "il corridore ha traguardi volanti registrati.",
        ),
        conta(
          "gpm_risultati",
          "corridore_id",
          "il corridore ha risultati GPM registrati.",
        ),
        conta(
          "penalita",
          "corridore_id",
          "il corridore ha penalità registrate.",
        ),
        conta(
          "controlli_antidoping",
          "corridore_id",
          "il corridore ha controlli antidoping registrati.",
        ),
        conta(
          "biciclette",
          "corridore_id",
          "il corridore ha biciclette collegate.",
        ),
      ],
    }),
  );
  return router;
};
