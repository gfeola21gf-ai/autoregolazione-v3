/* logica.js — i CALCOLI: date, durate, medie, tempo per attività, miglioramenti ricorrenti,
   scoperte, settimana e notifiche. Niente HTML qui. */

// ---------- date (giorni "AAAA-MM-GG" nell'ora locale) ----------
const due = n => String(n).padStart(2, "0");
export const dataISO = d => `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
export const oggi = () => dataISO(new Date());
export const daISO = s => { const [a, m, g] = s.split("-").map(Number); return new Date(a, m - 1, g); };
export const piuGiorni = (s, n) => { const d = daISO(s); d.setDate(d.getDate() + n); return dataISO(d); };
export const lunedi = s => { const d = daISO(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dataISO(d); };
export const ora = d => `${due(d.getHours())}:${due(d.getMinutes())}`;
export const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
export const GIORNI_BREVI = ["L", "M", "M", "G", "V", "S", "D"];
export const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export const maiusc = t => t.charAt(0).toUpperCase() + t.slice(1);
export function titoloGiorno(s) { const d = daISO(s); return `${maiusc(GIORNI[d.getDay()])} ${d.getDate()} ${MESI[d.getMonth()]}`; }
export function dataBreve(s) { const d = daISO(s); return `${d.getDate()} ${MESI[d.getMonth()]}`; }
export function giorniA(s) { return Math.round((daISO(s) - daISO(oggi())) / 864e5); }

export function durata(min) {
  min = Math.round(min || 0);
  if (min < 60) return `${min}′`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${due(m)}′` : `${h} h`;
}
export const numero = (x, dec = 1) => x == null || isNaN(x) ? "—" : x.toFixed(dec).replace(".", ",").replace(/,0$/, "");

// ---------- cicli ----------
export const inizioDi = c => new Date(c.inizio);
export const giornoDi = c => dataISO(inizioDi(c));
export const minutiDi = c => c.stato === "aperto" ? c.durataPrevista || 0 : c.durata || 0;
export const fineDi = c => new Date(inizioDi(c).getTime() + minutiDi(c) * 60000);
export const chiusi = cicli => cicli.filter(c => c.stato === "chiuso");
export const ordina = cicli => [...cicli].sort((a, b) => a.inizio.localeCompare(b.inizio));
export const delGiorno = (cicli, g) => ordina(cicli.filter(c => giornoDi(c) === g));
export const minutiTot = cicli => cicli.reduce((s, c) => s + minutiDi(c), 0);
export const media = (lista, k) => { const v = lista.map(c => c[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** l'ultimo "come voglio migliorarlo" scritto (il promemoria del ciclo dopo) */
export function promemoria(cicli) {
  const c = ordina(chiusi(cicli)).reverse().find(c => (c.come || "").trim());
  return c ? c.come.trim() : null;
}

// ---------- tipi di attività e unità ----------
export const TIPI = {
  studio: ["Studio nuovo", "#5B47E0"],
  ripasso: ["Ripasso", "#9384F4"],
  memo: ["Memorizzazione", "#F2A33A"],
  esercizi: ["Esercizi", "#17A493"],
  simulazione: ["Simulazione d'esame", "#E0598B"],
  mappe: ["Mappe/schemi", "#2F6FD6"],
  altro: ["Altro", "#8E8A99"],
};
export const UNITA = [
  ["Teoria", ["pagine", "slide", "paragrafi", "capitoli", "dimostrazioni", "formule", "domande", "minuti di video"]],
  ["Pratica", ["esercizi", "problemi", "temi d'esame", "simulazioni", "quiz"]],
  ["Rielaborazione", ["mappe", "schemi", "riassunti"]],
  ["Progetto e laboratorio", ["tavole", "modelli CAD", "script", "relazioni", "calcoli"]],
];
const SING = { pagine: "pagina", paragrafi: "paragrafo", capitoli: "capitolo", dimostrazioni: "dimostrazione", formule: "formula", domande: "domanda",
  "minuti di video": "minuto di video", esercizi: "esercizio", problemi: "problema", "temi d'esame": "tema d'esame", simulazioni: "simulazione",
  mappe: "mappa", schemi: "schema", riassunti: "riassunto", tavole: "tavola", "modelli CAD": "modello CAD", relazioni: "relazione", calcoli: "calcolo" };
export const unita = (q, u) => `${numero(q, 1)} ${q === 1 ? SING[u] || u : u}`;
export const singolare = u => SING[u] || u;

// ---------- statistiche di un esame ----------
/** minuti medi per unità, separati per materiale e tipo di attività */
export function minutiMedi(cicli, esame) {
  const acc = {};
  for (const c of chiusi(cicli)) for (const a of c.att || []) {
    if (!a.q || !a.min) continue;
    const k = a.mat + "|" + a.tipo;
    acc[k] = acc[k] || { mat: a.mat, tipo: a.tipo, min: 0, q: 0, n: 0 };
    acc[k].min += a.min; acc[k].q += a.q; acc[k].n++;
  }
  const mat = Object.fromEntries((esame?.materiali || []).map(m => [m.id, m]));
  return Object.values(acc).filter(r => mat[r.mat])
    .map(r => ({ ...r, materiale: mat[r.mat], media: r.min / r.q }))
    .sort((a, b) => (esame.materiali.indexOf(a.materiale) - esame.materiali.indexOf(b.materiale)) || a.tipo.localeCompare(b.tipo));
}
/** minuti per tipo di attività (dalle righe del risultato) */
export function tempoPerTipo(cicli) {
  const t = {};
  for (const c of chiusi(cicli)) for (const a of c.att || []) t[a.tipo] = (t[a.tipo] || 0) + (a.min || 0);
  return Object.entries(t).filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]);
}

// ---------- miglioramenti ricorrenti ----------
const VUOTE = new Set(("il lo la i gli le un una uno di a da in con su per tra fra e o ma che non mi ti si ci vi ho ha hanno sono era più " +
  "meno troppo poco molto del della dei delle dello al alla ai alle allo nel nella nei nelle sul sulla quando come anche ancora già " +
  "dopo prima sempre mai solo devo dovrei voglio fare fatto fatta stato stata cosa cose mio mia miei mie suo sua tutto tutti questo questa quello quella").split(" "));
const radice = p => p.length > 5 ? p.slice(0, p.length - 1) : p;
const parole = t => (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z]+/).filter(p => p.length > 3 && !VUOTE.has(p)).map(radice);
/** raggruppa i "cosa devo migliorare" simili (2 parole importanti in comune, o 1 se il testo è corto) */
export function ricorrenti(cicli) {
  const gruppi = [];
  for (const c of ordina(chiusi(cicli)).reverse()) {
    const t = (c.migl || "").trim();
    if (!t) continue;
    const p = new Set(parole(t));
    const g = gruppi.find(g => { const comuni = [...p].filter(x => g.parole.has(x)).length; return comuni >= Math.min(2, p.size, g.parole.size) && comuni > 0; });
    if (g) { g.n++; p.forEach(x => g.parole.add(x)); if (!g.come && c.come) g.come = c.come.trim(); }
    else gruppi.push({ testo: t, n: 1, come: (c.come || "").trim(), parole: p, quando: c.inizio });
  }
  return gruppi.sort((a, b) => b.n - a.n || b.quando.localeCompare(a.quando));
}

// ---------- scoperte (servono almeno 8 cicli) ----------
export function scoperte(cicli) {
  const cc = chiusi(cicli).filter(c => c.qualita != null);
  if (cc.length < 8) return [];
  const out = [];
  const fasce = [["la mattina", c => inizioDi(c).getHours() < 13], ["il pomeriggio", c => { const h = inizioDi(c).getHours(); return h >= 13 && h < 19; }], ["la sera", c => inizioDi(c).getHours() >= 19]]
    .map(([n, f]) => { const l = cc.filter(f); return { n, l: l.length, q: media(l, "qualita") }; }).filter(x => x.l >= 3);
  if (fasce.length >= 2) {
    fasce.sort((a, b) => b.q - a.q);
    const [mi, pe] = [fasce[0], fasce[fasce.length - 1]];
    if (mi.q - pe.q >= 0.5) out.push({ ic: "sole", tit: `Rendi meglio ${mi.n}`, testo: `qualità ${numero(mi.q)} ${mi.n}, ${numero(pe.q)} ${pe.n}` });
  }
  const lunghi = cc.filter(c => c.durata > 50), corti = cc.filter(c => c.durata <= 50);
  if (lunghi.length >= 3 && corti.length >= 3) {
    const ql = media(lunghi, "qualita"), qc = media(corti, "qualita");
    if (qc - ql >= 0.5) out.push({ ic: "tempo", tit: "Oltre 50′ la qualità cala", testo: `da ${numero(qc)} a ${numero(ql)} nei cicli più lunghi` });
    else if (ql - qc >= 0.5) out.push({ ic: "tempo", tit: "I cicli lunghi ti riescono meglio", testo: `qualità ${numero(ql)} oltre i 50′, ${numero(qc)} sotto` });
  }
  const alta = cc.filter(c => c.energia >= 7), bassa = cc.filter(c => c.energia != null && c.energia <= 4);
  if (alta.length >= 3 && bassa.length >= 3) {
    const qa = media(alta, "qualita"), qb = media(bassa, "qualita");
    if (qa - qb >= 0.5) out.push({ ic: "energia", tit: "L'energia conta", testo: `con energia alta qualità ${numero(qa)}, con energia bassa ${numero(qb)}` });
  }
  const emoBuone = cc.filter(c => c.emozioni >= 7), emoBasse = cc.filter(c => c.emozioni != null && c.emozioni <= 4);
  if (emoBuone.length >= 3 && emoBasse.length >= 3) {
    const qa = media(emoBuone, "qualita"), qb = media(emoBasse, "qualita");
    if (qa - qb >= 0.8) out.push({ ic: "cuore", tit: "Quando stai bene, studi meglio", testo: `qualità ${numero(qa)} con emozioni alte, ${numero(qb)} con emozioni basse` });
  }
  return out;
}

// ---------- notifiche ----------
/** gli avvisi da programmare: ciclo dimenticato aperto + revisione della domenica */
export function avvisi(cicli, prof) {
  const n = prof?.notifiche || {};
  const out = [];
  if (n.aperto !== false) for (const c of cicli.filter(c => c.stato === "aperto")) {
    const quando = new Date(inizioDi(c).getTime() + ((c.durataPrevista || 45) + 30) * 60000);
    out.push({ chiave: "aperto:" + c.id + ":" + c.inizio, invio_alle: quando, titolo: "Hai un ciclo aperto",
      testo: `${c.nomeEsame || "Il ciclo"} è iniziato alle ${ora(inizioDi(c))}: com'è andata?` });
  }
  if (n.domenica !== false) {
    const [h, m] = (n.oraDomenica || "18:00").split(":").map(Number);
    let g = oggi();
    for (let i = 0; i < 4; ) {
      if (daISO(g).getDay() === 0) {
        const d = daISO(g); d.setHours(h, m, 0, 0);
        out.push({ chiave: "domenica:" + g, invio_alle: d, titolo: "Revisione della settimana", testo: "Guarda com'è andata e scegli su cosa lavorare." });
        i++;
      }
      g = piuGiorni(g, 1);
    }
  }
  return out;
}

// =====================================================================
// POMODORI: righe del risultato, ritmo, tempo per argomento (versione nuova)
// =====================================================================
/** le righe del risultato di un ciclo: quelle nuove (righe) o, per i cicli vecchi, le attività (att) tradotte */
export function righeDi(c, esame) {
  if (Array.isArray(c.righe)) return c.righe;
  const mat = Object.fromEntries((esame?.materiali || []).map(m => [m.id, m]));
  return (c.att || []).map(a => {
    const m = mat[a.mat];
    return { arg: m?.nome || "", cosa: a.q && m ? m.unita : (TIPI[a.tipo] || TIPI.altro)[0].toLowerCase(), q: a.q || null, unita: m ? singolare(m.unita) : null, min: a.min || null };
  });
}
const FEMMINILI = /(a|ione|slide|domande?)$/;
/** «Una scheda», «Un esercizio», «Uno schema», «Un'ora» */
export function articolo(u) {
  const p = (u || "").toLowerCase();
  if (FEMMINILI.test(p)) return /^[aeiou]/.test(p) ? "Un'" : "Una ";
  if (/^(s[^aeiou]|z|gn|ps|x|y)/.test(p)) return "Uno ";
  return "Un ";
}
export const conArticolo = u => articolo(u) + (u || "").toLowerCase();
const chiaveU = u => (u || "").trim().toLowerCase();
/** minuti per unità: {unita, valore (min per unità), serie [valori per pomodoro, in ordine], n} per ogni unità */
export function ritmo(cicli, esameDi) {
  const acc = {};
  for (const c of ordina(chiusi(cicli))) for (const r of righeDi(c, esameDi(c))) {
    if (!r.q || !r.min || !r.unita) continue;
    const k = chiaveU(r.unita);
    acc[k] = acc[k] || { unita: k, min: 0, q: 0, serie: [] };
    acc[k].min += r.min; acc[k].q += r.q; acc[k].serie.push(r.min / r.q);
  }
  return Object.values(acc).map(x => ({ ...x, valore: x.min / x.q, n: x.serie.length })).sort((a, b) => b.n - a.n || a.unita.localeCompare(b.unita));
}
/** la tendenza di una serie: "su" = più veloce (meno minuti), "giu" = più lento, "" = uguale o pochi dati */
export function tendenza(serie) {
  if (serie.length < 4) return "";
  const k = Math.max(1, Math.floor(serie.length / 3)), ult = serie.slice(-k), prima = serie.slice(0, -k);
  const m = l => l.reduce((a, b) => a + b, 0) / l.length, d = m(ult) / m(prima);
  return d < .93 ? "su" : d > 1.07 ? "giu" : "";
}
/** confronto di un valore con il solito: "su" se più veloce del 5%, "giu" se più lento */
export const rispetto = (v, solito) => !solito ? "" : v < solito * .95 ? "su" : v > solito * 1.05 ? "giu" : "";
/** minuti per argomento (dalle righe con i minuti) */
export function tempoPerArg(cicli, esameDi) {
  const t = {};
  for (const c of chiusi(cicli)) for (const r of righeDi(c, esameDi(c))) if (r.min && (r.arg || "").trim()) t[r.arg.trim()] = (t[r.arg.trim()] || 0) + r.min;
  return Object.entries(t).sort((a, b) => b[1] - a[1]);
}
/** «2h 55m», «45m» */
export const oreMin = m => { m = Math.round(m || 0); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
/** «10′», «6,7′», sotto il minuto in secondi */
export const minPer = v => v < 1 ? `${Math.round(v * 60)}″` : `${numero(v, v < 10 ? 1 : 0)}′`;

// =====================================================================
// MAPPE E ARGOMENTI: lo stesso argomento scritto in modi diversi («Mappa 6», «MT06», «Dipolo») è una cosa sola
// =====================================================================
const norma = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
/** il numero della mappa: «MT06», «mt 6», «Mappa 6», «map6» → 6 */
const codice = s => { const m = norma(s).match(/(?:^|[^a-z])(?:mt|mappa|map)\s*0*(\d{1,2})(?![0-9])/); return m ? +m[1] : null; };
/** tutti i nomi di un argomento: il nome, gli altri nomi scritti nell'esame */
const nomiDi = a => [a.nome, ...String(a.alias || "").split(",")].map(norma).filter(Boolean);
/** l'argomento dell'esame a cui si riferisce un nome scritto in una riga (o null) */
export function argDi(nome, argomenti) {
  const n = norma(nome); if (!n || !argomenti?.length) return null;
  const c = codice(n);
  for (const a of argomenti) {
    const nomi = nomiDi(a);
    if (nomi.includes(n)) return a;
    if (c != null && nomi.some(x => codice(x) === c)) return a;
  }
  // una parola importante del nome (senza il codice), o un altro nome, contenuta nel testo
  // vince la chiave più lunga («dipolo elettrico» batte «dipolo»)
  let meglio = null, lung = 0;
  for (const a of argomenti) {
    const chiavi = [norma(a.nome).replace(/(?:^|\s)(?:mt|mappa|map)\s*\d+/g, "").replace(/^[\s\-–:]+/, "").trim(), ...nomiDi(a).slice(1)].filter(x => x.length >= 2);
    for (const x of chiavi) if ((x.length >= 4 || x === n) && n.includes(x) && x.length > lung) { meglio = a; lung = x.length; }
  }
  return meglio;
}
/** per ogni argomento dell'esame: minuti, ultima volta, ritmo principale, i nomi con cui l'hai scritto; più gli argomenti scritti che non sono in elenco */
export function perArgomento(cicli, esame, esameDi) {
  const A = esame?.argomenti || [], acc = new Map();
  const nuovo = (a, nome) => ({ arg: a, nome, min: 0, ultimo: "", nomi: new Set(), u: {} });
  for (const c of ordina(chiusi(cicli))) for (const r of righeDi(c, esameDi(c))) {
    const nome = (r.arg || "").trim(); if (!nome) continue;
    const a = argDi(nome, A), k = a ? "a:" + a.id : "x:" + norma(nome);
    const x = acc.get(k) || nuovo(a, a ? a.nome : nome);
    x.min += r.min || 0;
    if (c.inizio > x.ultimo) x.ultimo = c.inizio;
    if (norma(nome) !== norma(x.nome)) x.nomi.add(nome);
    if (r.q && r.min && r.unita) { const u = x.u[r.unita.toLowerCase()] ||= { min: 0, q: 0 }; u.min += r.min; u.q += r.q; }
    acc.set(k, x);
  }
  const conRitmo = x => { const u = Object.entries(x.u).sort((p, q) => q[1].min - p[1].min)[0]; return { ...x, nomi: [...x.nomi], ritmo: u ? { unita: u[0], valore: u[1].min / u[1].q } : null }; };
  return {
    mappe: A.map(a => conRitmo(acc.get("a:" + a.id) || nuovo(a, a.nome))),
    altri: [...acc.entries()].filter(([k]) => k.startsWith("x:")).map(([, v]) => conRitmo(v)).sort((p, q) => q.min - p.min),
  };
}
