// Fader section: 16 input faders, 8 group faders, main fader, bank keys, SENDS ON FADER.
import { T, COL, seq } from './data.js';
import { S, st, label, muted, save, syncLink } from './state.js';
import { M } from './sim.js';
import { ui } from './kit.js';
import { solo, resetCur } from './p_home.js';
import { BANK } from './describe.js';

export const DCA0 = 72; // strip numbers 72-79 are DCA 1-8
const L = [seq(16, i => i), seq(16, i => i + 16), seq(16, i => i + 32), seq(16, i => i + 48)];
const R = [seq(8, i => i + DCA0), seq(8, i => i + 48), seq(8, i => i + 56), [64, 65, 66, 67, 68, 69, 71, null]];
const el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
const desk = document.querySelector('#desk'), strips = [], banks = [[], []];
let sof;

const isDca = id => id >= DCA0 && id !== null;
const obj = id => isDca(id) ? S.mix.dca[id - DCA0] : st(id);
export const nameOf = id => isDca(id) ? `DCA ${id - DCA0 + 1}` : label(id);
// With SENDS ON FADER, a fader controls a send: [strip, bus] or null
function sendOf(id) {
  if (!S.sys.sof || isDca(id)) return null; const c = S.ui.ch;
  if (c >= 48 && c < 64 && id < 48) return [id, c - 48];
  if (c < 48 && id >= 48 && id < 64) return [c, id - 48];
  return null;
}
const level = id => { const q = sendOf(id); return q ? st(q[0]).send[q[1]].lvl : obj(id).fdr; };
const after = id => { if (!isDca(id) && id < 70) syncLink(id); save(); };
const dead = () => ui.off || ui.lock || ui.bootT;

export function setLevel(id, f) {
  if (dead()) return; const q = sendOf(id); ui.ev?.(`st:${id}:fader`, `${nameOf(id)} fader`, 1);
  if (q) { st(q[0]).send[q[1]].lvl = T.send.v(f); after(q[0]); } else { obj(id).fdr = T.fader.v(f); after(id); }
}
export function press(id, what) {
  if (dead()) return; if (what === 'select' && isDca(id)) return;
  ui.ev?.(`st:${id}:${what}`, `${nameOf(id)} ${what.toUpperCase()}`);
  if (what === 'select') { S.ui.ch = id; resetCur(); save(); return; }
  if (what === 'mute') { const q = sendOf(id); if (q) { const s = st(q[0]).send[q[1]]; s.on = s.on ? 0 : 1; after(q[0]); return; } const o = obj(id); o.mute = o.mute ? 0 : 1; after(id); return; }
  if (isDca(id)) { const o = obj(id); o.solo = o.solo ? 0 : 1; save(); } else { solo(id)(); save(); }
}
export function bank(side, n) { ui.ev?.(`bank:${side}:${n}`, `${BANK[side][n]} bank key`); S.sys.bank[side] = n; save(); }
export function toggleSof() { if (dead()) return; ui.ev?.('sof', 'SENDS ON FADER'); S.sys.sof = S.sys.sof ? 0 : 1; save(); }

function strip(parent) {
  const s = { id: 0, last: '' }, e = s.el = el('div', 'st', parent);
  s.sel = el('button', 'k sel', e, 'SELECT'); const m = el('div', 'mt', e); s.m = el('i', '', m);
  s.solo = el('button', 'k solo', e, 'SOLO'); s.lcd = el('div', 'lcd', e); s.nm = el('b', '', s.lcd); s.lb = el('span', '', s.lcd);
  s.mute = el('button', 'k mute', e, 'MUTE'); const f = s.f = el('div', 'fd', e); s.cap = el('i', '', f); s.db = el('span', 'db', e);
  f.tabIndex = 0; f.setAttribute('role', 'slider'); f.setAttribute('aria-valuemin', 0); f.setAttribute('aria-valuemax', 100); f.setAttribute('aria-orientation', 'vertical');
  for (const k of ['sel', 'solo', 'mute']) s[k].addEventListener('click', () => s.id !== null && press(s.id, k === 'sel' ? 'select' : k));
  let id = null, off = 0;
  const pos = y => { const b = f.getBoundingClientRect(), h = s.cap.offsetHeight; return Math.min(1, Math.max(0, 1 - (y - off - b.top - h / 2) / (b.height - h))); };
  f.addEventListener('pointerdown', ev => { if (ev.button || s.id === null) return; id = ev.pointerId; f.setPointerCapture(id); const c = s.cap.getBoundingClientRect(), on = ev.clientY >= c.top && ev.clientY <= c.bottom; off = on ? ev.clientY - (c.top + c.height / 2) : 0; ui.hold = true; if (!on) setLevel(s.id, pos(ev.clientY)); });
  f.addEventListener('pointermove', ev => { if (ev.pointerId === id) setLevel(s.id, pos(ev.clientY)); });
  const end = ev => { if (ev.pointerId === id) { id = null; ui.hold = false; } }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
  const nudge = d => { const t = sendOf(s.id) ? T.send : T.fader; setLevel(s.id, t.f(level(s.id)) + d * Math.max(1 / t.n, .005)); };
  f.addEventListener('wheel', ev => { ev.preventDefault(); if (s.id !== null) nudge(-Math.sign(ev.deltaY)); }, { passive: false });
  f.addEventListener('keydown', ev => { const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[ev.key]; if (!d || s.id === null) return; ev.preventDefault(); ev.stopPropagation(); nudge(d); });
  strips.push(s); return s;
}
function bankKeys(parent, side) { el('span', 'cap', parent, side ? 'GROUP FADERS' : 'INPUT FADERS'); BANK[side].forEach((t, i) => { const b = el('button', 'k bk', parent, t); b.addEventListener('click', () => bank(side, i)); banks[side].push(b); }); }

if (desk) {
  const a = el('div', 'bks', desk); bankKeys(a, 0); const g1 = el('div', 'grpL', desk); for (let i = 0; i < 16; i++) strip(g1);
  const b = el('div', 'bks', desk); sof = el('button', 'k sof', b, 'SENDS ON FADER'); sof.addEventListener('click', toggleSof); bankKeys(b, 1);
  const g2 = el('div', 'grpR', desk); for (let i = 0; i < 8; i++) strip(g2); const g3 = el('div', 'grpM', desk); strip(g3);
}

const flip = (e, c, v) => { if (e.classList.contains(c) !== v) { e.classList.toggle(c, v); if (e.tagName === 'BUTTON') e.setAttribute('aria-pressed', v); } };
export function drawDesk() {
  if (!desk || !desk.offsetParent) return; const [bl, br] = S.sys.bank, off = !!dead();
  banks.forEach((q, k) => q.forEach((b, i) => flip(b, 'on', !off && S.sys.bank[k] === i))); flip(sof, 'on', !off && !!S.sys.sof);
  strips.forEach((s, i) => {
    const id = s.id = i < 16 ? L[bl][i] : i < 24 ? R[br][i - 16] : 70; flip(s.el, 'none', id === null); if (id === null) return;
    const o = obj(id), q = sendOf(id), lv = level(id), f = (q ? T.send : T.fader).f(lv), dc = isDca(id), sendOff = q && !st(q[0]).send[q[1]].on;
    const key = [id, o.name, o.col, o.ci, f, !!q, off].join('|');
    if (key !== s.last) {
      s.last = key; s.nm.textContent = o.name || nameOf(id); s.lb.textContent = o.name ? nameOf(id) : ''; const c = COL[o.col], dark = !o.col || o.ci;
      s.lcd.style.background = off ? '#111' : dark ? '#0c0d0e' : c; s.lcd.style.color = dark ? (o.col ? c : '#e8e8e6') : [1, 4].includes(o.col) ? '#fff' : '#111'; s.f.style.setProperty('--f', f); flip(s.f, 'send', !!q);
      const t = lv <= -89.9 ? '-∞' : (lv > 0 ? '+' : '') + lv.toFixed(1); s.db.textContent = t; s.f.setAttribute('aria-valuenow', Math.round(f * 100)); s.f.setAttribute('aria-valuetext', t + ' dB'); s.f.setAttribute('aria-label', `${nameOf(id)} ${q ? 'send' : 'fader'}`);
      for (const [b, n] of [[s.sel, 'select'], [s.solo, 'solo'], [s.mute, 'mute']]) b.setAttribute('aria-label', `${nameOf(id)} ${n}`);
    }
    flip(s.el, 'dca', dc); flip(s.sel, 'on', !off && !dc && S.ui.ch === id); flip(s.solo, 'on', !off && !!o.solo); flip(s.mute, 'on', !off && (q ? !!sendOff : dc ? !!o.mute : muted(id)));
    const v = dc || off ? -120 : M.st[id].show ?? -120, h = Math.round(Math.min(1, Math.max(0, (v + 60) / 60)) * 12) / 12; if (h !== s.h) { s.h = h; s.m.style.setProperty('--m', 1 - h); }
  });
}
// element for a control token, or the key that brings it into view
export function find(tok) {
  const a = tok.split(':'); if (tok === 'sof') return sof; if (a[0] === 'bank') return banks[a[1]][a[2]];
  if (a[0] !== 'st') return null; const id = +a[1], s = strips.find(x => x.id === id);
  if (s) return { select: s.sel, solo: s.solo, mute: s.mute, fader: s.f }[a[2]];
  let i = R.findIndex(b => b.includes(id)); if (i >= 0) return banks[1][i]; i = L.findIndex(b => b.includes(id)); return banks[0][i];
}
