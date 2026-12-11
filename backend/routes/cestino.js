const express = require("express");
const { all, get, run, transazione, colonneDi } = require("../db/database");
const { GIORNI_RITENZIONE } = require("../db/cestino");
const { ErroreHttp, nonTrovato } = require("../lib/errori");

const esiste = (sql, ...p) => !!get(sql, ...p);

// Per ogni entità: etichetta, descrizione e motivo che impedisce il ripristino
const ENTITA = {
  squadre: {
    etichetta: "Squadra",
    descrivi: (d) => d.nome,
    blocco: (d) => {
      if (
        esiste("SELECT 1 FROM squadre WHERE nome = ? AND id != ?", d.nome, d.id)
      )
        return `Esiste già un'altra squadra chiamata "${d.nome}".`;
      if (
        d.nazione_id &&
        !esiste("SELECT 1 FROM nazioni WHERE id = ?", d.nazione_id)
      )
        return "La nazione originaria di questa squadra non esiste più: modifica prima i dati o ricrea la nazione.";
    },
  },
  corridori: {
    etichetta: "Corridore",
    descrivi: (d) => `${d.nome} ${d.cognome}`,
    blocco: (d) => {
      if (
        d.squadra_id &&
        !esiste("SELECT 1 FROM squadre WHERE id = ?", d.squadra_id)
      )
        return "La squadra originaria di questo corridore non esiste più.";
      if (
        d.nazione_id &&
        !esiste("SELECT 1 FROM nazioni WHERE id = ?", d.nazione_id)
      )
        return "La nazione originaria di questo corridore non esiste più.";
      if (
        d.numero_pettorale &&
        esiste(
          "SELECT 1 FROM corridori WHERE numero_pettorale = ? AND id != ?",
          d.numero_pettorale,
          d.id,
        )
      )
        return `Il pettorale n. ${d.numero_pettorale} è già assegnato a un altro corridore.`;
    },
  },
  tappe: {
    etichetta: "Tappa",
    descrivi: (d) => `Tappa ${d.numero_tappa} — ${d.nome}`,
    blocco: (d) => {
      if (
        esiste(
          "SELECT 1 FROM tappe WHERE numero_tappa = ? AND id != ?",
          d.numero_tappa,
          d.id,
        )
      )
        return `Esiste già un'altra tappa con il numero ${d.numero_tappa}.`;
    },
  },
  nazioni: {
    etichetta: "Nazione",
    descrivi: (d) => `${d.nome} (${d.codice_iso2})`,
    blocco: (d) => {
      if (
        esiste(
          "SELECT 1 FROM nazioni WHERE (nome = ? OR codice_iso2 = ?) AND id != ?",
          d.nome,
          d.codice_iso2,
          d.id,
        )
      )
        return `Esiste già una nazione con lo stesso nome o codice ISO2 (${d.codice_iso2}).`;
    },
  },
  sponsor: {
    etichetta: "Sponsor",
    descrivi: (d) => d.nome,
    blocco: () => null,
  },
};

// Reinserisce la riga con tutte le colonne salvate, id originale compreso
function reinserisci(tabella, dati) {
  const colonne = colonneDi(tabella).filter((c) => dati[c] !== undefined);
  run(
    `INSERT INTO ${tabella} (${colonne.join(", ")}) VALUES (${colonne.map(() => "?").join(", ")})`,
    ...colonne.map((c) => dati[c]),
  );
}

module.exports = (io) => {
  const router = express.Router();

  router.get("/", (req, res) => {
    res.json(
      all("SELECT * FROM cestino ORDER BY eliminato_il DESC").map((r) => {
        const dati = JSON.parse(r.dati);
        const restanti = new Date(r.scade_il).getTime() - Date.now();
        return {
          id: r.id,
          entita: r.entita,
          etichetta: ENTITA[r.entita]?.etichetta ?? r.entita,
          entita_id: r.entita_id,
          descrizione: ENTITA[r.entita]?.descrivi(dati) ?? `#${dati.id}`,
          dati,
          eliminato_il: r.eliminato_il,
          scade_il: r.scade_il,
          giorni_rimanenti: Math.max(0, Math.ceil(restanti / 86_400_000)),
        };
      }),
    );
  });

  router.get("/config", (req, res) =>
    res.json({ giorni_ritenzione: GIORNI_RITENZIONE }),
  );

  router.post("/:id/ripristina", (req, res) => {
    const riga = get("SELECT * FROM cestino WHERE id = ?", req.params.id);
    if (!riga) throw nonTrovato("Elemento del cestino non trovato");
    const dati = JSON.parse(riga.dati);
    if (!ENTITA[riga.entita])
      throw new ErroreHttp(
        409,
        "Tipo di elemento del cestino non riconosciuto.",
      );
    const motivo = ENTITA[riga.entita].blocco(dati);
    if (motivo) throw new ErroreHttp(409, motivo);
    try {
      transazione(() => {
        reinserisci(riga.entita, dati);
        run("DELETE FROM cestino WHERE id = ?", riga.id);
      });
    } catch (errore) {
      throw new ErroreHttp(
        409,
        `Impossibile ripristinare: ${errore.message}. Probabilmente esiste già un elemento con lo stesso identificativo.`,
      );
    }
    io.emit(`${riga.entita}:aggiornate`, { tipo: "creata" });
    io.emit(`${riga.entita}:aggiornati`, { tipo: "creata" });
    io.emit("cestino:aggiornato", { tipo: "ripristinato" });
    res.json({ ok: true, entita: riga.entita, dati });
  });

  router.delete("/:id", (req, res) => {
    if (!run("DELETE FROM cestino WHERE id = ?", req.params.id).changes)
      throw nonTrovato("Elemento del cestino non trovato");
    io.emit("cestino:aggiornato", { tipo: "eliminato_definitivo" });
    res.json({ ok: true });
  });

  router.delete("/", (req, res) => {
    const { changes } = run("DELETE FROM cestino");
    io.emit("cestino:aggiornato", { tipo: "svuotato" });
    res.json({ ok: true, eliminati: changes });
  });

  return router;
};
