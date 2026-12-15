/* Moteur musical : notes, accords, clavier Stradella, recherche de doigtés et d'accords.
 * Pas de dépendance ; utilisable dans le navigateur (globales) et dans Node (module.exports). */
'use strict';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FR_NAMES = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const mod12 = (n) => ((n % 12) + 12) % 12;

/* ---------- Notes épelées {letter, alt} ---------- */
function parseNote(str) {
  const letter = str[0];
  let alt = 0;
  for (const ch of str.slice(1)) {
    if (ch === '#') alt++;
    else if (ch === 'b') alt--;
  }
  return { letter, alt };
}
function notePc(n) { return mod12(LETTER_PC[n.letter] + n.alt); }
/** Transpose une note épelée de `steps` lettres et `semis` demi-tons. */
function transpose(n, steps, semis) {
  const letter = LETTERS[(LETTERS.indexOf(n.letter) + steps) % 7];
  const target = mod12(notePc(n) + semis);
  let alt = target - LETTER_PC[letter];
  if (alt > 6) alt -= 12;
  if (alt < -6) alt += 12;
  return { letter, alt };
}
function noteName(n, notation) {
  const base = notation === 'en' ? n.letter : FR_NAMES[n.letter];
  const acc = n.alt > 0 ? '♯'.repeat(n.alt) : n.alt < 0 ? '♭'.repeat(-n.alt) : '';
  return base + acc;
}
const SPELL = {
  sharp: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  flat: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  neutral: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
};
function spellPc(pc, pref) { return parseNote(SPELL[pref || 'neutral'][mod12(pc)]); }

/* ---------- Intervalles (degré : [pas de lettre, demi-tons]) ---------- */
const TOKENS = {
  '1': [0, 0], 'b9': [1, 1], '9': [1, 2], '2': [1, 2], '#9': [1, 3],
  'b3': [2, 3], '3': [2, 4], '4': [3, 5], '11': [3, 5], '#11': [3, 6],
  'b5': [4, 6], '5': [4, 7], '#5': [4, 8], 'b13': [5, 8], '6': [5, 9], '13': [5, 9],
  'bb7': [6, 9], 'b7': [6, 10], '7': [6, 11],
};

/* ---------- Types d'accords ----------
 * tones : degrés ; opt : degrés omissibles ; w : fréquence d'usage (a priori). */
const QUALITIES = [
  { id: 'maj', suffix: '', name: 'majeur', group: 'Triades', tones: ['1', '3', '5'], w: 10 },
  { id: 'min', suffix: 'm', name: 'mineur', group: 'Triades', tones: ['1', 'b3', '5'], w: 9 },
  { id: 'dim', suffix: 'dim', name: 'diminué', group: 'Triades', tones: ['1', 'b3', 'b5'], w: 1.5 },
  { id: 'aug', suffix: 'aug', name: 'augmenté', group: 'Triades', tones: ['1', '3', '#5'], w: 1.2 },
  { id: 'sus4', suffix: 'sus4', name: 'quarte suspendue', group: 'Triades', tones: ['1', '4', '5'], w: 1.5 },
  { id: 'sus2', suffix: 'sus2', name: 'seconde suspendue', group: 'Triades', tones: ['1', '2', '5'], w: 1 },
  { id: '5', suffix: '5', name: 'quinte (power chord)', group: 'Triades', tones: ['1', '5'], w: 0.4 },
  { id: '7', suffix: '7', name: 'septième de dominante', group: 'Septièmes', tones: ['1', '3', '5', 'b7'], opt: ['5'], w: 7 },
  { id: 'm7', suffix: 'm7', name: 'mineur septième', group: 'Septièmes', tones: ['1', 'b3', '5', 'b7'], opt: ['5'], w: 5 },
  { id: 'maj7', suffix: 'maj7', name: 'septième majeure', group: 'Septièmes', tones: ['1', '3', '5', '7'], opt: ['5'], w: 4 },
  { id: 'm7b5', suffix: 'm7♭5', name: 'demi-diminué', group: 'Septièmes', tones: ['1', 'b3', 'b5', 'b7'], w: 2.2 },
  { id: 'dim7', suffix: 'dim7', name: 'septième diminuée', group: 'Septièmes', tones: ['1', 'b3', 'b5', 'bb7'], opt: ['b5'], w: 2.5 },
  { id: 'mMaj7', suffix: 'm(maj7)', name: 'mineur 7e majeure', group: 'Septièmes', tones: ['1', 'b3', '5', '7'], opt: ['5'], w: 0.5 },
  { id: '7sus4', suffix: '7sus4', name: '7e quarte suspendue', group: 'Septièmes', tones: ['1', '4', '5', 'b7'], opt: ['5'], w: 1.2 },
  { id: '7#5', suffix: '7♯5', name: '7e quinte augmentée', group: 'Septièmes', tones: ['1', '3', '#5', 'b7'], w: 0.6 },
  { id: '6', suffix: '6', name: 'sixte', group: 'Sixtes et extensions', tones: ['1', '3', '5', '6'], opt: ['5'], w: 3 },
  { id: 'm6', suffix: 'm6', name: 'mineur sixte', group: 'Sixtes et extensions', tones: ['1', 'b3', '5', '6'], opt: ['5'], w: 2.2 },
  { id: 'add9', suffix: 'add9', name: 'neuvième ajoutée', group: 'Sixtes et extensions', tones: ['1', '3', '5', '9'], opt: ['5'], w: 1.2 },
  { id: '9', suffix: '9', name: 'neuvième', group: 'Sixtes et extensions', tones: ['1', '3', '5', 'b7', '9'], opt: ['5'], w: 1.8 },
  { id: 'm9', suffix: 'm9', name: 'mineur neuvième', group: 'Sixtes et extensions', tones: ['1', 'b3', '5', 'b7', '9'], opt: ['5'], w: 1.2 },
  { id: 'maj9', suffix: 'maj9', name: 'neuvième majeure', group: 'Sixtes et extensions', tones: ['1', '3', '5', '7', '9'], opt: ['5'], w: 1 },
  { id: '9sus4', suffix: '9sus4', name: 'neuvième quarte suspendue (11)', group: 'Sixtes et extensions', tones: ['1', '4', '5', 'b7', '9'], opt: ['5'], w: 0.9 },
  { id: '7b9', suffix: '7♭9', name: '7e neuvième mineure', group: 'Sixtes et extensions', tones: ['1', '3', '5', 'b7', 'b9'], opt: ['5'], w: 0.8 },
  { id: '6/9', suffix: '6/9', name: 'sixte neuvième', group: 'Sixtes et extensions', tones: ['1', '3', '5', '6', '9'], opt: ['5'], w: 0.6 },
  { id: '13', suffix: '13', name: 'treizième', group: 'Sixtes et extensions', tones: ['1', '3', '5', 'b7', '9', '13'], opt: ['5', '9'], w: 0.6 },
];
const QUALITY_BY_ID = Object.fromEntries(QUALITIES.map((q) => [q.id, q]));

/** Notes d'un accord, épelées à partir de la fondamentale. */
function chordTones(root, q) {
  return q.tones.map((tok) => {
    const note = transpose(root, TOKENS[tok][0], TOKENS[tok][1]);
    return { tok, note, pc: notePc(note), opt: !!(q.opt && q.opt.includes(tok)) };
  });
}

/* ---------- Clavier Stradella ---------- */
const COLUMN_SETS = {
  120: ['Bbb', 'Fb', 'Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'],
  96: ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#'],
  72: ['Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#'],
  48: ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E'],
};
/* Les boutons d'accords Stradella n'ont que 3 notes :
 * 7e = fondamentale, tierce, septième (sans quinte) ; dim = fondamentale, tierce mineure, 7e diminuée (sans quinte). */
const ROW_DEFS = {
  counter: { label: 'Contre-basses', tokens: ['1'], bass: true },
  bass: { label: 'Basses', tokens: ['1'], bass: true },
  maj: { label: 'Majeur', tokens: ['1', '3', '5'], short: 'M', kb: 'M' },
  min: { label: 'Mineur', tokens: ['1', 'b3', '5'], short: 'm', kb: 'm' },
  sev: { label: 'Septième', tokens: ['1', '3', 'b7'], short: '7', kb: '7' },
  dim: { label: 'Diminué', tokens: ['1', 'b3', 'bb7'], short: 'dim', kb: 'dim' },
};
const ROW_ORDER = ['counter', 'bass', 'maj', 'min', 'sev', 'dim'];

function buildKeyboard(size) {
  const cols = COLUMN_SETS[size].map(parseNote);
  const centerCol = cols.findIndex((n) => n.letter === 'C' && n.alt === 0);
  const buttons = [];
  const byId = {};
  ROW_ORDER.forEach((type, row) => {
    const def = ROW_DEFS[type];
    cols.forEach((colNote, col) => {
      // La contre-basse se trouve une tierce majeure au-dessus de la basse de la même colonne.
      let root = type === 'counter' ? transpose(colNote, 2, 4) : colNote;
      // Si l'orthographe devient absurde (Fa♭m = Fa♭ La𝄫 Do♭), on réépelle tout le bouton depuis
      // l'enharmonique (Mi Sol Si). Seul le 𝄫7 d'un accord diminué garde légitimement un double bémol.
      const spellAll = (r) => def.tokens.map((t) => transpose(r, TOKENS[t][0], TOKENS[t][1]));
      const bad = (ns) => ns.some((n, i) => Math.abs(n.alt) > 2 || (Math.abs(n.alt) === 2 && def.tokens[i] !== 'bb7'));
      let notes = spellAll(root);
      if (bad(notes) || Math.abs(root.alt) >= 2) {
        const alt = spellPc(notePc(root), root.alt < 0 ? 'sharp' : 'flat');
        const notes2 = spellAll(alt);
        if (!bad(notes2)) { root = alt; notes = notes2; }
      }
      const b = { id: `${type}-${col}`, type, row, col, root, notes, pcs: notes.map(notePc), isBass: !!def.bass };
      buttons.push(b);
      byId[b.id] = b;
    });
  });
  return { size, cols, centerCol, buttons, byId, rows: ROW_ORDER.length };
}

/** Écart de la main : se déplacer le long d'une colonne (vers les rangées d'accords) est naturel,
 * changer de colonne l'est beaucoup moins. */
function spreadOf(buttons) {
  let d = 0;
  for (let i = 0; i < buttons.length; i++) {
    for (let j = i + 1; j < buttons.length; j++) {
      const a = buttons[i], c = buttons[j];
      d = Math.max(d, Math.abs(a.col - c.col) + 0.35 * Math.abs(a.row - c.row));
    }
  }
  return d;
}
function difficultyOf(buttons) {
  const d = spreadOf(buttons);
  const n = buttons.length;
  if (d <= 1.6 && n <= 2) return { level: 1, label: 'facile' };
  if (d <= 3.2) return { level: 2, label: 'moyen' };
  return { level: 3, label: 'grand écart' };
}

/* ---------- Accord → combinaisons de boutons ---------- */
function findFingerings(root, q, kb, max, wantBassPc) {
  max = max || 12;
  const rootPc = notePc(root);
  const tones = chordTones(root, q);
  const T = new Set(tones.map((t) => t.pc));
  // Note de basse visée : la fondamentale, ou une note de l'accord imposée (accord renversé).
  const target = wantBassPc != null && T.has(wantBassPc) ? wantBassPc : rootPc;
  const req = tones.filter((t) => !t.opt).map((t) => t.pc);
  const optPcs = tones.filter((t) => t.opt).map((t) => t.pc);
  // Seuls les boutons dont toutes les notes appartiennent à l'accord sont utilisables.
  const cands = kb.buttons.filter((b) => b.pcs.every((p) => T.has(p)));
  const best = new Map();

  const consider = (combo) => {
    const union = new Set();
    combo.forEach((b) => b.pcs.forEach((p) => union.add(p)));
    if (!req.every((p) => union.has(p))) return;
    const basses = combo.filter((b) => b.isBass);
    if (basses.length > 3) return;
    // Doubler la même basse (basse + contre-basse de même note) n'a pas d'intérêt.
    const targetBasses = basses.filter((b) => b.pcs[0] === target);
    if (targetBasses.length > 1) return;
    // La basse qui donne l'assise est exemptée du test de redondance ci-dessous.
    const anchor = targetBasses[0] || (basses.length === 1 ? basses[0] : null);
    // Chaque autre bouton doit apporter au moins une note.
    for (let i = 0; i < combo.length; i++) {
      const others = new Set();
      combo.forEach((b, j) => { if (j !== i) b.pcs.forEach((p) => others.add(p)); });
      const b = combo[i];
      if (b !== anchor && b.pcs.every((p) => others.has(p))) return;
    }
    let s = -(combo.length - 1) * 0.9;
    // Plusieurs basses sans bouton d'accord : possible, mais rarement la meilleure option.
    if (basses.length === combo.length && combo.length > 1) s -= 1.0;
    let bassPc = null;
    if (basses.length === 0) s -= 1.6;
    else {
      const rootBass = targetBasses[0];
      if (rootBass) {
        s += 1.2 + (rootBass.type === 'bass' ? 0.2 : 0);
        bassPc = target;
      } else {
        s -= 1.8;
        bassPc = basses[0].pcs[0];
      }
      s -= 0.6 * (basses.length - 1);
    }
    const optCovered = optPcs.filter((p) => union.has(p));
    s += 0.35 * optCovered.length;
    const spread = spreadOf(combo);
    s -= 0.45 * Math.max(0, spread - 1.2);
    // Les colonnes extrêmes (doublons enharmoniques) sont peu utilisées : on préfère le centre.
    combo.forEach((b) => { const d = Math.abs(b.col - kb.centerCol); s -= 0.01 * d + (d > 6 ? 0.5 : 0); });

    const sig = combo.map((b) => b.type + ':' + b.pcs[0]).sort().join('|');
    const prev = best.get(sig);
    if (!prev || prev.score < s) {
      const ordered = [...combo].sort((a, b) => a.row - b.row || a.col - b.col);
      best.set(sig, {
        buttons: ordered, score: s, pcs: [...union], bassPc,
        inversion: bassPc != null && bassPc !== rootPc, noBass: basses.length === 0,
        missingOpt: tones.filter((t) => t.opt && !union.has(t.pc)),
        difficulty: difficultyOf(combo),
      });
    }
  };

  const n = cands.length;
  for (let i = 0; i < n; i++) {
    consider([cands[i]]);
    for (let j = i + 1; j < n; j++) {
      consider([cands[i], cands[j]]);
      for (let k = j + 1; k < n; k++) {
        consider([cands[i], cands[j], cands[k]]);
        // 4 boutons seulement si au moins deux sont des basses (un doigt peut presser deux basses voisines).
        for (let l = k + 1; l < n; l++) {
          const c4 = [cands[i], cands[j], cands[k], cands[l]];
          if (c4.filter((b) => b.isBass).length >= 2) consider(c4);
        }
      }
    }
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score);
  // On écarte les combinaisons nettement moins bonnes que la meilleure.
  return list.filter((f) => f.score >= list[0].score - 3.5).slice(0, max);
}

/* ---------- Tonalités ---------- */
const KEYS = [];
['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'].forEach((t) => {
  const tonic = parseNote(t);
  const pref = t === 'C' ? 'neutral' : (t.includes('#') || 'GDAEB'.includes(t)) ? 'sharp' : 'flat';
  KEYS.push({ id: t + ':maj', tonic, mode: 'maj', pref });
});
['A', 'E', 'B', 'F#', 'C#', 'G#', 'D', 'G', 'C', 'F', 'Bb', 'Eb'].forEach((t) => {
  const tonic = parseNote(t);
  const pref = t === 'A' ? 'neutral' : (t.includes('#') || 'EB'.includes(t)) ? 'sharp' : 'flat';
  KEYS.push({ id: t + ':min', tonic, mode: 'min', pref });
});
const KEY_BY_ID = Object.fromEntries(KEYS.map((k) => [k.id, k]));

const SCALE = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10, 11] }; // mineur naturel + sensible
const DEGREE_BONUS = {
  maj: { 0: 0.8, 7: 0.7, 5: 0.6, 9: 0.4, 2: 0.4, 4: 0.2, 11: 0 },
  min: { 0: 0.8, 7: 0.7, 5: 0.6, 3: 0.4, 8: 0.4, 10: 0.3, 2: 0.1, 11: 0.1 },
};
function keyScale(key) {
  const t = notePc(key.tonic);
  return new Set(SCALE[key.mode].map((i) => mod12(t + i)));
}
function degreeBonus(key, rootPc) {
  const v = DEGREE_BONUS[key.mode][mod12(rootPc - notePc(key.tonic))];
  return v == null ? 0 : v;
}
/** Vrai si une triade diatonique majeure ou mineure existe sur ce degré (cible d'une dominante secondaire). */
function isDiatonicTarget(key, pc) {
  const deg = mod12(pc - notePc(key.tonic));
  return key.mode === 'maj' ? [0, 2, 4, 5, 7, 9].includes(deg) : [0, 3, 5, 7, 8, 10].includes(deg);
}

/** Orthographe d'une hauteur dans la tonalité (sensible comprise en mineur : Sol♯ en la mineur). */
const DIATONIC_STEPS = {
  maj: { 0: [0, 0], 2: [1, 2], 4: [2, 4], 5: [3, 5], 7: [4, 7], 9: [5, 9], 11: [6, 11] },
  min: { 0: [0, 0], 2: [1, 2], 3: [2, 3], 5: [3, 5], 7: [4, 7], 8: [5, 8], 10: [6, 10], 11: [6, 11] },
};
function spellInKey(key, pc) {
  if (!key) return spellPc(pc);
  const st = DIATONIC_STEPS[key.mode][mod12(pc - notePc(key.tonic))];
  if (!st) return spellPc(pc, key.pref);
  const n = transpose(key.tonic, st[0], st[1]);
  return Math.abs(n.alt) > 1 ? spellPc(pc, key.pref) : n;
}
/** Bonus de degré : la famille diminuée a ses propres degrés (vii°, ii ø en mineur). */
function qualityDegreeBonus(key, q, r) {
  if (!key) return 0;
  const deg = mod12(r - notePc(key.tonic));
  if (q.id === 'dim' || q.id === 'dim7' || q.id === 'm7b5') {
    if (deg === 11) return q.id === 'dim' ? 0.4 : 0.8;
    if (key.mode === 'min' && deg === 2 && q.id !== 'dim7') return 0.5;
    return 0;
  }
  return degreeBonus(key, r);
}
/** Choisit l'orthographe de la fondamentale qui donne le moins d'altérations (Do♯m plutôt que Ré♭m). */
function rootSpellingFor(pc, q) {
  const cost = (r) => chordTones(r, q).reduce((s, t) => s + (Math.abs(t.note.alt) >= 2 ? 10 : Math.abs(t.note.alt)), 0);
  let best = spellPc(pc);
  let bc = cost(best);
  for (const pref of ['flat', 'sharp']) {
    const r = spellPc(pc, pref);
    const c = cost(r);
    if (c < bc - (pc === 6 ? 1 : 0)) { best = r; bc = c; }
  }
  return best;
}

function softmax(list) {
  const m = Math.max(...list.map((c) => c.score));
  let sum = 0;
  list.forEach((c) => { c.p = Math.exp(c.score - m); sum += c.p; });
  list.forEach((c) => { c.p /= sum; });
  return list;
}

/* ---------- Notes → accords probables ---------- */
function chordsFromNotes(given, opts) {
  opts = opts || {};
  const G = new Set(given);
  if (!G.size) return [];
  const key = opts.key || null;
  const bassPc = opts.bassPc == null ? null : opts.bassPc;
  const scale = key ? keyScale(key) : null;
  const out = [];
  for (let r = 0; r < 12; r++) {
    for (const q of QUALITIES) {
      const root = key ? spellInKey(key, r) : rootSpellingFor(r, q);
      const tones = chordTones(root, q);
      const C = new Set(tones.map((t) => t.pc));
      if (![...G].every((p) => C.has(p))) continue;
      // Ici le dim7 doit être complet : sans sa ♭5 il n'est qu'une autre triade diminuée.
      const isReq = (t) => !t.opt || q.id === 'dim7';
      const missReq = tones.filter((t) => isReq(t) && !G.has(t.pc)).length;
      const missOptT = tones.filter((t) => !isReq(t) && !G.has(t.pc));
      const missOpt = missOptT.length;
      // Une sixte sans quinte n'est qu'une triade renversée (La m6 sans Mi = Fa♯dim) : pénalité plus forte,
      // sauf si la basse choisie est bien la fondamentale (basse Do + La m = Do6).
      const optCost = missOptT.reduce((a, t) => a + (((q.id === '6' || q.id === 'm6') && t.tok === '5' && bassPc !== r) ? 1.0 : 0.35), 0);
      let s = Math.log(q.w) - 1.1 * missReq - optCost
        + (missReq === 0 && missOpt === 0 ? 0.4 : 0) + (G.has(r) ? 0.7 : -0.4);
      if (scale) {
        const outside = [...C].filter((p) => !scale.has(p)).length;
        if (outside === 0) s += 1.0 + qualityDegreeBonus(key, q, r);
        else {
          s -= 1.0 * outside;
          if ((q.id === '7' || q.id === 'maj') && outside === 1 && isDiatonicTarget(key, mod12(r + 5))) s += 0.7;
        }
      }
      let bass = null;
      if (bassPc != null) {
        s += r === bassPc ? 0.8 : -0.5;
        if (r !== bassPc) bass = tones.find((t) => t.pc === bassPc).note;
      }
      out.push({ root, q, tones, bass, score: s, missReq, missOpt });
    }
  }
  softmax(out);
  return out.sort((a, b) => b.score - a.score);
}

/* ---------- Boutons pressés → accords produits ---------- */
function chordsFromButtons(selected) {
  if (!selected.length) return [];
  const P = new Set();
  const spelled = {};
  selected.forEach((b) => b.notes.forEach((n) => {
    const pc = notePc(n);
    P.add(pc);
    if (!(pc in spelled) && Math.abs(n.alt) < 2) spelled[pc] = n;
  }));
  P.forEach((pc) => { if (!(pc in spelled)) spelled[pc] = spellPc(pc); });
  const basses = selected.filter((b) => b.isBass);
  const bassPc = basses.length ? basses[0].pcs[0] : null;
  // Fondamentales candidates : orthographe des boutons pressés d'abord, sinon une orthographe usuelle
  // (on évite de nommer un accord d'après le 𝄫7 d'un bouton diminué : Mi dim plutôt que Fa♭dim).
  const btnRoots = {};
  selected.forEach((b) => { const pc = notePc(b.root); if (!(pc in btnRoots)) btnRoots[pc] = b.root; });
  if (basses.length) btnRoots[bassPc] = basses[0].root;
  const odd = (n) => Math.abs(n.alt) > 1 || (n.alt === -1 && 'CF'.includes(n.letter)) || (n.alt === 1 && 'EB'.includes(n.letter));
  const out = [];
  for (let r = 0; r < 12; r++) {
    for (const q of QUALITIES) {
      const root = btnRoots[r] || (spelled[r] && !odd(spelled[r]) ? spelled[r] : rootSpellingFor(r, q));
      const tones = chordTones(root, q);
      const C = new Set(tones.map((t) => t.pc));
      const extra = [...P].filter((p) => !C.has(p));
      if (extra.length > 1) continue;
      const missingReq = tones.filter((t) => !t.opt && !P.has(t.pc));
      const missingOpt = tones.filter((t) => t.opt && !P.has(t.pc));
      if (missingReq.length > 1) continue;
      // Une basse hors accord sous un bouton d'accord est un accord « slash » (Fa/Sol), pas une fausse note.
      const slashBass = extra.length === 1 && extra[0] === bassPc;
      let s = Math.log(q.w) - 1.4 * missingReq.length - 0.3 * missingOpt.length - (slashBass ? 1.0 : 2.4 * extra.length)
        + (P.has(r) ? 0.4 : -1.0);
      let bass = null;
      if (bassPc != null) {
        s += r === bassPc ? 1.2 : -0.4;
        if (r !== bassPc) {
          const tb = tones.find((t) => t.pc === bassPc);
          bass = tb ? tb.note : spelled[bassPc];
        }
      }
      out.push({
        root, q, tones, bass, score: s, slashBass,
        missingReq, missingOpt, extra: slashBass ? [] : extra.map((pc) => spelled[pc]),
        exact: !missingReq.length && (!extra.length || slashBass),
      });
    }
  }
  softmax(out);
  return out.sort((a, b) => b.score - a.score);
}

if (typeof module !== 'undefined') {
  module.exports = {
    LETTERS, FR_NAMES, mod12, parseNote, notePc, transpose, noteName, spellPc, TOKENS,
    QUALITIES, QUALITY_BY_ID, chordTones, COLUMN_SETS, ROW_DEFS, ROW_ORDER, buildKeyboard,
    spreadOf, difficultyOf, findFingerings, spellInKey, rootSpellingFor, qualityDegreeBonus, KEYS, KEY_BY_ID, keyScale, chordsFromNotes, chordsFromButtons,
  };
}
