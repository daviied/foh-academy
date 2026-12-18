// LIBRARY pages and the UTILITY page
import { FX, FXT2, seq, pad, clamp, IN8, OUT8, OSIG, TAP9 } from './data.js';
import { S, st, clone, label, short, haOf, save } from './state.js';
import { M } from './sim.js';
import * as g from './gfx.js';
import { C, cu, li, id, cs, confirm, ask, notice, editName, ui } from './kit.js';
import { thumb } from './p_fx.js';
const { R, SR, T, hdr, list, check, bracket, icon, AM, AMD, DK, HD, BT, GR, BODY } = g;

// ---- channel presets
const SCN = ['HA Config', 'Name/Icon', 'Gate', 'Compressor', 'Equalizer', 'Sends/Main'], SCS = ['HA', 'Name', 'Gate', 'Comp', 'EQ', 'Sends'];
const SCK = [['don', 'dt', 'trim', 'inv', 'ha'], ['name', 'icon', 'col', 'ci'], ['gate'], ['dyn'], ['eq', 'hp', 'hpf', 'hps'], ['send', 'tap', 'lr', 'mono', 'ml', 'pan', 'fdr', 'mute', 'dca', 'mg']];
export function grab(i) { const s = clone(st(i)), d = {}; SCK.flat().forEach(k => { if (k in s) d[k] = s[k]; }); const h = haOf(i); if (h >= 0) d.ha = clone(S.mix.ha[h]); d.nb = s.eq.b.length; return d; }
export function apply(d, i) {
  const s = st(i), q = clone(d); SCK.forEach((ks, n) => { if (!S.lib.scope[n]) return; ks.forEach(k => { if (!(k in q)) return; if (k === 'ha') { const h = haOf(i); if (h >= 0) S.mix.ha[h] = q.ha; return; } if (k === 'eq') { const b = q.eq.b, want = s.eq.b.length; s.eq.on = q.eq.on; if (b.length === want) s.eq.b = b; else if (want > b.length) b.forEach((x, j) => { s.eq.b[j + 1] = x; }); else s.eq.b = b.slice(1, 5); return; } if (k in s) s[k] = q[k]; }); });
}
const has = (d, n) => SCK[n].some(k => d && k in d);
const rows = (L, f) => seq(100, i => [pad(i + 1, 3), L[i] ? L[i].name : '', L[i] && f ? f(L[i]) : '']);
const pIcons = (x, y, w, n, L, top, light) => { for (let r = 0; r < n; r++) { const p = L[r + top]; if (!p) continue; ['HA', 'ID', 'G', 'C', 'EQ', 'S'].forEach((t, k) => { const X = x + k * 21, on = has(p.d, k); R(X, y + r * g20 + 4, 19, 13, on ? AM : light ? '#b5b5b5' : '#3a3a3a'); T(t, X + 9.500, y + r * g20 + 11, { a: 'c', z: 11, f: on ? '#222' : '#777' }); }); } };
const g20 = 22;
const load = (key, L, fn, what) => li('Scroll', key, 100, 'LOAD PRESET', () => { const p = L[cu(key)]; if (!p) return notice(['This preset location is empty.']); confirm([`Do you want to load ${what}`, `"${p.name}" ?`], () => fn(p)); });
const store = (key, L, mk, def) => li('Scroll', key, 100, 'SAVE PRESET', () => { const i = cu(key); editName(`SAVE PRESET ${pad(i + 1, 3)}`, L[i]?.name || def(), t => { const w = () => { L[i] = { name: t || 'Preset', ...mk() }; save(); }; if (L[i] && S.sys.cf.pop[1]) ask(['This location is not empty.', `Overwrite "${L[i].name}" ?`], w); else w(); }, 16); });
const del = (key, L, ic = 'ud') => ({ ...li('Scroll', key, 100, 'DELETE', () => { const p = L[cu(key)]; if (p) ask(['Do you want to delete', `"${p.name}" ?`], () => { delete L[cu(key)]; save(); }); }), ic });
const scopeEnc = (key, arr, nm) => li('Select', key, arr.length, 'SCOPE', () => { arr[cu(key)] ^= 1; save(); }, { ic: 'ring', g: 1, v: nm[cu(key)], on: arr[cu(key)] });
const chDraw = () => {
  const i = id(), s = cs(); hdr(8, 87, 190, 'RECALL SCOPE'); R(8, 114, 190, 130, DK); SCN.forEach((t, k) => check(20, 130 + 20 * k, t, S.lib.scope[k], cu('lsc') === k, 166, { z: 16 }));
  hdr(8, 254, 190, 'SELECTED CHANNEL'); R(8, 281, 190, 107, DK); icon(s.icon, 20, 296, 52); T(label(i), 88, 306, { z: 20 }); T(s.name, 88, 334, { z: 18, f: AM, m: 100 }); R(88, 350, 98, 6, g.c && ['#333', '#f51c1c', '#2bf92f', '#fcfa38', '#2a3cff', '#f52cf5', '#28e8f0', '#fff'][s.col]);
  hdr(210, 87, 580, 'PRESET LIBRARY'); const L = S.lib.lch, top = list(210, 114, 580, 12, rows(L), cu('lch'), -1, { id: 'lch', cols: [0, 48, 440], h: g20 }); pIcons(658, 114, 130, 12, L, top);
};
const chEnc = () => { const L = S.lib.lch; return [scopeEnc('lsc', S.lib.scope, SCS), load('lch', L, p => { apply(p.d, id()); }, 'the channel preset'), store('lch', L, () => ({ d: grab(id()) }), () => cs().name || label(id())), del('lch', L), null, null]; };

// ---- effects presets
const fxDraw = () => {
  const n = cu('lfs'), f = S.mix.fx[n], L = S.lib.lfx, p = L[cu('lfx')]; hdr(8, 87, 130, 'SELECT FX SLOT'); R(8, 114, 130, 274, DK); seq(8, i => { if (i === n) SR(12, 120 + 33 * i, 122, 27, AM, 2); g.radio(28, 133.500 + 33 * i, i === n); T(`Effect ${i + 1}`, 44, 134 + 33 * i); });
  hdr(150, 87, 362, 'PRESET LIBRARY'); list(150, 114, 362, 12, rows(L, x => FX[x.t][0]), cu('lfx'), -1, { id: 'lfx', cols: [0, 40, 200], h: g20 });
  hdr(524, 87, 266, 'CURRENT EFFECT'); R(524, 114, 266, 112, DK); thumb(f.t, f.p, 536, 122, 242, 68); T(FX[f.t][0], 657, 208, { a: 'c', m: 250 }); hdr(524, 238, 266, 'REPLACE WITH'); R(524, 265, 266, 123, DK); if (p) { thumb(p.t, p.p, 536, 274, 242, 68); T(FX[p.t][0], 657, 360, { a: 'c', m: 250 }); if (n > 3 && !FXT2.includes(p.t)) T('Not available in slots 5-8', 657, 378, { a: 'c', z: 14, f: '#ff6a5a' }); } else T('Empty', 657, 326, { a: 'c', f: GR });
};
const fxEnc = () => { const L = S.lib.lfx, n = cu('lfs'), f = S.mix.fx[n]; return [{ ic: 'ring', l: 'Select', g: 1, v: `FX ${n + 1}`, turn: d => { C.lfs = clamp(n + d, 0, 7); } }, load('lfx', L, p => { if (n > 3 && !FXT2.includes(p.t)) return notice(['This effect type is not', 'available in slots 5-8.']); f.t = p.t; f.p = clone(p.p); delete C['fxt' + n]; }, 'the effects preset'), store('lfx', L, () => ({ t: f.t, p: clone(f.p) }), () => FX[f.t][0]), del('lfx', L), null, { b: 'EDIT', push: () => ui.go('EFFECTS', n + 1) }]; };

// ---- routing presets
const RN = ['Channel In', 'AES50 Out', 'Card Out', 'XLR Out', 'Out Patch', 'Aux Patch', 'P16 Patch', 'User Slots'], RS = ['ChIn', 'AES', 'Card', 'XLR', 'Out', 'Aux', 'P16', 'User'];
const grabR = () => { const m = S.mix; return clone({ inp: m.r.inp, aa: m.r.aa, ab: m.r.ab, card: m.r.card, xlr: m.r.xlr, out: m.out, axo: m.axo, p16: m.p16, uin: m.uin, uout: m.uout }); };
const applyR = d => { const q = clone(d), o = S.lib.rscope, m = S.mix; [['inp'], ['aa', 'ab'], ['card'], ['xlr'], ['out'], ['axo'], ['p16'], ['uin', 'uout']].forEach((ks, i) => { if (o[i]) ks.forEach(k => { if (k in q) (i < 4 ? m.r : m)[k] = q[k]; }); }); for (const k in C) if (/^r|^p[oap]|^u/.test(k)) delete C[k]; };
const rtDraw = () => {
  hdr(8, 87, 190, 'RECALL ROUTING'); R(8, 114, 190, 172, DK); RN.forEach((t, k) => check(20, 130 + 20 * k, t, S.lib.rscope[k], cu('lrs') === k, 166, { z: 16 })); hdr(210, 87, 330, 'PRESET LIBRARY'); list(210, 114, 330, 12, rows(S.lib.lrt), cu('lrt'), -1, { id: 'lrt', cols: [0, 48, 329], h: g20 });
  const p = S.lib.lrt[cu('lrt')], r = p ? p.d : null; hdr(552, 87, 238, 'PRESET CONTENT'); R(552, 114, 238, 274, DK); if (r) { (r.inp || []).slice(0, 4).forEach((v, i) => { T(`Channel ${i * 8 + 1}-${i * 8 + 8}`, 564, 132 + 22 * i, { f: GR }); T(IN8[v], 778, 132 + 22 * i, { a: 'r' }); }); (r.card || []).forEach((v, i) => { T(`Card ${i * 8 + 1}-${i * 8 + 8}`, 564, 232 + 22 * i, { f: GR }); T(OUT8[v], 778, 232 + 22 * i, { a: 'r' }); }); } else T('Empty', 671, 250, { a: 'c', f: GR });
};
const rtEnc = () => { const L = S.lib.lrt; return [scopeEnc('lrs', S.lib.rscope, RS), load('lrt', L, p => applyR(p.d), 'the routing preset'), store('lrt', L, () => ({ d: grabR() }), () => 'Routing'), del('lrt', L), null, null]; };

// ---- AES50 personal monitoring remote
const AB = ['Out 1-8', 'Out 9-16', 'Out 1-8', 'Out 9-16', 'P16 1-8', 'P16 9-16'], AS = ['Group Name', 'Group Assign', 'Chan Level', 'Chan Pan'];
const ae = () => { const a = S.lib.laes; a.g ||= seq(12, () => ({ name: '', b: seq(6, () => 0) })); a.sc ||= [1, 1, 1, 1]; a.p ||= 0; return a; };
const aeDraw = () => {
  const a = ae(), q = cu('aeg'), n = cu('aeb'), G = a.g[q]; hdr(8, 87, 526, 'AES-50 PERSONAL MONITORING REMOTE CONFIGURATION', 24); list(8, 115, 160, 12, a.g.map((x, i) => [i + 1, x.name]), q, q, { id: 'aeg', cols: [0, 32], h: 22.700 }); ['AES A', 'OUTPUT', 'BANKS'].forEach((t, i) => T(t, 220, 150 + 17 * i, { a: 'c' })); g.LN([[180, 212], [180, 204], [264, 204], [264, 212]], '#777', 1.5);
  AB.forEach((t, r) => { T(t, 222, 226 + 30 * r, { a: 'c' }); for (let i = 0; i < 8; i++) { const x = 274 + 30.500 * i, y = 213 + 30 * r; R(x, y, 26, 26, G.b[r] >> i & 1 ? AM : HD); SR(x, y, 26, 26, '#888', 1.5); if (n === r * 8 + i) SR(x - 1, y - 1, 28, 28, AM, 3); } });
  const o = S.mix.out[n % 16], s = n < 32 ? o : S.mix.p16[n - 32], nm = s ? s.s : 0; R(274, 118, 240, 66, '#111'); SR(274, 118, 240, 66, '#888', 1.5); [`Channel ${n + 1}`, OSIG[nm], s ? TAP9[s.t] : ''].forEach((t, i) => T(t, 334, 130 + 21 * i, { a: 'c' }));
  hdr(540, 252, 122, 'SCOPE'); AS.forEach((t, i) => check(552 + (i > 1 ? 10 : 0), 293 + 22 * i, t, a.sc[i], cu('aes') === i, 108 - (i > 1 ? 10 : 0), { z: 15 })); g.info(728, 264, ['Push to broadcast', 'to all connected', 'DP48 on port :'], { a: 'c', z: 15, h: 18, f: '#ddd' }); g.btn(678, 322, 100, 24, 'AES A', !a.p); g.btn(678, 348, 100, 24, 'AES B', a.p);
};
const aeEnc = () => { const a = ae(), q = cu('aeg'), n = cu('aeb'), G = a.g[q], as = () => { G.b[n >> 3] ^= 1 << (n & 7); save(); }; return [li('Scroll', 'aeg', 12, 'EDIT', () => editName('EDIT GROUP NAME', G.name, t => { G.name = t; save(); })), { ic: 'ring', l: 'Group', turn: d => { C.aeg = clamp(q + d, 0, 11); } }, { ic: 'lr', l: 'Select', turn: d => { C.aeb = clamp(n + d, 0, 47); }, b: 'ASSIGN', on: G.b[n >> 3] >> (n & 7) & 1, push: as }, { ic: 'ud', l: 'Select', turn: d => { const v = n + 8 * d; if (v >= 0 && v < 48) C.aeb = v; }, b: 'ASSIGN', on: G.b[n >> 3] >> (n & 7) & 1, push: as }, li('Select', 'aes', 4, 'SCOPE', () => { a.sc[cu('aes')] ^= 1; save(); }, { ic: 'ring', g: 1, v: ['Name', 'Assn', 'Level', 'Pan'][cu('aes')], on: a.sc[cu('aes')] }), { ic: 'ring', l: 'A/B', g: 1, v: a.p ? 'AES B' : 'AES A', turn: d => { a.p = d > 0 ? 1 : 0; }, b: 'BROADCAST', push: () => notice(['No DP48 device found on', `port AES50 ${a.p ? 'B' : 'A'}.`]) }]; };
export const libTabs = () => [{ n: 'CHANNEL', draw: chDraw, enc: chEnc }, { n: 'EFFECTS', draw: fxDraw, enc: fxEnc }, { n: 'ROUTING', draw: rtDraw, enc: rtEnc }, { n: 'AES50', draw: aeDraw, enc: aeEnc }];

// ---- UTILITY page for channel screens (light background)
const uDraw = () => {
  const L = S.lib.lch, K = '#222', cur = cu('lch'), i = id(); R(3, 82, 793, 314, '#e8e8e8'); const box = (x, y, w, t) => { R(x, y, w, 24, '#8a8a8a'); T(t, x + w / 2, y + 12.500, { a: 'c', f: '#fff' }); };
  box(8, 88, 176, 'RECALL SCOPE'); SCN.forEach((t, k) => { const y = 130 + 21 * k; if (cu('lsc') === k) SR(12, y - 10, 168, 20, '#e08a00', 2); R(18, y - 6, 12, 12, '#fff'); SR(18, y - 6, 12, 12, '#555'); if (S.lib.scope[k]) R(21, y - 3, 6, 6, '#e08a00'); T(t, 38, y + .5, { f: K }); });
  box(194, 88, 416, 'PRESET LIBRARY'); const n = 11, h = 24.700, top = list.top('ulch', cur, n, 100); for (let r = 0; r < n; r++) { const j = r + top, y = 115 + h * r, p = L[j]; R(194, y, 416, h - 1.5, j === cur ? '#ffe2a8' : '#fff'); T(pad(j + 1, 3), 200, y + 12, { f: '#666' }); T(p ? p.name : '', 240, y + 12, { f: K }); if (p) ['HA', 'ID', 'G', 'C', 'EQ', 'S'].forEach((t, k) => { const on = has(p.d, k); R(478 + 21 * k, y + 5, 19, 13, on ? '#e08a00' : '#ccc'); T(t, 487.500 + 21 * k, y + 12, { a: 'c', z: 11, f: '#fff' }); }); if (j === cur) SR(194, y, 416, h - 1.5, '#e08a00', 2); }
  box(620, 88, 170, 'COPIED CHANNEL'); SR(620, 112, 170, 120, '#8a8a8a'); const c = S.lib.clip; if (c) { icon(c.d.icon, 632, 124, 48, K); T(c.from, 692, 140, { f: K, z: 18 }); T(c.d.name || '', 692, 164, { f: K, m: 94 }); ['HA', 'ID', 'G', 'C', 'EQ', 'S'].forEach((t, k) => { R(636 + 24 * k, 196, 21, 16, '#e08a00'); T(t, 646.500 + 24 * k, 204.500, { a: 'c', z: 12, f: '#fff' }); }); } else T('Nothing to paste', 705, 172, { a: 'c', f: '#888' }); box(620, 248, 170, 'SELECTED CHANNEL'); SR(620, 272, 170, 112, '#8a8a8a'); icon(cs().icon, 632, 290, 52, K); T(label(i), 694, 302, { f: K, z: 20 }); T(cs().name, 694, 328, { f: K, m: 92 });
};
const uEnc = () => { const L = S.lib.lch, i = id(), c = S.lib.clip; return [scopeEnc('lsc', S.lib.scope, SCS), load('lch', L, p => apply(p.d, i), 'the channel preset'), store('lch', L, () => ({ d: grab(i) }), () => cs().name || label(i)), { ...del('lch', L), ic: 'x', l: 'Scroll' }, { ic: 'copy', l: 'Channel', v: undefined, b: 'COPY', push: () => { S.lib.clip = { from: short(i), d: grab(i) }; save(); } }, { ic: c ? 'paste' : null, l: c ? c.from : '', b: 'PASTE', on: 0, push: () => { if (c) apply(c.d, i); } }]; };
export const utilTab = { n: 'UTILITY', draw: uDraw, enc: uEnc };
