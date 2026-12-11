// Accesso al database con il modulo SQLite integrato in Node (nessuna
// dipendenza nativa da compilare). Le API sono sincrone: per le dimensioni di
// questo gestionale le query durano frazioni di millisecondo.
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "gestionale.db");
const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA foreign_keys = ON");
db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));

// Migrazioni "morbide" per i database creati con versioni precedenti
const MIGRAZIONI = {
  corridori: {
    ritirato: "INTEGER NOT NULL DEFAULT 0",
    ritirato_tappa_numero: "INTEGER",
    motivo_ritiro: "TEXT",
    note_ritiro: "TEXT",
    ritirato_il: "DATETIME",
  },
  tappe: { abbuoni_attivi: "INTEGER NOT NULL DEFAULT 1" },
};

const colonneDi = (tabella) =>
  db
    .prepare(`PRAGMA table_info(${tabella})`)
    .all()
    .map((c) => c.name);

for (const [tabella, colonne] of Object.entries(MIGRAZIONI)) {
  const presenti = new Set(colonneDi(tabella));
  for (const [nome, definizione] of Object.entries(colonne)) {
    if (!presenti.has(nome))
      db.exec(`ALTER TABLE ${tabella} ADD COLUMN ${nome} ${definizione}`);
  }
}

// node:sqlite rifiuta undefined e booleani e salva i number come REAL
// (nelle colonne TEXT diventerebbero "5.0"): li normalizziamo qui.
function valore(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1n : 0n;
  if (Number.isSafeInteger(v)) return BigInt(v);
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

const all = (sql, ...parametri) =>
  db.prepare(sql).all(...parametri.map(valore));
const get = (sql, ...parametri) =>
  db.prepare(sql).get(...parametri.map(valore));

function run(sql, ...parametri) {
  const esito = db.prepare(sql).run(...parametri.map(valore));
  return {
    lastID: Number(esito.lastInsertRowid),
    changes: Number(esito.changes),
  };
}

function transazione(azione) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const risultato = azione();
    db.exec("COMMIT");
    return risultato;
  } catch (errore) {
    db.exec("ROLLBACK");
    throw errore;
  }
}

module.exports = {
  all,
  get,
  run,
  transazione,
  colonneDi,
  close: () => db.close(),
};
