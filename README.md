# Gestionale Ciclismo

Gestionale per tappe, corridori, squadre, risultati e classifiche di una corsa a tappe, con aggiornamenti in tempo reale.

**Stack:** Node.js ≥ 24 · Express 5 · SQLite integrato (`node:sqlite`) · Socket.IO · frontend in JavaScript vanilla (moduli ES, nessuna build) · PWA installabile con tema chiaro/scuro.

## Avvio

```bash
cd backend
npm install
npm run start_dati   # crea il DB con dati di esempio e avvia il server
```

Poi apri http://localhost:3000. Altri script: `npm start`, `npm run dev` (riavvio automatico con `node --watch`), `npm run dati` (solo seed), `npm test`.

La porta si cambia con `PORT=4000 npm start` (vedi `backend/.env.example`).

## Struttura

- `backend/app.js` — applicazione Express e Socket.IO; `server.js` la avvia
- `backend/routes/` — API REST (`crud.js` è il router condiviso)
- `backend/lib/` — classifiche, regole sui ritiri, gestione errori
- `backend/db/` — schema SQL, accesso al database, cestino
- `backend/test/` — test dell'API (`node --test`)
- `frontend/` — interfaccia (`js/components/` per sezione, `js/core/maglie.js` per le maglie SVG, `css/`), service worker e manifest PWA

## Funzioni

Ricerca rapida con `Ctrl/⌘ + K`, tema chiaro/scuro, accenti e densità configurabili, esportazione CSV delle tabelle, stampa, cestino con ritenzione di 15 giorni.

Maglie in SVG per ogni squadra (colore sociale e motivo) e per i leader: rosa, ciclamino, azzurra, bianca e miglior squadra.

## Aggiornare dalla versione 1

Il database `backend/db/gestionale.db` resta compatibile. Serve Node 24: dopo l'aggiornamento esegui `npm install` in `backend/`.

L'API non ha autenticazione: usala in una rete fidata. CORS è chiuso; per un frontend su un'altra origine imposta `CORS_ORIGIN`.
