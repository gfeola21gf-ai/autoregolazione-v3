/* timer.js — il TIMER POMODORO.
   Lo stato sta nel cassetto «timer» (sincronizzato: lo vedi uguale su Mac, iPad e iPhone):
     { fase: "studio"|"pausa"|"lunga", n (pomodoro del giro, da 1), esame, obiettivo,
       durata (secondi della fase), fine (ISO, se va), resta (secondi, se è fermo), va, inizioStudio (ISO),
       daCompilare: [{ inizio, min, esame, obiettivo }] }   — fase null = nessun pomodoro in corso.
   I passaggi di fase sono calcolati dall'ora di fine (non da «adesso»): due dispositivi aperti arrivano allo stesso stato.
   Suoni: sintetizzati qui (Web Audio) e suonati con un elemento <audio>, così sull'iPhone fermano la musica (Spotify ecc.). */

/** intervalli predefiniti di partenza (pomodoro LIBERO): l'utente li cambia, ne aggiunge e ne toglie (profilo.pomodoro.intervalli) */
export const INTERVALLI = [
  { nome: "Classico", studio: 25, pausa: 5, lunga: 15, ogni: 4 },
  { nome: "Lungo", studio: 45, pausa: 15, lunga: 30, ogni: 3 },
];
export const LIMITI = { studio: [1, 180], pausa: [1, 60], lunga: [1, 90], ogni: [2, 10] };
export const limita = (k, v) => Math.max(LIMITI[k][0], Math.min(LIMITI[k][1], Math.round(+v || 0)));
export const BASE = { intervalli: INTERVALLI, studio: 25, pausa: 5, lunga: 15, ogni: 4, autoPausa: true, autoStudio: false, musica: true, schermo: true, suono: "Campanella", comandoMac: false };
export const SUONI = ["Campanella", "Gong", "Legnetti", "Arpa", "Nessuno"];

export const imp = prof => ({ ...BASE, ...(prof?.pomodoro || {}) });
export const fermo = () => ({ fase: null, n: 1, daCompilare: [] });

// =====================================================================
// LE GIORNATE (scalette): blocchi in fila, ognuno con la sua durata e la sua pausa
//   giornata { id, nome, minimo, blocchi: [{ tipo: "ripasso"|"ciclo"|"pranzo", nome?, min, pausa, n, fino ("14:00", solo pranzo) }] }
//   nel timer: g = { id, giorno "AAAA-MM-GG", i } — i = il passo in corso (studio/pranzo), quello appena fatto (pausa)
//   o, a timer fermo, il prossimo da fare.
// =====================================================================
export const GIORNATE = [
  { id: "studio", nome: "Giorno di studio", minimo: 4, blocchi: [
    { tipo: "ripasso", min: 25, pausa: 5, n: 1 }, { tipo: "ciclo", min: 45, pausa: 15, n: 3 },
    { tipo: "pranzo", fino: "14:00" }, { tipo: "ciclo", min: 45, pausa: 15, n: 3 }] },
  { id: "lunedi", nome: "Lunedì col compagno", minimo: 4, blocchi: [
    { tipo: "ripasso", min: 25, pausa: 5, n: 1 }, { tipo: "ciclo", min: 45, pausa: 15, n: 3 },
    { tipo: "pranzo", fino: "14:00" }, { tipo: "ciclo", nome: "Col compagno", min: 45, pausa: 15, n: 2 }] },
  { id: "corto", nome: "Giorno corto", minimo: 2, blocchi: [
    { tipo: "ripasso", min: 25, pausa: 5, n: 1 }, { tipo: "ciclo", min: 45, pausa: 15, n: 2 }] },
];
export const NOMI_B = { ripasso: "Ripasso", ciclo: "Ciclo", pranzo: "Pranzo" };
/** i passi di una giornata, uno per ogni ciclo: [{ tipo, nome, etichetta, k (numero del ciclo), min, pausa, fino }] */
export function passi(G) {
  const out = []; let k = 0;
  for (const b of G?.blocchi || []) {
    if (b.tipo === "pranzo") { out.push({ tipo: "pranzo", nome: b.nome || "Pranzo", fino: b.fino || "14:00", min: 0, pausa: 0 }); continue; }
    for (let j = 0; j < Math.max(1, b.n || 1); j++) {
      const ciclo = b.tipo === "ciclo"; if (ciclo) k++;
      out.push({ tipo: b.tipo, nome: ciclo ? `Ciclo ${k}` : (b.nome || NOMI_B[b.tipo] || "Blocco"), etichetta: ciclo ? (b.nome || "") : "", k: ciclo ? k : 0, min: b.min || 25, pausa: b.pausa ?? 5 });
    }
  }
  return out;
}
/** secondi del pranzo: fino all'ora scelta (almeno 10 minuti) */
export function durataPranzo(p, da) {
  const d = new Date(da), [h, m] = (p.fino || "14:00").split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return Math.max(600, Math.round((d.getTime() - da) / 1000));
}

/** secondi che mancano alla fine della fase */
export function resta(t, ora = Date.now()) {
  if (!t?.fase) return 0;
  if (!t.va) return Math.max(0, Math.round(t.resta ?? t.durata));
  return Math.max(0, Math.ceil((new Date(t.fine).getTime() - ora) / 1000));
}

/** fa avanzare lo stato fino ad «ora». I = impostazioni, con I.P = i passi della giornata (se il timer ne segue una).
    Ritorna { t, eventi } — eventi: [{ tipo: "studioFinito"|"pausaFinita"|"giornataFinita", pomodoro? }] */
export function avanza(t0, I, ora = Date.now()) {
  let t = { ...t0, daCompilare: [...(t0.daCompilare || [])] };
  const eventi = [];
  let giri = 0;
  const P = t.g && I.P?.length ? I.P : null;
  while (t.fase && t.va && new Date(t.fine).getTime() <= ora && giri++ < 8) {
    const finita = new Date(t.fine).getTime();
    if (t.fase === "studio") {
      const ps = P?.[t.g.i];
      const p = { inizio: t.inizioStudio || new Date(finita - t.durata * 1000).toISOString(), min: Math.round(t.durata / 60), esame: t.esame, obiettivo: t.obiettivo || "",
        ...(ps ? { blocco: ps.nome, tipoB: ps.tipo } : {}) };
      if (!t.daCompilare.some(x => x.inizio === p.inizio)) t.daCompilare.push(p);
      eventi.push({ tipo: "studioFinito", pomodoro: p });
      if (P) {
        const i = t.g.i, nx = P[i + 1];
        if (!nx) { t = { ...fermo(), daCompilare: t.daCompilare, esame: t.esame, prossimo: t.prossimo || "", g: { ...t.g, i: i + 1 } }; eventi.push({ tipo: "giornataFinita" }); break; }
        if (nx.tipo === "pranzo") {
          const dur = durataPranzo(nx, finita);
          t = { ...t, fase: "lunga", nomeP: nx.nome, g: { ...t.g, i: i + 1 }, durata: dur, va: true, fine: new Date(finita + dur * 1000).toISOString(), resta: dur };
        } else {
          const dur = Math.max(1, P[i].pausa || 0) * 60;
          t = { ...t, fase: "pausa", nomeP: "Pausa", durata: dur, va: !!I.autoPausa, fine: I.autoPausa ? new Date(finita + dur * 1000).toISOString() : null, resta: dur };
        }
      } else {
        const lunga = t.n % I.ogni === 0, dur = (lunga ? I.lunga : I.pausa) * 60;
        t = { ...t, fase: lunga ? "lunga" : "pausa", nomeP: lunga ? "Pausa lunga" : "Pausa", durata: dur, va: !!I.autoPausa, fine: I.autoPausa ? new Date(finita + dur * 1000).toISOString() : null, resta: dur };
      }
    } else {
      eventi.push({ tipo: "pausaFinita" });
      // se la pausa è finita mentre non c'eri da un pezzo, il ciclo dopo aspetta te
      const parte = !!I.autoStudio && ora - finita < 60000;
      // l'obiettivo del ciclo dopo è quello scritto nel feedback («prossimo»): mai quello vecchio
      const obiettivo = (t.prossimo || "").trim();
      if (P) {
        let ni = t.g.i + 1;
        while (P[ni]?.tipo === "pranzo" && t.fase !== "lunga") ni++;
        const ps = P[ni];
        if (!ps || ps.tipo === "pranzo") { t = { ...fermo(), daCompilare: t.daCompilare, esame: t.esame, prossimo: obiettivo, g: { ...t.g, i: ni } }; break; }
        const dur = ps.min * 60;
        t = { ...t, fase: "studio", nomeP: "", g: { ...t.g, i: ni }, obiettivo, prossimo: "", durata: dur, va: parte, fine: parte ? new Date(finita + dur * 1000).toISOString() : null, resta: dur, inizioStudio: parte ? new Date(finita).toISOString() : null };
      } else {
        const n = t.fase === "lunga" ? 1 : t.n + 1, dur = I.studio * 60;
        t = { ...t, fase: "studio", nomeP: "", n, obiettivo, prossimo: "", durata: dur, va: parte, fine: parte ? new Date(finita + dur * 1000).toISOString() : null, resta: dur, inizioStudio: parte ? new Date(finita).toISOString() : null };
      }
    }
  }
  return { t, eventi };
}

/** comandi: ritornano il nuovo stato. g = { id, giorno, i } se il ciclo fa parte di una giornata (I.P = i suoi passi) */
export function inizia(t, I, esame, obiettivo, g = null) {
  const ora = Date.now(), ps = g && I.P?.[g.i], dur = (ps ? ps.min : I.studio) * 60;
  const continua = t?.fase && t.fase !== "studio";       // dopo una pausa il giro continua
  return { ...(t || fermo()), fase: "studio", nomeP: "", n: continua ? (t.fase === "lunga" ? 1 : t.n + 1) : (t?.fase === "studio" ? t.n : 1), esame, obiettivo, prossimo: "", g,
    durata: dur, va: true, fine: new Date(ora + dur * 1000).toISOString(), resta: dur, inizioStudio: new Date(ora).toISOString(), daCompilare: t?.daCompilare || [] };
}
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
/** «Scarta» durante lo studio: come se non fosse mai partito (stesso ciclo, da capo, fermo) */
export const scarta = t => ({ ...t, va: false, resta: t.durata, fine: null, inizioStudio: null });
/** ⏭ durante la pausa: parte subito lo studio */
export function saltaPausa(t, I) {
  const ora = Date.now();
  const { t: n } = avanza({ ...t, va: true, fine: new Date(ora).toISOString() }, { ...I, autoStudio: true }, ora);
  if (n.fase !== "studio") return n;
  return { ...n, va: true, fine: new Date(ora + n.durata * 1000).toISOString(), inizioStudio: new Date(ora).toISOString() };
}
/** fine della giornata (o della sessione): restano i cicli da compilare; la giornata ricorda a che punto sei */
export const finisci = t => ({ ...fermo(), daCompilare: t.daCompilare || [], esame: t.esame, prossimo: t.prossimo || "",
  ...(t.g ? { g: { ...t.g, i: t.fase === "studio" ? t.g.i : t.g.i + 1 } } : {}) });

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
