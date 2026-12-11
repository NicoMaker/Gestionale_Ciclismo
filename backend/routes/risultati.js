const express = require("express");
const { all, get, run } = require("../db/database");
const { ErroreHttp, nonTrovato } = require("../lib/errori");
const { verificaAmmesso } = require("../lib/ritiri");
const classifiche = require("../lib/classifiche");

function leggiRisultato(body) {
  const { tappa_id, corridore_id, posizione, tempo, distacco, punti } =
    body ?? {};
  if (!tappa_id || !corridore_id)
    throw new ErroreHttp(400, "tappa_id e corridore_id sono obbligatori");
  return { tappa_id, corridore_id, posizione, tempo, distacco, punti };
}

const parametri = (r) => [
  r.tappa_id,
  r.corridore_id,
  r.posizione || null,
  r.tempo || null,
  r.distacco || "00:00:00",
  r.punti || 0,
];

module.exports = (io) => {
  const router = express.Router();
  const notifica = (dati) => io.emit("risultati:aggiornati", dati);

  router.get("/tappa/:tappaId", (req, res) => {
    res.json(
      all(
        `SELECT r.*, c.nome, c.cognome, c.numero_pettorale,
                s.nome AS squadra_nome, s.colore AS squadra_colore,
                sn.codice_iso2 AS squadra_nazione_codice,
                n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice
         FROM risultati r
         JOIN corridori c ON r.corridore_id = c.id
         LEFT JOIN squadre s ON c.squadra_id = s.id
         LEFT JOIN nazioni sn ON s.nazione_id = sn.id
         LEFT JOIN nazioni n ON c.nazione_id = n.id
         WHERE r.tappa_id = ?
         ORDER BY r.posizione ASC`,
        req.params.tappaId,
      ),
    );
  });

  // "generale" è la classifica a punti (maglia ciclamino): nome storico dell'API
  router.get("/classifica-generale", (req, res) =>
    res.json(classifiche.punti()),
  );
  router.get("/classifica-tempo", (req, res) => res.json(classifiche.tempo()));
  router.get("/classifica-giovani", (req, res) =>
    res.json(classifiche.giovani()),
  );
  router.get("/classifica-montagna", (req, res) =>
    res.json(classifiche.montagna()),
  );
  router.get("/classifica-squadre", (req, res) =>
    res.json(classifiche.squadre()),
  );
  router.get("/corridore/:corridoreId", (req, res) => {
    const dettaglio = classifiche.corridore(Number(req.params.corridoreId));
    if (!dettaglio) throw nonTrovato("Corridore non trovato");
    res.json(dettaglio);
  });

  // Inserimento: la coppia tappa+corridore fa da chiave (upsert)
  router.post("/", (req, res) => {
    const risultato = leggiRisultato(req.body);
    verificaAmmesso(risultato);
    run(
      `INSERT INTO risultati (tappa_id, corridore_id, posizione, tempo, distacco, punti)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(tappa_id, corridore_id) DO UPDATE SET
         posizione = excluded.posizione, tempo = excluded.tempo,
         distacco = excluded.distacco, punti = excluded.punti`,
      ...parametri(risultato),
    );
    notifica({ tipo: "salvato", dato: risultato });
    res.status(201).json(risultato);
  });

  // Modifica per id, così si può riassegnare il risultato a un altro corridore
  router.put("/:id", (req, res) => {
    const { id } = req.params;
    const risultato = leggiRisultato(req.body);
    const doppione = get(
      "SELECT id FROM risultati WHERE tappa_id = ? AND corridore_id = ? AND id != ?",
      risultato.tappa_id,
      risultato.corridore_id,
      id,
    );
    if (doppione)
      throw new ErroreHttp(
        409,
        "Questo corridore ha già un risultato per questa tappa",
      );
    verificaAmmesso(risultato);
    const { changes } = run(
      `UPDATE risultati SET tappa_id = ?, corridore_id = ?, posizione = ?, tempo = ?, distacco = ?, punti = ?
       WHERE id = ?`,
      ...parametri(risultato),
      id,
    );
    if (!changes) throw nonTrovato("Risultato non trovato");
    notifica({ tipo: "modificato", dato: { id, ...risultato } });
    res.json({ id, ...risultato });
  });

  router.delete("/:id", (req, res) => {
    const { id } = req.params;
    if (!run("DELETE FROM risultati WHERE id = ?", id).changes)
      throw nonTrovato("Risultato non trovato");
    notifica({ tipo: "eliminato", id });
    res.json({ ok: true });
  });

  return router;
};
