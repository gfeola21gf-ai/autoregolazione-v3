/* app.js — le SCHERMATE di Autoregolazione (versione 3: cicli avviati da Oggi, timer sempre in vista, feedback nella pausa).
   Mac e iPad (≥ 900 px): una griglia sola per tutte le pagine — barra a sinistra, zona principale, colonna di destra
   (il giorno, i dettagli dell'esame, oppure il mentore). Telefono: Oggi · Diario · Esami con la barra in basso.
   Oggi è il PALCO del timer: fermo si prepara la serie, in corso gli stessi posti diventano i comandi.
   Un ciclo è sempre un BLOCCO del colore del suo esame: nella serie, nel giorno, nella settimana, nel mese.
   Gli schermi sopra stanno in U.schermi (sul Mac sono finestre). Ogni pulsante ha data-a="nome": l'azione sta in AZ.
   Il timer (timer.js) gira qui con un battito al secondo che aggiorna solo i numeri, senza ridisegnare la pagina. */
import * as D from "./dati.js?v=20261223120141";
import * as L from "./logica.js?v=20261223120141";
import * as P from "./push.js?v=20261223120141";
import * as T from "./timer.js?v=20261223120141";
import * as IA from "./ia.js?v=20261223120141";
import { pg, umore, MASCOTTE, EMOZIONI, FORME, COLORI, colEsame } from "./personaggi.js?v=20261223120141";

const app = document.getElementById("app");
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const grande = () => matchMedia("(min-width: 900px)").matches;
const due = n => String(n).padStart(2, "0");
const mmss = s => `${due(Math.floor(s / 60))}:${due(Math.floor(s % 60))}`;

// ---------- stato dell'interfaccia (non salvato) ----------
const U = {
  vista: "oggi", dvista: "settimana", giorno: L.oggi(), mese: L.oggi().slice(0, 7), sett: L.lunedi(L.oggi()), esame: null,
  schermi: [], foglio: null, fb: null, filtro: 0, bozzaEs: null, mPensa: false, mErrore: "", av: null,
  mentChiuso: true, rimandati: new Set(),
};
const sopra = () => U.schermi[U.schermi.length - 1] || null;
const apri = s => { U.schermi.push(s); render(); const el = $(".schermo, .modale > .scatola"); if (el) el.scrollTop = 0; };
const chiudi = () => { U.schermi.pop(); render(); };

// ---------- dati ----------
const prof = () => D.leggi("profilo") || {};
const imp = () => T.imp(prof());
const esami = () => D.elenco("esame:").map(([k, v]) => ({ ...v, id: k.slice(6) }))
  .sort((a, b) => (a.ordine ?? 0) - (b.ordine ?? 0) || a.nome.localeCompare(b.nome));
const esame = id => { const v = id && D.leggi("esame:" + id); return v ? { ...v, id } : null; };
const SENZA = { nome: "Esame eliminato", forma: "cerchio", colore: "viola", materiali: [], argomenti: [] };
const esameDi = c => esame(c.esame) || SENZA;
const cicli = () => D.elenco("ciclo:").map(([k, v]) => ({ ...v, id: k.slice(6) }));
const ciclo = id => { const v = D.leggi("ciclo:" + id); return v ? { ...v, id } : null; };
const salvaEsame = e => { const { id, ...v } = e; D.scrivi("esame:" + id, v); };
const timer = () => T.sistema(D.leggi("timer"));
const scriviTimer = t => { D.scrivi("timer", t); aggiornaAvvisi(); };
const righe = c => L.righeDi(c, esameDi(c));

// ---------- la serie di cicli ----------
/** quello che stai scegliendo in «Nuovo ciclo»: parte dalle ultime scelte che hai fatto */
function av() {
  const E = esami(), p = prof(), M = imp();
  if (!U.av) U.av = { esame: timer().esame || p.ultimoEsame, obiettivo: timer().prossimo || "", tot: 1, min: M.studio, pausa: M.pausa, lunga: M.lunga, ogni: M.ogni, ...(p.serie || {}) };
  if (!E.some(e => e.id === U.av.esame)) U.av.esame = E[0]?.id || null;
  return U.av;
}
const CHIAVI = ["tot", "min", "pausa", "lunga", "ogni"];
const serieAv = () => { const x = av(); return Object.fromEntries(CHIAVI.map(k => [k, T.limita(k, x[k])])); };
const oraMs = ms => L.ora(new Date(ms));
const nomeCiclo = s => s.tot > 1 ? `Ciclo ${s.k} di ${s.tot}` : "Un ciclo";
const nCicli = n => `${n} ${n === 1 ? "ciclo" : "cicli"}`;
const elenca = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
/** la serie disegnata: un blocco per ciclo, largo quanto dura; in mezzo le pause (la lunga si vede). st = { k, fase, frac } se è in corso */
function striscia(s, col, st = null) {
  let h = "";
  for (let k = 1; k <= s.tot; k++) {
    const fatto = st && (k < st.k || (k === st.k && st.fase === "pausa")), ora = st && k === st.k && st.fase === "studio";
    h += `<i class="${fatto ? "f" : ora ? "o" : st ? "v" : "f"}" style="flex:${s.min}">${ora ? `<u data-prog style="width:${(st.frac * 100).toFixed(1)}%"></u>` : ""}</i>`;
    if (k < s.tot) h += `<s class="${T.eLunga(s, k) ? "l" : ""} ${st && k === st.k && st.fase === "pausa" ? "o" : ""}" style="flex:${T.pausaDopo(s, k)}" title="${T.eLunga(s, k) ? "Pausa lunga" : "Pausa"} ${T.pausaDopo(s, k)}′"></s>`;
  }
  return `<div class="striscia" style="--col:${col}">${h}</div>`;
}
/** la parte di «Nuovo ciclo» che cambia mentre scegli: la serie disegnata e a che ora finisci */
function vivoHtml() {
  const s = serieAv(), L1 = T.lunghe(s), fine = oraMs(Date.now() + T.minutiSerie(s) * 60000);
  const nota = s.tot < 2 ? "" : L1.length ? `Pausa lunga dopo il ciclo ${elenca(L1)}` : `Con ${nCicli(s.tot)} la pausa lunga non arriva`;
  return `${striscia(s, colEsame(esame(av().esame))[1])}<div class="frase"><b>${s.tot > 1 ? `${s.tot} cicli` : "Un ciclo"}, finisci alle ${fine}</b><span>${nota}</span></div>`;
}
const traGiorni = d => { const g = L.giorniA(d); return g === 0 ? "oggi" : g === 1 ? "domani" : `tra ${g} giorni`; };

// ---------- colore dell'app ----------
const PALETTE = {
  iris: ["Iris", "#5B47E0", "#EEECFC", "91,71,224"],
  viola: ["Viola", "#7B3FE4", "#F1EAFD", "123,63,228"],
  indaco: ["Indaco", "#3D4FE0", "#E9ECFD", "61,79,224"],
  verde: ["Verde", "#13977F", "#E1F5F0", "19,151,127"],
};
function applicaColore() {
  const p = PALETTE[prof().colore] || PALETTE.iris, r = document.documentElement.style;
  r.setProperty("--acc", p[1]); r.setProperty("--acc-chiaro", p[2]); r.setProperty("--acc-rgb", p[3]);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#FFFFFF");
}

// ---------- icone ----------
const svg = (d, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  ingr: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  indietro: svg('<path d="M15 18l-6-6 6-6"/>'),
  pausa: svg('<path d="M9 5v14M15 5v14" stroke-width="3"/>'),
  play: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>`,
  ricomincia: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  stop: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>`,
  salta: svg('<path d="M5 4l10 8-10 8z"/><path d="M19 5v14"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  invia: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  piu: svg('<path d="M12 5v14M5 12h14"/>', "ico"),
  matita: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
  aggiorna: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
  oggi: svg('<path d="M4 11l8-7 8 7v9H4z"/>'),
  cal: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  esami: svg('<path d="M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z"/><path d="M5 20a2 2 0 0 0 2 1h12v-3"/>'),
  sett: svg('<path d="M5 19v-6M12 19V6M19 19v-9"/>'),
  diario: svg('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6"/>'),
  ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', "ico spesso"),
  circa: svg('<path d="M5 10c2.5-2 4.5-2 7 0s4.5 2 7 0M5 15c2.5-2 4.5-2 7 0s4.5 2 7 0"/>', "ico spesso"),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>', "ico spesso"),
  freccia: svg('<path d="M5 12h13M13 6l6 6-6 6"/>', "ico spesso"),
  tazza: svg('<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c0 1.2 1 1.2 1 2.5M12 3.5c0 1.2 1 1.2 1 2.5"/>'),
  piu5: svg('<path d="M12 6v12M6 12h12"/>', "ico spesso"),
  fine: svg('<path d="M4 12.5l5 5L20 6.5"/>', "ico spesso"),
  chevS: svg('<path d="M15 18l-6-6 6-6"/>'),
  chevD: svg('<path d="M9 18l6-6-6-6"/>'),
  su: svg('<path d="M6 15l6-6 6 6"/>'),
  giu: svg('<path d="M6 9l6 6 6-6"/>'),
  chiudi: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  schermo: svg('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>'),
};
const spark = (v, c) => {
  if (v.length < 2) return `<svg viewBox="0 0 90 26"></svg>`;
  const mx = Math.max(...v), mn = Math.min(...v), W = 90, H = 26;   // più in alto = più veloce (meno minuti)
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${v.map((x, i) => `${(3 + i * (W - 6) / (v.length - 1)).toFixed(1)},${(3 + (x - mn) / ((mx - mn) || 1) * (H - 6)).toFixed(1)}`).join(" ")}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
};
const COL_T = { su: "#1F9D6B", giu: "#E5484D", "": "#B9B5CC" };

// =====================================================================
// PEZZI COMUNI
// =====================================================================
/** il titolo di un pomodoro: «Mappa 6, 3 capitoli e 2 schede» */
function titoloP(c) {
  const rr = righe(c).filter(r => (r.arg || r.cosa || "").trim());
  if (!rr.length) return (c.obiettivo || c.testo || c.racconto || esameDi(c).nome || "Pomodoro").split("\n")[0];
  const parte = r => r.q ? `${L.numero(r.q)} ${(r.q === 1 && r.unita) || r.cosa || r.unita || ""}`.trim() : (r.cosa || "");
  const args = [...new Set(rr.map(r => (r.arg || "").trim()).filter(Boolean))];
  if (args.length <= 1) { const p = rr.map(parte).filter(Boolean).join(" e "); return args[0] ? (p ? `${args[0]}, ${p}` : args[0]) : L.maiusc(p); }
  return args.join(" e ");
}
const delGiorno = g => L.delGiorno(cicli(), g);
const chiusiDel = g => L.chiusi(delGiorno(g));
function voceP(c, piuEsami) {
  const e = esameDi(c);
  return `<button class="voceG" data-a="apriP" data-id="${c.id}">${pg(e.forma, colEsame(e)[1], umore(c.qualita))}
    <div class="t"><b>${esc(titoloP(c))}</b><span>${L.ora(L.inizioDi(c))}–${L.ora(L.fineDi(c))}${piuEsami ? `<i>${esc(e.nome)}</i>` : ""}</span></div><em title="Qualità">${c.qualita ?? ""}</em></button>`;
}
function vociDaFare(g) {
  const t = timer(), out = [];
  for (const p of t.daCompilare || []) if (L.dataISO(new Date(p.inizio)) === g)
    out.push(`<button class="voceG daFare" data-a="compila" data-i="${esc(p.inizio)}">${pg((esame(p.esame) || SENZA).forma, "#D9D6E6", { occhi: "linea", bocca: "piatta" })}<div class="t"><b>${esc(p.obiettivo || esame(p.esame)?.nome || "Pomodoro")}</b><span>${L.ora(new Date(p.inizio))}, ${p.min}′</span></div><em>Compila</em></button>`);
  for (const c of delGiorno(g).filter(c => c.stato === "aperto"))
    out.push(`<button class="voceG daFare" data-a="apriP" data-id="${c.id}">${pg(esameDi(c).forma, "#D9D6E6", { occhi: "linea", bocca: "piatta" })}<div class="t"><b>${esc(c.obiettivo || esameDi(c).nome)}</b><span>${L.ora(L.inizioDi(c))}, ciclo aperto</span></div><em>Compila</em></button>`);
  return out.join("");
}
function listaGiorno(g) {
  const ch = chiusiDel(g), piu = new Set(ch.map(c => c.esame)).size > 1;
  return vociDaFare(g) + ch.map(c => voceP(c, piu)).join("");
}
/** ore di studio e qualità media di un giorno */
function numeriGiorno(g) {
  const ch = chiusiDel(g);
  return { n: ch.length, min: L.minutiTot(ch), q: L.media(ch, "qualita") };
}
/** il ritmo di oggi confrontato con il solito (tutti i giorni prima di oggi) */
function ritmoOggi(g = L.oggi()) {
  const oggiC = chiusiDel(g), prima = L.chiusi(cicli()).filter(c => L.giornoDi(c) < g);
  const sol = Object.fromEntries(L.ritmo(prima, esameDi).map(r => [r.unita, r.valore]));
  return L.ritmo(oggiC, esameDi).map(r => ({ ...r, solito: sol[r.unita], verso: L.rispetto(r.valore, sol[r.unita]) }));
}

// =====================================================================
// IL PALCO: il timer, fermo o in corso (gli elementi stanno sempre negli stessi posti)
// =====================================================================
function testoTimer(t) {
  const e = esame(t.esame), s = t.s;
  if (t.fase === "studio") return { tit: nomeCiclo(s), sotto: t.obiettivo || e?.nome || "" };
  return { tit: T.eLunga(s, s.k) && s.k < s.tot ? "Pausa lunga" : "Pausa", sotto: (t.daCompilare || []).length ? "Hai un ciclo da compilare" : s.k < s.tot ? `Poi il ciclo ${s.k + 1}` : "" };
}
const colT = t => t.fase === "pausa" ? "var(--pausa)" : colEsame(esame(t.esame))[1];
/** il quadrante è un timer da cucina: 60 tacche = 60 minuti (oltre l'ora, due ore). Nella pausa: quanto ne resta */
const scala = sec => Math.max(1, Math.ceil(sec / 3600)) * 3600;
const fracT = (t, r = T.resta(t)) => !t.durata ? 0 : t.fase === "studio" ? r / scala(t.durata) : r / t.durata;
const R_Q = 118, L_Q = 2 * Math.PI * R_Q;
const puntoQ = (frac, r) => { const g = frac * 2 * Math.PI; return [(160 + r * Math.sin(g)).toFixed(1), (160 - r * Math.cos(g)).toFixed(1)]; };
function quadrante(frac, col, ore, maniglia = false) {
  let h = "";
  for (let k = 0; k < 60; k++) { const [x1, y1] = puntoQ(k / 60, 103), [x2, y2] = puntoQ(k / 60, k % 5 ? 98 : 93); h += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${k % 5 ? "" : "g"}"/>`; }
  if (ore) for (let k = 1; k <= 12; k++) { const [x, y] = puntoQ(k / 12, 145); h += `<text x="${x}" y="${y}">${k * 5 * ore}</text>`; }
  const [mx, my] = puntoQ(frac, R_Q);
  return `<svg class="quad" viewBox="0 0 320 320" aria-hidden="true"><circle class="fondo" cx="160" cy="160" r="${R_Q}"/>${h}
    <circle class="arco" data-grande cx="160" cy="160" r="${R_Q}" stroke="${col}" stroke-dasharray="${L_Q.toFixed(1)}" stroke-dashoffset="${(L_Q * (1 - frac)).toFixed(1)}" transform="rotate(-90 160 160)"/>
    ${maniglia ? `<circle class="maniglia" data-maniglia cx="${mx}" cy="${my}" r="14" stroke="${col}"/>` : ""}</svg>`;
}
/** l'anellino del timer nella barra a sinistra e nella mini barra */
const anello = (frac, col) => { const Lc = 2 * Math.PI * 20; return `<svg class="anello" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle data-arco="${Lc.toFixed(1)}" cx="24" cy="24" r="20" style="stroke:${col}" stroke-dasharray="${Lc.toFixed(1)}" stroke-dashoffset="${(Lc * (1 - frac)).toFixed(1)}" transform="rotate(-90 24 24)"/></svg>`; };
const fracMin = m => m * 60 / scala(m * 60);

/** fermo: prepari la serie */
function palcoFermo() {
  const x = av(), s = serieAv(), col = colEsame(esame(x.esame))[1];
  const num = (k, nome) => `<input id="av-${k}" type="number" inputmode="numeric" min="${T.LIMITI[k][0]}" max="${T.LIMITI[k][1]}" data-avn="${k}" value="${s[k]}" aria-label="${nome}">`;
  const campo = (k, nome, u) => `<div class="campoS"><span>${nome}</span><div class="passo"><button data-a="avPiu" data-k="${k}" data-d="-1" aria-label="${nome}: meno">−</button>
      <label class="num">${num(k, nome)}${u}</label><button data-a="avPiu" data-k="${k}" data-d="1" aria-label="${nome}: più">+</button></div></div>`;
  return `<section class="palco fermo" aria-label="Nuovo ciclo">
    <div class="scegliE">${esami().map(e => `<button class="${x.esame === e.id ? "sel" : ""}" style="--pas:${colEsame(e)[2]};--col:${colEsame(e)[1]}" data-a="avE" data-id="${e.id}" aria-pressed="${x.esame === e.id}">${pg(e.forma, colEsame(e)[1], x.esame === e.id ? { guance: true } : {})}${esc(e.nome)}</button>`).join("")}</div>
    <input id="av-ob" class="obG" data-avo value="${esc(x.obiettivo)}" placeholder="Qual è l'obiettivo?" aria-label="Obiettivo" enterkeyhint="go" autocomplete="off">
    <div class="ruotaW"><button class="tondo" data-a="avPiu" data-k="min" data-d="-1" aria-label="Meno minuti">−</button>
      <div class="ruota">${quadrante(fracMin(s.min), col, scala(s.min * 60) / 3600, true)}<label class="cifra">${num("min", "Durata in minuti")}<span>minuti</span></label></div>
      <button class="tondo" data-a="avPiu" data-k="min" data-d="1" aria-label="Più minuti">+</button></div>
    <div class="rapidi">${[25, 45, 60, 90].map(v => `<button class="${s.min === v ? "sel" : ""}" data-a="avS" data-k="min" data-v="${v}" aria-pressed="${s.min === v}">${v}′</button>`).join("")}</div>
    <div class="campiS">${campo("tot", "Cicli", "")}${campo("pausa", "Pausa", "′")}${campo("lunga", "Pausa lunga", "′")}${campo("ogni", "Lunga ogni", "<i>cicli</i>")}</div>
    <div class="serieW" id="avVivo">${vivoHtml()}</div>
    <button class="btn" data-a="iniziaP">${I.play}Inizia</button></section>`;
}
/** in corso: gli stessi posti diventano pausa, tempo, +5′, serie, «Ho finito» */
function palcoVa(t, pieno = false) {
  const e = esame(t.esame) || SENZA, s = t.s, f = t.fase, r = T.resta(t), { tit, sotto } = testoTimer(t), dc = (t.daCompilare || []).slice(-1)[0];
  const detto = f === "studio" ? dettoPrima(t.inizioStudio || new Date().toISOString()) : "", col = colT(t);
  return `<section class="palco va ${f}" aria-label="Timer">
    <div class="chiE">${pg(e.forma, colEsame(e)[1], f === "pausa" ? { occhi: "chiusi", guance: true } : { sopra: "concentrate" })}${esc(f === "pausa" ? tit : e.nome)}</div>
    ${f === "studio" ? `<button class="obG ${t.obiettivo ? "" : "vuotoO"}" data-a="cambiaP">${esc(t.obiettivo || "Scrivi l'obiettivo")}</button>` : `<p class="obG">${esc(dc ? "Alzati, poi compila il ciclo" : "Alzati e stacca")}</p>`}
    <div class="ruotaW"><button class="tondo" data-a="playT" aria-label="${t.va ? "Metti in pausa" : "Avvia"}">${t.va ? I.pausa : I.play}<span>${t.va ? "Ferma" : r < t.durata ? "Riprendi" : "Avvia"}</span></button>
      <div class="ruota">${quadrante(fracT(t, r), col, f === "studio" ? scala(t.durata) / 3600 : 0)}<div class="cifra"><b data-resta>${mmss(r)}</b><span>${esc(f === "studio" ? tit : sotto && !dc ? sotto : `poi il ciclo ${Math.min(s.k + 1, s.tot)}`)}</span></div></div>
      <button class="tondo" data-a="piu5" aria-label="5 minuti in più">+5′<span>Allunga</span></button></div>
    ${detto ? `<p class="dettoP"><small>L'ultima volta ti eri detto</small>${esc(detto)}</p>` : ""}
    <div class="serieW">${striscia(s, colEsame(e)[1], { k: s.k, fase: f, frac: 1 - r / t.durata })}
      <div class="frase"><b>Finisci alle <span data-fine>${oraMs(T.fineSerie(t))}</span></b>
        <div class="passo"><button data-a="totT" data-d="-1" aria-label="Un ciclo in meno" ${s.tot <= T.minTot(t) ? "disabled" : ""}>−</button><b>${nCicli(s.tot)}</b><button data-a="totT" data-d="1" aria-label="Un ciclo in più" ${s.tot >= T.LIMITI.tot[1] ? "disabled" : ""}>+</button></div></div></div>
    ${f === "studio" ? `<button class="btn" data-a="stopT">Ho finito</button>` : dc ? `<button class="btn" data-a="compila" data-i="${esc(dc.inizio)}">Compila il ciclo</button>` : `<button class="btn" data-a="saltaT">Riparti subito</button>`}
    <div class="altroP">${f === "pausa" && dc ? `<button class="link muto" data-a="saltaT">Salta la pausa</button>` : ""}<button class="link muto" data-a="esciT">Esci dai cicli</button>${grande() ? `<button class="link muto" data-a="pienoT">${pieno ? "Riduci" : "Schermo intero"}</button>` : ""}</div></section>`;
}
const palco = () => { const t = timer(); return t.fase ? palcoVa(t) : palcoFermo(); };
/** il timer nelle altre pagine: sul Mac nella barra a sinistra, sul telefono sopra le schede */
function miniTimer(cls = "miniT") {
  const t = timer(); if (!t.fase) return "";
  const r = T.resta(t), { tit, sotto } = testoTimer(t);
  return `<div class="${cls} ${t.fase}"><button class="t" data-a="apriTimer" aria-label="Vai al timer">${anello(r / t.durata, colT(t))}<span><b data-resta>${mmss(r)}</b><span>${esc(sotto || tit)}</span></span></button>
    <button class="bt" data-a="playT" aria-label="${t.va ? "Metti in pausa" : "Avvia"}">${t.va ? I.pausa : I.play}</button></div>`;
}

// ---------- un giorno: quanto, i blocchi, i cicli ----------
const subGiorno = N => N.n ? `${nCicli(N.n)}, ${L.oreMin(N.min)} di studio` : "Nessun ciclo";
const blocchi = cc => cc.map(c => `<i style="flex:${c.durata || 1};background:${colEsame(esameDi(c))[1]}" title="${esc(titoloP(c))}, ${c.durata}′"></i>`).join("");
function corpoGiorno(g) {
  const ch = chiusiDel(g), oggi = g === L.oggi();
  return `${ch.length ? `<div class="nastro">${blocchi(ch)}</div>` : ""}<div class="lista">${listaGiorno(g) || `<div class="vuoto">${oggi ? "I cicli che finisci li trovi qui." : "Nessun ciclo in questo giorno."}</div>`}</div>
    ${g <= L.oggi() ? `<button class="link muto" data-a="passato" data-g="${g}">+ Aggiungi un ciclo già fatto</button>` : ""}`;
}
const colonnaGiorno = g => `<h2>${L.titoloGiorno(g)}</h2><div class="sub">${subGiorno(numeriGiorno(g))}</div>${corpoGiorno(g)}`;

// =====================================================================
// SCHERMATE
// =====================================================================
function vistaOggi() {
  const g = L.oggi(), d = L.daISO(g);
  const testa = `<div class="testa"><div><h1>${L.maiusc(L.GIORNI[d.getDay()])} ${d.getDate()}</h1><div class="sub">${subGiorno(numeriGiorno(g))}</div></div><div class="azioniT">
    <button class="icona masc" data-a="mentore" aria-label="Il mentore: com'è andata oggi">${MASCOTTE()}</button>
    <button class="icona" data-a="impostazioni" aria-label="Impostazioni">${I.ingr}</button></div></div>`;
  if (!esami().length) return `<div class="pag">${testa}${primoEsame()}</div>${barraTab()}`;
  return `<div class="pag">${testa}${palco()}<h2 class="titG">Fatti oggi</h2>${corpoGiorno(g)}</div>${barraTab()}`;
}
const primoEsame = () => `<div class="vuotoG">${MASCOTTE()}<p>Per iniziare crea il tuo primo esame.</p><button class="btn" data-a="nuovoEsame">Crea un esame</button></div>`;
function barraTab() {
  const v = U.vista === "esame" ? "esami" : U.vista;
  const T2 = [["oggi", "Oggi", I.oggi], ["diario", "Diario", I.diario], ["esami", "Esami", I.esami]];
  return `<nav class="tab">${T2.map(([k, n, i]) => `<button class="${v === k ? "on" : ""}" data-a="vai" data-v="${k}">${i}<span>${n}</span></button>`).join("")}</nav>`;
}
/** il Diario: la settimana o il mese; il giorno scelto sta nella colonna di destra (Mac) o sotto (telefono) */
function vistaDiario() {
  const G = grande(), mese = U.dvista === "mese";
  const [y, m] = U.mese.split("-").map(Number), lun = U.sett, dom = L.piuGiorni(lun, 6), d1 = L.daISO(lun), d2 = L.daISO(dom);
  const tit = mese ? `${L.maiusc(L.MESI[m - 1])} ${y}` : d1.getMonth() === d2.getMonth() ? `${d1.getDate()} – ${d2.getDate()} ${L.MESI[d2.getMonth()]}` : `${L.dataBreve(lun)} – ${L.dataBreve(dom)}`;
  const cc = L.chiusi(cicli()).filter(c => { const g = L.giornoDi(c); return mese ? g.startsWith(U.mese) : g >= lun && g <= dom; });
  const az = mese ? "mese" : "sett", pas = mese ? 1 : 7, nome = mese ? "Mese" : "Settimana";
  const numeri = cc.length ? `<div class="numeri"><span><b>${L.oreMin(L.minutiTot(cc))}</b> di studio</span><span><b>${cc.length}</b> ${cc.length === 1 ? "ciclo" : "cicli"}</span><span><b>${L.numero(L.media(cc, "qualita"))}</b> qualità</span><span><b>${L.numero(L.media(cc, "emozioni"))}</b> emozioni</span></div>` : `<div class="numeri"><span>Nessun ciclo</span></div>`;
  const giorno = G ? "" : `<section class="giornoT"><h2>${L.titoloGiorno(U.giorno)}</h2>${corpoGiorno(U.giorno)}</section>`;
  return `<div class="testaD"><h1>${tit}</h1><div class="navMese"><button data-a="${az}" data-d="-${pas}" aria-label="${nome} prima">${I.chevS}</button><button data-a="${az}" data-d="${pas}" aria-label="${nome} dopo">${I.chevD}</button></div>
      <div class="seg" role="tablist">${[["settimana", "Settimana"], ["mese", "Mese"]].map(([k, t]) => `<button class="${U.dvista === k ? "sel" : ""}" data-a="dvista" data-v="${k}" role="tab" aria-selected="${U.dvista === k}">${t}</button>`).join("")}</div></div>
    ${numeri}${mese ? calendario(cc, y, m) : colonneSettimana(cc, lun)}${legenda(cc)}${giorno}${mese ? "" : riflessioni(cc)}`;
}
const legenda = cc => { const E = esami().filter(e => cc.some(c => c.esame === e.id)); return E.length > 1 ? `<div class="leg">${E.map(e => `<span><i style="background:${colEsame(e)[1]}"></i>${esc(e.nome)} <b>${L.oreMin(L.minutiTot(cc.filter(c => c.esame === e.id)))}</b></span>`).join("")}</div>` : ""; };
/** il mese: in ogni giorno un blocchetto per ciclo */
function calendario(cc, a, m) {
  const vuoti = (new Date(a, m - 1, 1).getDay() + 6) % 7, nG = new Date(a, m, 0).getDate(), g0 = L.oggi();
  let celle = L.GIORNI_BREVI.map(g => `<div class="g">${g}</div>`).join("") + "<div></div>".repeat(vuoti);
  for (let d = 1; d <= nG; d++) {
    const g = `${a}-${due(m)}-${due(d)}`, del = L.ordina(cc.filter(c => L.giornoDi(c) === g)), min = L.minutiTot(del);
    celle += `<button class="d ${g === g0 ? "oggi" : ""} ${g === U.giorno ? "sel" : ""} ${g > g0 ? "dopo" : ""}" data-a="giorno" data-g="${g}" aria-label="${d} ${L.MESI[m - 1]}${min ? `, ${L.oreMin(min)}` : ""}"><b>${d}</b>
      <span class="bk">${del.map(c => `<i style="background:${colEsame(esameDi(c))[1]}"></i>`).join("")}</span>${min ? `<em>${L.oreMin(min)}</em>` : ""}</button>`;
  }
  return `<div class="mese">${celle}</div>`;
}
/** la settimana: una colonna per giorno, un blocco per ciclo (alto quanto dura) */
function colonneSettimana(cc, lun) {
  const per = Array.from({ length: 7 }, (_, i) => { const g = L.piuGiorni(lun, i), del = L.ordina(cc.filter(c => L.giornoDi(c) === g)); return { g, del, min: L.minutiTot(del) }; });
  const max = Math.max(120, ...per.map(p => p.min));
  return `<div class="colonne">${per.map(({ g, del, min }, i) => `<button class="${g === U.giorno ? "sel" : ""} ${g === L.oggi() ? "oggi" : ""}" data-a="giorno" data-g="${g}" aria-label="${L.titoloGiorno(g)}${min ? `, ${L.oreMin(min)}` : ""}">
      <span class="pila"><em>${min ? L.oreMin(min) : ""}</em>${[...del].reverse().map(c => `<i style="height:${(c.durata / max * 100).toFixed(2)}%;background:${colEsame(esameDi(c))[1]}"></i>`).join("")}</span>
      <b>${["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"][i]}</b><span class="n">${L.daISO(g).getDate()}</span></button>`).join("")}</div>`;
}
function riflessioni(cc) {
  const tutti = cicli(), sc = L.scoperte(tutti);
  return `<div class="dueC"><section><h2>Su cosa lavorare</h2>${lavorare(cc)}</section>
    <section><h2>Scoperte</h2>${sc.length ? sc.map(s => `<div class="scoperta"><b>${esc(s.tit)}</b><span>${esc(L.maiusc(s.testo))}</span></div>`).join("") : `<div class="vuoto">Arrivano dopo 8 cicli: ne hai ${L.chiusi(tutti).length}.</div>`}</section></div>`;
}
function lavorare(cc, quanti = 3) {
  const r = L.ricorrenti(cc).slice(0, quanti);
  return r.length ? r.map(x => `<div class="lav"><p><i class="giu">${I.x}</i><span>${esc(x.testo)}</span>${x.n > 1 ? `<em>${x.n} volte</em>` : ""}</p>${x.come ? `<p><i style="color:var(--blu)">${I.freccia}</i><span>${esc(x.come)}</span></p>` : ""}</div>`).join("")
    : `<div class="vuoto">Ancora niente da migliorare.</div>`;
}
// ---------- esami ----------
function vistaEsami() {
  const E = esami();
  return `<div class="pag ${timer().fase ? "conMini" : ""}"><div class="testa"><h1>Esami</h1><button class="icona" data-a="nuovoEsame" aria-label="Nuovo esame">${I.piu}</button></div>
    ${E.map(e => { const g = e.data ? L.giorniA(e.data) : null, min = L.minutiTot(L.chiusi(cicli().filter(c => c.esame === e.id)));
      return `<button class="esCard" style="--pas:${colEsame(e)[2]}" data-a="apriEsame" data-id="${e.id}"><b>${esc(e.nome)}</b>
        <span>${e.data && g >= 0 ? L.maiusc(traGiorni(e.data)) : "Data da decidere"}</span><span>${min ? `${L.oreMin(min)} di studio` : ""}</span>${pg(e.forma, colEsame(e)[1], umore(8))}</button>`; }).join("") || primoEsame()}</div>${miniTimer()}${barraTab()}`;
}
/** la pagina dell'esame in due parti: la principale (mappe, ritmo, cicli) e quella di lato (prove, piano, su cosa lavorare) */
function paginaEsame(e) {
  const g = e.data ? L.giorniA(e.data) : null;
  const tutti = cicli().filter(c => c.esame === e.id), da = [null, L.piuGiorni(L.oggi(), -30), L.piuGiorni(L.oggi(), -6)][U.filtro];
  const cc = L.chiusi(tutti).filter(c => !da || L.giornoDi(c) >= da);
  const rit = L.ritmo(cc, esameDi), { mappe, altri } = L.perArgomento(cc, e, esameDi);
  const piano = D.leggi("piano:" + e.id);
  const info = e.data ? `${L.dataBreve(e.data)}${g > 0 ? `, tra ${g} ${g === 1 ? "giorno" : "giorni"}` : g === 0 ? ", oggi" : ""}` : "Data da decidere";
  const ore = L.minutiTot(L.chiusi(tutti));
  const ultimi = L.ordina(L.chiusi(tutti)).reverse().slice(0, 5);
  const maxM = Math.max(1, ...mappe.map(m => m.min), ...altri.map(m => m.min));
  const quando = iso => { if (!iso) return "mai"; const d = L.dataISO(new Date(iso)), n = -L.giorniA(d); return n === 0 ? "oggi" : n === 1 ? "ieri" : n < 7 ? `${n} giorni fa` : L.dataBreve(d); };
  const rigaM = m => `<div class="mappaR"><div class="n"><b>${esc(m.nome)}</b>${m.nomi.length ? `<span>${esc(m.nomi.slice(0, 3).join(", "))}</span>` : ""}</div>
    <div class="b"><i style="width:${(m.min / maxM * 100).toFixed(0)}%;background:${colEsame(e)[1]}"></i></div><span class="m">${m.min ? L.oreMin(m.min) : ""}</span>
    <span class="q">${L.maiusc(quando(m.ultimo))}</span><span class="r">${m.ritmo ? `${L.minPer(m.ritmo.valore)} a ${esc(L.singolare(m.ritmo.unita))}` : ""}</span></div>`;
  const prove = (e.prove || []).slice().sort((a, b) => (a.data || "9").localeCompare(b.data || "9"));
  const vociM = mappe.length || altri.length;
  const testa = `<header class="esTesta" style="--pas:${colEsame(e)[2]}"><div><h1>${esc(e.nome)}</h1><p>${info}</p>${ore ? `<p>${L.oreMin(ore)} di studio</p>` : ""}</div>${pg(e.forma, colEsame(e)[1], umore(8))}
    <button class="icona" data-a="modEsame" data-id="${e.id}" aria-label="Modifica l'esame">${I.matita}</button></header>`;
  const principale = `<section><div class="titR"><h2>Mappe</h2><div class="seg" role="tablist">${["Sempre", "Mese", "Settimana"].map((t, k) => `<button class="${U.filtro === k ? "sel" : ""}" data-a="filtro" data-i="${k}" role="tab" aria-selected="${U.filtro === k}">${t}</button>`).join("")}</div></div>
      ${vociM ? `<div class="mappaR capo"><span class="n">Nome</span><span class="b">Tempo</span><span class="m"></span><span class="q">Ultima volta</span><span class="r">Ritmo</span></div>` : ""}
      ${mappe.map(rigaM).join("")}${altri.length ? `${mappe.length ? `<div class="sotto">Scritti in altro modo</div>` : ""}${altri.slice(0, 8).map(rigaM).join("")}` : ""}
      ${vociM ? "" : `<div class="vuoto">Appaiono quando nel ciclo scrivi su cosa hai lavorato («Mappa 6: 3 esercizi»).</div>`}
      ${mappe.length ? "" : `<button class="link muto" data-a="modEsame" data-id="${e.id}">+ Scrivi le mappe dell'esame</button>`}</section>
    <div class="dueC"><section><h2>Ritmo</h2>${rit.length ? rit.map(r => { const v = L.tendenza(r.serie); return `<div class="ritmo"><b>${esc(L.conArticolo(r.unita))}</b>${spark(r.serie.slice(-10), COL_T[v])}<em class="${v}">${L.minPer(r.valore)}</em></div>`; }).join("")
      : `<div class="vuoto">Appare quando nel ciclo scrivi quante cose hai fatto e in quanti minuti.</div>`}</section>
    <section><h2>Ultimi cicli</h2>${ultimi.length ? `<div class="lista">${ultimi.map(c => voceP(c)).join("")}</div>` : `<div class="vuoto">Ancora nessun ciclo.</div>`}</section></div>`;
  const lato = `<section><h2>Prove di valutazione</h2>
      ${prove.map(p => `<div class="provaR"><button class="esito ${p.esito || ""}" data-a="esitoProva" data-e="${e.id}" data-id="${p.id}" aria-label="${p.esito === "si" ? "Superata" : p.esito === "no" ? "Non superata" : "Da fare"}: tocca per cambiare">${p.esito === "si" ? I.ok : p.esito === "no" ? I.x : ""}</button>
        <div><b>${esc(p.nome)}</b><span>${p.esito === "si" ? "Superata" : p.esito === "no" ? "Non superata" : p.data ? `${L.dataBreve(p.data)}${p.data >= L.oggi() ? ", " + traGiorni(p.data) : ""}` : "Data da decidere"}</span></div></div>`).join("") || `<div class="vuoto">Nessuna prova.</div>`}
      <button class="link muto" data-a="modEsame" data-id="${e.id}">+ Aggiungi una prova</button></section>
    ${piano?.file?.length ? `<section><h2>Piano</h2>${piano.file.map((f, i) => `<button class="pianoF" data-a="apriPiano" data-id="${e.id}" data-i="${i}">${esc(f.nome)}${I.chevD}</button>`).join("")}<div class="nota">Aggiornato il ${L.dataBreve(L.dataISO(new Date(piano.aggiornato)))}</div></section>` : ""}
    <section><h2>Su cosa lavorare</h2>${lavorare(cc)}</section>`;
  return { testa, principale, lato };
}
const indietroB = `<button class="icona" data-a="indietro" aria-label="Indietro">${I.indietro}</button>`;

// ---------- il piano (Markdown, solo da leggere) ----------
function mdHtml(md) {
  const riga = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*(.+?)\*/g, "$1<i>$2</i>").replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/(https?:\/\/[^\s)<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const out = []; let lista = false, tab = null;
  const chiudiL = () => { if (lista) { out.push("</ul>"); lista = false; } };
  const chiudiT = () => { if (tab) { out.push(`<table>${tab.map((r, i) => `<tr>${r.map(c => i ? `<td>${riga(c)}</td>` : `<th>${riga(c)}</th>`).join("")}</tr>`).join("")}</table>`); tab = null; } };
  for (const r of (md || "").split("\n")) {
    if (/^\s*\|/.test(r)) { chiudiL(); if (/^\s*\|[\s|:-]+\|\s*$/.test(r)) continue; (tab = tab || []).push(r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim())); continue; }
    chiudiT();
    const h = r.match(/^(#{1,3})\s+(.*)/);
    if (h) { chiudiL(); out.push(`<h${h[1].length}>${riga(h[2])}</h${h[1].length}>`); continue; }
    const li = r.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
    if (li) { if (!lista) { out.push("<ul>"); lista = true; } out.push(`<li>${riga(li[1])}</li>`); continue; }
    chiudiL();
    if (r.trim()) out.push(`<p>${riga(r)}</p>`);
  }
  chiudiL(); chiudiT();
  return `<div class="md">${out.join("")}</div>`;
}

// =====================================================================
// FINE POMODORO (feedback in una schermata)
// =====================================================================
const EMO = EMOZIONI.map(e => e[0]);
/** il pomodoro chiuso più recente prima di «inizio» (per il «ti eri detto» e i voti di partenza) */
function precedente(inizio, salta) {
  return L.ordina(L.chiusi(cicli())).filter(c => c.inizio < inizio && c.id !== salta).pop() || null;
}
/** l'ultimo «la prossima volta» scritto prima di «inizio» */
const dettoPrima = (inizio, salta) => L.ordina(L.chiusi(cicli())).filter(c => c.inizio < inizio && c.id !== salta && (c.come || "").trim()).pop()?.come.trim() || "";
function nuovaBozza(base, modo) {
  const t = timer();
  return {
    modo, id: base.id || null, pend: base.pend || null, esame: base.esame, inizio: base.inizio, durata: base.durata || imp().studio, blocco: base.blocco || "",
    obiettivo: base.obiettivo || "", ragg: base.ragg || null, detto: base.detto ?? dettoPrima(base.inizio, base.id), fatto: base.fatto || null,
    testo: base.testo || "", righe: (base.righe || []).map(r => ({ ...r })), aMano: !!base.righe?.length, diviso: base.testo || "",
    // i voti partono vuoti: li scegli ogni volta
    q: base.qualita ?? null, e: base.emozioni ?? null, parole: [...(base.parole || [])],
    funz: base.funz || "", migl: base.migl || "", come: base.come || "", attivo: "q", pensa: false, rec: false,
    prossimo: modo === "nuovo" ? (t.fase === "studio" ? "" : t.prossimo || "") : "",
  };
}
function apriFeedback(b) {
  U.fb = b;
  if (!U.schermi.some(s => s.tipo === "fb")) U.schermi.push({ tipo: "fb" });
  render();
  const el = $(".schermo, .modale > .scatola"); if (el) el.scrollTop = 0;
}
/** ritmo di una riga rispetto al solito dell'esame (senza il pomodoro che stai scrivendo) */
function ritmoRiga(r, b) {
  if (!r.q || !r.min || !r.unita) return "";
  const v = r.min / r.q, altri = cicli().filter(c => c.esame === b.esame && c.id !== b.id);
  const sol = L.ritmo(altri, esameDi).find(x => x.unita === r.unita.toLowerCase())?.valore;
  return `<small class="${L.rispetto(v, sol)}">${L.minPer(v)} a ${esc(r.unita.toLowerCase())}</small>`;
}
/** il ciclo a cui serve l'obiettivo (per «Obiettivo di Ciclo 3»): quello in corso o il prossimo della serie */
function nomeProssimo() {
  const t = timer();
  return !t.fase ? "" : t.fase === "studio" ? `Ciclo ${t.s.k}` : t.s.k < t.s.tot ? `Ciclo ${t.s.k + 1}` : "";
}
function feedback() {
  const b = U.fb, G = grande(), t = timer();
  const dieci = k => `<div class="dieci ${G && b.attivo === k ? "attivo" : ""}" role="radiogroup" aria-label="${k === "q" ? "Qualità" : "Emozioni"}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="${b[k] === n ? "sel" : ""}" data-a="votoF" data-k="${k}" data-v="${n}" role="radio" aria-checked="${b[k] === n}">${n}</button>`).join("")}</div>`;
  const tre = k => `<div class="tre" role="group" aria-label="L'hai fatto?">${[["si", I.ok, "Sì"], ["parte", I.circa, "In parte"], ["no", I.x, "No"]].map(([v, s, n]) => `<button class="${v} ${b[k] === v ? "sel" : ""}" data-a="treF" data-k="${k}" data-v="${v}" aria-label="${n}" aria-pressed="${b[k] === v}">${s}</button>`).join("")}</div>`;
  const rr = b.pensa ? `<div class="pensa">Metto in ordine…</div>` : b.righe.map((r, i) => `<button class="rigaR ${r.min ? "" : "manca"}" data-a="modRiga" data-i="${i}"><b>${esc(r.arg || "Senza nome")}</b><span>${esc(r.q ? `${L.numero(r.q)} ${(r.q === 1 && r.unita) || r.cosa || r.unita || ""}` : r.cosa || "")}</span><em>${r.min ? r.min + "′" : "min?"}</em>${ritmoRiga(r, b)}</button>`).join("");
  const sottoR = b.pensa ? "" : `<div class="sottoRighe"><button class="link muto" data-a="nuovaRiga">+ riga</button>${b.aviso ? `<span class="muto" style="font-size:13px">${esc(b.aviso)}</span>` : ""}${b.testo.trim() && b.testo !== b.diviso && b.aMano ? `<button class="link" data-a="riordina">Rimetti in ordine</button>` : ""}</div>`;
  const quando = b.modo === "nuovo" ? "" : (() => {
    const d = new Date(b.inizio);
    return `<div class="quando"><select data-esf aria-label="Esame">${esami().map(e => `<option value="${e.id}" ${b.esame === e.id ? "selected" : ""}>${esc(e.nome)}</option>`).join("")}</select>
      <input type="date" data-q="data" value="${L.dataISO(d)}" max="${L.oggi()}" aria-label="Giorno"><input type="time" data-q="ora" value="${L.ora(d)}" aria-label="Ora di inizio">
      <div class="passo"><button data-a="durF" data-d="-5" aria-label="Meno 5 minuti">−</button><b>${b.durata}′</b><button data-a="durF" data-d="5" aria-label="Più 5 minuti">+</button></div></div>`;
  })();
  const e = esame(b.esame) || SENZA, inPausa = b.modo === "nuovo" && t.fase === "pausa";
  const pausa = inPausa ? `<div class="pausaF"><span class="t">${anello(T.resta(t) / t.durata, "var(--pausa)")}<span>${esc(testoTimer(t).tit)} <b data-resta>${mmss(T.resta(t))}</b></span></span>
      ${G ? `<button class="link muto" data-a="playT">${t.va ? "Ferma" : "Avvia"}</button><button class="link muto" data-a="saltaT">Salta la pausa</button><button class="link muto" data-a="esciT">Esci dai cicli</button>` : ""}</div>` : "";
  const titolo = b.modo === "nuovo" ? `${b.blocco || "Ciclo"} finito` : b.modo === "passato" ? "Ciclo già fatto" : b.blocco || "Ciclo";
  const nx = nomeProssimo(), mostraNx = b.modo === "nuovo" && nx && (t.fase !== "studio" || !t.obiettivo);
  const fatto = `<section><h3>Cosa hai fatto</h3><div class="ob"><label><span>Obiettivo</span><input data-f="obiettivo" value="${esc(b.obiettivo)}" placeholder="Che obiettivo avevi?" enterkeyhint="done"></label>${tre("ragg")}</div>
    ${b.detto ? `<div class="detto"><p><small>L'ultima volta ti eri detto</small>${esc(b.detto)}</p>${tre("fatto")}</div>` : ""}
    <div class="racconto"><textarea id="testoF" data-f="testo" placeholder="Es. «Mappa 6: 3 esercizi in 22 minuti»" aria-label="Cosa hai fatto">${esc(b.testo)}</textarea><button class="mic ${b.rec ? "reg" : ""}" data-a="mic" aria-label="${b.rec ? "Ferma la dettatura" : "Detta"}">${I.mic}</button></div>
    <div class="righe">${rr}</div>${sottoR}</section>`;
  const voti = `<section><div class="votiT"><h3>Com'è andata</h3>${pg(e.forma, colEsame(e)[1], umore(b.q))}</div>
    <div class="voto"><span>Qualità</span>${dieci("q")}</div><div class="voto"><span>Emozioni</span>${dieci("e")}</div>
    <div class="parole">${EMO.map(p => `<button class="${b.parole.includes(p) ? "sel" : ""}" data-a="parolaF" data-p="${p}" aria-pressed="${b.parole.includes(p)}">${p}</button>`).join("")}</div></section>`;
  const dopo = `<section><h3>Cosa ti porti via</h3><div class="tre3">${[["funz", I.ok, "var(--verde)", "Ha funzionato"], ["migl", I.x, "var(--rosso)", "Da migliorare"], ["come", I.freccia, "var(--blu)", "La prossima volta"]].map(([k, s, c, ph]) => `<label class="campo3"><i style="background:${c}" aria-hidden="true">${s}</i><textarea rows="2" data-f="${k}" placeholder="${ph}" aria-label="${ph}" enterkeyhint="done">${esc(b[k])}</textarea></label>`).join("")}</div>
    ${mostraNx ? `<label class="next"><span>Obiettivo del ${esc(nx.toLowerCase())}</span><input data-f="prossimo" value="${esc(b.prossimo)}" placeholder="Cosa vuoi aver fatto alla fine?" enterkeyhint="done"></label>` : ""}</section>`;
  const via = b.modo === "modifica" ? `<button class="link rosso" data-a="eliminaP">Elimina il ciclo</button>` : b.modo === "nuovo" ? `<button class="link muto" data-a="scartaF">Scarta${b.durata < 5 ? ", è durato poco" : ""}</button>` : "";
  const dopoB = b.modo === "nuovo" ? "Più tardi" : "Annulla";
  if (G) return `<div class="fb"><div class="testaF"><h2>${esc(titolo)}</h2>${pausa}</div>${quando}<div class="treC">${fatto}${voti}${dopo}</div>
    <div class="bottoni">${via}<span class="tasti"><kbd>1</kbd>–<kbd>0</kbd> voti <kbd>⏎</kbd> salva</span><button class="btn piano" data-a="piuTardi">${dopoB}</button><button class="btn" data-a="salvaF">Salva</button></div></div>`;
  return `<div class="pag senzaTab fb"><div class="testa">${`<button class="link muto" data-a="piuTardi">${dopoB}</button>`}${via}</div><div class="testaF"><h2>${esc(titolo)}</h2>${pausa}</div>${quando}<div class="treC">${fatto}${voti}${dopo}</div>
    <div class="salvaFisso"><button class="btn" data-a="salvaF">Salva</button></div></div>`;
}
function foglioRiga() {
  const f = U.foglio, r = f.r;
  return `<div class="tt"><b>${f.i == null ? "Nuova riga" : "Riga"}</b><button class="link" data-a="chiudiFoglio">Annulla</button></div>
    <div class="duo"><label class="campo"><span>Argomento</span><input data-r="arg" value="${esc(r.arg)}" placeholder="Mappa 6"></label>
      <label class="campo"><span>Cosa</span><input data-r="cosa" value="${esc(r.cosa)}" placeholder="schede"></label></div>
    <div class="duo"><label class="campo"><span>Quante</span><input data-r="q" type="number" inputmode="decimal" min="0" step="any" value="${r.q ?? ""}"></label>
      <label class="campo"><span>Una sola si chiama</span><input data-r="unita" value="${esc(r.unita || "")}" placeholder="scheda"></label></div>
    <label class="campo"><span>Minuti</span><input data-r="min" type="number" inputmode="numeric" min="0" value="${r.min ?? ""}"></label>
    <button class="btn" data-a="salvaRiga">${f.i == null ? "Aggiungi" : "Fatto"}</button>
    ${f.i != null ? `<button class="btn piano" style="color:var(--rosso)" data-a="viaRiga">Togli la riga</button>` : ""}`;
}

// =====================================================================
// COSA STAI FACENDO (foglio: esame e obiettivo del ciclo in corso) e ESAME (editor)
// =====================================================================
function foglioCambia() {
  const f = U.foglio;
  return `<div class="tt"><b>Cosa stai facendo</b><button class="link" data-a="chiudiFoglio">Annulla</button></div>
    <div class="scelteEs">${esami().map(e => `<button class="${f.esame === e.id ? "sel" : ""}" style="${f.esame === e.id ? `background:${colEsame(e)[1]}` : ""}" data-a="esameN" data-id="${e.id}">${esc(e.nome)}</button>`).join("")}</div>
    <label class="campo"><span>Obiettivo</span><input data-n="obiettivo" value="${esc(f.obiettivo)}" placeholder="Cosa vuoi aver fatto alla fine?" enterkeyhint="done"></label>
    <button class="btn" data-a="salvaCambia">Fatto</button>`;
}
function editorEsame() {
  const b = U.bozzaEs, col = COLORI[b.colore] || COLORI.arancio;
  const campo = "width:0;min-width:0";
  return `<div class="pag senzaTab"><div class="testaF"><h2>${b.nuovo ? "Nuovo esame" : "Modifica esame"}</h2><button class="link muto" data-a="chiudiEditor">Annulla</button></div>
    <div class="edG"><section><div class="edF" style="--pas:${col[2]}">${pg(b.forma, col[1], { guance: true })}</div>
    <label class="campo"><span>Nome</span><input data-be="nome" value="${esc(b.nome)}" placeholder="Es. Fisica II"></label>
    <label class="campo"><span>Data dell'esame</span><input type="date" data-be="data" value="${b.data || ""}"></label>
    <div class="campo"><span>Personaggio</span><div class="colori forme">${FORME.map(f => `<button class="${b.forma === f ? "sel" : ""}" data-a="formaEs" data-v="${f}" aria-label="${f}">${pg(f, col[1])}</button>`).join("")}</div></div>
    <div class="campo"><span>Colore</span><div class="colori">${Object.entries(COLORI).map(([k, c]) => `<button class="${b.colore === k ? "sel" : ""}" data-a="coloreEs" data-v="${k}" style="background:${c[1]}" aria-label="${k}"></button>`).join("")}</div></div>
    </section><section><div class="campo"><span>Mappe e argomenti</span><small class="nota">Negli altri nomi scrivi come li chiami a volte (es. «Dipolo, Mappa 6»): l'app li conta insieme. «MT06» e «Mappa 6» li riconosce da sola.</small>
      ${b.argomenti.map((a, i) => `<div class="rigaEd"><input data-ba="${i}" value="${esc(a.nome)}" placeholder="Es. MT06 Dielettrici" aria-label="Nome" style="${campo};flex:1.2">
        <input data-bal="${i}" value="${esc(a.alias || "")}" placeholder="Altri nomi" aria-label="Altri nomi" style="${campo};flex:1"><button class="icona" data-a="viaArg" data-i="${i}" aria-label="Togli">${I.chiudi}</button></div>`).join("")}
      <button class="link" data-a="piuArg">+ Mappa o argomento</button></div>
    <div class="campo"><span>Prove di valutazione</span>
      ${(b.prove || []).map((p, i) => `<div class="rigaEd"><input data-bp="${i}" value="${esc(p.nome)}" placeholder="Es. Conduttori e dielettrici" aria-label="Nome della prova" style="${campo};flex:1.4">
        <input type="date" data-bpd="${i}" value="${p.data || ""}" aria-label="Data della prova" style="${campo};flex:1"><button class="icona" data-a="viaProva" data-i="${i}" aria-label="Togli">${I.chiudi}</button></div>`).join("")}
      <button class="link" data-a="piuProva">+ Prova</button></div></section></div>
    <div class="bottoni salvaFisso">${b.nuovo ? "" : `<button class="link rosso" data-a="eliminaEsame">Elimina l'esame</button>`}<button class="btn" data-a="salvaEsame">Salva</button></div></div>`;
}

// =====================================================================
// IMPOSTAZIONI
// =====================================================================
function impostazioni() {
  const p = prof(), n = p.notifiche || {}, st = P.statoNotifiche(), M = imp(), ia = { modello: "sonnet", tetto: 5, ...(p.ia || {}) };
  const uso = D.leggi("ia:uso:" + L.oggi().slice(0, 7)) || { euro: 0 };
  const statoTesto = { attive: "Attive su questo dispositivo", bloccate: "Bloccate: riattivale dalle impostazioni dell'iPhone", "serve-installazione": "Prima aggiungi l'app alla schermata Home, poi aprila da lì", "non-supportate": "Questo browser non le supporta" }[st] || "";
  const mac = T.mac(), G = grande();
  const tg = (k, t, sotto = "") => `<label class="rigaI"><span>${t}${sotto ? `<small>${sotto}</small>` : ""}</span><input type="checkbox" class="int" data-ip="${k}" ${M[k] ? "checked" : ""}></label>`;
  return `<div class="pag senzaTab"><div class="testaF">${G ? "" : indietroB}<h2>Impostazioni</h2>${G ? `<button class="icona" data-a="indietro" aria-label="Chiudi">${I.chiudi}</button>` : ""}</div>
    <div class="edG"><section><h3>Timer</h3>
      <div class="elenco">${tg("autoPausa", "La pausa parte da sola")}${tg("autoStudio", "Il ciclo dopo la pausa parte da solo")}${tg("schermo", "Tieni lo schermo acceso")}
      ${tg("musica", "Ferma la musica quando suona")}${mac && M.musica ? tg("comandoMac", "Usa il comando «Pausa musica»", "Sul Mac serve il comando rapido: vedi la guida") : ""}</div>
      <h3>Suono</h3><div class="preset">${T.SUONI.map(s => `<button class="${M.suono === s ? "sel" : ""}" data-a="suono" data-v="${s}" aria-pressed="${M.suono === s}">${s}</button>`).join("")}</div>
      <h3>Colore</h3><div class="colori">${Object.entries(PALETTE).map(([k, c]) => `<button class="${(p.colore || "iris") === k ? "sel" : ""}" style="background:${c[1]}" data-a="coloreApp" data-v="${k}" aria-label="${c[0]}"></button>`).join("")}</div></section>
    <section><h3>Notifiche</h3>
      ${st === "da-attivare" ? `<button class="btn" data-a="attivaNotifiche">Attiva le notifiche</button>` : `<div class="nota">${esc(statoTesto)}</div>`}
      <div class="elenco"><label class="rigaI"><span>Fine del ciclo e della pausa</span><input type="checkbox" class="int" data-not="timer" ${n.timer !== false ? "checked" : ""}></label>
        <label class="rigaI"><span>Revisione della domenica</span>${n.domenica !== false ? `<input type="time" data-not="oraDomenica" value="${n.oraDomenica || "18:00"}" aria-label="Ora della revisione">` : ""}<input type="checkbox" class="int" data-not="domenica" ${n.domenica !== false ? "checked" : ""}></label></div>
      <h3>Mentore</h3><div class="elenco"><div class="rigaI"><span>Modello</span><div class="seg">${[["sonnet", "Sonnet"], ["opus", "Opus"]].map(([k, t]) => `<button class="${ia.modello === k ? "sel" : ""}" data-a="modello" data-v="${k}">${t}</button>`).join("")}</div></div>
        <div class="rigaI"><span>Tetto del mese<small>Speso a ${L.MESI[new Date().getMonth()]}: ${L.numero(uso.euro, 2)} €</small></span>
        <div class="passo"><button data-a="tetto" data-d="-1" aria-label="Meno">−</button><b>${ia.tetto} €</b><button data-a="tetto" data-d="1" aria-label="Più">+</button></div></div></div>
      ${G ? `<h3>Tasti</h3><div class="tastiG">${[["N", "scrivi l'obiettivo"], ["Spazio", "ferma o riprendi"], ["F", "schermo intero"], ["M", "mentore"], ["O", "Oggi"], ["D", "Diario"]].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join("")}</div>` : ""}
      <h3>Account</h3><div class="rigaI"><span class="nota">${D.PROVA ? "Modalità prova" : esc(D.chiSei()?.email || "")}</span><button class="link" data-a="esci">${D.PROVA ? "Esci dalla prova" : "Esci"}</button></div></section></div></div>`;
}

// =====================================================================
// MENTORE
// =====================================================================
const chiaveM = () => "mentore:" + L.oggi();
const DOMANDE = ["Cosa noti?", "Cosa cambio domani?", "Sono in linea col piano?"];
function testoMentore(t) {
  const righe2 = (t || "").split("\n"), out = []; let ul = false, fonte = "";
  for (const r of righe2) {
    if (/^\s*fonti?:/i.test(r)) { fonte = r.replace(/^\s*fonti?:\s*/i, ""); continue; }
    const li = r.match(/^\s*[-•*]\s+(.*)/);
    if (li) { if (!ul) { out.push("<ul>"); ul = true; } out.push(`<li>${esc(li[1])}</li>`); continue; }
    if (ul) { out.push("</ul>"); ul = false; }
    if (r.trim()) out.push(`<p>${esc(r)}</p>`);
  }
  if (ul) out.push("</ul>");
  return out.join("") + (fonte ? `<span class="fonte">${esc(fonte)}</span>` : "");
}
function mentore(mac) {
  const st = D.leggi(chiaveM()) || { chat: [] }, N = numeriGiorno(L.oggi());
  const chiesti = st.chat.filter(m => m.ruolo === "io").map(m => m.testo);
  const corpo = st.chat.map(m => m.ruolo === "io" ? `<div class="mia">${esc(m.testo)}</div>` : `<div class="risp">${testoMentore(m.testo)}${m.locale ? `<span class="fonte">Senza IA: ${esc(m.locale)}</span>` : ""}</div>`).join("");
  return `<div class="testa"><div class="chi">${mac ? "" : `<button class="icona" data-a="indietro" aria-label="Indietro">${I.indietro}</button>`}${MASCOTTE()}<h2>Mentore</h2></div>
      <div class="azioniT">${st.chat.length && !U.mPensa ? `<button class="icona" data-a="rigenera" aria-label="Rifai il riepilogo di oggi">${I.aggiorna}</button>` : ""}${mac ? `<button class="icona" data-a="mentoreMac" aria-label="Chiudi il mentore (M)">${I.chiudi}</button>` : ""}</div></div>
        ${corpo || (U.mPensa ? "" : `<div class="risp">${N.n ? "Tocca una domanda o scrivimi." : "Quando avrai fatto qualche ciclo, qui ti dico com'è andata e cosa fare domani."}</div>`)}
    ${U.mPensa ? `<div class="risp pensa">Ci penso…</div>` : ""}
    <div class="chiedi">${DOMANDE.filter(t => !chiesti.includes(t)).map(t => `<button data-a="chiedi" data-t="${t}" ${U.mPensa ? "disabled" : ""}>${t}</button>`).join("")}</div>
    <form class="scrivi" data-form="mentore"><input id="domandaM" placeholder="Chiedi al mentore" aria-label="Chiedi al mentore" enterkeyhint="send" autocomplete="off"><button type="submit" aria-label="Invia" ${U.mPensa ? "disabled" : ""}>${I.invia}</button></form>`;
}
/** i dati che il mentore legge: oggi in dettaglio, le ultime due settimane in breve, il ritmo, il piano */
function contesto() {
  const g = L.oggi(), tutti = cicli(), E = esami(), out = [];
  const descr = c => {
    const e = esameDi(c), rr = righe(c);
    return `- ${L.ora(L.inizioDi(c))} ${e.nome}, ${c.durata}′${c.obiettivo ? `, obiettivo «${c.obiettivo}»` : ""}${c.detto ? `; si era detto «${c.detto}» → ${({ si: "fatto", parte: "in parte", no: "non fatto" })[c.fatto] || "non segnato"}` : ""}
  risultato: ${rr.map(r => `${r.arg ? r.arg + ": " : ""}${r.q ? `${r.q} ${r.cosa || r.unita}` : r.cosa}${r.min ? ` in ${r.min}′` : ""}${r.q && r.min ? ` (${L.minPer(r.min / r.q)} a ${r.unita})` : ""}`).join("; ") || "—"}${c.testo || c.racconto ? `\n  racconto: «${(c.testo || c.racconto).slice(0, 400)}»` : ""}
  qualità ${c.qualita ?? "–"}, emozioni ${c.emozioni ?? "–"}${c.parole?.length ? ` (${c.parole.join(", ")})` : ""}${c.funz ? `\n  ✓ ${c.funz}` : ""}${c.migl ? `\n  ✕ ${c.migl}` : ""}${c.come ? `\n  → ${c.come}` : ""}`;
  };
  const d = L.daISO(g);
  out.push(`OGGI: ${L.GIORNI[d.getDay()]} ${L.titoloGiorno(g).split(" ").slice(1).join(" ")} ${d.getFullYear()}, ore ${L.ora(new Date())}`);
  const oggiC = L.chiusi(L.delGiorno(tutti, g));
  out.push(oggiC.length ? `Pomodori di oggi (${oggiC.length}, ${L.oreMin(L.minutiTot(oggiC))}):\n${oggiC.map(descr).join("\n")}` : "Oggi ancora nessun pomodoro.");
  const ro = ritmoOggi(g);
  if (ro.length) out.push(`Ritmo di oggi rispetto al solito: ${ro.map(r => `${r.unita} ${L.minPer(r.valore)}${r.solito ? ` (di solito ${L.minPer(r.solito)})` : " (prima volta)"}`).join("; ")}`);
  const giorni = [];
  for (let i = 1; i <= 14; i++) { const gg = L.piuGiorni(g, -i), cc = L.chiusi(L.delGiorno(tutti, gg)); if (cc.length) giorni.push(`- ${L.titoloGiorno(gg)}: ${cc.length} pomodori, ${L.oreMin(L.minutiTot(cc))}, qualità ${L.numero(L.media(cc, "qualita"))}; ${[...new Set(cc.map(titoloP))].slice(0, 4).join(" · ")}`); }
  out.push(giorni.length ? `Ultimi 14 giorni:\n${giorni.join("\n")}` : "Negli ultimi 14 giorni nessun pomodoro.");
  for (const e of E) {
    const cc = L.chiusi(tutti.filter(c => c.esame === e.id));
    const gE = e.data ? L.giorniA(e.data) : null;
    const rit = L.ritmo(cc, esameDi);
    out.push(`ESAME ${e.nome}${e.data ? ` — il ${L.dataBreve(e.data)} (${gE >= 0 ? `tra ${gE} giorni` : "passato"})` : ""}: ${cc.length} pomodori in tutto, ${L.oreMin(L.minutiTot(cc))}.${rit.length ? `\n  Ritmo di sempre: ${rit.map(r => `${r.unita} ${L.minPer(r.valore)} (${r.n} volte, tendenza ${({ su: "più veloce", giu: "più lento" })[L.tendenza(r.serie)] || "stabile"})`).join("; ")}` : ""}`);
    const ric = L.ricorrenti(cc).slice(0, 3);
    if (ric.length) out.push(`  Da migliorare più spesso: ${ric.map(x => `«${x.testo}» (${x.n})`).join("; ")}`);
    const pi = D.leggi("piano:" + e.id);
    if (pi?.file?.length) out.push(`  PIANO di ${e.nome} (aggiornato ${L.dataISO(new Date(pi.aggiornato))}):\n${pi.file.map(f => `### ${f.nome}\n${f.testo}`).join("\n").slice(0, 7000)}`);
  }
  const pg2 = D.leggi("piano:generale");
  if (pg2?.file?.length) out.push(`CHI SONO E I MIEI OBIETTIVI:\n${pg2.file.map(f => f.testo).join("\n").slice(0, 4000)}`);
  return out.join("\n\n");
}
function datiLocali() {
  const g = L.oggi(), N = numeriGiorno(g);
  return { n: N.n, ore: L.oreMin(N.min), q: N.q != null ? L.numero(N.q) : "", come: L.promemoria(cicli()),
    ritmo: ritmoOggi(g).filter(r => r.solito).map(r => ({ nome: L.conArticolo(r.unita).toLowerCase(), valore: L.minPer(r.valore), solito: L.minPer(r.solito), verso: r.verso })) };
}
async function chiediMentore(domanda, rifai = false) {
  if (U.mPensa) return;
  const st = rifai ? { chat: [] } : (D.leggi(chiaveM()) || { chat: [] });
  if (domanda) st.chat.push({ ruolo: "io", testo: domanda });
  D.scrivi(chiaveM(), st);
  U.mPensa = true; render(); scorriMentore();
  const r = await IA.chiama("mentore", { contesto: contesto(), chat: domanda ? st.chat.slice(0, -1) : [], domanda: domanda || "" });
  U.mPensa = false;
  const ora = D.leggi(chiaveM()) || st;
  if (r.ok && r.testo) ora.chat.push({ ruolo: "mentore", testo: r.testo });
  else if (!domanda) ora.chat.push({ ruolo: "mentore", testo: IA.mentoreLocale(datiLocali()), locale: IA.motivo(r.errore).toLowerCase() });
  else ora.chat.push({ ruolo: "mentore", testo: r.errore === "tetto" ? "Questo mese hai raggiunto il tetto di spesa che hai scelto: puoi alzarlo nelle Impostazioni." : `${IA.motivo(r.errore)}: per ora non posso rispondere alle domande. Ti dico solo i numeri: ${IA.mentoreLocale(datiLocali())}`, locale: r.errore === "tetto" ? "" : IA.motivo(r.errore).toLowerCase() });
  D.scrivi(chiaveM(), ora);
  render(); scorriMentore();
}
const scorriMentore = () => { const c = grande() ? $(".macR") : $(".schermo"); if (c) c.scrollTop = c.scrollHeight; };
/** apre il mentore: se oggi ci sono pomodori e non c'è ancora il riepilogo, lo chiede */
function avviaMentore() {
  const st = D.leggi(chiaveM());
  if (!st?.chat?.length && numeriGiorno(L.oggi()).n && !U.mPensa) chiediMentore("");
}

// =====================================================================
// iPAD E MAC
// =====================================================================
function lato() {
  const v = U.vista;
  const voce = (k, n, ic, tasto) => `<button class="voce ${v === k ? "on" : ""}" data-a="vai" data-v="${k}" title="${n} (${tasto})">${ic}<span>${n}</span></button>`;
  return `<aside class="macL"><div class="marchio">${MASCOTTE()}<span>Autoregolazione</span></div>
    ${voce("oggi", "Oggi", I.oggi, "O")}${voce("diario", "Diario", I.diario, "D")}
    <div class="gruppo"><span>Esami</span><button data-a="nuovoEsame" aria-label="Nuovo esame" title="Nuovo esame">${I.piu}</button></div>
    ${esami().map(e => { const m = L.minutiTot(L.chiusi(cicli().filter(c => c.esame === e.id))); return `<button class="voce ${v === "esame" && U.esame === e.id ? "on" : ""}" data-a="apriEsame" data-id="${e.id}" title="${esc(e.nome)}">${pg(e.forma, colEsame(e)[1], umore(8))}<span>${esc(e.nome)}</span>${m ? `<em>${Math.round(m / 60)}h</em>` : ""}</button>`; }).join("")}
    <div class="fondo">${v === "oggi" ? "" : miniTimer("latoT")}
      <button class="voce ${U.mentChiuso ? "" : "on"}" data-a="mentoreMac" title="Mentore (M)">${MASCOTTE()}<span>Mentore</span></button>
      <button class="voce" data-a="impostazioni" title="Impostazioni">${I.ingr}<span>Impostazioni</span></button></div></aside>`;
}
/** tutte le pagine del Mac: zona principale + colonna di destra (il mentore prende il posto della colonna, il resto non si muove) */
function vistaGrande() {
  const v = U.vista, e = v === "esame" ? esame(U.esame) : null;
  let centro, destra;
  if (v === "diario") { centro = `<div class="interno">${vistaDiario()}</div>`; destra = colonnaGiorno(U.giorno); }
  else if (e) { const p = paginaEsame(e); centro = `${p.testa}<div class="interno">${p.principale}</div>`; destra = p.lato; }
  else { centro = esami().length ? palco() : primoEsame(); destra = colonnaGiorno(L.oggi()); }
  return `<div class="grande">${lato()}<main class="macC ${e ? "esame" : v === "diario" ? "diario" : "oggi"}">${centro}</main><aside class="macR ${U.mentChiuso ? "" : "ment"}">${U.mentChiuso ? destra : mentore(true)}</aside></div>`;
}

// =====================================================================
// DISEGNO
// =====================================================================
function schermoHtml(s) {
  switch (s.tipo) {
    case "timer": { const t = timer(); return t.fase ? `<div class="timer" role="dialog" aria-label="Timer">${palcoVa(t, true)}</div>` : ""; }
    case "fb": return U.fb ? feedback() : "";
    case "esame": { const e = esame(s.id); if (!e) return ""; const p = paginaEsame(e); return `<div class="pag senzaTab"><div class="testa">${indietroB}</div>${p.testa}${p.principale}${p.lato}</div>`; }
    case "piano": { const p = D.leggi("piano:" + s.id), f = p?.file?.[s.i]; return f ? `<div class="pag senzaTab">${grande() ? "" : `<div class="testa"><button class="icona" data-a="indietro" aria-label="Indietro">${I.indietro}</button></div>`}${mdHtml(f.testo)}</div>` : ""; }
    case "mentore": return `<div class="pag senzaTab ment">${mentore(false)}</div>`;
    case "impo": return impostazioni();
    case "editor": return U.bozzaEs ? editorEsame() : "";
  }
  return "";
}
function render() {
  applicaColore();
  const G = grande();
  const pos = {}; for (const s of [".schermo", ".macC", ".macR", ".modale > .scatola", ".foglio"]) { const el = $(s); if (el) pos[s] = el.scrollTop; }
  const yPag = scrollY, xE = $(".scegliE")?.scrollLeft;
  const conMini = timer().fase ? "conMini" : "";
  let base = G ? vistaGrande() : U.vista === "diario" ? `<div class="pag ${conMini}">${vistaDiario()}</div>${miniTimer()}${barraTab()}` : U.vista === "esami" ? vistaEsami() : vistaOggi();
  let su = "";
  const s = sopra();
  if (s) {
    const h = schermoHtml(s);
    if (!h) { U.schermi.pop(); return render(); }
    if (s.tipo === "timer") su = h;
    else if (G) su = `<div class="modale" data-a="fuori"><div class="scatola ${{ fb: "largo", impo: "medio", editor: "medio" }[s.tipo] || ""}" role="dialog" aria-modal="true">${h}</div></div>`;
    else su = `<div class="schermo" role="dialog" aria-modal="true">${h}</div>`;
  }
  let fo = "";
  if (U.foglio) fo = `<div class="velo" data-a="chiudiFoglio"></div><div class="foglio" role="dialog" aria-modal="true"><span class="maniglia"></span>${U.foglio.tipo === "riga" ? foglioRiga() : U.foglio.tipo === "cambia" ? foglioCambia() : foglioConferma()}</div>`;
  const fuoco = document.activeElement, idF = fuoco?.matches?.("input, textarea") ? (fuoco.id || fuoco.dataset.f || fuoco.dataset.r || fuoco.dataset.n) : null;
  const sel = idF ? [fuoco.selectionStart, fuoco.selectionEnd] : null;
  app.innerHTML = base + su + fo + (U.toast ? `<div class="toast" role="status">${esc(U.toast)}</div>` : "");
  for (const k in pos) { const el = $(k); if (el && U.tienePos !== false) el.scrollTop = pos[k]; }
  U.tienePos = true;
  if (!G && !s) scrollTo(0, yPag);
  const sE = $(".scegliE"); if (sE) sE.scrollLeft = xE ?? Math.max(0, (sE.querySelector(".sel")?.offsetLeft || 0) - 40);
  if (idF) { const el = document.getElementById(idF) || $(`[data-f="${idF}"], [data-r="${idF}"], [data-n="${idF}"]`); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(...sel); } catch { /* campi numero */ } } }
  bloccaSfondo();
  aggiornaSchermoAcceso();
}
function foglioConferma() {
  const f = U.foglio;
  return `<div class="tt"><b>${esc(f.titolo)}</b></div><p>${esc(f.testo)}</p><button class="btn rosso" data-a="confermaSi">${esc(f.ok)}</button><button class="btn piano" data-a="chiudiFoglio">Annulla</button>`;
}
const chiedi = (titolo, testo, ok, azione) => { U.foglio = { tipo: "conferma", titolo, testo, ok, azione }; render(); };
let fermoA = null;
function bloccaSfondo() {
  const serve = !grande() && !!(U.foglio || sopra());
  const b = document.body;
  if (serve && fermoA === null) { fermoA = scrollY; Object.assign(b.style, { position: "fixed", top: -fermoA + "px", left: "0", right: "0", overflow: "hidden" }); }
  else if (!serve && fermoA !== null) { const y = fermoA; fermoA = null; Object.assign(b.style, { position: "", top: "", left: "", right: "", overflow: "" }); scrollTo(0, y); }
}
let toastT;
function mostra(t) { U.toast = t; render(); clearTimeout(toastT); toastT = setTimeout(() => { U.toast = ""; render(); }, 2200); }

// ---------- notifiche programmate ----------
let avvisiT;
function aggiornaAvvisi() {
  clearTimeout(avvisiT);
  avvisiT = setTimeout(() => {
    const lista = L.avvisi(cicli().map(c => ({ ...c, nomeEsame: esame(c.esame)?.nome })), prof());
    const t = timer(), n = prof().notifiche || {};
    if (t.fase && t.va && t.fine && n.timer !== false) {
      lista.push(t.fase === "studio"
        ? { chiave: "timer:" + t.fine, invio_alle: new Date(t.fine), titolo: t.s.tot > 1 ? `Ciclo ${t.s.k} finito` : "Ciclo finito", testo: "Com'è andato? Compila il ciclo." }
        : { chiave: "timer:" + t.fine, invio_alle: new Date(t.fine), titolo: "Pausa finita", testo: t.prossimo ? `Si riparte: ${t.prossimo}` : "Si riparte." });
    }
    P.programmaAvvisi(lista).catch(() => { });
  }, 800);
}

// =====================================================================
// IL BATTITO DEL TIMER (ogni secondo)
// =====================================================================
function battito() {
  const t = timer();
  if (t.fase && t.va) {
    const I2 = imp(), { t: n, eventi } = T.avanza(t, I2);
    if (eventi.length) {
      D.scrivi("timer", n); aggiornaAvvisi();
      const fine = new Date(t.fine).getTime(), recente = Date.now() - fine < 90000;
      if (recente) T.segnale(I2);
      const st = eventi.find(e => e.tipo === "studioFinito");
      if (st && recente && !U.fb) apriFeedback(nuovaBozza({ ...st.pomodoro, pend: st.pomodoro.inizio, durata: st.pomodoro.min }, "nuovo"));
      else render();
      return;
    }
  }
  // solo i numeri, senza ridisegnare
  const r = T.resta(t);
  document.querySelectorAll("[data-resta]").forEach(el => { el.textContent = mmss(r); });
  const fr = t.durata ? r / t.durata : 0;
  $$("[data-arco]").forEach(el => { const Lc = +el.dataset.arco; el.setAttribute("stroke-dashoffset", (Lc * (1 - fr)).toFixed(1)); });
  if (t.fase) {
    $$(".va [data-grande]").forEach(el => el.setAttribute("stroke-dashoffset", (L_Q * (1 - fracT(t, r))).toFixed(1)));
    $$("[data-prog]").forEach(el => { el.style.width = ((1 - fr) * 100).toFixed(1) + "%"; });
    $$("[data-fine]").forEach(el => { el.textContent = oraMs(T.fineSerie(t)); });
  } else if (new Date().getSeconds() === 0) vivo();
  if (t.fase) document.title = `${mmss(r)} · ${t.fase === "studio" ? "Studio" : "Pausa"}`; else if (document.title !== "Autoregolazione") document.title = "Autoregolazione";
}
/** aggiorna la preparazione della serie senza ridisegnare la pagina (mentre scrivi un numero o giri la rotella) */
function vivo() {
  const w = $("#avVivo"); if (!w) return;
  w.innerHTML = vivoHtml();
  const s = serieAv(), fr = fracMin(s.min), ore = scala(s.min * 60) / 3600, [x, y] = puntoQ(fr, R_Q);
  $(".fermo [data-grande]")?.setAttribute("stroke-dashoffset", (L_Q * (1 - fr)).toFixed(1));
  const m = $("[data-maniglia]"); if (m) { m.setAttribute("cx", x); m.setAttribute("cy", y); }
  $$(".fermo .quad text").forEach((el, i) => { el.textContent = (i + 1) * 5 * ore; });
  $$(".rapidi button").forEach(b => b.classList.toggle("sel", +b.dataset.v === s.min));
}
function aggiornaSchermoAcceso() {
  const t = timer(), vede = grande() || (U.vista === "oggi" && !U.schermi.length);
  T.schermo(!!(imp().schermo && t.fase && t.va && vede));
}

// =====================================================================
// AZIONI
// =====================================================================
const toglieDa = (t, inizio) => ({ ...t, daCompilare: (t.daCompilare || []).filter(p => p.inizio !== inizio) });
async function dividiTesto() {
  const b = U.fb; if (!b) return;
  const testo = b.testo.trim();
  if (!testo || testo === b.diviso) return;
  b.diviso = testo; b.pensa = true; b.aviso = ""; render();
  const tutti = cicli(), args = [...new Set([...(esame(b.esame)?.argomenti || []).map(a => a.nome), ...tutti.flatMap(c => righe(c).map(r => (r.arg || "").trim())).filter(Boolean).slice(-40)])];
  const unita = [...new Set(tutti.flatMap(c => righe(c).map(r => (r.unita || "").trim())).filter(Boolean))];
  const r = await IA.chiama("dividi", { testo, esame: esame(b.esame)?.nome || "", durata: b.durata, argomenti: args, unita });
  if (U.fb !== b) return;
  const d = r.ok ? r.dati : IA.dividiLocale(testo, args);
  b.pensa = false;
  const rr = (d.righe || []).map(x => ({ arg: (x.arg || "").trim(), cosa: (x.cosa || "").trim(), q: x.q ?? null, unita: x.unita ? x.unita.trim().toLowerCase() : null, min: x.min ?? null }));
  if (rr.length === 1 && rr[0].min == null) rr[0].min = b.durata;       // una cosa sola = tutto il pomodoro
  b.righe = rr; b.aMano = false;
  if (!r.ok) b.aviso = rr.length ? "" : IA.motivo(r.errore) === "Modalità prova" ? "" : `${IA.motivo(r.errore)}: aggiungi le righe a mano`;
  for (const k of ["funz", "migl", "come"]) if (!b[k].trim() && d[k]) b[k] = d[k];
  render();
}
let riconosci = null;
const AZ = {
  vai: d => { U.vista = d.v; U.schermi = []; if (d.v === "diario") { U.giorno = L.oggi(); allineaDiario(); } U.tienePos = false; render(); scrollTo(0, 0); const c = $(".macC"); if (c) c.scrollTop = 0; },
  dvista: d => { U.dvista = d.v; allineaDiario(); render(); },
  indietro: () => chiudi(),
  fuori: (d, el, e) => { if (e.target === el) AZ.chiudiSopra(); },
  chiudiSopra: () => { const s = sopra(); if (!s) return; if (s.tipo === "fb") return AZ.piuTardi(); if (s.tipo === "editor") return AZ.chiudiEditor(); chiudi(); },
  impostazioni: () => apri({ tipo: "impo" }),
  giorno: d => { U.giorno = d.g; render(); },
  mese: d => {
    const [y, m] = U.mese.split("-").map(Number), x = new Date(y, m - 1 + +d.d, 1); U.mese = `${x.getFullYear()}-${due(x.getMonth() + 1)}`;
    U.giorno = L.oggi().startsWith(U.mese) ? L.oggi() : U.mese + "-01"; render();
  },
  sett: d => { U.sett = L.piuGiorni(U.sett, +d.d); U.giorno = L.oggi() >= U.sett && L.oggi() <= L.piuGiorni(U.sett, 6) ? L.oggi() : L.piuGiorni(U.giorno, +d.d); render(); },
  apriEsame: d => { U.filtro = 0; if (grande()) { U.vista = "esame"; U.esame = d.id; U.schermi = []; U.tienePos = false; render(); } else apri({ tipo: "esame", id: d.id }); },
  filtro: d => { U.filtro = +d.i; render(); },
  esitoProva: d => { const e = esame(d.e), p = (e?.prove || []).find(x => x.id === d.id); if (!p) return; p.esito = { "": "si", si: "no", no: null }[p.esito || ""]; salvaEsame(e); render(); },
  apriPiano: d => apri({ tipo: "piano", id: d.id, i: +d.i }),
  mentore: () => { if (grande()) { U.mentChiuso = false; render(); } else apri({ tipo: "mentore" }); avviaMentore(); },
  mentoreMac: () => { if (!grande()) return AZ.mentore(); U.mentChiuso = !U.mentChiuso; render(); if (!U.mentChiuso) avviaMentore(); },
  chiedi: d => chiediMentore(d.t),
  rigenera: () => chiediMentore("", true),

  // --- timer ---
  /** N: vai su Oggi e scrivi l'obiettivo (Invio = inizia) */
  nuovoP: () => {
    if (!esami().length) return AZ.nuovoEsame();
    AZ.vai({ v: "oggi" }); $("#av-ob")?.focus();
  },
  avE: d => { av().esame = d.id; render(); },
  avS: d => { av()[d.k] = +d.v; render(); },
  /** − e +: di 1 sotto il 5 (e per i cicli), se no di 5 in 5 */
  avPiu: d => {
    const x = av(), v = T.limita(d.k, x[d.k]), su = +d.d > 0, uno = d.k === "tot" || d.k === "ogni" || (su ? v < 5 : v <= 5);
    x[d.k] = T.limita(d.k, uno ? v + (su ? 1 : -1) : su ? Math.floor(v / 5) * 5 + 5 : Math.ceil(v / 5) * 5 - 5); render();
  },
  iniziaP: () => {
    const a = av(), s = serieAv(); if (timer().fase) return render();
    T.sblocca();
    D.scrivi("profilo", { ...prof(), ultimoEsame: a.esame, serie: s });
    scriviTimer(T.inizia(timer(), a.esame, a.obiettivo.trim(), s));
    U.av = null; document.activeElement?.blur?.();
    render(); if (!grande()) scrollTo(0, 0);
  },
  totT: d => { const t = timer(); if (!t.fase) return; scriviTimer(T.cambiaTot(t, +d.d)); render(); },
  cambiaP: () => { const t = timer(); U.foglio = { tipo: "cambia", esame: t.esame, obiettivo: t.obiettivo || "" }; render(); },
  esameN: d => { U.foglio.esame = d.id; render(); },
  salvaCambia: () => {
    const f = U.foglio, t = timer(); if (!f) return;
    if (t.fase) { scriviTimer({ ...t, esame: f.esame, obiettivo: f.obiettivo.trim() }); D.scrivi("profilo", { ...prof(), ultimoEsame: f.esame }); }
    U.foglio = null; render();
  },
  apriTimer: () => AZ.vai({ v: "oggi" }),
  /** F: il palco a tutto schermo (Mac) */
  pienoT: () => { if (sopra()?.tipo === "timer") return chiudi(); if (timer().fase && grande()) { U.schermi = []; apri({ tipo: "timer" }); } },
  playT: () => { const t = timer(); if (!t.fase) return; T.sblocca(); scriviTimer(T.pausaRiprendi(t)); render(); },
  piu5: () => { const t = timer(); if (!t.fase) return; scriviTimer(T.piu5(t)); mostra("5 minuti in più"); },
  stopT: () => {
    const t = timer(); if (t.fase !== "studio") return;
    const { t: n, eventi } = T.terminaStudio(t, imp()); scriviTimer(n);
    const p = eventi.find(e => e.tipo === "studioFinito")?.pomodoro;
    if (p) apriFeedback(nuovaBozza({ ...p, pend: p.inizio, durata: p.min }, "nuovo")); else render();
  },
  saltaT: () => { T.sblocca(); const t = timer(); scriviTimer(T.saltaPausa(t, imp())); if (!timer().fase) U.schermi = U.schermi.filter(s => s.tipo !== "timer"); render(); },
  finisciT: () => AZ.esciT(),
  /** esci dai cicli quando vuoi: il timer si ferma. Se stavi studiando, quel pezzo va nel feedback (meno di 1′: non conta) */
  esciT: () => {
    const t = timer(); if (!t.fase) return;
    const via = () => { U.schermi = U.schermi.filter(s => s.tipo !== "timer"); };
    if (t.fase !== "studio") { scriviTimer(T.finisci(t)); via(); render(); return mostra("Timer fermo. Riparti quando vuoi"); }
    const fatti = (t.durata - T.resta(t)) / 60;
    if (fatti < 1) { scriviTimer(T.finisci(t)); via(); render(); return mostra("Timer fermo"); }
    chiedi("Esci dai cicli?", `Il timer si ferma. I ${Math.round(fatti)}′ di adesso vanno nel feedback.`, "Esci", () => {
      const { t: n, eventi } = T.terminaStudio(t, imp()); scriviTimer(T.finisci(n)); via();
      const p = eventi.find(e => e.tipo === "studioFinito")?.pomodoro;
      if (p) apriFeedback(nuovaBozza({ ...p, pend: p.inizio, durata: p.min }, "nuovo")); else render();
    });
  },
  compila: d => {
    const p = (timer().daCompilare || []).find(x => x.inizio === d.i); if (!p) return render();
    apriFeedback(nuovaBozza({ ...p, pend: p.inizio, durata: p.min }, "nuovo"));
  },
  suono: d => { salvaImp({ suono: d.v }); T.prova(d.v); },

  // --- fine pomodoro ---
  apriP: d => {
    const c = ciclo(d.id); if (!c) return;
    if (c.stato === "aperto") return apriFeedback(nuovaBozza({ ...c, durata: c.durataPrevista || 45, righe: righe(c), qualita: null, emozioni: null }, "modifica"));
    apriFeedback(nuovaBozza({ ...c, testo: c.testo ?? c.racconto ?? "", righe: righe(c) }, "modifica"));
  },
  passato: d => {
    const E = esami(); if (!E.length) return AZ.nuovoEsame();
    const g = d.g || L.oggi(), ora = g === L.oggi() ? new Date(Date.now() - serieAv().min * 60000) : new Date(`${g}T15:00`);
    ora.setMinutes(Math.floor(ora.getMinutes() / 5) * 5, 0, 0);
    const ult = prof().ultimoEsame;
    apriFeedback(nuovaBozza({ esame: E.some(e => e.id === ult) ? ult : E[0].id, inizio: ora.toISOString(), durata: serieAv().min }, "passato"));
  },
  treF: d => { U.fb[d.k] = U.fb[d.k] === d.v ? null : d.v; render(); },
  scartaF: () => {
    const b = U.fb; if (!b) return;
    // in pausa, subito dopo quel ciclo: non conta e dopo la pausa si rifà lo stesso
    const rifai = t => t.fase === "pausa" && b.blocco === `Ciclo ${t.s.k}`;
    chiedi("Scartare il ciclo?", rifai(timer()) ? "Non finisce nel diario e dopo la pausa lo rifai." : "Non finisce nel diario.", "Scarta", () => {
      if (b.pend) {
        const t = toglieDa(timer(), b.pend);
        scriviTimer(rifai(t) ? { ...t, s: { ...t.s, k: t.s.k - 1 } } : t);
      }
      U.fb = null; U.schermi = U.schermi.filter(s => s.tipo !== "fb"); mostra("Scartato"); });
  },
  votoF: d => { U.fb[d.k] = +d.v; U.fb.attivo = d.k === "q" ? "e" : "q"; render(); },
  parolaF: d => { const p = U.fb.parole, i = p.indexOf(d.p); i >= 0 ? p.splice(i, 1) : p.push(d.p); render(); },
  durF: d => { U.fb.durata = Math.max(5, Math.min(240, U.fb.durata + +d.d)); render(); },
  riordina: () => { U.fb.diviso = ""; dividiTesto(); },
  nuovaRiga: () => { U.foglio = { tipo: "riga", i: null, r: { arg: U.fb.righe[U.fb.righe.length - 1]?.arg || "", cosa: "", q: null, unita: "", min: null } }; render(); },
  modRiga: d => { U.foglio = { tipo: "riga", i: +d.i, r: { ...U.fb.righe[+d.i] } }; render(); },
  salvaRiga: () => {
    const f = U.foglio, r = { arg: (f.r.arg || "").trim(), cosa: (f.r.cosa || "").trim(), q: f.r.q || null, unita: (f.r.unita || "").trim().toLowerCase() || null, min: f.r.min || null };
    if (!r.arg && !r.cosa) return mostra("Scrivi almeno l'argomento o cosa hai fatto");
    if (r.q && !r.unita) r.unita = r.cosa.toLowerCase();
    if (f.i == null) U.fb.righe.push(r); else U.fb.righe[f.i] = r;
    U.fb.aMano = true; U.foglio = null; render();
  },
  viaRiga: () => { U.fb.righe.splice(U.foglio.i, 1); U.fb.aMano = true; U.foglio = null; render(); },
  mic: () => {
    const b = U.fb, SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (b.rec && riconosci) { riconosci.stop(); return; }
    if (!SR) { $("#testoF")?.focus(); return mostra(T.mac() ? "Premi due volte fn per dettare" : "Usa il microfono della tastiera"); }
    riconosci = new SR(); riconosci.lang = "it-IT"; riconosci.continuous = true; riconosci.interimResults = true;
    const inizio = b.testo ? b.testo.trim() + " " : "";
    riconosci.onresult = e => { b.testo = inizio + [...e.results].map(x => x[0].transcript).join(" ").trim(); const ta = $("#testoF"); if (ta) ta.value = b.testo; };
    riconosci.onend = () => { b.rec = false; riconosci = null; render(); dividiTesto(); };
    riconosci.onerror = () => { b.rec = false; riconosci = null; render(); };
    b.rec = true; render(); riconosci.start();
  },
  piuTardi: () => {
    if (riconosci) riconosci.abort();
    const b = U.fb;
    if (b?.modo === "nuovo") U.rimandati.add(b.pend);
    U.fb = null; U.schermi = U.schermi.filter(s => s.tipo !== "fb"); render();
  },
  salvaF: () => {
    const b = U.fb; if (!b) return;
    if (b.pensa) return mostra("Un attimo, sto mettendo in ordine");
    if (b.q == null || b.e == null) { b.attivo = b.q == null ? "q" : "e"; render(); return mostra(b.q == null ? "Scegli la qualità" : "Scegli le emozioni"); }
    const base = b.id ? ciclo(b.id) || {} : {};
    const c = {
      ...base, esame: b.esame, inizio: b.inizio, durataPrevista: base.durataPrevista ?? b.durata, durata: b.durata, stato: "chiuso", pomo: true,
      obiettivo: (b.obiettivo || "").trim(), ragg: b.ragg, detto: b.detto || "", fatto: b.fatto, testo: b.testo.trim(), racconto: b.testo.trim(),
      ...(b.blocco ? { blocco: b.blocco } : {}),
      righe: b.righe, qualita: b.q, emozioni: b.e, parole: b.parole, funz: b.funz.trim(), migl: b.migl.trim(), come: b.come.trim(),
    };
    const id = b.id || nuovoId(); D.scrivi("ciclo:" + id, c);
    let tm = b.pend ? toglieDa(timer(), b.pend) : timer();
    // l'obiettivo del ciclo dopo: va al ciclo in corso (se non ne ha uno) o al prossimo
    const pr = (b.prossimo || "").trim();
    if (b.modo === "nuovo" && pr) tm = tm.fase === "studio" ? (tm.obiettivo ? tm : { ...tm, obiettivo: pr }) : { ...tm, prossimo: pr };
    if (b.pend || (b.modo === "nuovo" && pr)) scriviTimer(tm);
    D.scrivi("profilo", { ...prof(), ultimoEsame: b.esame });
    U.fb = null; U.schermi = U.schermi.filter(s => s.tipo !== "fb");
    mostra("Salvato");
  },
  eliminaP: () => chiedi("Eliminare il ciclo?", "Non si può tornare indietro.", "Elimina", () => { D.scrivi("ciclo:" + U.fb.id, null); U.fb = null; U.schermi = U.schermi.filter(s => s.tipo !== "fb"); render(); }),

  // --- fogli ---
  chiudiFoglio: () => { U.foglio = null; render(); },
  confermaSi: () => { const a = U.foglio?.azione; U.foglio = null; a?.(); },

  // --- esami ---
  nuovoEsame: () => { U.bozzaEs = { nuovo: true, id: nuovoId(), nome: "", data: "", forma: FORME[esami().length % FORME.length], colore: Object.keys(COLORI)[(esami().length + 2) % 8], argomenti: [], prove: [] }; apri({ tipo: "editor" }); },
  modEsame: d => { const e = esame(d.id); if (!e) return; U.bozzaEs = { ...e, argomenti: (e.argomenti || []).map(a => ({ ...a })), prove: (e.prove || []).map(p => ({ ...p })) }; apri({ tipo: "editor" }); },
  formaEs: d => { U.bozzaEs.forma = d.v; render(); },
  coloreEs: d => { U.bozzaEs.colore = d.v; render(); },
  piuArg: () => { U.bozzaEs.argomenti.push({ id: nuovoId(), nome: "", alias: "" }); render(); setTimeout(() => [...document.querySelectorAll("[data-ba]")].pop()?.focus(), 30); },
  viaArg: d => { U.bozzaEs.argomenti.splice(+d.i, 1); render(); },
  piuProva: () => { (U.bozzaEs.prove ||= []).push({ id: nuovoId(), nome: "", data: "", esito: null }); render(); setTimeout(() => [...document.querySelectorAll("[data-bp]")].pop()?.focus(), 30); },
  viaProva: d => { U.bozzaEs.prove.splice(+d.i, 1); render(); },
  chiudiEditor: () => { U.bozzaEs = null; U.schermi = U.schermi.filter(s => s.tipo !== "editor"); render(); },
  salvaEsame: () => {
    const b = U.bozzaEs, nome = (b.nome || "").trim();
    if (!nome) return mostra("Scrivi il nome dell'esame");
    const { nuovo, ...e } = b;
    e.nome = nome; e.argomenti = b.argomenti.filter(a => (a.nome || "").trim()).map(a => ({ ...a, nome: a.nome.trim(), alias: (a.alias || "").trim() }));
    e.prove = (b.prove || []).filter(p => (p.nome || "").trim()).map(p => ({ ...p, nome: p.nome.trim() }));
    e.materiali = e.materiali || [];
    if (nuovo) e.ordine = esami().length;
    salvaEsame(e);
    U.bozzaEs = null; U.schermi = U.schermi.filter(s => s.tipo !== "editor");
    if (nuovo) { if (grande()) { U.vista = "esame"; U.esame = e.id; } else { U.vista = "esami"; U.schermi = [{ tipo: "esame", id: e.id }]; } }
    render();
  },
  eliminaEsame: () => {
    const id = U.bozzaEs.id, n = cicli().filter(c => c.esame === id).length;
    chiedi("Eliminare l'esame?", n ? `Si cancellano anche i suoi ${n} cicli. Non si può tornare indietro.` : "Non si può tornare indietro.", "Elimina", () => {
      cicli().filter(c => c.esame === id).forEach(c => D.scrivi("ciclo:" + c.id, null));
      D.scrivi("esame:" + id, null);
      U.bozzaEs = null; U.schermi = []; if (U.vista === "esame") U.vista = "oggi";
      render();
    });
  },

  // --- impostazioni ---
  coloreApp: d => { D.scrivi("profilo", { ...prof(), colore: d.v }); render(); },
  modello: d => { D.scrivi("profilo", { ...prof(), ia: { tetto: 5, ...(prof().ia || {}), modello: d.v } }); render(); },
  tetto: d => { const ia = { modello: "sonnet", tetto: 5, ...(prof().ia || {}) }; ia.tetto = Math.max(1, Math.min(30, ia.tetto + +d.d)); D.scrivi("profilo", { ...prof(), ia }); render(); },
  attivaNotifiche: async () => {
    try { await P.attivaNotifiche(); aggiornaAvvisi(); mostra("Notifiche attive"); }
    catch (e) { mostra(e.message === "Permesso non concesso" ? "Permesso non concesso" : "Non sono riuscito ad attivarle"); }
  },
  esci: async () => { if (D.PROVA) { location.href = location.pathname; return; } await D.esci(); location.reload(); },
};
/** settimana e mese del Diario seguono il giorno scelto */
function allineaDiario() { U.sett = L.lunedi(U.giorno); U.mese = U.giorno.slice(0, 7); }
function salvaImp(x) { D.scrivi("profilo", { ...prof(), pomodoro: { ...imp(), ...x } }); render(); }

// ---------- eventi ----------
app.addEventListener("click", e => {
  if (e.target.closest("a[href]")) return;               // i link (es. nel piano) si aprono e basta
  const t = e.target.closest("[data-a]");
  if (!t || t.disabled) return;
  if (t.dataset.a === "fuori" && e.target !== t) return;   // lo sfondo chiude solo se tocchi lo sfondo, non quello che c'è dentro
  const f = AZ[t.dataset.a];
  if (f) { e.preventDefault(); f(t.dataset, t, e); }
});
app.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.dataset.form === "mentore") { const i = $("#domandaM"), q = i.value.trim(); if (q) { i.value = ""; chiediMentore(q); } }
});
app.addEventListener("input", e => {
  const t = e.target, d = t.dataset;
  if (d.f && U.fb) U.fb[d.f] = t.value;
  if (d.r && U.foglio?.tipo === "riga") U.foglio.r[d.r] = t.type === "number" ? (t.value === "" ? null : Number(t.value.replace(",", "."))) : t.value;
  if (d.n && U.foglio?.tipo === "cambia") U.foglio[d.n] = t.value;
  if (d.avo !== undefined) av().obiettivo = t.value;
  // un numero scritto a mano: niente ridisegno, se no si perde il cursore
  if (d.avn && t.value !== "") {
    av()[d.avn] = T.limita(d.avn, t.value); vivo();
  }
  if (d.be !== undefined && U.bozzaEs) U.bozzaEs[d.be] = t.value;
  if (d.ba !== undefined && U.bozzaEs) U.bozzaEs.argomenti[+d.ba].nome = t.value;
  if (d.bal !== undefined && U.bozzaEs) U.bozzaEs.argomenti[+d.bal].alias = t.value;
  if (d.bp !== undefined && U.bozzaEs) U.bozzaEs.prove[+d.bp].nome = t.value;
  if (d.bpd !== undefined && U.bozzaEs) U.bozzaEs.prove[+d.bpd].data = t.value;
});
app.addEventListener("change", e => {
  const t = e.target, d = t.dataset;
  // dopo un attimo: se no il tocco sul campo successivo andrebbe perso (la pagina si ridisegna sotto il dito)
  if (d.f === "testo") setTimeout(dividiTesto, 350);
  if (d.avn) setTimeout(render, 200);
  if (d.esf !== undefined && U.fb) { U.fb.esame = t.value; render(); }
  if (d.q && U.fb) {
    const v = new Date(U.fb.inizio), [a, m, g] = d.q === "data" ? t.value.split("-").map(Number) : [v.getFullYear(), v.getMonth() + 1, v.getDate()];
    const [h, mi] = d.q === "ora" ? t.value.split(":").map(Number) : [v.getHours(), v.getMinutes()];
    if (a && h != null) U.fb.inizio = new Date(a, m - 1, g, h, mi).toISOString();
    U.fb.detto = dettoPrima(U.fb.inizio, U.fb.id);
    render();
  }
  if (d.ip && t.type === "checkbox") salvaImp({ [d.ip]: t.checked });
  if (d.not) { const p = prof(), n = { ...(p.notifiche || {}) }; n[d.not] = t.type === "checkbox" ? t.checked : t.value; D.scrivi("profilo", { ...p, notifiche: n }); aggiornaAvvisi(); render(); }
});
// la maniglia del quadrante: la giri e scegli i minuti, di 5 in 5
app.addEventListener("pointerdown", e => {
  if (!e.target.closest?.("[data-maniglia]")) return;
  e.preventDefault();
  const q = $(".fermo .quad").getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2;
  const gira = ev => {
    const g = (Math.atan2(ev.clientX - cx, cy - ev.clientY) / (2 * Math.PI) + 1) % 1, ora = scala(serieAv().min * 60) / 60;
    let m = Math.round(g * ora / 5) * 5; const prima = serieAv().min;
    if (m === 0 || Math.abs(m - prima) > ora / 2) m = prima > ora / 2 ? ora : 5;     // non salta da 60 a 5 passando dalle 12
    if (m !== prima) { av().min = m; $("#av-min").value = m; vivo(); }
  };
  const basta = () => { removeEventListener("pointermove", gira); removeEventListener("pointerup", basta); removeEventListener("pointercancel", basta); render(); };
  addEventListener("pointermove", gira); addEventListener("pointerup", basta); addEventListener("pointercancel", basta);
});
addEventListener("keydown", e => {
  const scrivendo = document.activeElement?.matches?.("input, textarea, select");
  if (e.key === "Escape") { if (U.foglio) return AZ.chiudiFoglio(); if (sopra()) return AZ.chiudiSopra(); return; }
  if (U.fb && sopra()?.tipo === "fb" && !U.foglio) {
    const ta = document.activeElement?.id === "testoF";
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey || (!ta && !e.shiftKey))) { e.preventDefault(); if (ta) dividiTesto(); return AZ.salvaF(); }
    if (!scrivendo && /^[0-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey) { e.preventDefault(); return AZ.votoF({ k: U.fb.attivo, v: e.key === "0" ? 10 : +e.key }); }
    return;
  }
  if (e.key === "Enter" && !e.isComposing && document.activeElement?.matches?.("input")) {
    if (U.foglio?.tipo === "cambia") { e.preventDefault(); return AZ.salvaCambia(); }
    if (document.activeElement.closest(".palco")) { e.preventDefault(); return AZ.iniziaP(); }
  }
  if (scrivendo || U.foglio || e.metaKey || e.ctrlKey || e.altKey) return;
  const t = timer(), k = e.key.toLowerCase();
  if (e.key === " " && t.fase) { e.preventDefault(); return AZ.playT(); }
  // N: nuovo ciclo, o salta la pausa (mai «ho finito», per non chiudere un ciclo per sbaglio)
  if (k === "n" && t.fase !== "studio") { e.preventDefault(); return !t.fase ? AZ.nuovoP() : AZ.saltaT(); }
  if (k === "f" && t.fase) { e.preventDefault(); return AZ.pienoT(); }
  if (k === "m") { e.preventDefault(); return AZ.mentoreMac(); }
  if (grande() && !sopra() && (k === "o" || k === "d")) { e.preventDefault(); return AZ.vai({ v: k === "o" ? "oggi" : "diario" }); }
});
matchMedia("(min-width: 900px)").addEventListener("change", () => { U.schermi = U.schermi.filter(s => s.tipo === "fb" || s.tipo === "editor"); render(); });
const campoTesto = el => el?.matches?.("input:not([type=checkbox]):not([type=radio]), textarea, select");
document.addEventListener("focusin", e => { if (campoTesto(e.target)) document.body.classList.add("scrive"); });
document.addEventListener("focusout", () => setTimeout(() => { if (!campoTesto(document.activeElement)) document.body.classList.remove("scrive"); }, 60));
D.suCambio(() => { if (!U.foglio && !campoTesto(document.activeElement)) { if (U.fb && !sopra()) U.fb = null; render(); } });
let giornoVisto = L.oggi();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  battito(); controllaDaCompilare(); aggiornaSchermoAcceso();
  if (L.oggi() !== giornoVisto) { giornoVisto = L.oggi(); U.giorno = L.oggi(); if (!U.fb && !U.foglio) render(); aggiornaAvvisi(); }
});
/** all'apertura: se un pomodoro è finito da poco e non l'hai compilato, la scheda si apre da sola */
function controllaDaCompilare() {
  if (U.fb || U.foglio) return;
  const t = timer(), p = (t.daCompilare || []).slice(-1)[0];
  if (!p || U.rimandati.has(p.inizio)) return;
  const finito = new Date(p.inizio).getTime() + p.min * 60000;
  if (Date.now() - finito < 30 * 60000) apriFeedback(nuovaBozza({ ...p, pend: p.inizio, durata: p.min }, "nuovo"));
}

// =====================================================================
// ACCESSO E AVVIO
// =====================================================================
function mostraAccesso(errore = "") {
  applicaColore();
  app.innerHTML = `<form class="accesso" id="accesso">${MASCOTTE()}<h1>Autoregolazione</h1>
    <p>Entra con il tuo solito account, lo stesso delle altre app.</p>
    <label class="campo"><span>Email</span><input type="email" id="accEmail" autocomplete="username" required></label>
    <label class="campo"><span>Password</span><input type="password" id="accPw" autocomplete="current-password" required></label>
    <div class="errore">${esc(errore)}</div>
    <button class="btn" type="submit">Entra</button>
    <button class="link" type="button" id="accDimenticata">Password dimenticata?</button>
    <a class="link" href="?prova">Provala senza account</a></form>`;
  $("#accesso").addEventListener("submit", async e => {
    e.preventDefault();
    try { await D.accedi($("#accEmail").value.trim(), $("#accPw").value); dopoAccesso(); }
    catch (err) { mostraAccesso(/Invalid login/i.test(err.message) ? "Email o password non corrette." : err.message); }
  });
  $("#accDimenticata").addEventListener("click", async () => {
    const email = $("#accEmail").value.trim(), errore = $("#accesso .errore");
    if (!email) { errore.textContent = "Scrivi prima la tua email."; $("#accEmail").focus(); return; }
    try { await D.recuperaPassword(email); errore.textContent = "Ti ho mandato un'email: apri il link per scegliere una nuova password."; }
    catch (err) { errore.textContent = err.message; }
  });
}
function mostraNuovaPassword(errore = "") {
  applicaColore();
  app.innerHTML = `<form class="accesso" id="nuovaPw">${MASCOTTE()}<h1>Nuova password</h1>
    <label class="campo"><span>Nuova password</span><input type="password" id="accPw" autocomplete="new-password" minlength="6" required></label>
    <div class="errore">${esc(errore)}</div><button class="btn" type="submit">Salva ed entra</button></form>`;
  $("#nuovaPw").addEventListener("submit", async e => {
    e.preventDefault();
    try { await D.nuovaPassword($("#accPw").value); avvio(); } catch (err) { mostraNuovaPassword(err.message); }
  });
}
function dopoAccesso() {
  if (!D.leggi("profilo")) D.scrivi("profilo", { colore: "iris", notifiche: { aperto: true, domenica: true, oraDomenica: "18:00", timer: true } });
  render();
  aggiornaAvvisi();
  if (P.statoNotifiche() === "attive") P.registraDispositivo().catch(() => { });
  setInterval(battito, 1000);
  battito(); controllaDaCompilare();
}
async function avvio() {
  if ("serviceWorker" in navigator && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) navigator.serviceWorker.register("sw.js").catch(() => { });
  if (D.RECUPERO) {
    const { data } = await D.sb.auth.getSession();
    history.replaceState(null, "", location.pathname);
    if (data.session) return mostraNuovaPassword();
  }
  const ok = await D.avvia();
  if (!ok) return mostraAccesso();
  if (D.PROVA && !D.leggi("profilo")) datiProva();
  dopoAccesso();
}

// ---------- dati di prova (?prova) ----------
function datiProva() {
  D.senzaRegistro(() => {
    const E = [
      { id: "fis", nome: "Fisica II", forma: "quadrato", colore: "acqua", data: L.piuGiorni(L.oggi(), 42),
        argomenti: [["MT01 Campo elettrico", 4], ["MT02 Gauss", 4], ["MT03 Potenziale", 3], ["MT04 Conduttori", 2], ["MT05 Condensatori", 1], ["MT06 Dielettrici", 0, "Dipolo"], ["MT07 Circuiti RC", 0, "RC"]],
        prove: [["Elettrostatica nel vuoto", 0], ["Conduttori e dielettrici", 6], ["Circuiti RC", 13]] },
      { id: "sd", nome: "Strumenti digitali", forma: "cerchio", colore: "arancio", data: "", argomenti: [] },
      { id: "an", nome: "Analisi 1", forma: "fiore", colore: "rosa", data: "", argomenti: [] },
      { id: "eco", nome: "Economia", forma: "nuvola", colore: "blu", data: "", argomenti: [] },
    ];
    E.forEach((e, i) => { const { id, argomenti, prove = [], ...v } = e; D.scrivi("esame:" + id, { ...v, ordine: i, materiali: [], argomenti: argomenti.map(([nome, stato, alias], j) => ({ id: id + j, nome, stato, alias: alias || "" })),
      prove: prove.map(([nome, g], j) => ({ id: id + "p" + j, nome, data: L.piuGiorni(L.oggi(), g), esito: null })) }); });
    let s = 7; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const pesca = l => l[Math.floor(r() * l.length)];
    const MIGL = [["Perso tempo a cercare la dispensa", "Apro la dispensa prima del timer"], ["Telefono sul tavolo", "Telefono in un'altra stanza"],
      ["Esercizi lenti dopo pranzo", "Dopo pranzo parto dalle schede"], ["Mi sono perso nei dettagli", "Prima le parole chiave, poi i dettagli"]];
    const FUNZ = ["Ripasso a voce prima delle schede", "Parole chiave subito in mappa", "Domande sul titolo prima di leggere", "Pausa vera, lontano dalla scrivania"];
    const pomodoro = (ini, rr, q, extra = {}) => {
      const [mi, co] = pesca(MIGL);
      D.scrivi("ciclo:p" + ini.getTime().toString(36), { esame: "fis", inizio: ini.toISOString(), durataPrevista: 25, durata: 25, stato: "chiuso", pomo: true,
        obiettivo: "", detto: "", fatto: pesca(["si", "si", "parte", null]), testo: "", racconto: "", righe: rr, qualita: q, emozioni: Math.max(3, Math.min(10, q + Math.round((r() - .5) * 3))),
        parole: [pesca(["Concentrato", "Motivato", "Sereno", "Stanco"])], funz: pesca(FUNZ), migl: mi, come: co, ...extra });
    };
    // due settimane: il ritmo delle schede migliora (da 14′ a 10′), gli esercizi restano lenti
    for (let g = -14; g <= -1; g++) {
      const giorno = L.piuGiorni(L.oggi(), g); if (L.daISO(giorno).getDay() === 0) continue;
      const k = (g + 14) / 13, mappa = `Mappa ${Math.min(5, 1 + Math.floor((g + 14) / 3))}`;
      for (let i = 0; i < 3 + Math.floor(r() * 3); i++) {
        const ini = L.daISO(giorno); ini.setHours(9 + i + (i > 2 ? 4 : 0), r() < .5 ? 0 : 30, 0, 0);
        const tipo = pesca(["schede", "schede", "capitoli", "esercizi", "voce"]);
        const rr = tipo === "schede" ? [{ arg: mappa, cosa: "schede", q: 2, unita: "scheda", min: Math.round(2 * (14 - 4 * k + (r() - .5) * 2)) }]
          : tipo === "capitoli" ? [{ arg: mappa, cosa: "capitoli", q: 3, unita: "capitolo", min: Math.round(3 * (8.5 - 1.8 * k)) }]
          : tipo === "esercizi" ? [{ arg: "Dipolo", cosa: "esercizi", q: 1, unita: "esercizio", min: Math.round(15 + r() * 5) }]
          : [{ arg: mappa, cosa: "domande a voce", q: 5, unita: "domanda", min: 20 }];
        pomodoro(ini, rr, Math.max(4, Math.min(10, Math.round(7 + (i < 3 ? .5 : -1) + (r() - .5) * 2))));
      }
    }
    // oggi: i pomodori dell'anteprima (solo quelli già passati)
    const OGGI = [["09:00", [{ arg: "Mappa 5", cosa: "schede", q: 2, unita: "scheda", min: 22 }], 8], ["09:30", [{ arg: "Mappa 5", cosa: "ripasso a voce", q: null, unita: null, min: 25 }], 7],
      ["10:00", [{ arg: "Mappa 6", cosa: "capitoli", q: 3, unita: "capitolo", min: 20 }, { arg: "Mappa 6", cosa: "ripasso a voce", q: null, unita: null, min: 5 }], 8],
      ["10:30", [{ arg: "Mappa 6", cosa: "schede", q: 2, unita: "scheda", min: 22 }], 8], ["14:30", [{ arg: "Dipolo", cosa: "esercizi", q: 1, unita: "esercizio", min: 21 }], 5],
      ["15:00", [{ arg: "Mappa 6", cosa: "schede", q: 2, unita: "scheda", min: 20 }], 9], ["15:30", [{ arg: "Mappa 6", cosa: "capitoli", q: 3, unita: "capitolo", min: 20 }], 8]];
    for (const [o, rr, q] of OGGI) {
      const [h, m] = o.split(":").map(Number), ini = L.daISO(L.oggi()); ini.setHours(h, m, 0, 0);
      if (ini.getTime() + 25 * 60000 < Date.now()) pomodoro(ini, rr, q, { obiettivo: rr[0].arg + ", " + rr[0].cosa });
    }
    D.scrivi("piano:fis", { aggiornato: new Date().toISOString(), file: [
      { nome: "Piano", testo: "# Fisica II — piano\n\n- Appello il 28 gennaio.\n- **Mappa 6 entro venerdì**, poi la scheda di autoverifica.\n- Ogni mattina i ripassi prima di tutto.\n\n| Blocco | Mappe | Verifica |\n|---|---|---|\n| A · Elettrostatica | MT01-06 | lunedì |\n| B · Correnti | MT07 | venerdì |" },
      { nome: "Metodo", testo: "# Fisica II — metodo\n\n- Richiamo attivo dalle mappe (parole chiave).\n- Schede del prof: svolgimenti, dimostrazioni, modelli.\n- Poi le schede di autoverifica come controllo." }] });
    D.scrivi("profilo", { colore: "iris", ultimoEsame: "fis", notifiche: { aperto: true, domenica: true, oraDomenica: "18:00", timer: true }, pomodoro: { ...T.BASE }, ia: { modello: "sonnet", tetto: 5 } });
  });
}

avvio();
