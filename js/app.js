/* Interface : clavier SVG, trois modes, audio. Dépend de music.js (globales). */
'use strict';

const state = {
  size: 120,
  notation: 'fr',
  mode: 'lib', // lib | notes | free
  lib: { rootPc: 0, qid: 'maj', idx: 0 },
  notes: { pcs: [], bass: null, key: '', idx: 0 },
  free: { sel: [] },
  display: [],
};
let KB = buildKeyboard(state.size);
let current = null; // résultats calculés pour le mode actif

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nn = (n) => noteName(n, state.notation);
const FIFTHS = [1, 8, 3, 10, 5, 0, 7, 2, 9, 4, 11, 6];
const TOK_LABEL = (t) => t.replace('bb', '𝄫').replace('b', '♭').replace('#', '♯');

function chordName(root, q, bass) {
  return nn(root) + q.suffix + (bass ? '/' + nn(bass) : '');
}
function buttonName(b, long) {
  if (b.type === 'bass') return (long ? 'Basse ' : '') + nn(b.root);
  if (b.type === 'counter') return (long ? 'Contre-basse ' : '') + nn(b.root);
  return nn(b.root) + ' ' + ROW_DEFS[b.type].short;
}
/** Nom du bouton (colonne physique) + orthographe propre à l'accord si elle diffère : « Ré♭ m (= Do♯ m) ». */
function comboHtml(buttons, tones) {
  return buttons.map((b) => {
    let label = buttonName(b, true);
    const t = tones && tones.find((x) => x.pc === b.pcs[0]);
    if (t && (t.note.letter !== b.root.letter || t.note.alt !== b.root.alt)) {
      label += ` (= ${nn(t.note)}${b.isBass ? '' : ' ' + ROW_DEFS[b.type].short})`;
    }
    const notes = b.notes.map((n) => { const x = tones && tones.find((y) => y.pc === notePc(n)); return nn(x ? x.note : n); });
    return `<span class="bchip ${b.isBass ? 'is-bass' : 'is-chord'}" title="${esc(notes.join(' · '))}">${esc(label)}</span>`;
  }).join('<span class="plus">+</span>');
}
function tonesHtml(tones, present) {
  return tones.map((t) => {
    const has = present ? present.has(t.pc) : true;
    const cls = has ? 'tone' : t.opt ? 'tone opt-missing' : 'tone missing';
    const title = has ? '' : t.opt ? 'note facultative absente' : 'note absente';
    return `<span class="${cls}" title="${title}"><b>${esc(nn(t.note))}</b><i>${TOK_LABEL(t.tok)}</i></span>`;
  }).join('');
}

/* ---------- Calculs ---------- */
function compute() {
  if (state.mode === 'lib') {
    const q = QUALITY_BY_ID[state.lib.qid];
    const root = rootSpellingFor(state.lib.rootPc, q);
    const list = findFingerings(root, q, KB, 12);
    if (state.lib.idx >= list.length) state.lib.idx = 0;
    current = { root, q, tones: chordTones(root, q), list };
    state.display = list.length ? list[state.lib.idx].buttons.map((b) => b.id) : [];
  } else if (state.mode === 'notes') {
    const key = state.notes.key ? KEY_BY_ID[state.notes.key] : null;
    const all = chordsFromNotes(state.notes.pcs, { key, bassPc: state.notes.bass });
    const list = all.slice(0, 12);
    list.forEach((c) => {
      // Si une basse est imposée, chercher un doigté qui la respecte.
      const wanted = state.notes.bass != null ? state.notes.bass : notePc(c.root);
      const f = findFingerings(c.root, c.q, KB, 8, state.notes.bass);
      c.fing = f.find((x) => x.bassPc === wanted) || f[0] || null;
      c.bassOk = !c.fing || c.fing.bassPc === wanted;
    });
    if (state.notes.idx >= list.length) state.notes.idx = 0;
    current = { list, total: all.length };
    const sel = list[state.notes.idx];
    state.display = sel && sel.fing ? sel.fing.buttons.map((b) => b.id) : [];
  } else {
    const sel = state.free.sel.map((id) => KB.byId[id]).filter(Boolean);
    current = { sel, list: chordsFromButtons(sel).slice(0, 10) };
    state.display = state.free.sel.slice();
  }
}

/* ---------- Rendu ---------- */
/** Sélecteur permettant de retrouver l'élément focalisé après reconstruction du HTML. */
function focusKey(el) {
  if (!el || !el.dataset || !el.dataset.action || !el.closest('#controls, #results')) return null;
  return `[data-action="${el.dataset.action}"]` + ['pc', 'q', 'i'].filter((k) => k in el.dataset)
    .map((k) => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
}

function render() {
  const fk = focusKey(document.activeElement);
  compute();
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.mode === state.mode;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on);
  });
  $('#controls').innerHTML = state.mode === 'lib' ? renderLibControls() : state.mode === 'notes' ? renderNotesControls() : renderFreeControls();
  $('#results').innerHTML = state.mode === 'lib' ? renderLibResults() : state.mode === 'notes' ? renderNotesResults() : renderFreeResults();
  renderKeyboard();
  renderKbBar();
  if (fk) { const n = document.querySelector(fk); if (n) n.focus(); }
}

function renderKeyboard() {
  const dx = 46, dy = 41, r = 18, st = dx * 0.5, left = 118, top = 26;
  const width = left + (KB.cols.length - 1) * dx + (KB.rows - 1) * st + r + 14;
  const height = top + (KB.rows - 1) * dy + r + 14;
  const on = new Map(state.display.map((id, i) => [id, i + 1]));
  const fit = state.mode === 'notes' && state.notes.pcs.length ? new Set(state.notes.pcs) : null;
  let s = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="Clavier main gauche">`;
  ROW_ORDER.forEach((t, row) => {
    s += `<text class="rowlbl" x="10" y="${top + row * dy + 4}">${ROW_DEFS[t].label}</text>`;
  });
  for (const b of KB.buttons) {
    const x = left + b.col * dx + b.row * st;
    const y = top + b.row * dy;
    const order = on.get(b.id);
    const isFit = fit && b.pcs.every((p) => fit.has(p));
    const cls = ['key', 'k-' + b.type, order ? 'on' : '', isFit && !order ? 'fit' : ''].join(' ');
    const label = `${buttonName(b, true)} : ${b.notes.map(nn).join(' ')}`;
    s += `<g class="${cls}" data-id="${b.id}" tabindex="0" role="button" aria-pressed="${!!order}" aria-label="${esc(label)}"><title>${esc(label)}</title>`;
    s += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
    if (b.type === 'bass' && b.root.alt === 0 && 'CEA'.includes(b.root.letter) && notePc(b.root) !== 9) {
      s += `<circle class="mark" cx="${x}" cy="${y + r - 6}" r="2.2"/>`; // repère tactile (Do, Mi)
    }
    if (b.type === 'bass' && b.root.letter === 'A' && b.root.alt === -1) s += `<circle class="mark" cx="${x}" cy="${y + r - 6}" r="2.2"/>`; // La♭
    if (b.isBass) {
      s += `<text x="${x}" y="${y + 4}" class="${b.type === 'counter' ? 'cb' : 'bs'}">${esc(nn(b.root))}</text>`;
    } else {
      s += `<text x="${x}" y="${y - 1}" class="cr">${esc(nn(b.root))}</text><text x="${x}" y="${y + 10}" class="cs">${ROW_DEFS[b.type].kb}</text>`;
    }
    if (order) {
      s += `<circle class="badge" cx="${x + r * 0.72}" cy="${y - r * 0.72}" r="7"/><text class="badge-t" x="${x + r * 0.72}" y="${y - r * 0.72 + 3.5}">${order}</text>`;
    }
    s += '</g>';
  }
  s += '</svg>';
  const kb = $('#kb');
  kb.innerHTML = s;
  // Sur petit écran, ramener les boutons allumés dans la zone visible (sauf après un clic sur le clavier).
  if (kb.scrollWidth > kb.clientWidth && !kbClicked) {
    const c = kb.getBoundingClientRect();
    const lit = [...kb.querySelectorAll('.key.on')].map((g) => g.getBoundingClientRect());
    if (!lit.some((rc) => rc.right > c.left && rc.left < c.right)) {
      const cx = lit.length
        ? (Math.min(...lit.map((rc) => rc.left)) + Math.max(...lit.map((rc) => rc.right))) / 2 - c.left + kb.scrollLeft
        : left + KB.centerCol * dx + st;
      kb.scrollLeft = Math.max(0, cx - kb.clientWidth / 2);
    }
  }
  kbClicked = false;
}
let kbClicked = false;

function renderKbBar() {
  const btns = state.display.map((id) => KB.byId[id]).filter(Boolean);
  const pcs = [];
  const notes = [];
  btns.forEach((b) => b.notes.forEach((n) => { if (!pcs.includes(notePc(n))) { pcs.push(notePc(n)); notes.push(n); } }));
  $('#kb-notes').innerHTML = btns.length
    ? `<span class="muted">Notes jouées :</span> ${notes.map((n) => `<b>${esc(nn(n))}</b>`).join(' · ')}`
    : '<span class="muted">Aucun bouton sélectionné. Cliquez sur le clavier pour composer un mélange.</span>';
  $('#play').disabled = !btns.length;
}

/* --- Mode bibliothèque --- */
function renderLibControls() {
  const roots = FIFTHS.map((pc) => `<button class="chip ${pc === state.lib.rootPc ? 'sel' : ''}" data-action="lib-root" data-pc="${pc}">${esc(nn(spellPc(pc)))}</button>`).join('');
  const groups = {};
  QUALITIES.forEach((q) => { (groups[q.group] = groups[q.group] || []).push(q); });
  const qs = Object.entries(groups).map(([g, list]) => `<div class="qgroup"><span class="glabel">${g}</span>${list.map((q) =>
    `<button class="chip ${q.id === state.lib.qid ? 'sel' : ''}" data-action="lib-q" data-q="${esc(q.id)}" title="${esc(q.name)}">${esc(chordName(rootSpellingFor(state.lib.rootPc, q), q))}</button>`).join('')}</div>`).join('');
  return `<div class="ctl-row"><span class="ctl-label">Fondamentale</span><div class="chips">${roots}</div></div>
    <div class="ctl-row"><span class="ctl-label">Type d'accord</span><div class="qgroups">${qs}</div></div>`;
}
function renderLibResults() {
  const { root, q, tones, list } = current;
  let h = `<div class="res-head"><h2>${esc(chordName(root, q))} <small>${esc(q.name)}</small></h2><div class="tones">${tonesHtml(tones)}</div></div>`;
  if (!list.length) return h + `<p class="empty">Aucune combinaison simple (jusqu'à 3 boutons, ou 4 dont au moins 2 basses) ne produit cet accord sans note étrangère sur ce clavier de ${state.size} basses.</p>`;
  h += '<p class="hint">Combinaisons classées de la plus naturelle à la plus acrobatique. Cliquez pour l\'afficher sur le clavier, puis sur le clavier pour la modifier librement.</p><div class="cards">';
  list.forEach((f, i) => {
    const notes = [];
    if (f.missingOpt.length) notes.push(`sans ${f.missingOpt.map((t) => nn(t.note)).join(', ')} (facultative)`);
    if (f.inversion) { const bt = tones.find((t) => t.pc === f.bassPc); notes.push(`renversement : basse ${esc(nn(bt ? bt.note : spellPc(f.bassPc)))}`); }
    if (f.noBass) notes.push('sans basse : à combiner avec une basse alternée');
    h += `<div class="card ${i === state.lib.idx ? 'sel' : ''}" data-action="lib-pick" data-i="${i}" tabindex="0" role="button" aria-pressed="${i === state.lib.idx}">
      <div class="rank">${i + 1}</div>
      <div class="cbody"><div class="combo">${comboHtml(f.buttons, tones)}</div>
        <div class="sub"><span class="diff d${f.difficulty.level}">${f.difficulty.label}</span>${notes.length ? ' · ' + notes.join(' · ') : ''}</div>
        <div class="sub detail">${f.buttons.map((b) => `${esc(buttonName(b))} = ${b.notes.map((n) => esc(nn(n))).join(' ')}`).join(' &nbsp;|&nbsp; ')}</div></div>
      <button class="playbtn" data-action="play-btns" data-ids="${f.buttons.map((b) => b.id).join(',')}" title="Écouter">▶</button></div>`;
  });
  return h + '</div>';
}

/* --- Mode notes → accords --- */
function renderNotesControls() {
  const key = state.notes.key ? KEY_BY_ID[state.notes.key] : null;
  const sp = (pc) => spellInKey(key, pc);
  const whites = [0, 2, 4, 5, 7, 9, 11];
  const blacks = { 1: 0, 3: 1, 6: 3, 8: 4, 10: 5 }; // pc -> index de la touche blanche à gauche
  let piano = '<div class="piano">';
  whites.forEach((pc, i) => {
    piano += `<button class="pk white ${state.notes.pcs.includes(pc) ? 'sel' : ''}" style="left:${i * 46}px" data-action="note" data-pc="${pc}">${esc(nn(sp(pc)))}</button>`;
  });
  Object.entries(blacks).forEach(([pc, i]) => {
    pc = +pc;
    piano += `<button class="pk black ${state.notes.pcs.includes(pc) ? 'sel' : ''}" style="left:${(i + 1) * 46 - 15}px" data-action="note" data-pc="${pc}">${esc(nn(sp(pc)))}</button>`;
  });
  piano += '</div>';
  const keyOpts = ['<option value="">Aucune (non précisée)</option>']
    .concat(['maj', 'min'].map((m) => `<optgroup label="${m === 'maj' ? 'Majeur' : 'Mineur'}">${KEYS.filter((k) => k.mode === m).map((k) =>
      `<option value="${k.id}" ${k.id === state.notes.key ? 'selected' : ''}>${esc(nn(k.tonic))} ${m === 'maj' ? 'majeur' : 'mineur'}</option>`).join('')}</optgroup>`)).join('');
  const sorted = state.notes.pcs.slice().sort((a, b) => a - b);
  const bassChips = [`<button class="chip ${state.notes.bass == null ? 'sel' : ''}" data-action="bass" data-pc="">indifférente</button>`]
    .concat(sorted.map((pc) => `<button class="chip ${state.notes.bass === pc ? 'sel' : ''}" data-action="bass" data-pc="${pc}">${esc(nn(sp(pc)))}</button>`)).join('');
  return `<div class="notes-ctl">
    <div>${piano}<button class="link" data-action="notes-clear">Effacer les notes</button></div>
    <div class="notes-opts">
      <label class="ctl-row"><span class="ctl-label">Tonalité</span><select data-action="key">${keyOpts}</select></label>
      <div class="ctl-row"><span class="ctl-label">Note de basse</span><div class="chips">${bassChips}</div></div>
    </div></div>`;
}
function renderNotesResults() {
  if (!state.notes.pcs.length) return '<p class="empty">Choisissez au moins une note (deux suffisent pour obtenir des propositions). La tonalité affine le classement.</p>';
  const { list, total } = current;
  if (!list.length) return '<p class="empty">Aucun accord connu ne contient toutes ces notes.</p>';
  const G = new Set(state.notes.pcs);
  let h = `<p class="hint">${total} accords contiennent ces notes ; voici les plus probables. Les boutons « compatibles » (dont toutes les notes sont dans votre sélection) sont soulignés sur le clavier.</p><div class="cards">`;
  list.forEach((c, i) => {
    const pct = Math.round(c.p * 1000) / 10;
    h += `<div class="card ${i === state.notes.idx ? 'sel' : ''}" data-action="notes-pick" data-i="${i}" tabindex="0" role="button" aria-pressed="${i === state.notes.idx}">
      <div class="cname">${esc(chordName(c.root, c.q, c.bass))}<small>${esc(c.q.name)}</small></div>
      <div class="cbody"><div class="prob"><div class="bar"><span style="width:${Math.max(2, c.p * 100)}%"></span></div><b>${pct.toLocaleString('fr-FR')} %</b></div>
        <div class="tones">${tonesHtml(c.tones, G)}</div>
        <div class="sub">${c.fing ? 'Jouer : ' + comboHtml(c.fing.buttons, c.tones) + (c.bassOk ? '' : ` <span class="diff d2">basse ${esc(nn(spellInKey(state.notes.key ? KEY_BY_ID[state.notes.key] : null, state.notes.bass)))} non disponible</span>`) : 'Pas de doigté simple sur ce clavier'}</div></div>
      ${c.fing ? `<button class="playbtn" data-action="play-btns" data-ids="${c.fing.buttons.map((b) => b.id).join(',')}" title="Écouter">▶</button>` : ''}</div>`;
  });
  return h + '</div>';
}

/* --- Mode clavier libre --- */
function renderFreeControls() {
  return `<p class="hint">Cliquez sur les boutons du clavier pour composer votre mélange (3 ou 4 boutons au plus en pratique). Les accords produits s'affichent en dessous. La première basse ou contre-basse pressée est considérée comme la note de basse.</p>
    <button class="btn" data-action="free-clear">Tout relâcher</button>`;
}
function renderFreeResults() {
  const { sel, list } = current;
  if (!sel.length) return '<p class="empty">Aucun bouton pressé.</p>';
  if (!list.length) return '<p class="empty">Ce mélange ne correspond à aucun accord répertorié (trop de notes étrangères).</p>';
  let h = '<div class="cards">';
  list.forEach((c) => {
    const notes = [];
    if (c.exact) notes.push('<span class="diff d1">exact</span>');
    if (c.slashBass) notes.push(`basse ${esc(nn(c.bass))} hors accord (accord « slash »)`);
    if (c.missingOpt.length && !c.missingReq.length) notes.push(`sans ${c.missingOpt.map((t) => esc(nn(t.note))).join(', ')} (facultative)`);
    if (c.missingReq.length) notes.push(`<span class="diff d2">incomplet</span> il manque ${c.missingReq.map((t) => esc(nn(t.note))).join(', ')}`);
    if (c.extra.length) notes.push(`<span class="diff d3">approché</span> note étrangère : ${c.extra.map((n) => esc(nn(n))).join(', ')}`);
    h += `<div class="card static">
      <div class="cname">${esc(chordName(c.root, c.q, c.bass))}<small>${esc(c.q.name)}</small></div>
      <div class="cbody"><div class="prob"><div class="bar"><span style="width:${Math.max(2, c.p * 100)}%"></span></div><b>${(Math.round(c.p * 1000) / 10).toLocaleString('fr-FR')} %</b></div>
      <div class="tones">${tonesHtml(c.tones, new Set(sel.flatMap((b) => b.pcs)))}</div>
      <div class="sub">${notes.join(' · ')}</div></div></div>`;
  });
  return h + '</div>';
}

/* ---------- Audio (anches synthétiques, léger effet musette) ---------- */
let actx = null;
function playButtons(buttons) {
  if (!buttons.length) return;
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  const t0 = actx.currentTime + 0.02;
  const out = actx.createGain();
  const lp = actx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2200;
  out.connect(lp).connect(actx.destination);
  const voices = [];
  buttons.forEach((b) => b.pcs.forEach((pc) => {
    if (b.isBass) { voices.push([40 + mod12(pc - 4), 1]); voices.push([28 + mod12(pc - 4), 0.6]); }
    else voices.push([52 + mod12(pc - 4), 0.7]);
  }));
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(0.5 / Math.sqrt(voices.length + 1), t0 + 0.04);
  out.gain.setValueAtTime(0.5 / Math.sqrt(voices.length + 1), t0 + 1.3);
  out.gain.linearRampToValueAtTime(0, t0 + 1.6);
  voices.forEach(([midi, g]) => {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    [-5, 5].forEach((cents) => {
      const o = actx.createOscillator();
      const og = actx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = cents;
      og.gain.value = g * 0.5;
      o.connect(og).connect(out);
      o.start(t0);
      o.stop(t0 + 1.7);
    });
  });
}

/* ---------- Événements ---------- */
function onKeyClick(id) {
  if (state.mode !== 'free') {
    state.free.sel = state.display.slice();
    state.mode = 'free';
  }
  if (state.free.sel.includes(id)) state.free.sel = state.free.sel.filter((x) => x !== id);
  else state.free.sel.push(id);
  kbClicked = true;
  render();
}

document.addEventListener('click', (e) => {
  const key = e.target.closest('#kb .key');
  if (key) { onKeyClick(key.dataset.id); return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'play-btns') {
    e.stopPropagation();
    playButtons(el.dataset.ids.split(',').map((id) => KB.byId[id]).filter(Boolean));
    return;
  }
  if (a === 'lib-root') { state.lib.rootPc = +el.dataset.pc; state.lib.idx = 0; }
  else if (a === 'lib-q') { state.lib.qid = el.dataset.q; state.lib.idx = 0; }
  else if (a === 'lib-pick') state.lib.idx = +el.dataset.i;
  else if (a === 'note') {
    const pc = +el.dataset.pc;
    const i = state.notes.pcs.indexOf(pc);
    if (i >= 0) { state.notes.pcs.splice(i, 1); if (state.notes.bass === pc) state.notes.bass = null; }
    else state.notes.pcs.push(pc);
    state.notes.idx = 0;
  } else if (a === 'bass') { state.notes.bass = el.dataset.pc === '' ? null : +el.dataset.pc; state.notes.idx = 0; }
  else if (a === 'notes-clear') { state.notes.pcs = []; state.notes.bass = null; state.notes.idx = 0; }
  else if (a === 'notes-pick') state.notes.idx = +el.dataset.i;
  else if (a === 'free-clear') state.free.sel = [];
  else return;
  render();
});
document.addEventListener('keydown', (e) => {
  const card = e.target.closest && e.target.closest('.card[data-action]');
  if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    card.click();
    return;
  }
  const key = e.target.closest && e.target.closest('#kb .key');
  if (key && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    const id = key.dataset.id;
    onKeyClick(id);
    const again = document.querySelector(`#kb .key[data-id="${id}"]`);
    if (again) again.focus();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.action === 'key') { state.notes.key = e.target.value; state.notes.idx = 0; render(); }
});
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { state.mode = t.dataset.mode; render(); }));
$('#size').addEventListener('change', (e) => {
  // Conserver la sélection libre en retrouvant chaque bouton (même rangée, même note) sur le nouveau clavier.
  const old = state.free.sel.map((id) => KB.byId[id]).filter(Boolean);
  state.size = +e.target.value;
  KB = buildKeyboard(state.size);
  const same = (a, b) => a.letter === b.letter && a.alt === b.alt;
  const ids = old.map((b) => {
    const m = KB.buttons.filter((x) => x.type === b.type && x.pcs[0] === b.pcs[0]);
    m.sort((x, y) => (same(y.root, b.root) - same(x.root, b.root)) || (Math.abs(x.col - KB.centerCol) - Math.abs(y.col - KB.centerCol)));
    return m[0] && m[0].id;
  }).filter(Boolean);
  state.free.sel = [...new Set(ids)];
  render();
});
$('#notation').addEventListener('change', (e) => { state.notation = e.target.value; render(); });
$('#play').addEventListener('click', () => playButtons(state.display.map((id) => KB.byId[id]).filter(Boolean)));

render();
