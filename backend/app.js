const express = require("express");
const http = require("node:http");
const path = require("node:path");
const { Server } = require("socket.io");
const creaApi = require("./routes");
const { gestoreErrori } = require("./lib/errori");

const FRONTEND = path.join(__dirname, "..", "frontend");

// Il frontend è servito dallo stesso server, quindi CORS resta chiuso: si apre
// solo impostando CORS_ORIGIN (l'API non ha autenticazione).
function creaApp({ corsOrigin = process.env.CORS_ORIGIN } = {}) {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(
    server,
    corsOrigin ? { cors: { origin: corsOrigin } } : {},
  );

  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    if (corsOrigin) {
      res.set({
        "Access-Control-Allow-Origin": corsOrigin,
        "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE",
        "Access-Control-Allow-Headers": "Content-Type",
      });
      if (req.method === "OPTIONS") return res.sendStatus(204);
    }
    next();
  });
  app.use(express.json({ limit: "1mb" }));
  app.use(
    express.static(FRONTEND, {
      setHeaders: (res) => res.set("Cache-Control", "no-cache"),
    }),
  );

  // Stato live in memoria (tappa "in diretta" e spettatori connessi)
  const statoLive = { tappaInCorsoId: null, spettatoriConnessi: 0 };
  const diffondi = () => io.emit("stato-live:aggiornato", statoLive);

  io.on("connection", (socket) => {
    statoLive.spettatoriConnessi++;
    diffondi();
    socket.on("tappa:avvia-diretta", (id) => {
      statoLive.tappaInCorsoId = id;
      diffondi();
    });
    socket.on("tappa:chiudi-diretta", () => {
      statoLive.tappaInCorsoId = null;
      diffondi();
    });
    socket.on("disconnect", () => {
      statoLive.spettatoriConnessi--;
      diffondi();
    });
  });

  app.get("/api/stato-live", (req, res) => res.json(statoLive));
  app.get("/api/health", (req, res) =>
    res.json({ ok: true, timestamp: new Date().toISOString() }),
  );
  app.use("/api", creaApi(io));
  app.use("/api", (req, res) =>
    res.status(404).json({ errore: "Endpoint non trovato" }),
  );
  app.use(gestoreErrori);

  return { app, server, io };
}

module.exports = { creaApp };
