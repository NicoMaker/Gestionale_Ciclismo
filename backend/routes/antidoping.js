const { get, run } = require("../db/database");
const { ErroreHttp } = require("../lib/errori");
const creaCrud = require("./crud");

// Un esito "positivo" ritira automaticamente il corridore con motivo "doping"
function squalifica(io, { corridore_id, tappa_id }) {
  const numero = tappa_id
    ? (get("SELECT numero_tappa FROM tappe WHERE id = ?", tappa_id)
        ?.numero_tappa ?? null)
    : null;
  const nota = `Squalifica automatica: controllo antidoping positivo${numero ? ` (tappa ${numero})` : ""}`;
  run(
    `UPDATE corridori SET ritirato = 1, ritirato_tappa_numero = ?, motivo_ritiro = 'doping',
       note_ritiro = ?, ritirato_il = CURRENT_TIMESTAMP WHERE id = ?`,
    numero,
    nota,
    corridore_id,
  );
  io.emit("corridori:aggiornati", {
    tipo: "squalificato_doping",
    id: corridore_id,
  });
}

module.exports = (io) =>
  creaCrud(io, {
    tabella: "controlli_antidoping",
    colonne: ["corridore_id", "tappa_id", "data", "esito"],
    evento: "controlli-antidoping:aggiornati",
    ordine: "data DESC",
    prepara: (body) => {
      if (!body.corridore_id)
        throw new ErroreHttp(400, "Il corridore è obbligatorio");
      return { ...body, esito: body.esito || "in_attesa" };
    },
    dopo: {
      creato: (v) => v.esito === "positivo" && squalifica(io, v),
      // solo quando l'esito *diventa* positivo, per non annullare una
      // riammissione fatta a mano a ogni salvataggio successivo
      modificato: (v, prima) =>
        v.esito === "positivo" &&
        prima.esito !== "positivo" &&
        squalifica(io, v),
    },
  });
