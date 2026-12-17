/* ia.js — l'INTELLIGENZA ARTIFICIALE vista dall'app.
   chiama("dividi" | "mentore", dati) → la funzione autoregolazione-ia su Supabase (con l'account dell'utente).
   Se l'IA non c'è (modalità prova, niente rete, chiave non ancora messa, tetto del mese raggiunto) ci sono le
   RISERVE locali: dividiLocale() capisce le frasi semplici («3 schede in 20 minuti»), mentoreLocale() parla solo dai numeri.
   La regola d'oro vale anche qui: nessun numero inventato. */
import { sb, PROVA } from "./dati.js?v=20261217141339";

const MOTIVI = {
  "manca-chiave": "L'IA non è ancora collegata",
  tetto: "Hai raggiunto il tetto di spesa del mese",
  credito: "Il credito di Claude è finito",
  "chiave-non-valida": "La chiave di Claude non è valida",
  rete: "Senza rete",
  prova: "Modalità prova",
};
export const motivo = k => MOTIVI[k] || "L'IA non ha risposto";

/** { ok: true, ...risposta } oppure { ok: false, errore } */
export async function chiama(azione, dati) {
  if (PROVA) return { ok: false, errore: "prova" };
  if (!navigator.onLine) return { ok: false, errore: "rete" };
  try {
    const { data, error } = await sb.functions.invoke("autoregolazione-ia", { body: { azione, ...dati } });
    if (error) {
      let corpo = null;
      try { corpo = await error.context?.json(); } catch { /* niente corpo */ }
      return { ok: false, errore: corpo?.errore || (error.context?.status === 404 ? "manca-chiave" : "ia") };
    }
    return { ok: true, ...data };
  } catch { return { ok: false, errore: "ia" }; }
}

// =====================================================================
// RISERVA: dividere il racconto senza IA
// =====================================================================
const NUMERI = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12,
  quindici: 15, venti: 20, venticinque: 25, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, "mezz'ora": 30, mezzora: 30 };
const num = s => { s = (s || "").toLowerCase().replace(",", "."); return isFinite(+s) && s !== "" ? +s : NUMERI[s] ?? null; };
const SING = { schede: "scheda", capitoli: "capitolo", esercizi: "esercizio", pagine: "pagina", paragrafi: "paragrafo", domande: "domanda", mappe: "mappa",
  slide: "slide", dimostrazioni: "dimostrazione", problemi: "problema", formule: "formula", lezioni: "lezione", sezioni: "sezione", video: "video", temi: "tema" };
const maiusc = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const N = "(\\d+(?:[.,]\\d+)?|un|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|quindici|venti|venticinque|trenta|quaranta|cinquanta|sessanta)";
/** «Mappa 6: 3 capitoli in 20′, 2 schede in 20′» → righe. Solo quello che riconosce con sicurezza. */
export function dividiLocale(testo, argomenti = []) {
  const righe = [];
  let arg = "";
  const trovaArg = s => {
    const m = s.match(/\b(mappa|mt|capitolo|cap\.?)\s*(\d+|uno|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)\b/i);
    if (!m) return null;
    const n = isFinite(+m[2]) ? +m[2] : NUMERI[m[2].toLowerCase()];
    const nome = /^mt/i.test(m[1]) ? `MT${String(n).padStart(2, "0")}` : `${maiusc(m[1].toLowerCase().replace(/\.$/, ""))} ${n}`;
    return argomenti.find(a => a.toLowerCase() === nome.toLowerCase()) || nome;
  };
  for (const pezzo of (testo || "").split(/[;\n]|,(?!\d)|\.(?!\d)|\be poi\b/i)) {
    const s = pezzo.trim(); if (!s) continue;
    const a = trovaArg(s); if (a) arg = a;
    const re = new RegExp(`${N}\\s+([a-zàèéìòù]+)(?:[^\\d]{0,30}?\\bin\\s+${N}\\s*(?:minuti|min|m|′|'))?`, "gi");
    let m;
    while ((m = re.exec(s))) {
      const unitaP = m[2].toLowerCase();
      if (/^(minut|min$|ore$|ora$|volt)/.test(unitaP)) continue;
      const q = num(m[1]); if (q == null) continue;
      if (a && new RegExp(`(mappa|mt|capitolo|cap\\.?)\\s*${m[1]}\\b`, "i").test(s.slice(Math.max(0, m.index - 8), m.index + m[1].length))) continue;
      righe.push({ arg, cosa: unitaP, q, unita: SING[unitaP] || unitaP.replace(/i$/, "o").replace(/e$/, "a"), min: m[3] ? num(m[3]) : null });
    }
  }
  return { righe, funz: "", migl: "", come: "" };
}

// =====================================================================
// RISERVA: il mentore che parla solo dai numeri
// =====================================================================
/** d = { oggi: [{qualita, righe…}], ritmoOggi: [{unita, valore, solito, verso}], come } */
export function mentoreLocale(d) {
  const p = [];
  if (!d.n) return "Oggi non c'è ancora nessun pomodoro: quando ne avrai fatti un paio ti dico com'è andata.";
  p.push(`Oggi ${d.n} ${d.n === 1 ? "pomodoro" : "pomodori"}, ${d.ore} di studio${d.q ? `, qualità media ${d.q}` : ""}.`);
  const veloce = d.ritmo.filter(r => r.verso === "su"), lento = d.ritmo.filter(r => r.verso === "giu");
  if (veloce.length) p.push(`Più veloce del solito: ${veloce.map(r => `${r.nome} in ${r.valore} (di solito ${r.solito})`).join(", ")}.`);
  if (lento.length) p.push(`Più lento del solito: ${lento.map(r => `${r.nome} in ${r.valore} (di solito ${r.solito})`).join(", ")}.`);
  if (d.come) p.push(`Per domani ti eri detto: «${d.come}».`);
  return p.join(" ");
}
