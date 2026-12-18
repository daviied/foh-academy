// Drawing primitives for the 800x480 LCD.
import { COL, clamp, dbF } from './data.js';
import { ICON } from './icons.js';

export let c;
export const setCtx = x => { c = x; };
export const AM = '#ffb52e', AMD = '#422c05', BODY = '#484848', DK = '#282828', HD = '#202020', BT = '#787878', GR = '#9a9a9a', W = '#f4f4f4';
export const hits = []; // touch targets on the LCD for training aid (not on the real console)
const F = "'BarlowSC','DIN Next','Bahnschrift',sans-serif";
const PI = Math.PI;

export const R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const SR = (x, y, w, h, s, l = 1) => { c.strokeStyle = s; c.lineWidth = l; c.strokeRect(x + l / 2, y + l / 2, w - l, h - l); };
export const LN = (pts, s, l = 1) => { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
// text: y is the vertical centre of capital letters
export function T(s, x, y, o = {}) {
  const { z = 16, f = W, a = 'l', w = 500, m = 0 } = o; s = String(s); c.font = `${w} ${z}px ${F}`; c.fillStyle = f; c.textBaseline = 'alphabetic';
  if (s.includes('-oo')) return inf(s, x, y, z, f, a);
  let k = .94; const tw = c.measureText(s).width; if (m && tw * k > m) k = m / tw;
  c.save(); c.translate(a === 'c' ? x - tw * k / 2 : a === 'r' ? x - tw * k : x, y + z * .35); c.scale(k, 1); c.textAlign = 'left'; c.fillText(s, 0, 0); c.restore();
  return tw * k;
}
function inf(s, x, y, z, f, a) { // "-∞" drawn, because the font has no symbol
  const w = z * .95, x0 = a === 'c' ? x - w / 2 : a === 'r' ? x - w : x, r = z * .16; c.strokeStyle = f; c.lineWidth = z * .11;
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + z * .26, y); const cx = x0 + z * .62; c.moveTo(cx, y); c.bezierCurveTo(cx + r, y - r * 1.7, cx + r * 2.2, y - r * 1.1, cx + r * 2.2, y); c.bezierCurveTo(cx + r * 2.2, y + r * 1.1, cx + r, y + r * 1.7, cx, y); c.bezierCurveTo(cx - r, y - r * 1.7, cx - r * 2.2, y - r * 1.1, cx - r * 2.2, y); c.bezierCurveTo(cx - r * 2.2, y + r * 1.1, cx - r, y + r * 1.7, cx, y); c.stroke(); return w;
}
export const hdr = (x, y, w, t, h = 25) => { R(x, y, w, h, HD); T(t, x + w / 2, y + h / 2 + .5, { a: 'c', m: w - 6 }); };
export const btn = (x, y, w, h, t, on, o = {}) => { R(x, y, w, h, on ? (o.c || AM) : BT); T(t, x + w / 2, y + h / 2 + .5, { a: 'c', f: on ? (o.tc || '#1c1c1c') : '#262626', z: o.z || 16, m: w - 4 }); };
export const val = (x, y, w, t, u, o = {}) => { const h = o.h || 20; R(x, y, w, h, o.g ? '#8c8c8c' : '#777'); R(x + 1, y + 1, w - 2, h - 2, o.g ? '#8c8c8c' : '#f2f2f2'); T(t, x + w / 2, y + h / 2 + .5, { a: 'c', f: '#181818', z: o.z || 16, m: w - 4 }); if (u) T(u, x + w + 4, y + h / 2 + 1, { f: GR, z: o.z || 16 }); };
// rotary: f 0..1, arc min|max|mid|dot
export function knob(x, y, r, f, arc = 'min') {
  const A = v => PI * 2 / 3 + v * PI * 5 / 3, t = clamp(f, 0, 1), lw = r * .24, rr = r - lw / 2;
  c.lineWidth = lw; c.strokeStyle = BT; c.beginPath(); c.arc(x, y, rr, A(0), A(1)); c.stroke();
  let p, q; if (arc === 'min') { p = 0; q = t; } else if (arc === 'max') { p = t; q = 1; } else if (arc === 'mid') { p = Math.min(.5, t); q = Math.max(.5, t); } else { p = t - .035; q = t + .035; }
  if (arc === 'min' && t <= .001) q = p; if (arc === 'max' && t >= .999) q = p;
  if (q > p) { c.strokeStyle = AM; c.beginPath(); c.arc(x, y, rr, A(p), A(q)); c.stroke(); }
  else if (arc === 'mid') { c.strokeStyle = '#bbb'; c.beginPath(); c.arc(x, y, rr, A(.49), A(.51)); c.stroke(); }
  c.fillStyle = '#fdfdfd'; c.beginPath(); c.arc(x, y, r * .7, 0, 7); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 1; c.stroke();
  c.strokeStyle = '#2b2b2b'; c.lineWidth = r * .115; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(A(t)) * r * .7, y + Math.sin(A(t)) * r * .7); c.stroke();
}
// value + knob + caption block used on pages
export const kblk = (x, y, v, u, f, arc, cap, u2) => { val(x - 24, y, 48, v, u); knob(x, y + 43, 21.5, f, arc); T(cap, x, y + 76, { a: 'c', m: 92 }); if (u2) T(u2, x, y + 91, { a: 'c', f: '#ccc', z: 13 }); };
export const bracket = (x, y, w, t) => { const tw = T(t, x + w / 2, y, { a: 'c', f: GR, z: 15, m: w - 26 }), k = '#777'; LN([[x + 6, y + 7], [x + 6, y - 1], [x + Math.max(12, w / 2 - tw / 2 - 8), y - 1]], k, 1.5); LN([[x + w - 6, y + 7], [x + w - 6, y - 1], [x + w - Math.max(12, w / 2 - tw / 2 - 8), y - 1]], k, 1.5); };
// list with selected row (brown fill, amber text) and cursor (amber outline)
export function list(x, y, w, n, items, cur, sel, o = {}) {
  const h = o.h || 20.05, al = o.a || 'l', N = items.length; let top = o.top; if (top === undefined) { top = list.top(o.id || x + ':' + y, cur, n, N); }
  for (let i = 0; i < n; i++) { const yy = y + i * h; R(x, yy, w, h + 1.5, '#686868'); R(x + 1.5, yy + 1.5, w - 3, h - 1.5, '#1c1c1c'); }
  for (let i = 0; i < n && i + top < N; i++) {
    const j = i + top, yy = y + i * h, s = Array.isArray(sel) ? sel.includes(j) : j === sel; if (s) R(x + 1.5, yy + 1.5, w - 3, h - 1.5, AMD);
    const t = items[j], ar = Array.isArray(t) ? t : [t], cs = o.cols || [0];
    ar.forEach((q, k) => T(q, o.c0 && !k ? x + cs[1] / 2 : al === 'c' && !k ? x + w / 2 : x + 5 + cs[k], yy + h / 2 + 1, { a: o.c0 && !k ? 'c' : al, f: s ? AM : (o.fc?.(j) || W), z: o.z || 16, m: (cs[k + 1] || w) - cs[k] - 8 }));
  }
  if (o.cols) o.cols.slice(1).forEach(q => R(x + q, y, 1.5, n * h, '#686868'));
  if (cur >= top && cur < top + n && cur < Math.max(N, 1)) SR(x, y + (cur - top) * h, w, h + 1.5, AM, 2);
  return top;
}
const tops = {};
list.top = (id, cur, n, N) => { let t = tops[id] || 0; if (cur < t) t = cur; if (cur >= t + n) t = cur - n + 1; t = clamp(t, 0, Math.max(0, N - n)); return (tops[id] = t); };
export const check = (x, y, t, on, cur, w = 110, o = {}) => { if (cur) SR(x - 4, y - 8, w, 17, AM, 1.5); R(x, y - 5, 10, 10, '#1b1b1b'); SR(x, y - 5, 10, 10, '#777'); if (on) R(x + 2, y - 3, 6, 6, AM); T(t, x + 16, y + .5, { z: o.z || 14, m: w - 22, f: o.f || W }); };
export const radio = (x, y, on) => { c.fillStyle = on ? AM : '#111'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); if (on) LN([[x - 2.6, y], [x - .6, y + 2.3], [x + 2.8, y - 2.4]], '#222', 1.6); };
export const info = (x, y, lines, o = {}) => lines.forEach((l, i) => T(l, x, y + i * (o.h || 15), { f: o.f || '#b5b5b5', z: o.z || 13.5, a: o.a || 'l' }));
export const iIcon = (x, y) => { c.strokeStyle = '#ddd'; c.lineWidth = 1.3; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); T('i', x, y + .5, { a: 'c', z: 12 }); };

// vertical level meter, 22 segments: green, yellow from -18, red clip
const SEG = [-72, -66, -60, -54, -48, -42, -36, -30, -27, -24, -21, -18, -15, -12, -10, -8, -6, -5, -4, -3, -2, 0];
const on = ['#27fb2c', '#fbfc34', '#ff2020'], off = ['#0b4d0d', '#4e4a0a', '#480105'];
const zone = i => i === 21 ? 2 : i >= 11 ? 1 : 0;
export function meter(x, y, w, h, db, n = 22) {
  const k = h / n; for (let i = 0; i < n; i++) { const j = n === 22 ? i : Math.round(i * 21 / (n - 1)); R(x, y + h - (i + 1) * k + .5, w, Math.max(1, k - 1.3), (db >= SEG[j] - .5 ? on : off)[zone(j)]); }
}
export function hmeter(x, y, w, h, db, n = 22) { const k = w / n; for (let i = 0; i < n; i++) R(x + i * k, y, k - 3, h, (db >= SEG[i] - .5 ? on : off)[zone(i)]); }
// gain reduction: falls from the top
export function grm(x, y, w, h, db, n, max, col) { const k = h / n, m = col ? ['#0f5a5e', '#28e8f0'] : ['#480105', '#ff2020']; for (let i = 0; i < n; i++) R(x, y + i * k + .5, w, Math.max(1, k - 1.3), m[db > (i + .3) / n * max ? 1 : 0]); }
export const scale = (x, y, h, rows, o = {}) => rows.forEach(([t, f]) => T(t, x, y + h * f, { z: o.z || 12, f: GR, a: o.a || 'l' }));
export const SC = [['Clip', .02], ['-2', .11], ['-6', .23], ['-12', .36], ['-18', .48], ['-30', .64], ['-42', .77], ['-60', .91]], SC4 = [['Clip', .06], ['-6', .25], ['-18', .48], ['-36', .71], ['-60', .92]];
// fader slot + cap
export function fader(x, y, h, db, col, mute, w = 10) { const f = dbF(db), yy = y + h - 5 - f * (h - 10); R(x - 1.5, y, 3, h, '#080808'); if (db > -90) R(x - 1, yy, 2.5, y + h - yy, col); R(x - w / 2, yy - 5, w, 10, mute ? '#c22' : '#c9c9c9'); R(x - w / 2, yy - 1, w, 2, mute ? '#fff' : '#333'); }
export const colBar = (x, y, w, h, s) => { const k = COL[s.col]; R(x, y, w, h, k); if (!s.col) SR(x, y, w, h, '#444'); };
export const icon = (i, x, y, s, col = W) => { const p = ICON(i); if (!p) return; c.save(); c.translate(x, y); c.scale(s / 32, s / 32); c.strokeStyle = col; c.lineWidth = 1.7; c.lineJoin = c.lineCap = 'round'; c.stroke(p); c.restore(); };

// ---- small symbols in the signal path
export function sym(k, x, y, w, h, o = {}) {
  const bg = o.on ? AM : BT, fg = '#262626'; R(x, y, w, h, bg); c.save(); c.translate(x + w / 2, y + h / 2); c.strokeStyle = fg; c.lineWidth = 1.8; c.lineJoin = 'round'; c.beginPath();
  if (k === 'dt') { c.restore(); T('∆t', x + w / 2, y + h / 2, { a: 'c', f: fg, z: h * .66 }); return; }
  if (k === 'lc') { c.moveTo(-7, 6); c.lineTo(-3, -4); c.lineTo(7, -4); } else if (k === 'hc') { c.moveTo(7, 6); c.lineTo(3, -4); c.lineTo(-7, -4); }
  else if (k === 'gate') { c.moveTo(-4, 8); c.lineTo(-4, -1); c.lineTo(5, -7); } else if (k === 'comp') { c.moveTo(-7, 8); c.quadraticCurveTo(-6, -6, 7, -6.5); }
  else if (k === 'eq') { c.moveTo(-w * .42, 5); c.bezierCurveTo(-w * .25, -8, -w * .1, -5, 0, -3); c.bezierCurveTo(w * .12, 1, w * .22, -7, w * .42, 1); }
  else if (k === 'phantom') { c.fillStyle = fg; c.moveTo(2, -8); c.lineTo(-5, 1); c.lineTo(-1, 1); c.lineTo(-2, 8); c.lineTo(5, -1); c.lineTo(1, -1); c.closePath(); c.fill(); c.beginPath(); }
  else if (k === 'phase') { c.arc(0, 0, 6, 0, 7); c.moveTo(-6, 6); c.lineTo(6, -6); }
  else if (k === 'ins') { c.moveTo(-w * .42, 0); c.lineTo(-8, 0); c.moveTo(8, 0); c.lineTo(w * .42, 0); c.rect(-8, -6, 16, 12); c.moveTo(-3, -3); c.lineTo(-3, 3); c.moveTo(3, -3); c.lineTo(3, 3); }
  else if (k === 'play') { c.moveTo(-5, -6); c.lineTo(6, 0); c.lineTo(-5, 6); c.closePath(); }
  else if (k === 'bell') { c.moveTo(-6, 5); c.quadraticCurveTo(-1, 4, 0, -5); c.quadraticCurveTo(1, 4, 6, 5); }
  c.stroke(); c.restore();
}

// ---- encoder strip cell. e: {ic,l,v,u,f,arc,g,b,on}
export const EX = [6, 138.2, 270.4, 402.6, 534.8, 667];
const arrow = (x0, y0, x1, y1, two) => { const a = Math.atan2(y1 - y0, x1 - x0), h = (x, y, d) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(d - .62) * 10, y - Math.sin(d - .62) * 10); c.lineTo(x - Math.cos(d + .62) * 10, y - Math.sin(d + .62) * 10); c.fill(); }; c.fillStyle = W; LN([[x0 + (two ? Math.cos(a) * 7 : 0), y0 + (two ? Math.sin(a) * 7 : 0)], [x1 - Math.cos(a) * 7, y1 - Math.sin(a) * 7]], W, 4.5); h(x1, y1, a); if (two) h(x0, y0, a + PI); };
export function cellIcon(ic, x, y, e) {
  c.lineCap = 'butt'; c.fillStyle = W; c.strokeStyle = W;
  if (ic === 'knob') return knob(x, y, 20.5, e.f, e.arc);
  if (ic === 'ring') { c.lineWidth = 1.8; const r = 18.5; c.beginPath(); c.arc(x, y, r, -PI / 2, -.12); c.stroke(); c.beginPath(); c.arc(x, y, r, PI / 2, PI - .12); c.stroke(); c.setLineDash([2, 3]); c.beginPath(); c.arc(x, y, r, .3, PI / 2); c.stroke(); c.beginPath(); c.arc(x, y, r, PI + .3, PI * 1.5); c.stroke(); c.setLineDash([]); [1, -1].forEach(s => { c.beginPath(); c.moveTo(x + s * r, y + s * 3); c.lineTo(x + s * r - 5, y - s * 5); c.lineTo(x + s * r + 5, y - s * 5); c.fill(); }); return; }
  if (ic === 'ud') return arrow(x, y - 14, x, y + 14, 1);
  if (ic === 'lr') return arrow(x - 14, y, x + 14, y, 1);
  if (ic === 'dn') return arrow(x, y - 9, x, y + 10);
  if (ic === 'rt') return arrow(x - 9, y, x + 10, y);
  if (ic === 'x') { LN([[x - 8, y - 8], [x + 8, y + 8]], W, 5); LN([[x + 8, y - 8], [x - 8, y + 8]], W, 5); return; }
  if (ic === 'undo' || ic === 'redo') { const s = ic === 'undo' ? -1 : 1; c.lineWidth = 4.5; c.beginPath(); c.arc(x - s * 1, y + 6, 10, PI, PI * 2 - .35); if (s < 0) { c.beginPath(); c.arc(x + 1, y + 6, 10, PI + .35, 0); } c.stroke(); c.beginPath(); c.moveTo(x + s * 14, y + 7); c.lineTo(x + s * 3, y + 4); c.lineTo(x + s * 12, y - 5); c.fill(); return; }
  if (ic === 'rec') { c.fillStyle = '#ff1e1e'; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); return; }
  if (ic === 'stop') return R(x - 8, y - 8, 16, 16, '#c9c9c9');
  const tri = (dx, s = 1) => { c.beginPath(); c.moveTo(x + dx - 6 * s, y - 9); c.lineTo(x + dx + 8 * s, y); c.lineTo(x + dx - 6 * s, y + 9); c.fill(); };
  if (ic === 'play') return tri(0); if (ic === 'ff') { tri(-6); tri(7); return; } if (ic === 'rew') { tri(6, -1); tri(-7, -1); return; }
  if (ic === 'clock') { c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 16, 0, 7); c.stroke(); LN([[x, y - 11], [x, y], [x + 7, y + 4]], W, 3); return; }
  if (ic === 'copy') { SR(x - 10, y - 10, 15, 15, W, 2); R(x - 5, y - 5, 15, 15, DK); SR(x - 5, y - 5, 15, 15, W, 2); return; }
  if (ic === 'paste') { SR(x - 10, y - 10, 15, 15, W, 2); R(x - 5, y - 5, 15, 15, W); }
}
export function cell(i, e) {
  const x = EX[i]; R(x, 402, 128, 56, DK); if (!e) { R(x, 459.5, 128, 18, '#1d1d1d'); return; }
  if (e.ic) cellIcon(e.ic, x + 27, 431, e);
  if (e.l) T(e.l, x + 83.5, 416.5, { a: 'c', m: 84 });
  if (e.v !== undefined) { val(x + 56, 429.5, 51, e.v, '', { g: e.g, h: 18.5 }); if (e.u) T(e.u, x + 108.5, 439.5, { f: GR, z: 15, m: 19 }); }
  if (Array.isArray(e.b)) { const w = 128 / e.b.length; e.b.forEach(([t, o], k) => { R(x + k * w, 459.5, w, 18.5, o ? AM : BT); T(t, x + (k + .5) * w, 469, { a: 'c', f: '#262626', m: w - 4 }); }); }
  else if (e.b) { R(x, 459.5, 128, 18.5, e.on ? (e.onc || AM) : BT); T(e.b, x + 64, 469, { a: 'c', f: e.on ? '#1c1c1c' : '#262626', m: 122 }); } else R(x, 459.5, 128, 18.5, '#1d1d1d');
}
