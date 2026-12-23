/* timer.js — il TIMER dei cicli.
   Lo stato sta nel cassetto «timer» (sincronizzato: lo vedi uguale su Mac, iPad e iPhone):
     { fase: "studio"|"pausa"|null, s: { k (ciclo in corso o appena finito, da 1), tot (quanti cicli), min, pausa, lunga (minuti), ogni (la pausa è lunga ogni quanti cicli) },
       esame, obiettivo, prossimo (obiettivo del ciclo dopo), durata (secondi della fase), fine (ISO, se va), resta (secondi, se è fermo),
       va, inizioStudio (ISO), daCompilare: [{ inizio, min, esame, obiettivo, blocco }] }   — fase null = nessun ciclo in corso.
   Una SERIE = «tot» cicli uguali con la pausa in mezzo; dopo l'ultimo ciclo il timer si ferma (niente pausa).
   I passaggi di fase sono calcolati dall'ora di fine (non da «adesso»): due dispositivi aperti arrivano allo stesso stato.
   Suoni: sintetizzati qui (Web Audio) e suonati con un elemento <audio>, così sull'iPhone fermano la musica (Spotify ecc.). */

export const LIMITI = { tot: [1, 12], min: [1, 180], pausa: [1, 60], lunga: [1, 120], ogni: [1, 12] };
export const limita = (k, v) => Math.max(LIMITI[k][0], Math.min(LIMITI[k][1], Math.round(+v || 0)));
export const BASE = { studio: 25, pausa: 5, lunga: 15, ogni: 4, autoPausa: true, autoStudio: false, musica: true, schermo: true, suono: "Campanella", comandoMac: false };
export const SUONI = ["Campanella", "Gong", "Legnetti", "Arpa", "Nessuno"];

export const imp = prof => ({ ...BASE, ...(prof?.pomodoro || {}) });
export const fermo = () => ({ fase: null, daCompilare: [] });
/** legge uno stato salvato, anche dalle versioni di prima (giornate a scaletta, pausa lunga, pranzo): diventa una serie di un ciclo */
export function sistema(t0) {
  if (!t0) return fermo();
  const { g, nomeP, ...t } = t0;
  if (!t.fase) return t;
  return { ...t, fase: t.fase === "studio" ? "studio" : "pausa", s: { lunga: BASE.lunga, ogni: BASE.ogni, ...(t.s || { k: 1, tot: 1, min: Math.max(1, Math.round(t.durata / 60)), pausa: 5 }) } };
}
/** la pausa dopo il ciclo k: lunga ogni «ogni» cicli */
export const eLunga = (s, k) => k % s.ogni === 0;
export const pausaDopo = (s, k) => eLunga(s, k) ? s.lunga : s.pausa;
/** i cicli dopo i quali c'è davvero una pausa lunga (dopo l'ultimo non c'è pausa) */
export const lunghe = s => Array.from({ length: s.tot - 1 }, (_, i) => i + 1).filter(k => eLunga(s, k));
/** minuti di una serie dal ciclo «da» alla fine, pause comprese */
export function minutiSerie(s, da = 1) {
  let m = 0;
  for (let k = da; k <= s.tot; k++) m += s.min + (k < s.tot ? pausaDopo(s, k) : 0);
  return m;
}
/** a che ora finisce la serie in corso (millisecondi) */
export function fineSerie(t, ora = Date.now()) {
  const { k, tot } = t.s, dopo = k >= tot ? 0 : (t.fase === "studio" ? pausaDopo(t.s, k) : 0) + minutiSerie(t.s, k + 1);
  return ora + resta(t, ora) * 1000 + dopo * 60000;
}

/** secondi che mancano alla fine della fase */
export function resta(t, ora = Date.now()) {
  if (!t?.fase) return 0;
  if (!t.va) return Math.max(0, Math.round(t.resta ?? t.durata));
  return Math.max(0, Math.ceil((new Date(t.fine).getTime() - ora) / 1000));
}

/** fa avanzare lo stato fino ad «ora» (I = impostazioni).
    Ritorna { t, eventi } — eventi: [{ tipo: "studioFinito"|"pausaFinita"|"serieFinita", pomodoro? }] */
export function avanza(t0, I, ora = Date.now()) {
  let t = { ...t0, daCompilare: [...(t0.daCompilare || [])] };
  const eventi = [];
  let giri = 0;
  const ferma = () => { t = { ...fermo(), daCompilare: t.daCompilare, esame: t.esame, prossimo: t.prossimo || "" }; eventi.push({ tipo: "serieFinita" }); };
  while (t.fase && t.va && new Date(t.fine).getTime() <= ora && giri++ < 30) {
    const finita = new Date(t.fine).getTime(), s = t.s;
    if (t.fase === "studio") {
      const p = { inizio: t.inizioStudio || new Date(finita - t.durata * 1000).toISOString(), min: Math.round(t.durata / 60), esame: t.esame, obiettivo: t.obiettivo || "",
        blocco: s.tot > 1 ? `Ciclo ${s.k}` : "Ciclo" };
      if (!t.daCompilare.some(x => x.inizio === p.inizio)) t.daCompilare.push(p);
      eventi.push({ tipo: "studioFinito", pomodoro: p });
      if (s.k >= s.tot) { ferma(); break; }
      const dur = pausaDopo(s, s.k) * 60;
      t = { ...t, fase: "pausa", durata: dur, va: !!I.autoPausa, fine: I.autoPausa ? new Date(finita + dur * 1000).toISOString() : null, resta: dur };
    } else {
      eventi.push({ tipo: "pausaFinita" });
      if (s.k >= s.tot) { ferma(); break; }
      // se la pausa è finita mentre non c'eri da un pezzo, il ciclo dopo aspetta te
      const parte = !!I.autoStudio && ora - finita < 60000, dur = s.min * 60;
      // l'obiettivo del ciclo dopo è quello scritto nel feedback («prossimo»): mai quello vecchio
      t = { ...t, fase: "studio", s: { ...s, k: s.k + 1 }, obiettivo: (t.prossimo || "").trim(), prossimo: "", durata: dur, va: parte,
        fine: parte ? new Date(finita + dur * 1000).toISOString() : null, resta: dur, inizioStudio: parte ? new Date(finita).toISOString() : null };
    }
  }
  return { t, eventi };
}

/** comandi: ritornano il nuovo stato. s = { tot, min, pausa, lunga, ogni } */
export function inizia(t, esame, obiettivo, s) {
  const ora = Date.now(), dur = s.min * 60;
  return { ...fermo(), daCompilare: t?.daCompilare || [], fase: "studio", s: { ...s, k: 1 }, esame, obiettivo, prossimo: "",
    durata: dur, va: true, fine: new Date(ora + dur * 1000).toISOString(), resta: dur, inizioStudio: new Date(ora).toISOString() };
}
/** un ciclo in più o in meno mentre la serie va (mai meno di quelli già partiti) */
export const cambiaTot = (t, d) => ({ ...t, s: { ...t.s, tot: Math.max(minTot(t), Math.min(LIMITI.tot[1], t.s.tot + d)) } });
export const minTot = t => Math.max(1, t.fase === "pausa" && t.s.tot > t.s.k ? t.s.k + 1 : t.s.k);
export function pausaRiprendi(t) {
  const ora = Date.now();
  if (t.va) return { ...t, va: false, resta: resta(t, ora), fine: null };
  const r = t.resta ?? t.durata;
  return { ...t, va: true, fine: new Date(ora + r * 1000).toISOString(), inizioStudio: t.fase === "studio" ? (t.inizioStudio || new Date(ora).toISOString()) : t.inizioStudio };
}
/** +5′ alla fase in corso */
export function piu5(t) {
  if (!t?.fase) return t;
  if (t.va) return { ...t, durata: t.durata + 300, fine: new Date(new Date(t.fine).getTime() + 300000).toISOString() };
  return { ...t, durata: t.durata + 300, resta: (t.resta ?? t.durata) + 300 };
}
/** ■ durante lo studio: il ciclo finisce adesso (conta il tempo fatto) → la pausa */
export function terminaStudio(t, I) {
  const ora = Date.now(), fatti = Math.max(1, Math.round((t.durata - resta(t, ora)) / 60));
  return avanza({ ...t, va: true, durata: fatti * 60, fine: new Date(ora).toISOString(), inizioStudio: t.inizioStudio || new Date(ora - fatti * 60000).toISOString() }, I, ora);
}
/** ⏭ durante la pausa: parte subito lo studio */
export function saltaPausa(t, I) {
  const ora = Date.now();
  const { t: n } = avanza({ ...t, va: true, fine: new Date(ora).toISOString() }, { ...I, autoStudio: true }, ora);
  if (n.fase !== "studio") return n;
  return { ...n, va: true, fine: new Date(ora + n.durata * 1000).toISOString(), inizioStudio: new Date(ora).toISOString() };
}
/** esci: la serie finisce qui, restano i cicli da compilare */
export const finisci = t => ({ ...fermo(), daCompilare: t.daCompilare || [], esame: t.esame, prossimo: t.prossimo || "" });

// =====================================================================
// SUONI
// =====================================================================
const RATE = 44100;
/** note di ogni suono: [frequenza, inizio (s), durata (s), volume, armoniche] */
const NOTE = {
  Campanella: [[1318, 0, 1.1, .5, [1, .3, .12]], [1318, .38, 1.1, .5, [1, .3, .12]], [1568, .76, 1.6, .5, [1, .3, .12]]],
  Gong: [[196, 0, 3.2, .7, [1, .6, .35, .2]], [293, 0, 2.6, .25, [1]]],
  Legnetti: [[880, 0, .12, .7, [1, .5]], [988, .18, .12, .7, [1, .5]], [880, .36, .12, .7, [1, .5]], [1175, .54, .16, .7, [1, .5]]],
  Arpa: [[523, 0, 1.2, .4, [1, .4, .1]], [659, .14, 1.2, .4, [1, .4, .1]], [784, .28, 1.2, .4, [1, .4, .1]], [1047, .42, 1.6, .4, [1, .4, .1]]],
  Nessuno: [[440, 0, .05, 0, [1]]],
};
const cache = {};
/** sintetizza il suono in un file WAV (in memoria) */
function wav(nome) {
  if (cache[nome]) return cache[nome];
  const note = NOTE[nome] || NOTE.Campanella;
  const durata = Math.max(...note.map(n => n[1] + n[2])) + .1, N = Math.ceil(durata * RATE), s = new Float32Array(N);
  for (const [f, t0, d, v, arm] of note) {
    const a = Math.floor(t0 * RATE), b = Math.min(N, a + Math.floor(d * RATE));
    for (let i = a; i < b; i++) {
      const t = (i - a) / RATE, inv = Math.min(1, t / .006) * Math.exp(-t * (nome === "Legnetti" ? 30 : 3.2 / d));
      let x = 0; arm.forEach((h, k) => { x += h * Math.sin(2 * Math.PI * f * (k + 1) * t); });
      s[i] += x * v * .35 * inv;
    }
  }
  const buf = new ArrayBuffer(44 + N * 2), dv = new DataView(buf);
  const str = (o, t) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); dv.setUint32(4, 36 + N * 2, true); str(8, "WAVE"); str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, RATE, true); dv.setUint32(28, RATE * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, "data"); dv.setUint32(40, N * 2, true);
  for (let i = 0; i < N; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s[i])) * 32767, true);
  return (cache[nome] = URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
}
const audio = typeof Audio !== "undefined" ? new Audio() : null;
let sbloccato = false;
/** da chiamare durante un tocco (Inizia, ▶): sull'iPhone l'audio parte solo se «sbloccato» da un gesto */
export function sblocca() {
  if (!audio || sbloccato) return;
  audio.src = wav("Nessuno"); audio.muted = true;
  audio.play().then(() => { audio.pause(); audio.muted = false; sbloccato = true; }).catch(() => { audio.muted = false; });
}
const suMac = () => /Macintosh/.test(navigator.userAgent) && !("ontouchend" in document);
/** suona il segnale. Con «ferma la musica»: sull'iPhone la sessione audio «playback» interrompe le altre app;
    sul Mac (se attivo) lancia il comando rapido «Pausa musica» dell'app Comandi. */
export function segnale(I) {
  try { if (navigator.audioSession) navigator.audioSession.type = I.musica ? "playback" : "ambient"; } catch { /* vecchi Safari */ }
  if (audio) { audio.src = wav(I.suono); audio.currentTime = 0; audio.play().catch(() => { }); }
  if (I.musica && I.comandoMac && suMac()) {
    const a = document.createElement("a"); a.href = "shortcuts://run-shortcut?name=" + encodeURIComponent("Pausa musica"); a.click();
  }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
export const prova = nome => { if (audio) { audio.src = wav(nome); audio.currentTime = 0; audio.play().catch(() => { }); } };
export const mac = suMac;

// =====================================================================
// SCHERMO ACCESO (Wake Lock)
// =====================================================================
let blocco = null;
export async function schermo(acceso) {
  try {
    if (acceso && !blocco && "wakeLock" in navigator && document.visibilityState === "visible") {
      blocco = await navigator.wakeLock.request("screen");
      blocco.addEventListener("release", () => { blocco = null; });
    } else if (!acceso && blocco) { await blocco.release(); blocco = null; }
  } catch { blocco = null; }
}
