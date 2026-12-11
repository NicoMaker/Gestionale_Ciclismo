const os = require("node:os");
const cron = require("node-cron");
const db = require("./db/database");
const { eliminaScaduti } = require("./db/cestino");
const { creaApp } = require("./app");

const PORT = process.env.PORT || 3000;
const { server, io } = creaApp();

function puliziaCestino() {
  try {
    const eliminati = eliminaScaduti();
    if (eliminati)
      console.log(`🗑️  Cestino: ${eliminati} elemento/i scaduto/i eliminato/i`);
  } catch (errore) {
    console.error("✗ Pulizia cestino:", errore.message);
  }
}
// all'avvio (se il server era spento a mezzanotte) e poi ogni notte
puliziaCestino();
cron.schedule("0 0 * * *", puliziaCestino);

// IP pubblico: richiede un servizio esterno, quindi solo su richiesta
async function mostraIpPubblico() {
  try {
    const res = await fetch("https://api.ipify.org?format=json", {
      signal: AbortSignal.timeout(3000),
    });
    console.log(
      `🌐 IP pubblico: ${(await res.json()).ip} (raggiungibile solo con port forwarding)`,
    );
  } catch {
    console.log("🌐 IP pubblico non disponibile");
  }
}

server.on("error", (err) => {
  console.error(
    err.code === "EADDRINUSE"
      ? `✗ La porta ${PORT} è già in uso. Chiudi l'altro processo oppure avvia con PORT=<altra porta> npm start`
      : `✗ Errore del server: ${err.message}`,
  );
  process.exit(1);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Server avviato: http://localhost:${PORT}`);
  for (const i of Object.values(os.networkInterfaces()).flat()) {
    if (i.family === "IPv4" && !i.internal)
      console.log(`🏠 Rete locale: http://${i.address}:${PORT}`);
  }
  if (process.env.SHOW_PUBLIC_IP === "1") mostraIpPubblico();
});

// Chiusura pulita: smette di accettare connessioni e chiude il database
for (const segnale of ["SIGINT", "SIGTERM"]) {
  process.once(segnale, () => {
    console.log(`\n${segnale} ricevuto: chiusura in corso…`);
    io.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  });
}
