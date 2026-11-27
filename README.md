# Gestionale Ciclismo

Gestionale per tappe, corridori, squadre, risultati e classifiche di una corsa a tappe, con aggiornamenti in tempo reale.

**Stack:** Node.js ≥ 20 · Express 5 · SQLite · Socket.IO · frontend in JavaScript vanilla (moduli ES, nessuna build) · PWA installabile con tema chiaro/scuro.

## Avvio

```bash
cd backend
npm install
npm run start_dati   # crea il DB con dati di esempio e avvia il server
```

Poi apri http://localhost:3000. Altri script: `npm start`, `npm run dev` (riavvio automatico con `node --watch`), `npm run dati` (solo seed).

La porta si cambia con `PORT=4000 npm start` (vedi `backend/.env.example`).

## Struttura

- `backend/` — API REST (`routes/`), schema SQLite (`db/`), seed, cron di pulizia del cestino
- `frontend/` — interfaccia (`js/components/` per sezione, `css/` per componenti), service worker e manifest PWA

## Funzioni

Ricerca rapida con `Ctrl/⌘ + K`, tema chiaro/scuro, accenti e densità configurabili, esportazione CSV delle tabelle, stampa, cestino con ritenzione di 15 giorni.
