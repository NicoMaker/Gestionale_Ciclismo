// Conversioni tra "HH:MM:SS" (anche oltre le 24 ore) e secondi
function tempoInSecondi(tempo) {
  if (!tempo) return 0;
  const parti = String(tempo)
    .trim()
    .replace(/^\+/, "")
    .split(":")
    .map((p) => parseInt(p, 10));
  if (parti.some(Number.isNaN)) return 0;
  while (parti.length < 3) parti.unshift(0);
  const [h, m, s] = parti.slice(-3);
  return h * 3600 + m * 60 + s;
}

function secondiInTempo(totale) {
  const s = Math.max(0, Math.round(totale));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

module.exports = { tempoInSecondi, secondiInTempo };
