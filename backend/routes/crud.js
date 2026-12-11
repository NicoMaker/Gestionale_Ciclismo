const express = require("express");
const { all, get, run } = require("../db/database");
const { eliminaNelCestino } = require("../db/cestino");
const { ErroreHttp, nonTrovato } = require("../lib/errori");

const vuotoANull = (v) => (v === "" || v === undefined ? null : v);

/**
 * Router CRUD condiviso da tutte le tabelle.
 * @param {object} io istanza Socket.IO
 * @param {object} cfg
 * @param {string} cfg.tabella
 * @param {string[]} cfg.colonne colonne scrivibili
 * @param {string} cfg.evento nome dell'evento socket
 * @param {string} [cfg.ordine] clausola ORDER BY
 * @param {string} [cfg.elenco] query personalizzata per GET /
 * @param {string} [cfg.dettaglio] query personalizzata per GET /:id
 * @param {string} [cfg.mancante] messaggio 404
 * @param {(body: object) => object} [cfg.prepara] valida e normalizza il body
 * @param {[string, string][]} [cfg.cestino] se presente, DELETE è un soft-delete
 *   bloccato dalle dipendenze elencate
 * @param {object} [cfg.dopo] hook creato(valori) / modificato(valori, precedente)
 */
function creaCrud(io, cfg) {
  const {
    tabella,
    colonne,
    evento,
    ordine = "id",
    elenco = `SELECT * FROM ${tabella} ORDER BY ${ordine}`,
    dettaglio = `SELECT * FROM ${tabella} WHERE id = ?`,
    mancante = "Riga non trovata",
    prepara = (body) => body,
    cestino,
    dopo = {},
  } = cfg;
  const router = express.Router();
  const notifica = (dati) => io.emit(evento, dati);

  const leggi = (id) => {
    const riga = get(dettaglio, id);
    if (!riga) throw nonTrovato(mancante);
    return riga;
  };
  const valoriDa = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new ErroreHttp(400, "Corpo della richiesta mancante o non valido");
    const dati = prepara(body);
    return Object.fromEntries(colonne.map((c) => [c, vuotoANull(dati[c])]));
  };

  router.get("/", (req, res) => res.json(all(elenco)));
  router.get("/:id", (req, res) => res.json(leggi(req.params.id)));

  router.post("/", (req, res) => {
    const valori = valoriDa(req.body);
    // le colonne non inviate restano fuori, così valgono i DEFAULT dello schema
    const presenti = colonne.filter((c) => valori[c] !== null);
    const sql = presenti.length
      ? `INSERT INTO ${tabella} (${presenti.join(", ")}) VALUES (${presenti.map(() => "?").join(", ")})`
      : `INSERT INTO ${tabella} DEFAULT VALUES`;
    const { lastID } = run(sql, ...presenti.map((c) => valori[c]));
    const nuovo = { ...req.body, ...valori, id: lastID };
    notifica({ tipo: "creata", dato: nuovo });
    dopo.creato?.(valori);
    res.status(201).json(nuovo);
  });

  router.put("/:id", (req, res) => {
    const { id } = req.params;
    const valori = valoriDa(req.body);
    const precedente = leggi(id);
    run(
      `UPDATE ${tabella} SET ${colonne.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`,
      ...colonne.map((c) => valori[c]),
      id,
    );
    notifica({ tipo: "modificata", id });
    dopo.modificato?.(valori, precedente);
    res.json({ ...req.body, ...valori, id });
  });

  router.delete("/:id", (req, res) => {
    const { id } = req.params;
    if (cestino) {
      eliminaNelCestino(tabella, leggi(id), cestino);
      io.emit("cestino:aggiornato", { tipo: "creato" });
    } else if (!run(`DELETE FROM ${tabella} WHERE id = ?`, id).changes) {
      throw nonTrovato(mancante);
    }
    notifica({ tipo: "eliminata", id });
    res.json(cestino ? { ok: true, cestino: true } : { ok: true });
  });

  return router;
}

module.exports = creaCrud;
