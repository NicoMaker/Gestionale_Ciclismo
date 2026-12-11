const { get, run, transazione } = require("./database");
const { ErroreHttp } = require("../lib/errori");

// Giorni di ritenzione prima dell'eliminazione automatica e definitiva
const GIORNI_RITENZIONE = 15;
const UN_GIORNO = 24 * 60 * 60 * 1000;

/**
 * Soft-delete: se nessuna dipendenza blocca l'operazione, sposta la riga nel
 * cestino e la cancella, tutto in un'unica transazione.
 * @param {[sql: string, messaggio: string][]} dipendenze query "COUNT(*) AS n"
 */
function eliminaNelCestino(tabella, riga, dipendenze) {
  transazione(() => {
    for (const [sql, messaggio] of dipendenze) {
      if (get(sql, riga.id).n > 0) throw new ErroreHttp(409, messaggio);
    }
    run(
      "INSERT INTO cestino (entita, entita_id, dati, scade_il) VALUES (?, ?, ?, ?)",
      tabella,
      riga.id,
      JSON.stringify(riga),
      new Date(Date.now() + GIORNI_RITENZIONE * UN_GIORNO).toISOString(),
    );
    run(`DELETE FROM ${tabella} WHERE id = ?`, riga.id);
  });
}

// datetime() normalizza il formato ISO: il confronto tra stringhe grezze
// rimandava di un giorno le voci in scadenza nella stessa data.
const eliminaScaduti = () =>
  run("DELETE FROM cestino WHERE datetime(scade_il) <= datetime('now')")
    .changes;

module.exports = { GIORNI_RITENZIONE, eliminaNelCestino, eliminaScaduti };
