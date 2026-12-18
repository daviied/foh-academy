// Console state, factory defaults, demo show, storage, scenes.
import { seq, pad, fxDef, FXPRE, T } from './data.js';

const Q = new URLSearchParams(location.search);
export const EMBED = Q.has('embed');                       // a lesson controls the state, nothing is stored
export const KEY = 'foh-academy.sim.' + (Q.get('u') || '0'); // one free-practice state for each user
const clone = o => JSON.parse(JSON.stringify(o));
export { clone };

// Strip ids: 0-31 channel, 32-39 aux in, 40-47 fx return, 48-63 bus, 64-69 matrix, 70 LR, 71 M/C
export const kind = id => id < 32 ? 'ch' : id < 40 ? 'aux' : id < 48 ? 'fxr' : id < 64 ? 'bus' : id < 70 ? 'mtx' : id === 70 ? 'lr' : 'mc';
export const isIn = id => id < 48;
export const label = id => id < 32 ? `CH ${id + 1}` : id < 38 ? `AUX ${id - 31}` : id < 40 ? `USB ${'LR'[id - 38]}` : id < 48 ? `FX ${((id - 40) >> 1) + 1}${'LR'[id & 1]}` : id < 64 ? `BUS ${id - 47}` : id < 70 ? `MTX ${id - 63}` : id === 70 ? 'LR' : 'M/C';
export const short = id => id < 32 ? `Ch${pad(id + 1)}` : id < 38 ? `Aux${id - 31}` : id < 40 ? `USB${'LR'[id - 38]}` : id < 48 ? `Fx${((id - 40) >> 1) + 1}${'LR'[id & 1]}` : id < 64 ? `Bs${pad(id - 47)}` : id < 70 ? `Mtx${id - 63}` : id === 70 ? 'LR' : id === 71 ? 'M/C' : `DCA${id - 71}`;
export const longN = id => id < 32 ? `Channel ${pad(id + 1)}` : id < 40 ? `Aux In ${id - 31}` : id < 48 ? `FX Ret ${((id - 40) >> 1) + 1}${'LR'[id & 1]}` : id < 64 ? `MixBus ${pad(id - 47)}` : id < 70 ? `Matrix ${id - 63}` : id === 70 ? 'Main LR' : id === 71 ? 'Main M/C' : `DCA ${id - 71}`;

const F4 = [[124.7, 2], [496.6, 2], [1970, 2], [10020, 4]], F6 = [[80, 2], [124.7, 2], [496.6, 2], [1970, 2], [5000, 2], [10020, 4]];
const strip = id => {
  const k = kind(id), inp = id < 48;
  return {
    name: '', icon: 0, col: id < 32 ? 3 : id < 40 ? 2 : id < 48 ? 5 : id < 64 ? 6 : id < 70 ? 5 : 7, ci: 0,
    src: id < 40 ? id + 1 : 0, inv: 0, link: k === 'fxr' && !(id & 1) ? 1 : 0, don: 0, dt: .3, hp: 0, hpf: T.locut.v(T.locut.f(42)), hps: 1, trim: 0,
    ins: { on: 0, pos: 1, sel: 0 },
    gate: { on: 0, mode: 3, thr: -80, range: 60, att: 1, hold: T.hold.v(T.hold.f(502)), rel: T.rel.v(T.rel.f(983)), fon: 0, ft: 6, ff: T.ff.v(T.ff.f(990.9)), key: 0, sol: 0 },
    dyn: { on: 0, mode: 0, rms: 0, log: 1, thr: 0, rat: 5, knee: 1, mg: 0, att: 10, hold: T.hold.v(T.hold.f(10)), rel: T.rel.v(T.rel.f(151)), auto: 0, mix: 100, pos: 1, fon: 0, ft: 6, ff: T.ff.v(T.ff.f(990.9)), key: 0, sol: 0 },
    eq: { on: 0, b: (id < 48 ? F4 : F6).map(([f, t]) => ({ t, f: T.ef.v(T.ef.f(f)), g: 0, q: T.q.v(T.q.f(2)) })) },
    send: seq(16, b => ({ on: 1, lvl: -90, pan: 0 })), tap: seq(8, p => p < 4 ? 2 : 4),
    lr: id < 64 && id !== 71 ? (id < 48 ? 1 : 0) : 0, mono: 0, ml: -90, pan: k === 'fxr' ? (id & 1 ? 100 : -100) : 0, fdr: inp ? -90 : -90, mute: 0, solo: 0, dca: 0, mg: 0, am: 0, aw: 0, safe: 0,
  };
};
const factoryMix = () => ({
  st: seq(72, strip), dca: seq(8, () => ({ name: '', icon: 0, col: 0, ci: 0, fdr: 0, mute: 0, solo: 0 })), mg: seq(6, () => 0),
  ha: seq(128, () => ({ g: 0, p: 0 })),
  r: { play: 0, inp: [0, 1, 2, 3, 0], pinp: [16, 17, 18, 19, 0], aa: [0, 1, 2, 3, 20, 21], ab: [0, 1, 2, 3, 20, 21], card: [0, 1, 2, 3], xlr: [20, 20, 21, 21] },
  uin: seq(32, i => i + 1), uout: seq(48, i => i < 16 ? 169 + i : 0),
  out: seq(16, i => ({ s: i < 6 ? i + 4 : i < 12 ? i + 4 : i === 14 ? 1 : i === 15 ? 2 : i + 4, t: 8, inv: 0, on: 0, d: .3 })),
  axo: seq(8, i => ({ s: i < 6 ? i + 4 : i - 5, t: i < 6 ? 4 : 8, inv: 0 })), p16: seq(16, i => ({ s: 26 + i, t: 4, inv: 0, sp: 0, eq: 0, md: 0, g: 0, si: 0 })),
  fx: [['HALL', 13], ['PLAT', 14], ['DLY', 15], ['CRS', 16], ['GEQ2', 0], ['GEQ2', 0], ['GEQ2', 0], ['GEQ', 0]].map(([t, b]) => ({ t, l: b, r: b, p: fxDef(t), ml: 0, mr: 0 })),
  mon: { lvl: 0, mute: 0, opt: [0, 0, 0, 0, 0, 0, 0, 0], don: 0, d: .3, dim: 0, da: -20, mono: 0, tr: 0, src: 3 },
  tb: [0, 1].map(() => ({ on: 0, ext: 0, lvl: -16, auto: 0, latch: 1, dst: [] })),
  osc: { on: 0, lvl: -40, f1: T.ef.v(T.ef.f(100)), f2: T.ef.v(T.ef.f(1000)), use: 0, type: 1, dst: [18] },
  am: { x: 0, y: 0 }, lcr: 0,
});
const factorySys = () => ({
  bank: [0, 0], sof: 0, fs: 0, clk: 0, lcd: 80, led: 70, con: 50, toff: 0,
  cf: { pop: [1, 1, 1], sel: [1, 0, 0], gen: [0, 1, 0], mute: [0, 0, 0], view: 0, rec: 0, link: [1, 1, 1, 1, 0], bus: 0 },
  rem: { on: 0, proto: 0, ifc: 1, midi: seq(14, () => 0) }, net: [[192, 168, 1, 64], [255, 255, 255, 0], [192, 168, 1, 1]], dhcp: 0,
  ha: [0, 0, 0, 0], card: { io: 0, usb: 1 },
  rta: { opt: [0, 0, 0, 0, 0, 1], spec: 0, rms: 1, hold: 3, dec: 4, gain: 30, auto: 1, ov: 70, post: 0, src: 0, col: 0 },
  usb: { l: 1, r: 2, tl: 8, tr: 8, gl: 0, gr: 0, folder: 1, sel: 0, files: [['Intro Music.wav', 184], ['Walk In Set.wav', 1260], ['Click Track.wav', 240]] },
  as: ['A', 'B', 'C'].map((s, k) => ({ col: [6, 2, 3][k], inv: 0, c: seq(12, i => i < 4 ? [[4, k, i], [3, i, 0], [2, i, 0]][k] : [1, i - 4 + k * 8, 0]) })),
  safeP: [[], [], [], []], safeC: [], scSafe: seq(8, () => 0),
});
const factoryLib = () => ({
  show: 'MyShow', scenes: {}, snips: {}, cues: [], cur: -1,
  lch: { 0: { name: 'Kick In', d: lp(50, [[60, 3], [350, -5], [3000, 3], [10000, 1]], -35, -18) }, 1: { name: 'Snare Top', d: lp(100, [[200, 3], [500, -3], [5000, 4], [10000, 2]], -32, -16) }, 2: { name: 'Tom', d: lp(70, [[100, 3], [400, -6], [4000, 3], [10000, 0]], -35, -18) }, 3: { name: 'HiHat', d: lp(300, [[300, -3], [1000, -2], [8000, 2], [12000, 1]]) }, 4: { name: 'Bass DI', d: lp(35, [[80, 2], [250, -3], [900, 2], [5000, -4]], 0, -22) }, 5: { name: 'Electric Gtr', d: lp(90, [[200, -2], [600, -1], [2500, 2], [8000, -2]]) }, 6: { name: 'Acoustic Gtr', d: lp(100, [[180, -4], [800, -2], [5000, 2], [11000, 2]], 0, -18) }, 7: { name: 'Male Vocal', d: lp(100, [[250, -3], [800, -2], [3500, 3], [11000, 2]], 0, -20) }, 8: { name: 'Female Vocal', d: lp(130, [[300, -3], [1000, -1], [4000, 2], [12000, 3]], 0, -20) }, 9: { name: 'Speech', d: lp(120, [[200, -4], [600, -2], [3000, 3], [9000, 1]], -45, -22) } },
  lfx: Object.fromEntries(FXPRE.map(([n, t], i) => [i, { name: n, t, p: fxDef(t) }])),
  lrt: { 0: { name: 'Local IO', d: { inp: [0, 1, 2, 3, 0] } }, 1: { name: 'AES50 A Inputs', d: { inp: [4, 5, 6, 7, 0] } }, 2: { name: 'AES50 B Inputs', d: { inp: [10, 11, 12, 13, 0] } }, 3: { name: 'Card Playback', d: { inp: [16, 17, 18, 19, 0] } } },
  clip: null, laes: {}, scope: [1, 1, 1, 1, 1, 1], rscope: seq(8, () => 1),
});
function lp(hpf, eq, gthr = 0, cthr = 0) {
  const s = strip(0);
  s.hp = 1; s.hpf = T.locut.v(T.locut.f(hpf)); s.eq.on = 1;
  eq.forEach(([f, g], i) => { s.eq.b[i].f = T.ef.v(T.ef.f(f)); s.eq.b[i].g = g; });
  if (gthr) { s.gate.on = 1; s.gate.thr = gthr; s.gate.range = 30; s.gate.hold = T.hold.v(T.hold.f(60)); s.gate.rel = T.rel.v(T.rel.f(180)); }
  if (cthr) { s.dyn.on = 1; s.dyn.thr = cthr; s.dyn.rat = 6; }
  return { gate: s.gate, dyn: s.dyn, eq: s.eq, hp: s.hp, hpf: s.hpf, hps: s.hps };
}

export const BASE = factoryMix();
export const S = { v: 1, mix: factoryMix(), sys: factorySys(), lib: factoryLib(), ui: { pg: 'HOME', tab: {}, ch: 0 } };
export const st = id => S.mix.st[id];

function demo() {
  const m = S.mix, L = S.lib.lch;
  const C = [['Kick', 3, 34, 0, 0, 1], ['Snare', 4, 30, 1, 0, 1], ['HiHat', 9, 28, 3, 10, 1], ['Tom 1', 6, 30, 2, -24, 1], ['Tom 2', 8, 30, 2, 24, 1], ['OH L', 10, 32, 3, -100, 1], ['OH R', 10, 32, 3, 100, 1], ['Bass', 17, 20, 4, 0, 2],
    ['E-Gtr 1', 20, 28, 5, -40, 3], ['E-Gtr 2', 21, 28, 5, 40, 3], ['A-Gtr', 23, 24, 6, 16, 3], ['Keys L', 30, 18, 6, -100, 3], ['Keys R', 30, 18, 6, 100, 3], ['Lead Vox', 41, 34, 7, 0, 4], ['Back Vox 1', 42, 34, 8, -20, 4], ['Back Vox 2', 41, 34, 7, 20, 4]];
  const FD = [-4, -5, -14, -8, -8, -10, -10, -4, -9, -9, -11, -12, -12, -1, -7, -7];
  C.forEach(([n, ic, g, p, pan, d], i) => {
    const s = m.st[i]; s.name = n; s.icon = ic; s.col = [0, 1, 4, 2, 3][d]; m.ha[i].g = g; Object.assign(s, clone(L[p].d));
    s.fdr = T.fader.v(T.fader.f(FD[i])); s.pan = pan; s.dca = 1 << (d - 1); s.mg = 1 << (d === 4 ? 1 : 0);
    if (d === 4) { s.send[12].lvl = T.send.v(T.send.f(-12)); s.send[14].lvl = T.send.v(T.send.f(-18)); m.ha[i].p = 0; }
    if (i < 7) s.send[13].lvl = T.send.v(T.send.f(i === 1 ? -8 : -15));
    [0, 1, 2, 3].forEach(b => { s.send[b].lvl = T.send.v(T.send.f((i === 13 ? -6 : -15) - Math.abs(b * 3 - i / 2))); });
  });
  [5, 11].forEach(i => { m.st[i].link = 1; }); m.ha[5].p = m.ha[6].p = m.ha[2].p = 1;
  ['Drums', 'Bass', 'Band', 'Vocals'].forEach((n, i) => { Object.assign(m.dca[i], { name: n, col: [1, 4, 2, 3][i] }); });
  ['Mon 1', 'Mon 2', 'Mon 3', 'Mon 4'].forEach((n, i) => Object.assign(m.st[48 + i], { name: n, icon: 63, fdr: 0 }));
  ['Vox Verb', 'Drum Plate', 'Delay', 'Chorus'].forEach((n, i) => { Object.assign(m.st[60 + i], { name: n, icon: 61, fdr: 0, col: 5 }); [0, 1].forEach(k => Object.assign(m.st[40 + i * 2 + k], { name: n, icon: 61, fdr: i < 3 ? -8 : -90 })); });
  m.fx[4].l = 0; m.st[70].name = 'Main'; m.st[70].fdr = 0; m.st[70].icon = 66; m.st[71].fdr = 0; m.st[71].name = 'Sub'; m.st[70].col = 7;
  m.out[12].s = 3; m.st[64].name = 'Front Fill'; m.st[64].fdr = -6;
}

// ---- compact differences against factory settings
export const diff = (a, b) => {
  if (a === b) return undefined;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) return { $: b };
  let o; for (const k in b) { const d = diff(a[k], b[k]); if (d !== undefined) (o ||= {})[k] = d; }
  return o;
};
export const patch = (a, d) => {
  if (!d) return a; if ('$' in d) return clone(d.$);
  for (const k in d) a[k] = patch(a[k], d[k]);
  return a;
};
const snapshot = () => diff(BASE, S.mix) || {};

const keepKeys = ['solo'];
export function saveScene(i, name, note) { S.lib.scenes[i] = { name, note: note || '', t: Date.now(), d: clone(snapshot()) }; S.lib.cur = i; save(); }
export function loadScene(i) {
  const sc = S.lib.scenes[i]; if (!sc) return false;
  const old = S.mix, n = patch(factoryMix(), sc.d), sf = S.sys.scSafe, P = S.sys.safeP, C = S.sys.safeC;
  if (sf[0]) n.r = old.r; if (sf[1]) { n.out = old.out; n.axo = old.axo; n.p16 = old.p16; n.uin = old.uin; n.uout = old.uout; }
  if (sf[2]) n.ha = old.ha; if (sf[3]) { n.mon = old.mon; n.osc = old.osc; n.lcr = old.lcr; } if (sf[6]) n.fx = old.fx; if (sf[7]) n.tb = old.tb;
  n.st.forEach((s, id) => {
    const o = old.st[id];
    if ((sf[4] && id < 48) || (sf[5] && id >= 48) || C.includes(id) || o.safe) { n.st[id] = o; return; }
    const g = id < 48 ? P[0] : P[2], m = id < 48 ? [['HA'], ['name', 'icon', 'col', 'ci', 'src'], ['eq', 'hp', 'hpf'], ['gate', 'dyn'], ['ins'], ['dca', 'mg'], ['fdr', 'pan'], ['mute']] : [['send'], ['name', 'icon', 'col', 'ci'], ['eq'], ['dyn'], ['ins'], ['dca', 'mg'], ['fdr', 'pan'], ['mute']];
    g.forEach(x => (m[x] || []).forEach(k => { if (k in s) s[k] = o[k]; }));
    if (id < 48) P[1].forEach(b => { s.send[b] = o.send[b]; });
  });
  C.forEach(i => { if (i >= 80) n.fx[i - 80] = old.fx[i - 80]; else if (i >= 72) n.dca[i - 72] = old.dca[i - 72]; });
  if (P[0].includes(0)) n.ha = old.ha; if (P[3].includes(2)) n.r = old.r; if (P[3].includes(3)) { n.out = old.out; n.axo = old.axo; n.p16 = old.p16; } if (P[3].includes(4)) n.uin = old.uin; if (P[3].includes(5)) n.uout = old.uout; if (P[3].includes(1)) n.mon = old.mon;
  S.mix = n; S.lib.cur = i; save(); return true;
}

// ---- storage
let tm = 0;
export function save(now) {
  clearTimeout(tm); if (EMBED) return;
  const f = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, mix: snapshot(), sys: S.sys, lib: S.lib, ui: S.ui })); } catch (e) { console.warn('State not saved:', e.message); } };
  if (now) f(); else tm = setTimeout(f, 400);
}
const merge = (a, b) => { // keep new default keys when an old state is loaded
  if (b && typeof b === 'object' && !Array.isArray(b) && a && typeof a === 'object' && !Array.isArray(a)) { for (const k in b) a[k] = k in a ? merge(a[k], b[k]) : b[k]; return a; }
  return b;
};
export function exportState() { return JSON.stringify({ app: 'foh-trainer', v: 1, mix: snapshot(), sys: S.sys, lib: S.lib }); }
export function importState(txt) {
  const d = JSON.parse(txt); if (!d || d.v !== 1 || typeof d.mix !== 'object' || typeof d.sys !== 'object' || typeof d.lib !== 'object') throw new Error('This is not a trainer file.');
  S.mix = patch(factoryMix(), d.mix); S.sys = merge(factorySys(), d.sys); const l = factoryLib(); for (const k in d.lib) l[k] = d.lib[k]; S.lib = l; if (d.ui) S.ui = merge(S.ui, d.ui); if (!(S.ui.ch >= 0 && S.ui.ch < 72)) S.ui.ch = 0;
}
export function load() {
  if (!EMBED) try { const t = localStorage.getItem(KEY); if (t) { importState(t); return; } } catch (e) { console.warn('Stored state ignored:', e.message); }
  loadDemo();
}
export function loadDemo() { S.mix = factoryMix(); S.sys = factorySys(); S.lib = factoryLib(); S.lib.scenes[0] = { name: 'Init', note: '', t: Date.now(), d: {} }; demo(); saveScene(1, 'Demo Band', 'Training show'); }
export const resetAll = () => { S.mix = factoryMix(); S.sys = factorySys(); S.lib = factoryLib(); save(); };
export const resetConsole = () => { S.mix = factoryMix(); S.lib.cur = -1; save(); };
export const resetShow = () => { S.lib.scenes = {}; S.lib.snips = {}; S.lib.cues = []; S.lib.cur = -1; save(); };
export const resetLib = () => { S.lib.lch = {}; S.lib.lfx = {}; S.lib.lrt = {}; S.lib.laes = {}; save(); };

// Linked pairs: copy the groups that Link Preferences select
export function syncLink(id) {
  if (id >= 70) return; const a = id & ~1, o = id ^ 1; if (!S.mix.st[a].link) return;
  const s = st(id), t = st(o), p = S.sys.cf.link;
  if (p[0]) { t.don = s.don; t.dt = s.dt; t.trim = s.trim; const h = haOf(id), g = haOf(o); if (h >= 0 && g >= 0) S.mix.ha[g].g = S.mix.ha[h].g; }
  if (p[1]) { t.eq = clone(s.eq); t.hp = s.hp; t.hpf = s.hpf; t.hps = s.hps; }
  if (p[2]) { t.gate = clone(s.gate); t.dyn = clone(s.dyn); }
  if (p[3]) { t.fdr = s.fdr; t.mute = s.mute; t.lr = s.lr; t.mono = s.mono; t.ml = s.ml; t.dca = s.dca; t.mg = s.mg; t.send.forEach((x, i) => { x.lvl = s.send[i].lvl; x.on = s.send[i].on; }); t.tap = [...s.tap]; }
  t.ins.on = s.ins.on; t.ins.pos = s.ins.pos;
}

// Physical input behind a channel source: {k:'loc'|'a'|'b'|'card'|'aux'|'usb'|'fx'|'bus'|'tb'|'', n}
const U = v => v <= 0 ? { k: '', n: 0 } : v < 33 ? { k: 'loc', n: v - 1 } : v < 81 ? { k: 'a', n: v - 33 } : v < 129 ? { k: 'b', n: v - 81 } : v < 161 ? { k: 'card', n: v - 129 } : v < 167 ? { k: 'aux', n: v - 161 } : { k: 'tb', n: v - 167 };
const B8 = (b, i) => b < 4 ? { k: 'loc', n: b * 8 + i } : b < 10 ? { k: 'a', n: (b - 4) * 8 + i } : b < 16 ? { k: 'b', n: (b - 10) * 8 + i } : b < 20 ? { k: 'card', n: (b - 16) * 8 + i } : U(S.mix.uin[(b - 20) * 8 + i]);
export function phys(src) {
  const r = S.mix.r, inp = r.play ? r.pinp : r.inp;
  if (src <= 0) return { k: '', n: 0 };
  if (src < 33) return B8(inp[(src - 1) >> 3], (src - 1) & 7);
  if (src < 39) { const i = src - 33, x = inp[4]; if (!x) return { k: 'aux', n: i }; const g = (x - 1) / 3 | 0, cnt = ((x - 1) % 3) * 2 + 2; if (i >= cnt) return { k: 'aux', n: i }; return g === 4 ? U(S.mix.uin[i]) : { k: ['loc', 'a', 'b', 'card'][g], n: i }; }
  if (src < 41) return { k: 'usb', n: src - 39 };
  if (src < 49) return { k: 'fx', n: src - 41 };
  return { k: 'bus', n: src - 49 };
}
export function haOf(id) { if (id >= 40) return -1; const p = phys(st(id).src); return p.k === 'loc' ? p.n : p.k === 'a' ? 32 + p.n : p.k === 'b' ? 80 + p.n : -1; }
export const muted = id => { const s = st(id); return !!(s.mute || S.mix.mg.some((v, i) => v && s.mg >> i & 1) || S.mix.dca.some((d, i) => d.mute && s.dca >> i & 1)); };
export const anySolo = () => S.mix.st.some(s => s.solo);
