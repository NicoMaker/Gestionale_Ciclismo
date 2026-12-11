class ErroreHttp extends Error {
  constructor(status, messaggio) {
    super(messaggio);
    this.status = status;
  }
}

const nonTrovato = (messaggio) => new ErroreHttp(404, messaggio);

// Traduce gli errori dei vincoli SQLite in messaggi comprensibili
function messaggioVincolo(errore) {
  const testo = errore.message;
  const campo = (prefisso) =>
    testo
      .split(prefisso)[1]
      ?.split(",")
      .map((c) => c.trim().split(".").pop())
      .join(", ");
  if (testo.includes("UNIQUE constraint failed"))
    return `Esiste già un elemento con lo stesso valore: ${campo("UNIQUE constraint failed:")}`;
  if (testo.includes("NOT NULL constraint failed"))
    return `Campo obbligatorio mancante: ${campo("NOT NULL constraint failed:")}`;
  if (testo.includes("FOREIGN KEY constraint failed"))
    return "Riferimento a un elemento che non esiste (o ancora in uso)";
  if (testo.includes("CHECK constraint failed")) return "Valore non ammesso";
  return "Dati non validi";
}

// Express 5 inoltra qui anche i rifiuti delle funzioni async
function gestoreErrori(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err.code === "ERR_SQLITE_ERROR" && /constraint failed/.test(err.message))
    return res.status(400).json({ errore: messaggioVincolo(err) });
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error("✗", err);
  res
    .status(status)
    .json({
      errore: status >= 500 ? "Errore interno del server" : err.message,
    });
}

module.exports = { ErroreHttp, nonTrovato, gestoreErrori };
