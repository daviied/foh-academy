// Simulated signals: no audio. Each physical input has a level model; the levels pass the real signal path.
import { seq, RAT, fDb } from './data.js';
import { S, st, phys, haOf, muted } from './state.js';

const NEG = -120, l2 = x => x <= 0 ? NEG : Math.max(NEG, 10 * Math.log10(x)), p2 = d => d <= NEG ? 0 : Math.pow(10, d / 10);
// type: d=drum hit pattern (16 steps), c=continuous phrase; peak = dB at the input before gain; f = spectrum centres
const P = [
  { d: 'x...x...x...x...', pk: -38, dec: 190, f: [60, 110, 3500] }, { d: '....x.......x...', pk: -36, dec: 150, f: [200, 900, 5000] }, { d: 'x.x.x.x.x.x.x.x.', pk: -42, dec: 260, f: [6500, 9000] },
  { d: '..............x.', pk: -38, dec: 110, f: [130, 400] }, { d: '...............x', pk: -38, dec: 100, f: [90, 300] }, { d: 'x.x.x.x.x.x.x.x.', pk: -46, dec: 90, f: [400, 5000, 11000] }, { d: 'x.x.x.x.x.x.x.x.', pk: -47, dec: 90, f: [400, 5000, 11000] },
  { c: 1, pk: -31, f: [75, 150, 700] }, { c: .8, pk: -41, f: [250, 900, 2500] }, { c: .7, pk: -41, f: [300, 1100, 2800] }, { c: .8, pk: -37, f: [200, 1500, 6000] }, { c: .6, pk: -32, f: [260, 800, 3000] }, { c: .6, pk: -32, f: [260, 800, 3000] },
  { v: .75, pk: -44, f: [220, 700, 2800] }, { v: .45, pk: -47, f: [330, 1000, 3200] }, { v: .45, pk: -47, f: [200, 800, 3000] },
];
const SILENT = { pk: NEG, f: [100] };
const gen = (k, n) => k === 'loc' ? P[n] || SILENT : k === 'card' ? P[n] || SILENT : k === 'usb' ? { c: 1, pk: -14, f: [80, 400, 2500, 8000] } : SILENT;
const noise = (t, s) => Math.sin(t * 7.3 + s * 3.1) * .5 + Math.sin(t * 17.9 + s * 1.7) * .3 + Math.sin(t * 41.1 + s) * .2;
const BPM = 112;
function level(g, n, t) {
  if (g.pk <= NEG) return NEG;
  if (g.d) { const s = t * BPM / 60 * 4, i = Math.floor(s); for (let k = 0; k < 16; k++) { const j = i - k; if (g.d[((j % 16) + 16) % 16] === 'x') return Math.max(g.pk - 48, g.pk - (s - j) / (BPM / 15) * g.dec * (n > 4 ? .5 : 1) + noise(j, n) * 2); } return g.pk - 48; }
  if (g.v) { const ph = (t / 8 + n * .13) % 1; const on = ph < g.v && (Math.sin(t * 2.1 + n) > -.75); return on ? g.pk + noise(t, n) * 5 : g.pk - 40 + noise(t, n) * 2; }
  return g.pk + noise(t * g.c, n) * 5;
}

// ---- EQ response (dB) of one strip
const FS = 48000, TAU = Math.PI * 2;
export function bandDb(b, f) {
  if (f > 23000) f = 23000;
  const w0 = TAU * Math.min(b.f, 23000) / FS, cw = Math.cos(w0), sw = Math.sin(w0), A = Math.pow(10, b.g / 40);
  let q = b.q, al = sw / (2 * q), a0, a1, a2, b0, b1, b2;
  if (b.t === 2 || b.t === 3) { if (!b.g) return 0; if (b.t === 3) al = sw / (2 * q * (b.g < 0 ? 1.6 : 1)); b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
  else if (b.t === 0 || b.t === 5) { al = sw / 1.4142; const s = b.t === 0 ? -1 : 1; b1 = b.t === 0 ? -(1 + cw) : 1 - cw; b0 = b2 = s < 0 ? (1 + cw) / 2 : (1 - cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; }
  else { if (!b.g) return 0; al = sw / 1.4142; const r = 2 * Math.sqrt(A) * al, s = b.t === 1 ? 1 : -1; b0 = A * (A + 1 - s * (A - 1) * cw + r); b1 = s * 2 * A * (A - 1 - s * (A + 1) * cw); b2 = A * (A + 1 - s * (A - 1) * cw - r); a0 = A + 1 + s * (A - 1) * cw + r; a1 = -s * 2 * (A - 1 + s * (A + 1) * cw); a2 = A + 1 + s * (A - 1) * cw - r; }
  const w = TAU * f / FS, c = Math.cos(w), c2 = Math.cos(2 * w);
  const m = (x, y, z) => x * x + y * y + z * z + 2 * (x * y + y * z) * c + 2 * x * z * c2;
  return 10 * Math.log10(Math.max(1e-12, m(b0, b1, b2) / m(a0, a1, a2)));
}
export const hpDb = (s, f) => s.hp ? -10 * Math.log10(1 + Math.pow(s.hpf / f, 2 * [2, 3, 4][s.hps])) : 0;
export const eqDb = (s, f, withHp) => (s.eq.on ? s.eq.b.reduce((a, b) => a + bandDb(b, f), 0) : 0) + (withHp ? hpDb(s, f) : 0);
const tone = (s, g, hp) => { let a = 0; g.f.forEach(f => { a += p2(eqDb(s, f, hp)); }); return l2(a / g.f.length); };

// ---- gate curve / dynamics curve (static), used for drawing and for gain reduction
export function gateOut(g, x) { if (x >= g.thr) return g.mode === 4 ? Math.max(x - g.range, g.thr - g.range) : x; if (g.mode === 4) return x; const r = [2, 3, 4, 100][g.mode]; return Math.max(x - g.range, g.thr - (g.thr - x) * r); }
export function dynOut(d, x) {
  const r = +RAT[d.rat], k = d.knee * 2;
  if (d.mode) { if (x >= d.thr) return x; return Math.max(x - 60, d.thr - (d.thr - x) * r); }
  const o = x - d.thr; if (o <= -k / 2) return x; if (o < k / 2) return x + (1 / r - 1) * (o + k / 2) * (o + k / 2) / (2 * k); return d.thr + o / r;
}

export const M = { st: seq(72, () => ({ in: NEG, gate: 0, dyn: 0, post: NEG, preeq: NEG, posteq: NEG, pre: NEG, hold: 0, am: 0 })), L: NEG, R: NEG, MC: NEG, solo: NEG, mon: NEG, tb: NEG, tbg: 0, osc: NEG, out: seq(16, () => NEG), axo: seq(8, () => NEG), p16: seq(16, () => NEG), fxi: seq(16, () => NEG), usb: [NEG, NEG], rta: new Float32Array(100).fill(NEG), pk: new Float32Array(100).fill(NEG), hist: [] };
export const USB = { mode: 'stop', t: 0 };
export const ctl = { on: true };
let time = 0;
const sm = (o, n, dt, up, dn) => n > o ? Math.min(n, o + dt * up) : Math.max(n, o - dt * dn);

export function tick(dt) {
  time += dt; const mx = S.mix, t = time;
  if (USB.mode === 'play' || USB.mode === 'rec') USB.t += dt;
  const usbOn = USB.mode === 'play';
  const solo = []; const bus = seq(16, () => 0), mains = [0, 0, 0]; const busPrev = seq(16, b => M.st[48 + b].post);
  const dcaG = s => { let g = 0; mx.dca.forEach((d, i) => { if (s.dca >> i & 1) g += d.fdr; }); return g; };
  const proc = (id, inDb, g) => {
    const s = st(id), m = M.st[id];
    m.in = sm(m.in, inDb, dt, 2000, 45);
    let x = inDb; 
    if (id < 32 && s.gate.on) { const want = Math.max(0, x - gateOut(s.gate, x)); if (want < m.gate) m.gate = Math.max(want, m.gate - dt * 1000 * s.gate.range / Math.max(1, s.gate.att)); else { if (want > m.gate + .01 && m.hold < s.gate.hold / 1000) m.hold += dt; else m.gate = Math.min(want, m.gate + dt * 1000 * s.gate.range / s.gate.rel); } if (want < .5) m.hold = 0; x -= m.gate; } else m.gate = 0;
    m.preeq = x;
    const eq = () => { x += tone(s, g, true); m.posteq = x; };
    const dyn = () => { if (s.dyn.on) { const want = Math.max(0, x - dynOut(s.dyn, x)); m.dyn = sm(m.dyn, want, dt, 1000 * 20 / Math.max(1, s.dyn.att), 1000 * 20 / s.dyn.rel); const wet = x - m.dyn + s.dyn.mg, k = s.dyn.mix / 100; x = l2(p2(wet) * k + p2(x) * (1 - k)); } else m.dyn = 0; };
    if (id >= 32 && id < 48) { m.dyn = 0; eq(); } else if (s.dyn.pos) { eq(); dyn(); } else { dyn(); eq(); }
    m.pre = x;
    const am = id < 8 && s.am && mx.am['xy'[s.am - 1]]; m.am = am ? Math.min(24, Math.max(0, -6 - s.aw - m.pre)) : 0;
    const f = s.fdr + dcaG(s); m.post = s.fdr <= -90 ? NEG : x + f - m.am;
    const mu = muted(id); m.out = mu ? NEG : m.post; if (mu) m.post = NEG;
    if (s.solo) solo.push(mx.mon.opt[id < 48 ? 3 : 4] ? m.post : m.pre);
    return mu;
  };
  for (let id = 0; id < 48; id++) {
    const s = st(id), p = id < 40 ? phys(s.src) : { k: 'fx', n: id - 40 }; let x = NEG, g = SILENT;
    if (p.k === 'fx') { const f = mx.fx[p.n >> 1]; x = M.fxi[p.n]; if (x > NEG) x += noise(t, p.n) - 2; if ((p.n & 1 ? f.mr : f.ml)) x = NEG; g = { f: [300, 1200, 4000] }; }
    else if (p.k === 'bus') { x = busPrev[p.n]; g = { f: [100, 800, 4000] }; }
    else { g = gen(p.k, p.n); x = !ctl.on || (p.k === 'usb' && !usbOn) ? NEG : level(g, p.n, t); if (x > NEG && p.k === 'card') x += 24; }
    const h = haOf(id); if (x > NEG) x += (h >= 0 ? mx.ha[h].g : 0) + (h >= 0 && !S.sys.ha[1] ? 0 : s.trim); else if (h >= 0 && ctl.on) x = -96 + mx.ha[h].g * .5;
    M.st[id].g = g;
    const mu = proc(id, x, g), m = M.st[id];
    for (let b = 0; b < 16; b++) { const q = s.send[b], tp = s.tap[b >> 1]; let v; if (tp === 5) { v = m.post; } else { if (q.lvl <= -90) { m['s' + b] = NEG; continue; } v = [m.in, m.preeq, m.posteq, m.pre, m.post][tp] + q.lvl; } if (!q.on || mu) v = NEG; m['s' + b] = v; bus[b] += p2(v); }
    if (!mu) { const a = p2(m.post); if (s.lr) { const k = s.pan / 100; mains[0] += a * Math.min(1, 1 - k); mains[1] += a * Math.min(1, 1 + k); } if (s.mono) mains[2] += mx.lcr ? a : p2(m.pre + s.ml); }
  }
  // oscillator / talkback to destinations
  const o = mx.osc; M.osc = o.on ? o.lvl : NEG; if (o.on) o.dst.forEach(d => { if (d < 16) bus[d] = p2(o.lvl); else if (d === 16) mains[0] = p2(o.lvl); else if (d === 17) mains[1] = p2(o.lvl); else if (d === 18) mains[0] = mains[1] = p2(o.lvl); else if (d === 19) mains[2] = p2(o.lvl); });
  const tbx = ctl.on ? -10 + noise(t * .7, 60) * 8 : NEG; M.tb = NEG; mx.tb.forEach(b => { if (b.on) { const l = tbx + b.lvl + 16 - 6; M.tb = Math.max(M.tb, l); M.tbg = Math.max(0, l + 12); b.dst.forEach(d => { if (d < 16) bus[d] += p2(l); else if (d === 16) { mains[0] += p2(l); mains[1] += p2(l); } else mains[2] += p2(l); }); } }); if (M.tb <= NEG) M.tbg = 0;
  const mtx = seq(6, () => 0);
  for (let b = 0; b < 16; b++) { const id = 48 + b, s = st(id); const mu = proc(id, l2(bus[b]), { f: [100, 800, 4000] }), m = M.st[id]; if (mu) continue; if (s.lr) { mains[0] += p2(m.post); mains[1] += p2(m.post); } if (s.mono) mains[2] += p2(m.post + s.ml); for (let k = 0; k < 6; k++) if (s.send[k].on && s.send[k].lvl > -90) mtx[k] += p2((s.tap[k >> 1] < 4 ? m.pre : m.post) + s.send[k].lvl); }
  const lrIn = l2(Math.max(mains[0], mains[1])); proc(70, lrIn, { f: [80, 800, 5000] }); const dL = l2(mains[0]) - lrIn, dR = l2(mains[1]) - lrIn, mm = M.st[70];
  proc(71, l2(mains[2]), { f: [60, 200] });
  [70, 71].forEach(id => { const s = st(id); for (let k = 0; k < 6; k++) if (s.send[k].on && s.send[k].lvl > -90 && !muted(id)) mtx[k] += p2(M.st[id].post + s.send[k].lvl); });
  for (let k = 0; k < 6; k++) proc(64 + k, l2(mtx[k]), { f: [80, 800, 5000] });
  const u = 600, d = 40;
  M.L = sm(M.L, mm.post + dL, dt, u, d); M.R = sm(M.R, mm.post + dR, dt, u, d); if (mm.post <= NEG) { M.L = sm(M.L, NEG, dt, u, d); M.R = sm(M.R, NEG, dt, u, d); } M.MC = sm(M.MC, M.st[71].post, dt, u, d);
  for (let i = 0; i < 72; i++) { const m = M.st[i]; m.show = sm(m.show ?? NEG, m.post, dt, u, d); }
  M.isSolo = solo.length > 0; M.solo = sm(M.solo, solo.length ? l2(solo.reduce((a, v) => a + p2(v), 0)) : NEG, dt, u, d);
  const mo = mx.mon; let ms = [NEG, Math.max(M.L, M.R), Math.max(M.L, M.R), NEG, NEG, M.st[36].post, M.st[38].post][mo.src]; if (M.isSolo) ms = M.solo; else if (mo.src > 2 && mo.src < 5) ms = Math.max(M.L, M.R);
  M.mon = mo.mute || ms <= NEG ? NEG : ms + mo.lvl + mo.tr + (mo.dim || (mx.tb.some(b => b.on && b.auto)) ? mo.da : 0);
  const tap = (id, tp) => id < 0 ? NEG : [M.st[id].in, M.st[id].preeq, M.st[id].posteq, M.st[id].pre, M.st[id].post][tp >> 1];
  M.sig = (i, tp) => i <= 0 ? NEG : i === 1 ? (tp === 8 ? M.L : tap(70, tp)) : i === 2 ? (tp === 8 ? M.R : tap(70, tp)) : i === 3 ? tap(71, tp) : i < 20 ? tap(44 + i, tp) : i < 26 ? tap(44 + i, tp) : i < 74 ? tap(i - 26, tp) : i < 76 ? M.mon : M.tb;
  mx.out.forEach((q, i) => { M.out[i] = sm(M.out[i], M.sig(q.s, q.t), dt, u, d); }); mx.axo.forEach((q, i) => { M.axo[i] = sm(M.axo[i], M.sig(q.s, q.t), dt, u, d); }); mx.p16.forEach((q, i) => { M.p16[i] = sm(M.p16[i], M.sig(q.s, q.t), dt, u, d); });
  // fx inputs: bus or insert
  mx.fx.forEach((f, i) => ['l', 'r'].forEach((k, j) => { const b = f[k]; let v = NEG; if (b > 0) v = M.st[47 + b].post; else { const id = mx.st.findIndex(s => s.ins.on && s.ins.sel === i * 2 + j + 1); if (id >= 0) v = M.st[id].pre; } M.fxi[i * 2 + j] = sm(M.fxi[i * 2 + j], v, dt, u, 25); }));
  const us = S.sys.usb; M.usb = [sm(M.usb[0], M.sig(us.l, us.tl) + us.gl, dt, u, d), sm(M.usb[1], M.sig(us.r, us.tr) + us.gr, dt, u, d)];
  rta(dt, t);
}

export const RF = seq(100, i => 20 * Math.pow(1000, i / 99));
export let rtaId = 0;
export function setRta(id, post) { rtaId = id; M.rpost = post; }
let hT = 0;
function rta(dt, t) {
  const R = S.sys.rta; let src = [], lvl = NEG, s = null; const id = rtaId;
  const add = (g, l) => g.f.forEach((f, i) => src.push([f, l - i * 5, f > 3000 ? .22 : .12]));
  if (id === -1) { lvl = M.mon; for (let i = 0; i < 48; i++) if (M.st[i].post > -70) add(M.st[i].g || SILENT, M.st[i].post); }
  else if (id < 48) { lvl = M.rpost ? M.st[id].pre : M.st[id].in; if (lvl > -90) add(M.st[id].g || SILENT, lvl); s = st(id); }
  else { const b = id - 48; for (let i = 0; i < 48; i++) { const l = id < 64 ? M.st[i]['s' + b] : M.st[i].post; if (l > -70) add(M.st[i].g || SILENT, l); } s = st(id); }
  const g = R.auto ? 30 : R.gain, up = 400, dn = 60 / R_DEC[R.dec];
  for (let i = 0; i < 100; i++) {
    let v = 0; const lf = Math.log10(RF[i]);
    for (const [f, l, w] of src) { const d = (lf - Math.log10(f)) / w; if (d > -4 && d < 4) v += p2(l - d * d * 9); }
    let x = l2(v); if (x > NEG) { x += noise(t * 1.3, i * 2.7) * 5 + Math.sin(i * 12.9898) * 5 - 12; if (s && M.rpost) x += eqDb(s, RF[i], true); x += (R.auto ? Math.max(0, Math.min(30, -10 - lvl)) : g - 18); }
    M.rta[i] = sm(M.rta[i], Math.max(NEG, x), dt, up, dn); M.pk[i] = M.rta[i] > M.pk[i] ? M.rta[i] : M.pk[i] - dt * (R.hold ? 60 / R_HOLD[R.hold] : 600);
  }
  hT += dt; if (hT > .1) { hT = 0; M.hist.unshift(Uint8Array.from(M.rta, v => Math.max(0, Math.min(255, (v + 60) * 4.25)))); if (M.hist.length > 100) M.hist.pop(); }
}
export const R_DEC = [.25, .4, .63, .8, 1, 1.59, 2, 4, 8, 16], R_HOLD = [0, 1, 2, 4, 6, 8];
export { fDb };
