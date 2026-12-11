process.env.DB_PATH = ":memory:";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { creaApp } = require("../app");
const { run, get } = require("../db/database");
const { eliminaScaduti } = require("../db/cestino");

let server, io, base;
before(async () => {
  ({ server, io } = creaApp());
  await new Promise((ok) => server.listen(0, ok));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => io.close());

async function api(metodo, percorso, corpo) {
  const res = await fetch(base + percorso, {
    method: metodo,
    headers: corpo && { "Content-Type": "application/json" },
    body: corpo && JSON.stringify(corpo),
  });
  return { status: res.status, dati: await res.json() };
}
const crea = async (percorso, corpo) =>
  (await api("POST", percorso, corpo)).dati;

let squadra, corridore, tappa1, tappa2;

test("crea anagrafiche e applica i default", async () => {
  squadra = await crea("/squadre", { nome: "Alfa" });
  assert.equal(squadra.colore, "#e6197f");
  corridore = await crea("/corridori", {
    nome: "Mario",
    cognome: "Rossi",
    squadra_id: squadra.id,
  });
  tappa1 = await crea("/tappe", {
    numero_tappa: 1,
    nome: "A",
    partenza: "x",
    arrivo: "y",
  });
  tappa2 = await crea("/tappe", {
    numero_tappa: 2,
    nome: "B",
    partenza: "x",
    arrivo: "y",
    abbuoni_attivi: false,
  });
  assert.equal(tappa2.abbuoni_attivi, 0);
});

test("rifiuta dati non validi con messaggi leggibili", async () => {
  assert.equal((await api("POST", "/squadre", {})).status, 400);
  assert.equal(
    (await api("POST", "/squadre", { nome: "X", colore: 'red" onload="x' }))
      .status,
    400,
  );
  const doppione = await api("POST", "/squadre", { nome: "Alfa" });
  assert.equal(doppione.status, 400);
  assert.match(doppione.dati.errore, /Esiste già/);
  assert.equal((await api("PUT", "/squadre/999", { nome: "Z" })).status, 404);
  assert.equal((await api("POST", "/squadre")).status, 400);
});

test("classifica a tempo: abbuoni solo dove attivi", async () => {
  for (const t of [tappa1, tappa2])
    await api("POST", "/risultati", {
      tappa_id: t.id,
      corridore_id: corridore.id,
      posizione: 1,
      tempo: "01:00:00",
    });
  const { dati } = await api("GET", "/risultati/classifica-tempo");
  assert.equal(dati[0].tempo_totale, "01:59:50");
  assert.equal(dati[0].abbuono_secondi, 10);
});

test("un ritirato esce dalle classifiche e dalle tappe successive", async () => {
  await api("POST", `/corridori/${corridore.id}/ritira`, {
    motivo_ritiro: "infortunio",
    ritirato_tappa_numero: 1,
  });
  assert.equal(
    (await api("GET", "/risultati/classifica-tempo")).dati.length,
    0,
  );
  const dopo = await api("POST", "/gpm-risultati", {
    tappa_id: tappa2.id,
    corridore_id: corridore.id,
  });
  assert.equal(dopo.status, 409);
});

test("antidoping positivo squalifica in automatico", async () => {
  const c = await crea("/corridori", { nome: "Luca", cognome: "Bianchi" });
  await api("POST", "/controlli-antidoping", {
    corridore_id: c.id,
    tappa_id: tappa1.id,
    esito: "positivo",
  });
  assert.equal(
    (await api("GET", `/corridori/${c.id}`)).dati.motivo_ritiro,
    "doping",
  );
});

test("cestino: il ripristino conserva ritiro e abbuoni", async () => {
  const c = await crea("/corridori", { nome: "Ugo", cognome: "Verdi" });
  await api("POST", `/corridori/${c.id}/ritira`, {
    motivo_ritiro: "abbandono",
  });
  const t = await crea("/tappe", {
    numero_tappa: 3,
    nome: "C",
    partenza: "x",
    arrivo: "y",
    abbuoni_attivi: false,
  });
  for (const percorso of [`/corridori/${c.id}`, `/tappe/${t.id}`]) {
    assert.equal((await api("DELETE", percorso)).status, 200);
  }
  for (const voce of (await api("GET", "/cestino")).dati)
    assert.equal(
      (await api("POST", `/cestino/${voce.id}/ripristina`)).status,
      200,
    );
  assert.equal((await api("GET", `/corridori/${c.id}`)).dati.ritirato, 1);
  assert.equal((await api("GET", `/tappe/${t.id}`)).dati.abbuoni_attivi, 0);
});

test("le dipendenze bloccano l'eliminazione", async () => {
  const res = await api("DELETE", `/squadre/${squadra.id}`);
  assert.equal(res.status, 409);
  assert.equal((await api("GET", "/cestino")).dati.length, 0);
});

test("la pulizia elimina le voci in scadenza oggi", () => {
  run(
    "INSERT INTO cestino (entita, entita_id, dati, scade_il) VALUES ('sponsor', 1, '{}', ?)",
    new Date(Date.now() - 1000).toISOString(),
  );
  assert.equal(eliminaScaduti(), 1);
  assert.equal(get("SELECT COUNT(*) AS n FROM cestino").n, 0);
});

test("endpoint sconosciuto e JSON malformato", async () => {
  assert.equal((await api("GET", "/boh")).status, 404);
  const res = await fetch(base + "/squadre", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(res.status, 400);
});
