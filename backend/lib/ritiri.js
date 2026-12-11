const { get } = require("../db/database");
const { ErroreHttp } = require("./errori");

// Un corridore ritirato/squalificato non può avere righe (risultati, traguardi
// volanti, GPM) per le tappe successive a quella del ritiro. La tappa del
// ritiro resta ammessa (abbandono in corsa), così come le precedenti. Se il
// ritiro non indica la tappa, è escluso da tutte.
function verificaAmmesso({ corridore_id, tappa_id }) {
  if (!corridore_id || !tappa_id) return;
  const riga = get(
    `SELECT c.ritirato, c.ritirato_tappa_numero AS limite, t.numero_tappa
     FROM corridori c, tappe t WHERE c.id = ? AND t.id = ?`,
    corridore_id,
    tappa_id,
  );
  if (!riga?.ritirato) return;
  if (riga.limite != null && riga.numero_tappa <= riga.limite) return;
  throw new ErroreHttp(
    409,
    "Il corridore è ritirato/squalificato e non può avere risultati da quella tappa in poi",
  );
}

module.exports = { verificaAmmesso };
