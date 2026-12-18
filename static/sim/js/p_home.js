// HOME pages: HOME, CONFIG, GATE, DYN, EQ, SENDS, MAIN
import { T as Y, seq, SRC, SRCV, KEY, FT, EQT, RAT, TAPS, INS, dbF, clamp, step, pad, COL } from './data.js';
import { S, st, kind, label, longN, haOf, muted, BASE, clone } from './state.js';
import { M, eqDb, bandDb, gateOut, dynOut, setRta } from './sim.js';
import * as g from './gfx.js';
import { C, cu, kn, tg, li, id, cs, confirm, ui } from './kit.js';
const { R, SR, LN, T, hdr, btn, val, knob, kblk, bracket, list, meter, hmeter, grm, fader, sym, AM, DK, HD, BT, GR, BODY } = g;
const TAU = Math.PI * 2;

// gain parameter of the current strip: head amp or digital trim
const gainP = i => { const h = haOf(i); return h >= 0 && !S.sys.ha[1] ? ['Gain', Y.gain, S.mix.ha[h], 'g', h] : ['Trim', Y.trim, st(i), 'trim', h]; };
const linked = i => S.mix.st[i & ~1].link;
const doLink = () => { const i = id(), a = i & ~1, s = st(a), n = kind(i) === 'ch' ? 'Channel' : kind(i) === 'bus' ? 'MixBus' : kind(i) === 'mtx' ? 'Matrix' : kind(i) === 'aux' ? 'Aux' : 'FX Return', o = { ch: 0, aux: 32, fxr: 40, bus: 48, mtx: 64 }[kind(i)]; if (i >= 70) return;
  confirm([`Do you want to ${s.link ? 'UNLINK' : 'LINK'}`, `${n} ${a - o + 1} and ${n} ${a - o + 2} ?`], () => { s.link = s.link ? 0 : 1; if (s.link && i < 48 && !st(a).pan && !st(a + 1).pan) { st(a).pan = -100; st(a + 1).pan = 100; } }); };
const gE = () => { const [l, t, o, k] = gainP(id()); return kn(l, t, o, k, { b: 'LINK', on: linked(id()), push: doLink }); };

// ---- graphs
const gx = (f, x, w) => x + w * Math.log10(f / 20) / 3;
const VL = [20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 20000];
export function fgrid(x, y, w, h, rows, col = '#34383c') { R(x, y, w, h, '#000'); VL.forEach(f => R(Math.round(gx(f, x, w)), y, 1, h, col)); for (let i = 0; i <= rows; i++) R(x, Math.round(y + h * i / rows), w, 1, col); }
export function eqCurve(x, y, w, h, s, on, hp, max = 15) {
  const c = g.c, mid = y + h / 2, n = Math.ceil(w); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.beginPath(); c.moveTo(x, mid);
  const p = []; for (let i = 0; i <= n; i += 1.5) { const f = 20 * Math.pow(1000, i / n), d = clamp(eqDbAll(s, f, hp, on), -40, 40); p.push([x + i, mid - d / max * h / 2]); }
  p.forEach(q => c.lineTo(q[0], q[1])); c.lineTo(x + w, mid); c.closePath(); c.globalAlpha = on ? .85 : .75; c.fillStyle = on ? AM : '#545b61'; c.fill(); c.globalAlpha = 1; LN(p, on ? '#ffd27c' : '#6f777d', 1); c.restore();
}
const eqDbAll = (s, f, hp, on) => { const o = s.eq.on; s.eq.on = 1; const v = s.eq.b.reduce((a, b) => a + bandDb(b, f), 0) + (hp && s.hp && on !== 'x' ? eqDb({ eq: { on: 0 }, hp: 1, hpf: s.hpf, hps: s.hps }, f, true) : 0); s.eq.on = o; return v; };
function tgraph(x, y, w, h, n, fn, on, thr, lo) { // transfer curve
  const c = g.c; R(x, y, w, h, '#000'); for (let i = 0; i <= n; i++) { R(x + Math.round(w * i / n), y, 1, h, '#3a3e42'); R(x, y + Math.round(h * i / n), w, 1, '#3a3e42'); }
  const X = d => x + (d - lo) / -lo * w, YY = d => y + h - (d - lo) / -lo * h; c.save(); c.beginPath(); c.rect(x, y, w + 1, h + 1); c.clip(); LN([[x, y + h], [x + w, y]], '#7b8084', 1);
  const p = []; for (let d = lo; d <= 0; d += -lo / 160) p.push([X(d), YY(fn(d))]); if (on) LN(p, AM, 1.8); else if (thr > lo && thr < 0) LN(p, '#8f959a', 1.3); c.restore();
  return [X, YY];
}

// ---- HOME
const drawHome = () => {
  const i = id(), s = cs(), m = M.st[i], k = kind(i), c = g.c, inp = i < 48, dyn = i < 32 || i >= 48, [gl, gt, go, gk, h] = gainP(i);
  [[8, 90, 'IN'], [101, 112, 'GATE'], [217, 174, 'EQ'], [395, 112, 'DYNAMICS'], [511, 57, 'INS'], [572, 40, 'OUT'], [616, 45, 'AUTO'], [667, 123, i >= 48 ? 'MATRIX SENDS' : 'BUS SENDS']].forEach(([x, w, t]) => hdr(x, 87, w, t));
  R(30, 163, 636, 1.5, '#8a8a8a'); R(8, 116, 22, 92, DK); meter(12, 118, 14.5, 88, m.in, 19);
  if (i < 40) { sym('phantom', 34, 117, 20, 20, { on: h >= 0 && S.mix.ha[h].p }); T('48V', 58, 127.500, { z: 14 }); sym('phase', 34, 140, 20, 20, { on: s.inv }); T('INVERT', 58, 150.500, { m: 40, z: 14 }); }
  if (i < 48) { sym('dt', 34, 168, 20, 20, { on: s.don }); T('DELAY', 58, 178.500, { m: 40, z: 14 }); sym('lc', 34, 191, 20, 20, { on: s.hp }); T('LOCUT', 58, 201.500, { m: 40, z: 14 }); }
  // gate
  R(101, 116, 112, 94, DK); if (i < 32) { tgraph(106, 121, 83, 84, 8, d => gateOut(s.gate, d), s.gate.on, s.gate.thr, -80); grm(194, 118, 15, 90, m.gate, 19, 60); }
  // eq
  R(217, 116, 174, 94, DK); fgrid(224, 121, 160, 84, 6); eqCurve(224, 121, 160, 84, s, s.eq.on, i < 48);
  // dynamics
  R(395, 116, 112, 94, DK); if (dyn) { tgraph(400, 121, 84, 84, 6, d => dynOut(s.dyn, d), s.dyn.on, s.dyn.thr, -60); grm(489, 118, 14, 90, m.dyn, 19, 20); }
  // insert
  R(526, 160, 27, 8, BODY); c.strokeStyle = s.ins.on ? AM : '#8a8a8a'; c.lineWidth = 2; [531, 548].forEach(x => { c.beginPath(); c.arc(x, 164, 4, 0, TAU); c.stroke(); }); if (s.ins.on) LN([[535, 162], [544, 162]], AM, 2); for (let y = 176; y < 222; y += 6.500) R(538.500, y, 2, 2, '#8a8a8a');
  // out
  R(572, 116, 40, 92, DK); fader(580, 126, 76, s.fdr, COL[s.col], muted(i)); meter(594, 118, 14, 88, m.show ?? -120, 19); R(572, 208, 40, 3, COL[s.col]);
  R(616, 116, 22, 52, DK); if (i < 8) grm(619, 118, 15, 48, m.am, 11, 24, 1); else R(619, 118, 15, 48, '#1b1b1b'); btn(640.500, 117, 20, 20, 'X', i < 8 && s.am === 1, { c: '#b45cff', z: 21 }); btn(640.500, 140, 20, 20, 'Y', i < 8 && s.am === 2, { c: '#28e8f0', z: 21 });
  if (i < 64) { T(S.mix.lcr ? 'CENTER' : 'MONO', 639, 178.500, { a: 'c', m: 44, z: 14 }); btn(617, 188, 44, 20, S.mix.lcr ? 'M/C' : 'SUB', s.mono); }
  if (i < 70) btn(29, 228, 48, 20, 'LINK', linked(i)); if (i < 32) btn(133, 228, 48, 20, ['EXP', 'EXP', 'EXP', 'GATE', 'DUCK'][s.gate.mode], s.gate.on); btn(280, 228, 48, 20, 'EQ', s.eq.on); if (dyn) btn(427, 228, 48, 20, s.dyn.mode ? 'EXP' : 'COMP', s.dyn.on); btn(515, 228, 48, 20, 'INS', s.ins.on); if (i < 64) btn(593, 228, 48, 20, 'LR', s.lr);
  const K = (x, v, t, o, cap) => { val(x - 24, 256, 48, t.fmt(v), '', { h: 18 }); knob(x, 305, 21, t.f(v), t.arc); T(cap, x, 340, { a: 'c' }); };
  if (i < 40) K(53, go[gk], gt, go, gl.toUpperCase()); if (i < 32) K(157, s.gate.thr, Y.thr, 0, 'THRESH'); if (dyn) K(451, s.dyn.thr, Y.cthr, 0, 'THRESH'); if (i !== 71) K(617, s.pan, Y.pan, 0, 'PAN');
  // groups
  btn(7, 357, 73, 34, 'SAFE', s.safe || S.sys.safeC.includes(i), { z: 24 });
  R(88, 357, 288, 34, HD); R(145, 359, 229, 30, '#3a3a3a'); T('DCAs', 101, 374.500); seq(8, q => btn(151 + 28.1 * q, 364, 20, 20, q + 1, s.dca >> q & 1)); if (lay() === 1) SR(150 + 28.1 * cu('dca'), 363, 22, 22, AM, 2);
  R(384, 357, 272, 34, HD); R(481, 359, 173, 30, '#3a3a3a'); T('MUTE GROUPS', 389, 374.500, { m: 88 }); seq(6, q => btn(487 + 28 * q, 364, 20, 20, q + 1, s.mg >> q & 1)); if (lay() === 1) SR(486 + 28 * cu('mgp'), 363, 22, 22, AM, 2);
  // sends
  R(669, 114, 121, 277, '#3a3a3a'); const n = i < 48 ? 16 : i < 64 || i >= 70 ? 6 : 0;
  for (let b = 0; b < 16; b++) { const y = 117 + 17 * b; if (b >= n) { continue; } const t = s.tap[b >> 1], pre = t < 4, q = s.send[b]; if (pre) { SR(672, y, 21, 15, BT, 1.5); T(b + 1, 682.500, y + 8, { a: 'c', z: 14, f: GR }); } else { R(672, y, 21, 15, BT); T(b + 1, 682.500, y + 8, { a: 'c', z: 14, f: '#222' }); }
    R(698, y, 86, 15, '#202020'); if (t === 5 && i < 48) { if (q.on) R(698, y, 86, 15, AM); T('GRP', 741, y + 8, { a: 'c', z: 13, f: q.on ? '#222' : GR }); } else { const f = dbF(q.lvl); if (f > 0) R(698, y, 86 * f / 1, 15, q.on ? AM : '#8a2020'); } }
};
const lay = () => ui.layer[S.ui.pg + S.ui.tab[S.ui.pg]] || 0;
export const selCh = d => { const o = id(); S.ui.ch = clamp(o + d, 0, 71); };
const posE = (l, o, k, b, push, on) => ({ ic: 'lr', l, v: o[k] ? 'POST' : 'PRE', turn: d => { o[k] = d > 0 ? 1 : 0; }, b, push, on });
const homeEnc = L => {
  const i = id(), s = cs(), h = haOf(i), dyn = i < 32 || i >= 48;
  if (!L) return [i < 40 ? gE() : i < 70 ? { b: 'LINK', on: linked(i), push: doLink } : null, i < 32 ? kn('Threshold', Y.thr, s.gate, 'thr', { b: 'GATE/EXP/DUCK', on: s.gate.on, push: tg(s.gate, 'on') }) : null,
    posE('Insert', s.ins, 'pos', 'INSERT', tg(s.ins, 'on'), s.ins.on), dyn ? posE('Dynamics', s.dyn, 'pos', 'EQ', tg(s.eq, 'on'), s.eq.on) : { b: 'EQ', on: s.eq.on, push: tg(s.eq, 'on') },
    dyn ? kn('Threshold', Y.cthr, s.dyn, 'thr', { b: 'COMP/EXP', on: s.dyn.on, push: tg(s.dyn, 'on') }) : null, i < 70 ? kn('Pan', Y.pan, s, 'pan', i < 64 ? { b: 'LR', on: s.lr, push: tg(s, 'lr') } : {}) : i === 70 ? kn('Pan', Y.pan, s, 'pan') : null];
  return [{ ic: 'ring', l: 'Select', g: 1, v: short1(i), turn: selCh, ...(h >= 0 ? { b: '+48V', on: S.mix.ha[h].p, push: () => { const q = S.mix.ha[h]; q.p = q.p ? 0 : 1; } } : {}) }, i < 40 ? { b: 'INVERT', on: s.inv, push: tg(s, 'inv') } : null,
    { ic: 'ring', l: 'DCA', g: 1, v: cu('dca') + 1, turn: d => { C.dca = clamp(cu('dca') + d, 0, 7); }, b: 'ASSIGN', on: s.dca >> cu('dca') & 1, push: () => { s.dca ^= 1 << cu('dca'); } }, { ic: 'ring', l: 'Mute Grp', g: 1, v: cu('mgp') + 1, turn: d => { C.mgp = clamp(cu('mgp') + d, 0, 5); }, b: 'ASSIGN', on: s.mg >> cu('mgp') & 1, push: () => { s.mg ^= 1 << cu('mgp'); } },
    { b: 'SOLO', on: s.solo, push: solo(i) }, kn('Fader', Y.fader, s, 'fdr', { b: 'MUTE', on: s.mute, onc: '#ff2a2a', push: tg(s, 'mute') })];
};
const short1 = i => label(i).replace('CH ', 'Ch').replace('BUS ', 'Bus ');
export const solo = i => () => { const s = st(i), on = !s.solo; if (S.mix.mon.opt[0]) S.mix.st.forEach(q => { q.solo = 0; }); s.solo = on ? 1 : 0; if (on && S.mix.mon.opt[2]) S.ui.ch = i; };

// ---- CONFIG
const arrowD = (x, y0, y1, col) => { R(x - 1, y0, 2, y1 - y0 - 8, col); const c = g.c; c.fillStyle = col; c.beginPath(); c.moveTo(x - 5, y1 - 9); c.lineTo(x + 5, y1 - 9); c.lineTo(x, y1); c.fill(); };
const dots = (x, a, b) => { for (let y = a; y < b; y += 6) R(x - 1, y, 2, 2, '#8a8a8a'); };
export const dlyTxt = ms => [[(ms * 1.1255).toFixed(1), 'ft'], [(ms * .343).toFixed(2), 'm'], [ms.toFixed(1), 'ms']];
const insItems = () => INS.map((t, i) => !i ? t : i < 17 ? (n => S.mix.fx[(i - 1) >> 1][(i - 1) & 1 ? 'r' : 'l'] ? `[${n}]` : n)(`Fx${((i - 1) >> 1) + 1}${'LR'[(i - 1) & 1]}:${S.mix.fx[(i - 1) >> 1].t}`) : t);
const srcItems = SRC.map((t, i) => i ? `${pad(i)} : ${t}` : t);
const drawCfg = () => {
  const i = id(), s = cs(), m = M.st[i], [gl, gt, go, gk, h] = gainP(i), inp = i < 40;
  hdr(8, 87, 260, 'INPUT SECTION'); hdr(276, 87, 119, 'DELAY'); hdr(403, 87, 119, 'LOW CUT'); hdr(530, 87, 258, 'INSERT'); R(8, 115, 260, 273, DK);
  hmeter(19, 127, 242, 24, m.in); [['-42', 76], ['-18', 142], ['-12', 176], ['-6', 209], ['-2', 231], ['Clip', 254]].forEach(([t, x]) => T(t, x, 160.500, { a: 'c', z: 13, f: '#777' }));
  if (inp) { bracket(25, 181, 90, 'SOURCE'); SR(18, 195, 104, 186, '#555'); list(20, 198, 100, 9, srcItems, cu('src', s.src), s.src, { id: 'src' });
    sym('phantom', 163, 187, 20, 20, { on: h >= 0 && S.mix.ha[h].p }); T('48V', 187, 197.500, { z: 14 }); sym('phase', 163, 217, 20, 20, { on: s.inv }); T('INVERT', 187, 227.500, { z: 14 });
    btn(178, 257, 48, 20, 'LINK', linked(i)); val(178, 286, 48, gt.fmt(go[gk]), 'dB'); knob(202, 336, 21, gt.f(go[gk]), gt.arc); T(gl.toUpperCase(), 202, 371, { a: 'c' }); } else if (i < 70) btn(178, 257, 48, 20, 'LINK', linked(i));
  R(268, 138.500, 474, 1.5, '#8a8a8a'); sym('dt', 323, 127, 24, 24, { on: s.don }); dots(335, 155, 214); sym('lc', 452, 127, 24, 24, { on: s.hp }); dots(464, 155, 214);
  if (i < 48) { btn(310, 215, 48, 20, 'DELAY', s.don); dlyTxt(s.dt).forEach(([v, u], k) => val(310, 242 + 22 * k, 48, v, u)); knob(335, 336, 21, Y.dly.f(s.dt), 'min'); T('DELAY', 335, 371, { a: 'c' }); }
  R(399, 215, 250, 173, DK); if (i < 48) { btn(441, 227, 48, 20, 'LOCUT', s.hp); val(557, 227, 48, Y.locut.fmt(s.hpf), 'Hz'); } SR(404, 257, 240, 127, '#111', 3); fgrid(409, 262, 230, 117, 8); eqCurve(409, 262, 230, 117, s, s.eq.on || (s.hp && i < 48), i < 48, 20);
  const pre = !s.ins.pos; sym('gate', 530, 127, 24, 24, { on: s.gate.on && i < 32 }); sym('eq', 603, 127, 48, 24, { on: s.eq.on }); sym('comp', 675, 127, 24, 24, { on: s.dyn.on && (i < 32 || i >= 48) }); sym('ins', 741, 127, 48, 24);
  [[582, 'PRE', pre], [719, 'POST', !pre]].forEach(([x, t, o]) => { arrowD(x, 140, 181, o ? AM : BT); SR(x - 24, 181, 48, 20, o ? AM : BT, 2); T(t, x, 191.500, { a: 'c', f: o ? AM : BT }); }); btn(626, 181, 48, 20, 'INS', s.ins.on);
  bracket(683, 230, 86, 'INSERT'); list(669, 243, 115, 7, insItems(), cu('insl', s.ins.sel), s.ins.sel, { id: 'insl' });
};
const cfgEnc = () => { const s = cs(), i = id(); return [i < 40 ? li('Source', 'src', SRC.length, 'SELECT', () => { s.src = cu('src'); }, { ic: 'ring', v: SRCV[cu('src', s.src)], on: cu('src') === s.src && 0 }) : null, i < 40 ? gE() : { b: 'LINK', on: linked(i), push: doLink },
  i < 48 ? kn('Delay', Y.dly, s, 'dt', { b: 'DELAY', on: s.don, push: tg(s, 'don') }) : null, i < 48 ? kn('Lo Cut', Y.locut, s, 'hpf', { b: 'LOW CUT', on: s.hp, push: tg(s, 'hp') }) : null,
  { ic: 'ring', l: 'Ins Pos', v: s.ins.pos ? 'POST' : 'PRE', turn: d => { s.ins.pos = d > 0 ? 1 : 0; }, b: 'INSERT', on: s.ins.on, push: tg(s.ins, 'on') }, li('Insert', 'insl', INS.length, 'CONNECT', () => { const n = cu('insl'), go = () => { S.mix.st.forEach(q => { if (q !== s && q.ins.sel === n && n) q.ins.sel = 0; }); s.ins.sel = n; if (n && n < 17) S.mix.fx[(n - 1) >> 1][(n - 1) & 1 ? 'r' : 'l'] = 0; }; const u = S.mix.st.findIndex(q => q !== s && q.ins.sel === n && n); if (u >= 0) confirm([`${INS[n]} is in use on ${label(u)}.`, 'Do you want to connect it here ?'], go); else go(); }, { ic: 'ring', v: INS[cu('insl', s.ins.sel)] })]; };

// ---- GATE / DYN
const keyBlock = (o, kk) => { R(418, 219, 372, 1.5, '#8a8a8a'); btn(456, 234, 48, 20, 'FILTER', o.fon); kblk(480, 267, Y.ff.fmt(o.ff), '', Y.ff.f(o.ff), 'dot', 'FREQ', 'Hz');
  [['lc', o.ft === 0], ['lc', o.ft === 1], ['hc', o.ft === 2], ['hc', o.ft === 3], ['bell', o.ft > 3]].forEach(([k, n], j) => { R(536, 267 + 20.5 * j, 20, 20, n ? AM : '#555'); g.c.save(); sym(k, 537, 268 + 20.5 * j, 18, 18, { on: n }); g.c.restore(); });
  kblk(608, 267, FT[o.ft], '', Y.ft.f(o.ft), 'dot', 'SLOPE/Q', 'Hz'); bracket(679, 236, 100, 'KEY SOURCE'); list(679, 250, 100, 6, KEY, cu(kk, o.key), o.key, { a: 'c', id: kk }); };
const inLevel = m => { hdr(7, 87, 92, 'INPUT LEVEL', 22); R(7, 113, 92, 275, DK); meter(18, 130, 42, 242, m.in); g.scale(66, 130, 242, g.SC, { z: 13 }); };
const keyEnc = (o, kk) => [kn('Frequency', Y.ff, o, 'ff', { b: 'FILTER', on: o.fon, push: tg(o, 'fon') }), kn('Slope/Q', Y.ft, o, 'ft', { b: 'SOLO', on: o.sol, push: tg(o, 'sol') }), li('Key Src', kk, KEY.length, 'SELECT', () => { o.key = cu(kk); }, { ic: 'ring', v: cu(kk, o.key) ? KEY[cu(kk)].replace('Channel ', 'Ch').replace('Bus ', 'Bs').replace('FX ', 'Fx') : 'Self' })];
const gball = (X, Yy, thr, v) => { R(X(thr) - 5, Yy(v) - 5, 10, 10, AM); SR(X(thr) - 5, Yy(v) - 5, 10, 10, '#fff'); };
const drawGate = () => {
  const s = cs(), o = s.gate, m = M.st[id()]; inLevel(m); R(115, 87, 296, 224, DK); const [X, YY] = tgraph(121, 93, 211, 212, 8, d => gateOut(o, d), o.on, o.thr, -80); gball(X, YY, o.thr, o.thr);
  grm(341, 93, 32, 212, m.gate, 22, 60); g.scale(379, 93, 212, [['-3', .04], ['-6', .19], ['-12', .46], ['-18', .73], ['-30', .96]], { z: 13 });
  if (o.on) { const c = g.c; c.fillStyle = '#fff'; c.beginPath(); c.arc(X(clamp(m.in, -80, 0)), YY(clamp(m.in - m.gate, -80, 0)), 3, 0, TAU); c.fill(); }
  T('THRESH', 148, 337, { a: 'c' }); val(120, 347, 47, Y.thr.fmt(o.thr), 'dB'); T('RANGE', 221, 337, { a: 'c' }); val(196, 347, 47, Y.range.fmt(o.range), 'dB');
  [['ATTACK', Y.att, 'att', 469], ['HOLD', Y.hold, 'hold', 538], ['RELEASE', Y.rel, 'rel', 607]].forEach(([n, t, k, x]) => kblk(x, 96, t.fmt(o[k]), '', t.f(o[k]), 'min', n, 'ms')); keyBlock(o, 'gkey');
};
const gateEnc = L => { const o = cs().gate, a = [kn('Threshold', Y.thr, o, 'thr', { b: 'ACTIVE', on: o.on, push: tg(o, 'on') }), kn('Mode', Y.gm, o, 'mode')]; return L ? [...a, null, ...keyEnc(o, 'gkey')] : [...a, kn('Attack', Y.att, o, 'att'), kn('Hold', Y.hold, o, 'hold'), kn('Release', Y.rel, o, 'rel'), kn('Range', Y.range, o, 'range')]; };
const drawDyn = () => {
  const s = cs(), o = s.dyn, m = M.st[id()]; inLevel(m); R(115, 87, 296, 224, DK); const [X, YY] = tgraph(121, 93, 211, 212, 6, d => dynOut(o, d), o.on, o.thr, -60); gball(X, YY, o.thr, clamp(dynOut(o, o.thr), -60, 0));
  grm(341, 93, 32, 212, m.dyn, 22, 20); g.scale(379, 93, 212, [['-3', .12], ['-6', .28], ['-12', .58], ['-18', .9]], { z: 13 });
  if (o.on) { const c = g.c, v = clamp((m.preeq ?? -90), -60, 0); c.fillStyle = '#fff'; c.beginPath(); c.arc(X(v), YY(clamp(v - m.dyn, -60, 0)), 3, 0, TAU); c.fill(); }
  T('THRESH', 148, 337, { a: 'c' }); val(124, 347, 47, Y.cthr.fmt(o.thr), 'dB'); T('RATIO', 228, 337, { a: 'c' }); val(204, 347, 47, RAT[o.rat]); T('KNEE', 297, 337, { a: 'c' }); val(273, 347, 47, o.knee); T('DET : ' + (o.rms ? 'RMS' : 'PEAK'), 342, 339); T('ENV : ' + (o.log ? 'LOG' : 'LIN'), 342, 358);
  [['ATTACK', Y.att, 'att', 452, 'ms'], ['HOLD', Y.hold, 'hold', 526, 'ms'], ['RELEASE', Y.rel, 'rel', 600, 'ms'], ['GAIN', Y.mg, 'mg', 674, 'dB'], ['MIX', Y.mix, 'mix', 748, '%']].forEach(([n, t, k, x, u]) => kblk(x, 96, t.fmt(o[k]), '', t.f(o[k]), 'min', n, u)); keyBlock(o, 'dkey');
};
const dynEnc = L => { const o = cs().dyn, set = (k, a, b) => ({ b: [[a, !o[k]], [b, o[k]]], push: tg(o, k) }), t = kn('Threshold', Y.cthr, o, 'thr', { b: 'ACTIVE', on: o.on, push: tg(o, 'on') });
  return L ? [t, kn('Mix', Y.mix, o, 'mix'), kn('Knee', Y.knee, o, 'knee', { b: [['PRE EQ', !o.pos], ['POST', o.pos]], push: tg(o, 'pos') }), ...keyEnc(o, 'dkey')] : [t, kn('Ratio', Y.rat, o, 'rat', set('mode', 'COMP', 'EXP')), kn('Attack', Y.att, o, 'att', set('rms', 'PEAK', 'RMS')), kn('Hold', Y.hold, o, 'hold', set('log', 'LIN', 'LOG')), kn('Release', Y.rel, o, 'rel', { b: 'AUTO', on: o.auto, push: tg(o, 'auto') }), kn('Gain', Y.mg, o, 'mg')]; };

// ---- EQ
const BC = ['#28e8f0', '#fcfa38', '#f52cf5', '#ff9a2e', '#2bf92f', '#f51c1c'], N4 = ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'], N6 = ['LOW', 'LOW 2', 'LOW MID', 'HIGH MID', 'HIGH 2', 'HIGH'], S4 = ['LOW', 'LOMID', 'HI MID', 'HIGH'], S6 = ['LOW', 'LOW 2', 'LOMID', 'HI MID', 'HIGH 2', 'HIGH'];
const FL = [20, 40, 60, 80, 100, 200, 300, 400, 600, 800, 1000, 2000, 3000, 4000, 6000, 8000, 10000, 20000], fl = f => f < 1000 ? f : f / 1000 + 'k';
export function rtaBars(x, y, w, h, o = {}) { // values are -60..0 dB
  const c = g.c, col = S.sys.rta.col, H = o.hist; if (H) { const rows = 60, rh = h / rows; M.hist.slice(0, rows).forEach((r, j) => { for (let i = 0; i < 100; i++) { const v = r[i]; if (v < 40) continue; c.fillStyle = `hsl(${240 - v * .95},100%,${Math.min(55, v / 4)}%)`; c.fillRect(x + w * i / 100, y + j * rh, w / 100 + .5, rh + .5); } }); return; }
  for (let i = 0; i < 100; i++) { const v = clamp((M.rta[i] + 45) / 45, 0, 1), p = clamp((M.pk[i] + 45) / 45, 0, 1), bx = x + w * i / 100; if (v > 0) R(bx + .5, y + h - v * h, w / 100 - 1, v * h, col ? `hsl(${120 - v * 120},90%,45%)` : '#4848ff'); if (p > .01 && S.sys.rta.hold) R(bx + .5, y + h - p * h - 1, w / 100 - 1, 1.5, '#9a9ab8'); }
}
const drawEq = () => {
  const s = cs(), i = id(), n = s.eq.b.length, b = clamp(cu('band'), 0, n - 1), c = g.c, r = S.sys.rta, X = 46, YY = 99, W = 690, H = 110; C.band = b; setRta(i, !r.opt[0]);
  R(8, 87, 730, 140, DK); fgrid(X, YY, W, H, 6); if (r.ov) { c.globalAlpha = r.ov / 100; rtaBars(X, YY, W, H, { hist: r.opt[1] }); c.globalAlpha = 1; } eqCurve(X, YY, W, H, s, s.eq.on || 0, i < 48);
  [['+15', 0], ['+10', 1], ['+5', 2], ['0 dB', 3], ['-5', 4], ['-10', 5], ['-15', 6]].forEach(([t, k]) => T(t, 42, YY + H * k / 6, { a: 'r', z: 12, f: '#ccc' })); FL.forEach(f => T(fl(f), gx(f, X, W), 218, { a: f === 20000 ? 'r' : 'c', z: 12, f: '#ccc' }));
  if (i < 48 && s.hp) { const x = gx(s.hpf, X, W); SR(x - 7, YY - 8, 14, 13, '#999'); LN([[x - 4, YY + 2], [x - 1, YY - 4], [x + 5, YY - 4]], '#ccc', 1.3); }
  s.eq.b.forEach((q, k) => { const x = gx(q.f, X, W); R(x, YY + 5, 1, H - 5, BC[k] + '88'); R(x - 6, YY - 8, 12, 13, k === b ? BC[k] : '#111'); SR(x - 6, YY - 8, 12, 13, BC[k], 1.5); T(k + 1, x, YY - 1, { a: 'c', z: 12, f: k === b ? '#111' : BC[k] }); });
  btn(744, 88, 46, 20, 'EQ', s.eq.on); s.eq.b.forEach((q, k) => btn(744, 227 - 19 * (k + 1), 46, 17, (n === 4 ? S4 : S6)[k], k === b, { z: 14 }));
  const six = n === 6, bw = six ? 126 : 122, pt = six ? 130.500 : 130.500; let x0 = 8;
  if (!six) { R(8, 232, bw, 156, DK); R(9, 233, 20, 20, '#555'); LN([[13, 248], [16, 239], [26, 239]], '#ddd', 1.6); R(30, 233, bw - 23, 20, BODY); T('LOW CUT', 80, 243.500, { a: 'c' }); R(8, 253, bw, 2, s.hp ? AM : '#777'); T('FREQ', 42, 270, { a: 'r', z: 14 }); val(47, 261, 50, Y.locut.fmt(s.hpf), 'Hz', { h: 18, z: 14 }); T('SLOPE', 42, 290, { a: 'r', z: 14, m: 34 }); val(47, 281, 50, Y.hps.en[s.hps], 'dB', { h: 18, z: 14 }); x0 = 138.500; }
  s.eq.b.forEach((q, k) => { const x = x0 + pt * k, cur = k === b; R(x, 232, bw, 156, cur ? '#6a6a6a' : DK); R(x + 1, 233, 20, 20, BC[k]); T(k + 1, x + 11, 243.500, { a: 'c', f: '#222' }); R(x + 22, 233, bw - 23, 20, cur ? '#8c8c8c' : BODY); T((six ? N6 : N4)[k], x + 72, 243.500, { a: 'c' }); R(x, 253, bw, 2, BC[k]); if (cur) SR(x, 232, bw, 156, '#fff', 2);
    const row = (l, v, u, j) => { T(l, x + 42, 270 + 22 * j, { a: 'r', z: 14 }); val(x + 46, 260.500 + 22 * j, 54, v, u, { h: 19, z: 14 }); }; row('FREQ', Y.ef.fmt(q.f), 'Hz', 0); if (q.t > 0 && q.t < 5) row('GAIN', Y.eg.fmt(q.g), 'dB', 1); if (q.t === 2 || q.t === 3) row('Q', Y.q.fmt(q.q), '', 2); row('MODE', EQT[q.t], '', 4); });
};
const eqEnc = L => { const s = cs(), i = id(), n = s.eq.b.length, b = s.eq.b[clamp(cu('band'), 0, n - 1)], r = S.sys.rta, d0 = BASE.st[i].eq.b;
  return [i < 48 ? (L ? kn('Slope', Y.hps, s, 'hps', { b: 'LOW CUT', on: s.hp, push: tg(s, 'hp') }) : kn('Lo Cut', Y.locut, s, 'hpf', { b: 'LOW CUT', on: s.hp, push: tg(s, 'hp') })) : null, kn('Freq', Y.ef, b, 'f', { b: [['BAR', !r.opt[1]], ['SPEC', r.opt[1]]], push: tg(r.opt, 1) }), kn('Gain', Y.eg, b, 'g', { b: 'RTA PRE', on: r.opt[0], push: tg(r.opt, 0) }), kn('Q', Y.q, b, 'q', { b: 'RESET', push: () => Object.assign(b, clone(d0[cu('band')])) }),
    { ic: 'ring', l: 'Mode', v: EQT[b.t], turn: d => { b.t = clamp(b.t + d, 0, 5); }, b: 'RESET ALL', push: () => confirm(['Do you want to reset', 'all EQ bands ?'], () => { s.eq.b = clone(d0); }) }, { ic: 'ring', l: 'Select', g: 1, v: cu('band') + 1, turn: d => { C.band = clamp(cu('band') + d, 0, n - 1); }, b: 'EQ', on: s.eq.on, push: tg(s.eq, 'on') }]; };

// ---- SENDS
const nS = () => id() < 48 ? 16 : 6;
const drawSends = () => {
  const i = id(), s = cs(), m = M.st[i], n = nS(), a = clamp(cu('snd'), 0, n - 4), P = 48.6; C.snd = a;
  for (let b = 0; b < n; b++) { const x = 10 + P * b, q = s.send[b], t = s.tap[b >> 1], pre = t < 4, grp = t === 5 && i < 48, o = st((i < 48 ? 48 : 64) + b), db = i < 48 ? m['s' + b] : q.on && q.lvl > -90 ? (pre ? m.pre : m.post) + q.lvl : -120;
    if (pre) { SR(x, 106, 44, 16, '#aaa', 1.5); T(b + 1, x + 22, 114.500, { a: 'c', z: 14 }); } else { R(x, 106, 44, 16, '#b5b5b5'); T(b + 1, x + 22, 114.500, { a: 'c', z: 14, f: '#222' }); }
    R(x, 125, 44, 104, DK); if (!grp) fader(x + 13, 130, 94, q.lvl, '#fff', 0, 11); meter(x + 24, 128, 15, 98, db ?? -120); R(x, 229, 44, 3, COL[o.col]);
    R(x, 258, 44, 19, q.on ? BT : '#c41616'); T('MUTE', x + 22, 268, { a: 'c', f: q.on ? '#262626' : '#fff', z: 15 });
    if (!(b & 1)) { const w = P + 44; if (t === 4) { R(x, 280, w, 19, '#b5b5b5'); T(TAPS[t], x + w / 2, 290, { a: 'c', f: '#222', z: 15 }); } else if (t === 5) { R(x, 280, w, 19, '#1b1b1b'); T(TAPS[t], x + w / 2, 290, { a: 'c', z: 15 }); } else { SR(x, 280, w, 19, '#aaa', 1.5); T(TAPS[t], x + w / 2, 290, { a: 'c', z: 15 }); } } }
  SR(7, 103, 1, 1, BODY); SR(10 + P * a - 3, 102, P * 4 - 4.600 + 6, 200, AM, 2);
  // signal path
  R(160, 361, 430, 1.5, '#8a8a8a'); sym('play', 148, 351, 22, 22); sym('dt', 180, 351, 22, 22, { on: s.don && i < 48 }); sym('lc', 212, 351, 22, 22, { on: s.hp && i < 48 }); sym('gate', 279, 351, 22, 22, { on: s.gate.on && i < 32 }); sym('eq', 358, 351, 46, 22, { on: s.eq.on }); sym('comp', 451, 351, 22, 22, { on: s.dyn.on }); sym('ins', 545, 351, 46, 22);
  const ct = s.tap[a >> 1]; [['IN / LC', 250, 0], ['Pre EQ', 330, 1], ['Post EQ', 428, 2], ['Pre Fdr', 492, 3], ['Post Fdr', 603, 4]].forEach(([t, x, k]) => { T(t, x, 328, { a: 'c', z: 14, f: ct === k ? AM : '#fff' }); R(x - 1, 338, 2, 22, ct === k ? AM : '#aaa'); const c = g.c; c.fillStyle = ct === k ? AM : '#aaa'; c.beginPath(); c.moveTo(x - 4, 342); c.lineTo(x + 4, 342); c.lineTo(x, 335); c.fill(); }); R(590, 361, 44, 1.5, '#8a8a8a'); T('Sub Grp', 642, 362, { z: 14, f: ct === 5 ? AM : '#fff' });
};
const sendEnc = L => { const s = cs(), n = nS(), a = clamp(cu('snd'), 0, n - 4), sc = { ic: 'ring', l: 'Scroll', g: 1, v: `${a + 1}..${a + 4}`, turn: d => { C.snd = clamp((a & ~1) + d * 2, 0, n - 4); }, b: 'JUMP +4', push: () => { C.snd = a + 4 > n - 4 ? (a === n - 4 ? 0 : n - 4) : a + 4; } };
  if (L) { const tp = k => { const p = (a >> 1) + k, mx = id() < 48 ? 5 : 4; return { ic: 'ring', l: `Tap ${p * 2 + 1}/${p * 2 + 2}`, v: ['IN/LC', '<-EQ', 'EQ->', 'PRE', 'POST', 'GRP'][s.tap[p]], turn: d => { const v = clamp(s.tap[p] + d, mx === 4 ? 3 : 0, mx); s.tap[p] = v; } }; }; return [sc, null, tp(0), null, tp(1), null]; }
  return [sc, null, ...seq(4, k => { const b = a + k, q = s.send[b]; return kn(`Level ${b + 1}`, Y.send, q, 'lvl', { b: 'MUTE', on: !q.on, onc: '#ff2a2a', push: tg(q, 'on'), ...(s.tap[b >> 1] === 5 && id() < 48 ? { ic: null, v: undefined, l: `Group ${b + 1}`, turn: null, b: 'ASSIGN', on: q.on, onc: AM } : {}) }); })]; };

// ---- MAIN
const drawMain = () => {
  const i = id(), s = cs(), m = M.st[i], lcr = S.mix.lcr; T('LR + SUB', 66, 149); g.radio(172, 149, !lcr); T('LCR', 66, 173); g.radio(172, 173, lcr); T('STEREO BUS', 78, 208, { a: 'c', f: GR }); T('M/C BUS', 226, 208, { a: 'c', f: GR }); R(152, 214, 1.5, 126, '#8a8a8a');
  btn(54, 221, 48, 20, 'LR', s.lr); kblk(78, 249, Y.pan.fmt(s.pan), '', Y.pan.f(s.pan), 'mid', 'PAN'); btn(202, 221, 48, 20, lcr ? 'M/C' : 'SUB', s.mono); kblk(226, 249, Y.send.fmt(s.ml), 'dB', Y.send.f(s.ml), 'min', 'LEVEL');
  const p = m.show ?? -120, k = s.pan / 100; [['LEFT', s.lr ? p + (k > 0 ? 20 * Math.log10(Math.max(.001, 1 - k)) : 0) : -120], [lcr ? 'M/C' : 'SUB', s.mono ? (lcr ? p : (m.pre ?? -120) + s.ml) : -120], ['RIGHT', s.lr ? p + (k < 0 ? 20 * Math.log10(Math.max(.001, 1 + k)) : 0) : -120]].forEach(([t, v], j) => { const x = 334 + 153 * j; hdr(x, 87, 149, t); R(x, 115, 149, 273, DK); fader(x + 24, 127, 248, j === 1 ? s.ml : s.fdr, COL[s.col], muted(i), 26); meter(x + 62, 127, 42, 248, v); g.scale(x + 112, 127, 248, g.SC, { z: 13 }); });
};
const mainEnc = () => { const i = id(), s = cs(); return [kn('Pan', Y.pan, s, 'pan', { b: 'LR', on: s.lr, push: tg(s, 'lr') }), kn('Level', Y.send, s, 'ml', { b: S.mix.lcr ? 'M/C' : 'SUB', on: s.mono, push: tg(s, 'mono') }), null, null, { b: 'SOLO', on: s.solo, push: solo(i) }, kn('Fader', Y.fader, s, 'fdr', { b: 'MUTE', on: s.mute, onc: '#ff2a2a', push: tg(s, 'mute') })]; };

const TB = { HOME: { n: 'HOME', L: 2, draw: drawHome, enc: homeEnc }, CONFIG: { n: 'CONFIG', draw: drawCfg, enc: cfgEnc }, GATE: { n: 'GATE', L: 2, draw: drawGate, enc: gateEnc }, DYN: { n: 'DYN', L: 2, draw: drawDyn, enc: dynEnc }, EQ: { n: 'EQ', L: 2, draw: drawEq, enc: eqEnc }, SENDS: { n: 'SENDS', L: 2, draw: drawSends, enc: sendEnc }, MAIN: { n: 'MAIN', draw: drawMain, enc: mainEnc } };
const BY = { ch: 'HOME,CONFIG,GATE,DYN,EQ,SENDS,MAIN', aux: 'HOME,CONFIG,EQ,SENDS,MAIN', fxr: 'HOME,CONFIG,EQ,SENDS,MAIN', bus: 'HOME,CONFIG,DYN,EQ,SENDS,MAIN', mtx: 'HOME,CONFIG,DYN,EQ', lr: 'HOME,CONFIG,DYN,EQ,SENDS', mc: 'HOME,CONFIG,DYN,EQ,SENDS' };
export const homeTabs = () => BY[kind(id())].split(',').map(k => TB[k]);
export const resetCur = () => ['src', 'insl', 'gkey', 'dkey'].forEach(k => { delete C[k]; });
