/* personaggi.js — i PERSONAGGI disegnati (SVG): uno per esame (forma + colore),
   la faccia cambia con il voto; la mascotte (il cervello con la matita); le emozioni. */
const S = "#1E1B2E";

export const FORME = ["cerchio", "quadrato", "fiore", "nuvola", "pentagono", "rombo"];
const forme = {
  cerchio: c => `<circle cx="50" cy="52" r="40" fill="${c}"/>`,
  quadrato: c => `<rect x="11" y="13" width="78" height="78" rx="26" fill="${c}"/>`,
  fiore: c => `<g fill="${c}"><circle cx="35" cy="37" r="21"/><circle cx="65" cy="37" r="21"/><circle cx="35" cy="67" r="21"/><circle cx="65" cy="67" r="21"/><circle cx="50" cy="52" r="24"/></g>`,
  nuvola: c => `<g fill="${c}"><circle cx="30" cy="62" r="20"/><circle cx="52" cy="46" r="27"/><circle cx="72" cy="62" r="19"/><rect x="12" y="58" width="78" height="26" rx="13"/></g>`,
  pentagono: c => `<polygon points="50,20 83,44 71,83 29,83 17,44" fill="${c}" stroke="${c}" stroke-width="16" stroke-linejoin="round"/>`,
  rombo: c => `<polygon points="50,16 86,52 50,88 14,52" fill="${c}" stroke="${c}" stroke-width="14" stroke-linejoin="round"/>`,
};
const occhi = {
  tondi: `<ellipse cx="39" cy="50" rx="5" ry="6.5" fill="${S}"/><ellipse cx="61" cy="50" rx="5" ry="6.5" fill="${S}"/><circle cx="40.6" cy="47.8" r="1.8" fill="#fff"/><circle cx="62.6" cy="47.8" r="1.8" fill="#fff"/>`,
  chiusi: `<path d="M33 52 Q39 45 45 52 M55 52 Q61 45 67 52" stroke="${S}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  linea: `<path d="M33 51 H45 M55 51 H67" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
  mezzi: `<path d="M34 49 Q39 56 44 49 Z M56 49 Q61 56 66 49 Z" fill="${S}" stroke="${S}" stroke-width="2" stroke-linejoin="round"/>`,
  grandi: `<circle cx="39" cy="50" r="7.5" fill="#fff"/><circle cx="61" cy="50" r="7.5" fill="#fff"/><circle cx="39" cy="51" r="3.6" fill="${S}"/><circle cx="61" cy="51" r="3.6" fill="${S}"/>`,
};
const bocche = {
  sorriso: `<path d="M43 61 Q50 68 57 61" stroke="${S}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  grande: `<path d="M41 60 Q50 74 59 60 Z" fill="${S}" stroke="${S}" stroke-width="2.5" stroke-linejoin="round"/>`,
  piatta: `<path d="M45 63 H55" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
  triste: `<path d="M43 66 Q50 59 57 66" stroke="${S}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  onda: `<path d="M41 64 q4.5 -4 9 0 t9 0" stroke="${S}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  o: `<ellipse cx="50" cy="64" rx="3.6" ry="4.4" fill="${S}"/>`,
};
const sopra = {
  arrabbiate: `<path d="M31 39 L44 43 M69 39 L56 43" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
  preoccupate: `<path d="M31 43 L43 39 M69 43 L57 39" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
  concentrate: `<path d="M32 41 H44 M56 41 H68" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
};

/** un personaggio: forma, colore e espressione {occhi, bocca, sopra, guance} */
export function pg(forma, colore, e = {}, cls = "") {
  const f = forme[forma] || forme.cerchio;
  return `<svg class="pg ${cls}" viewBox="0 0 100 100" aria-hidden="true">${f(colore)}
    ${e.guance ? '<circle cx="28" cy="61" r="5.5" fill="#FF7FA8" opacity=".55"/><circle cx="72" cy="61" r="5.5" fill="#FF7FA8" opacity=".55"/>' : ""}
    ${occhi[e.occhi || "tondi"]}${bocche[e.bocca || "sorriso"]}${e.sopra ? sopra[e.sopra] : ""}</svg>`;
}

/** voto 1-10 → espressione (1 triste … 10 felicissimo) */
export function umore(v) {
  if (v == null) return { bocca: "sorriso" };
  if (v <= 2) return { bocca: "triste", sopra: "preoccupate" };
  if (v <= 4) return { occhi: "mezzi", bocca: "triste" };
  if (v <= 6) return { bocca: "piatta" };
  if (v <= 8) return { bocca: "sorriso", guance: true };
  return { occhi: "chiusi", bocca: "grande", guance: true };
}

const occhietti = (y, dx) => `<circle cx="${50 - dx}" cy="${y}" r="5" fill="${S}"/><circle cx="${50 + dx}" cy="${y}" r="5" fill="${S}"/><circle cx="${51.6 - dx}" cy="${y - 1.8}" r="1.7" fill="#fff"/><circle cx="${51.6 + dx}" cy="${y - 1.8}" r="1.7" fill="#fff"/>`;
/** la mascotte: il cervello rosa con la matita */
export const MASCOTTE = (cls = "") => `<svg class="masc ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g fill="#FFB8CC">
  <circle cx="36" cy="38" r="17"/><circle cx="57" cy="32" r="19"/><circle cx="71" cy="49" r="15"/><circle cx="30" cy="58" r="15"/><circle cx="50" cy="61" r="19"/><circle cx="67" cy="65" r="12"/></g>
  <path d="M33 30 q6 4 3 9 M56 20 q-3 8 4 11 M77 43 q-6 2 -5 8 M20 55 q6 0 7 6" stroke="#EE8EAA" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M20 66 q-8 6 -6 14 M80 62 q8 4 8 12" stroke="#FFB8CC" stroke-width="6" fill="none" stroke-linecap="round"/>
  <g transform="rotate(-35 86 78)"><rect x="80" y="62" width="10" height="28" rx="2" fill="#FFC94D"/><rect x="80" y="58" width="10" height="6" rx="2" fill="#FF8FB0"/><path d="M80 90 h10 l-5 9z" fill="#F3D9B1"/><path d="M83.5 96 h3 l-1.5 3z" fill="${S}"/></g>
  ${occhietti(50, 10)}<circle cx="32" cy="58" r="5" fill="#FF7FA8" opacity=".55"/><circle cx="68" cy="58" r="5" fill="#FF7FA8" opacity=".55"/><path d="M45 58 Q50 65 55 58" stroke="${S}" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;

/** le emozioni a parole: [nome, sfondo, forma, colore, espressione] */
export const EMOZIONI = [
  ["Concentrato", "#D9E8FF", "quadrato", "#6F9BF0", { bocca: "piatta", sopra: "concentrate" }],
  ["Motivato", "#FFE6CC", "cerchio", "#FF9440", { bocca: "grande", guance: true }],
  ["Sereno", "#D8F5EE", "nuvola", "#4CC9B5", { occhi: "chiusi" }],
  ["Soddisfatto", "#FCE1EC", "fiore", "#F27BA6", { occhi: "chiusi", bocca: "grande", guance: true }],
  ["Ansioso", "#FFE9E2", "rombo", "#F2774E", { occhi: "grandi", bocca: "onda", sopra: "preoccupate" }],
  ["Stanco", "#E9E6F7", "nuvola", "#8C86C9", { occhi: "linea", bocca: "o" }],
  ["Annoiato", "#F1EEDC", "quadrato", "#C7B76A", { occhi: "mezzi", bocca: "piatta" }],
  ["Frustrato", "#FFE1E1", "pentagono", "#E5636A", { bocca: "triste", sopra: "arrabbiate" }],
];

/** i colori degli esami: [nome, chiaro, scuro, pastello] */
export const COLORI = {
  arancio: ["#FFAA4C", "#F2643A", "#FFE1C7"],
  rosa: ["#F48FB7", "#E0598B", "#FFD6E5"],
  acqua: ["#3FD1BF", "#17A493", "#C9F3EC"],
  blu: ["#6FA8FF", "#2F6FD6", "#D6E6FF"],
  viola: ["#B08CFF", "#7B4FE0", "#E7DCFF"],
  giallo: ["#FFCF4D", "#E39A12", "#FFF0C2"],
  rosso: ["#FF8A80", "#DD4848", "#FFDAD6"],
  verde: ["#8BD86A", "#3E9E3A", "#DDF5D2"],
};
export const colEsame = e => COLORI[e?.colore] || COLORI.arancio;
export const grad = e => { const c = colEsame(e); return `linear-gradient(135deg,${c[0]},${c[1]})`; };
