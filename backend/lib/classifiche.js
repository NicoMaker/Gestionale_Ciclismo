// Calcolo delle classifiche. I corridori ritirati non compaiono mai.
const { all, get } = require("../db/database");
const { tempoInSecondi, secondiInTempo } = require("./tempi");

const ETA_MAGLIA_BIANCA = 25;

const perCorridore = (sql) =>
  new Map(all(sql).map((r) => [r.corridore_id, r.secondi || 0]));

// Base per generale, giovani e squadre: tempi di tappa + penalità − abbuoni
function tempiCorridori() {
  const righe = all(`
    SELECT c.id, c.nome, c.cognome, c.numero_pettorale, c.data_nascita,
           s.id AS squadra_id, s.nome AS squadra_nome, s.colore AS squadra_colore,
           n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice,
           r.tempo
    FROM corridori c
    LEFT JOIN squadre s ON c.squadra_id = s.id
    LEFT JOIN nazioni n ON c.nazione_id = n.id
    LEFT JOIN risultati r ON r.corridore_id = c.id
    WHERE COALESCE(c.ritirato, 0) = 0`);
  const penalita = perCorridore(
    "SELECT corridore_id, SUM(secondi) AS secondi FROM penalita GROUP BY corridore_id",
  );
  const abbuoni = perCorridore(`
    SELECT r.corridore_id, SUM(a.secondi) AS secondi
    FROM risultati r
    JOIN tappe t ON t.id = r.tappa_id
    JOIN abbuoni_classifica a ON a.posizione = r.posizione
    WHERE t.abbuoni_attivi = 1
    GROUP BY r.corridore_id`);

  const voci = new Map();
  for (const { tempo, ...c } of righe) {
    if (!voci.has(c.id))
      voci.set(c.id, { ...c, tappe_disputate: 0, secondi_totali: 0 });
    if (tempo) {
      const voce = voci.get(c.id);
      voce.tappe_disputate += 1;
      voce.secondi_totali += tempoInSecondi(tempo);
    }
  }
  return [...voci.values()].map((v) => ({
    ...v,
    abbuono_secondi: abbuoni.get(v.id) || 0,
    secondi_totali:
      v.secondi_totali + (penalita.get(v.id) || 0) - (abbuoni.get(v.id) || 0),
  }));
}

function conDistacco(elenco) {
  const ordinato = [...elenco].sort(
    (a, b) => a.secondi_totali - b.secondi_totali,
  );
  const leader = ordinato[0]?.secondi_totali ?? 0;
  return ordinato.map((v) => ({
    ...v,
    tempo_totale: secondiInTempo(v.secondi_totali),
    distacco:
      v.secondi_totali === leader
        ? "00:00:00"
        : "+" + secondiInTempo(v.secondi_totali - leader),
  }));
}

const annoCorsa = () =>
  get(
    "SELECT MAX(CAST(strftime('%Y', data) AS INTEGER)) AS anno FROM tappe WHERE data IS NOT NULL",
  ).anno || new Date().getFullYear();

const annoNascita = (c) => new Date(c.data_nascita).getFullYear();
const haCorso = (c) => c.tappe_disputate > 0;
const tempo = (tempi = tempiCorridori()) => conDistacco(tempi.filter(haCorso));

function giovani(tempi = tempiCorridori()) {
  const anno = annoCorsa();
  return conDistacco(
    tempi
      .filter(
        (c) =>
          haCorso(c) &&
          c.data_nascita &&
          annoNascita(c) >= anno - ETA_MAGLIA_BIANCA,
      )
      .map((c) => ({ ...c, eta: anno - annoNascita(c) })),
  );
}

// Punti d'arrivo + traguardi volanti − penalità in punti
const punti = () =>
  all(`
    SELECT c.id, c.nome, c.cognome, c.numero_pettorale, c.squadra_id, s.nome AS squadra_nome,
           s.colore AS squadra_colore, n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice,
           COALESCE((SELECT SUM(r.punti) FROM risultati r WHERE r.corridore_id = c.id), 0)
             + COALESCE((SELECT SUM(t.punti) FROM traguardi_volanti t WHERE t.corridore_id = c.id), 0)
             - COALESCE((SELECT SUM(p.punti) FROM penalita p WHERE p.corridore_id = c.id), 0)
             AS punti_totali,
           (SELECT COUNT(*) FROM risultati r WHERE r.corridore_id = c.id) AS tappe_disputate
    FROM corridori c
    LEFT JOIN squadre s ON c.squadra_id = s.id
    LEFT JOIN nazioni n ON c.nazione_id = n.id
    WHERE COALESCE(c.ritirato, 0) = 0
    ORDER BY punti_totali DESC`).filter(haCorso);

const montagna = () =>
  all(`
    SELECT c.id, c.nome, c.cognome, c.numero_pettorale, c.squadra_id,
           s.nome AS squadra_nome, s.colore AS squadra_colore,
           n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice,
           SUM(g.punti) AS punti_totali, COUNT(g.id) AS gpm_disputati
    FROM gpm_risultati g
    JOIN corridori c ON g.corridore_id = c.id
    LEFT JOIN squadre s ON c.squadra_id = s.id
    LEFT JOIN nazioni n ON c.nazione_id = n.id
    WHERE COALESCE(c.ritirato, 0) = 0
    GROUP BY c.id
    ORDER BY punti_totali DESC`);

// Somma dei tempi di tutti i corridori di ogni squadra
function squadre() {
  const info = new Map(
    all(`SELECT s.id, s.nome, s.colore, n.nome AS nazione_nome, n.codice_iso2 AS nazione_codice
         FROM squadre s LEFT JOIN nazioni n ON s.nazione_id = n.id`).map(
      (s) => [s.id, s],
    ),
  );
  const totali = new Map();
  for (const c of tempiCorridori()) {
    if (!c.squadra_id || !haCorso(c)) continue;
    const voce = totali.get(c.squadra_id) ?? {
      corridori_contati: 0,
      secondi_totali: 0,
    };
    voce.corridori_contati += 1;
    voce.secondi_totali += c.secondi_totali;
    totali.set(c.squadra_id, voce);
  }
  return conDistacco(
    [...totali].map(([id, voce]) => {
      const s = info.get(id) ?? {};
      return {
        squadra_id: id,
        squadra_nome: s.nome ?? "—",
        squadra_colore: s.colore ?? "#e6197f",
        nazione_nome: s.nazione_nome ?? null,
        nazione_codice: s.nazione_codice ?? null,
        ...voce,
      };
    }),
  );
}

// Dettaglio: arrivi tappa per tappa e posizione in ogni classifica
function corridore(id) {
  const anagrafica = get("SELECT ritirato FROM corridori WHERE id = ?", id);
  if (!anagrafica) return null;
  const posizione = (elenco) => {
    const i = elenco.findIndex((r) => r.id === id);
    return i === -1 ? null : { posizione: i + 1, totale: elenco.length };
  };
  const tempi = tempiCorridori();
  return {
    risultati: all(
      `SELECT r.tappa_id, r.posizione, r.tempo, r.distacco, r.punti,
              t.numero_tappa, t.nome AS tappa_nome, t.tipo AS tappa_tipo,
              t.data AS tappa_data, t.partenza, t.arrivo
       FROM risultati r JOIN tappe t ON t.id = r.tappa_id
       WHERE r.corridore_id = ?
       ORDER BY t.numero_tappa ASC`,
      id,
    ),
    ritirato: !!anagrafica.ritirato,
    classifiche: {
      generale: posizione(tempo(tempi)),
      punti: posizione(punti()),
      giovani: posizione(giovani(tempi)),
      montagna: posizione(montagna()),
    },
  };
}

module.exports = { tempo, giovani, punti, montagna, squadre, corridore };
