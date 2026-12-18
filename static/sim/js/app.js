// Panel, input, main loop
import { COL, CHARS, clamp, pad, seq } from './data.js';
import { S, EMBED, st, label, load, save, loadDemo, exportState, importState } from './state.js';
import { M, USB, ctl, tick } from './sim.js';
import * as g from './gfx.js';
import { C, ui, cu, changed, editName } from './kit.js';
import { homeTabs, resetCur } from './p_home.js';
import { metersTabs, routingTabs, setupTabs, now } from './p_sys.js';
import { fxTabs } from './p_fx.js';
import { libTabs, utilTab } from './p_lib.js';
import { monTabs, usbTabs, sceneTabs, asgTabs, sceneUtil, curScene, usbTick, mmss, usbFile } from './p_view.js';
import { drawDesk, nameOf } from './faders.js';
import { makeBridge } from './bridge.js';
const { R, SR, LN, T, AM, DK, HD, BT, GR, BODY } = g;
const $ = s => document.querySelector(s);

const PAGES = { HOME: homeTabs, METERS: metersTabs, ROUTING: routingTabs, SETUP: setupTabs, LIBRARY: libTabs, EFFECTS: fxTabs, MONITOR: monTabs, USB: usbTabs, SCENES: sceneTabs, ASSIGN: asgTabs };
const KEYS = [['HOME', 'g'], ['METERS', 'a'], ['ROUTING', 'a'], ['SETUP', 'a'], ['LIBRARY', 'a'], ['EFFECTS', 'a'], ['MUTE GRP', 'r'], ['UTILITY', 'g']];
const tabs = () => PAGES[S.ui.pg]();
const ti = (t = tabs()) => clamp(S.ui.tab[S.ui.pg] || 0, 0, t.length - 1);
const utilPage = () => ui.util ? (S.ui.pg === 'HOME' ? utilTab : S.ui.pg === 'SCENES' ? sceneUtil : null) : null;
const cur = () => { const t = tabs(); return utilPage() || t[ti(t)]; };
const lk = () => S.ui.pg + (S.ui.tab[S.ui.pg] || 0);
const layer = () => clamp(ui.layer[lk()] || 0, 0, (cur().L || 1) - 1);
ui.go = (pg, tab) => { if (!PAGES[pg]) return; S.ui.pg = pg; if (tab !== undefined) S.ui.tab[pg] = tab; ui.util = false; ui.mg = false; save(); };

// ================= encoder cells of the current view
const CH_E = [{ ic: 'x', l: 'Select', b: 'CANCEL', push: () => no() }, null, null, null, null, { ic: 'rt', l: 'Select', b: 'CONFIRM', push: () => yes() }];
const no = () => { ui.pop = null; };
const yes = () => { const p = ui.pop; ui.pop = null; if (p && p.ok) p.ok(); changed(); };
const ed = {
  ins: ch => { const e = ui.edit; if (e.s.length < e.max) { e.s = e.s.slice(0, e.p) + ch + e.s.slice(e.p); e.p++; } }, del: () => { const e = ui.edit; if (e.p > 0) { e.s = e.s.slice(0, e.p - 1) + e.s.slice(e.p); e.p--; } },
  done: () => { const e = ui.edit; ui.edit = null; e.ok(e.s.trim()); changed(); }, quit: () => { ui.edit = null; },
};
const editEnc = () => { const e = ui.edit; return [{ ic: 'x', l: 'Edit', b: 'CANCEL', push: ed.quit }, { b: 'CLEAR', push: () => { e.s = ''; e.p = 0; } }, null, { ic: 'lr', l: 'Cursor', turn: d => { e.p = clamp(e.p + d, 0, e.s.length); }, b: 'BACKSPACE', push: ed.del }, { ic: 'ring', l: 'Character', v: CHARS[e.set][e.ch] === ' ' ? 'SPC' : CHARS[e.set][e.ch], turn: d => { const n = CHARS[e.set].length; e.ch = (e.ch + d % n + n) % n; }, b: 'INSERT', push: () => ed.ins(CHARS[e.set][e.ch]) }, { ic: 'ring', l: 'Set', g: 1, v: ['ABC', 'abc', '123'][e.set], turn: d => { e.set = clamp(e.set + d, 0, 2); e.ch = Math.min(e.ch, CHARS[e.set].length - 1); }, b: 'EXIT / SAVE', push: ed.done }]; };
const mgEnc = () => seq(6, i => ({ l: 'Mute Group', mg: i + 1, b: 'MUTE', on: S.mix.mg[i], onc: '#ff2a2a', push: () => { S.mix.mg[i] ^= 1; } }));
const cells = () => { if (ui.lock || ui.off || ui.bootT) return []; if (ui.pop) return ui.pop.ok ? CH_E : [...CH_E.slice(0, 5), { ic: 'rt', l: 'Select', b: 'OK', push: yes }]; if (ui.edit) return editEnc(); if (ui.mg) return mgEnc(); const p = cur(); return p.enc ? p.enc(layer()) : []; };

export function turn(i, d) { const before = S.ui.ch, e = cells()[i]; if (!e || !e.turn || !d) return; ui.ev?.(`enc:${i}:turn`, e.l || '', Math.sign(d)); const dir = Math.sign(d), n = Math.abs(d); if (e.ic === 'knob') e.turn(dir * n); else for (let k = 0; k < Math.min(n, 12); k++) { const q = k ? cells()[i] : e; q?.turn?.(dir); } post(before); }
export function push(i) { const before = S.ui.ch; if (!ui.off && !ui.bootT) { const c = cells()[i]; if (ui.lock || (c && c.push)) ui.ev?.(`enc:${i}:push`, c ? (c.mg ? `Mute group ${c.mg}` : bt(c.b)) : 'Unlock'); } if (ui.lock) { ui.lockN = i === 5 ? (ui.lockN || 0) + 1 : 0; if (ui.lockN >= 3) { ui.lock = false; ui.lockN = 0; } return; } const e = cells()[i]; if (e && e.push) { e.push(); post(before); } }
const bt = b => Array.isArray(b) ? b.map(x => x[0]).join('/') : b || '';
const post = before => { if (before !== S.ui.ch) resetCur(); changed(); };
export function key(k) {
  ui.ev?.('key:' + k, { LEFT: 'PAGE left', RIGHT: 'PAGE right', UP: 'LAYER up', DOWN: 'LAYER down' }[k] || k);
  if (ui.off) { ui.off = false; ui.boot(); return; } if (ui.lock || ui.bootT) return;
  if (ui.pop || ui.edit) { if (k === 'LEFT') ui.pop ? no() : ed.quit(); else if (k === 'RIGHT') ui.pop ? yes() : ed.done(); return; }
  if (k === 'MUTE GRP') { ui.mg = !ui.mg; return; }
  if (k === 'UTILITY') { const p = S.ui.pg; if (p === 'HOME' || p === 'SCENES') { ui.util = !ui.util; ui.mg = false; } else if (p === 'ROUTING') ui.go('LIBRARY', 2); else if (p === 'EFFECTS') { C.lfs = Math.max(0, (S.ui.tab.EFFECTS || 0) - 1); ui.go('LIBRARY', 1); } else if (p === 'USB') ui.go('USB', 1); return; }
  if (k === 'LEFT' || k === 'RIGHT') { if (utilPage()) { ui.util = false; return; } const t = tabs(); S.ui.tab[S.ui.pg] = clamp(ti(t) + (k === 'LEFT' ? -1 : 1), 0, t.length - 1); save(); return; }
  if (k === 'UP' || k === 'DOWN') { const n = cur().L || 1; ui.layer[lk()] = clamp(layer() + (k === 'UP' ? -1 : 1), 0, n - 1); return; }
  if (PAGES[k]) ui.go(k);
}
export function selCh(d, abs) { const o = S.ui.ch; { const n = abs !== undefined ? abs : clamp(o + d, 0, 71); ui.ev?.(`st:${n}:select`, `${nameOf(n)} SELECT`); } S.ui.ch = abs !== undefined ? abs : clamp(o + d, 0, 71); resetCur(); delete C.ni; save(); }

// ================= global screen parts
const TITLE = () => { const n = tabs()[ti()].n; return n; };
function topBar() {
  const i = S.ui.ch, s = st(i); R(4, 5, 91, 72, DK); R(87, 5, 8, 72, COL[s.col]); if (!s.col) R(87, 5, 8, 72, '#111'); if (s.icon) g.icon(s.icon, 12, 9, 30); T(label(i), 11, 47.500, { m: 72 }); R(9, 57, 73, 1, '#777'); T(s.name, 11, 67.500, { m: 73 });
  const [k, no1, nm, nx] = curScene(); R(100, 6, 67, 41, DK); R(102, 26, 60, 1, '#666'); T(no1, 133, 16.500, { a: 'c', f: AM }); T(k, 133, 37, { a: 'c', f: '#777', z: 15, m: 60 }); R(168, 6, 140, 41, '#262626'); R(169, 7, 138, 18, '#000'); R(169, 27, 138, 19, '#000'); T(nm, 174, 16.500, { f: AM, m: 130 }); T(nx, 174, 37, { m: 130 });
  R(312, 6, 187, 41, '#262626'); R(314, 7, 183, 18, '#000'); R(314, 27, 77, 19, '#000'); R(392, 27, 25, 19, '#000'); R(419, 27, 78, 19, '#000'); const f = usbFile(), md = USB.mode; if (f) T(f[0], 405, 16.500, { a: 'c', m: 178 }); T(mmss(USB.t), 345, 37, { a: 'c' });
  if (md === 'stop') R(399, 32, 10, 10, '#fff'); else if (md === 'play') { g.c.fillStyle = '#2bf92f'; g.c.beginPath(); g.c.moveTo(400, 31); g.c.lineTo(411, 37); g.c.lineTo(400, 43); g.c.fill(); } else if (md === 'rec') { g.c.fillStyle = '#ff2020'; g.c.beginPath(); g.c.arc(405, 37, 5.5, 0, 7); g.c.fill(); } else { R(399, 32, 4, 10, '#fff'); R(406, 32, 4, 10, '#fff'); } T('- ' + mmss(Math.max(0, (f ? f[1] : 0) - USB.t)), 452, 37, { a: 'c' });
  R(502, 6, 167, 41, '#262626'); [[504, 7], [588, 7], [504, 27], [588, 27]].forEach(([x, y], n) => { R(x, y, n & 1 ? 79 : 82, 18, '#000'); const on = [0, 1, 0, 1][n]; R(x + 4, y + 6, 7, 7, on ? '#2bf92f' : '#262626'); T(['A:', 'L:', 'B:', 'C:'][n], x + (n & 1 ? 25 : 26), y + 9.500, { a: 'c', z: 15 }); T(['-', S.sys.fs ? '44K1' : '48K', '-', 'USB'][n], x + 47, y + 9.500, { a: 'c', z: 15 }); });
  R(672, 6, 123, 41, '#262626'); const d = now(), h = S.sys.cf.gen[2] ? (d.getHours() + 11) % 12 + 1 : d.getHours(); const w = T(`${pad(h)}:${pad(d.getMinutes())}`, 692, 27, { f: AM, z: 27, w: 500 }); T(`:${pad(d.getSeconds())}`, 692 + w + 1, 31, { f: AM, z: 17 });
}
function tabBar(light) {
  const t = tabs(), k = ti(t);
  if (S.ui.pg === 'ROUTING') {
    const grp = t[k].g, items = t.map((q, i) => [q, i]).filter(([q]) => q.g === grp), x0 = grp ? 264 : 100, x1 = grp ? 610.500 : 502.500, c0 = grp ? 380 : 205.500; R(grp ? 100 : 511, 55, grp ? 162 : 153, 25, DK); T(grp ? 'BLOCK ROUTING' : 'PATCH POINTS', grp ? 181 : 587.500, 68, { a: 'c', f: '#777', w: 600, z: 17 }); R(x0, 51, x1 - x0, 31, BODY); T(grp ? 'PATCH' : 'BLOCK', grp ? 303 : 134, 67, { a: 'c', w: 700, z: 19 });
    items.forEach(([q, i], n) => { const x = c0 + 66.200 * n, on = i === k; if (n && i !== k && i - 1 !== k) T('|', x - 33, 66, { a: 'c', f: '#777', z: 13 }); T(q.n, x, 66.500, { a: 'c', f: on ? '#fff' : '#777', z: 18, w: on ? 500 : 500 }); if (on) { SR(x - 34.500, 51, 69, 31, AM, 2); g.c.fillStyle = AM; if (n || grp) { g.c.beginPath(); g.c.moveTo(x - 34, 60); g.c.lineTo(x - 40, 66.500); g.c.lineTo(x - 34, 73); g.c.fill(); } if (n < items.length - 1 || !grp) { g.c.beginPath(); g.c.moveTo(x + 34, 60); g.c.lineTo(x + 40, 66.500); g.c.lineTo(x + 34, 73); g.c.fill(); } } }); return;
  }
  const n = t.length, P = Math.min(99.100, 696 / n); t.forEach((q, i) => { const x = 100 + P * i, on = i === k && !light; if (on) { R(x, 51, P - 1.500, 31, BODY); T(q.n, x + P / 2 - 1, 67, { a: 'c', w: 700, z: n > 7 ? 20 : 22, m: P - 8 }); } else { R(x, 55, P - 2, 25, DK); T(q.n, x + P / 2 - 1, 68, { a: 'c', f: '#777', w: 600, z: 17, m: P - 8 }); } });
  if (light) { const w = 110, x = 100 + P * k + P / 2 - 55; R(x, 49, w, 33, '#e8e8e8'); T('UTILITY', x + w / 2, 66, { a: 'c', w: 700, z: 21, f: '#2b8a2e' }); }
}
function popup() { const p = ui.pop; R(150, 92, 500, 264, '#777'); R(151, 93, 498, 64, '#9c9c9c'); T(p.t, 400, 125, { a: 'c', z: 27, f: '#333', w: 600 }); R(151, 157, 498, 198, '#fff'); p.lines.forEach((l, i) => T(l, 400, 225 - p.lines.length * 18 + 18 + i * 35, { a: 'c', z: 24, f: '#222', m: 470 })); const b = (x, w, t, f) => { R(x, 278, w, 56, '#222'); T(t, x + w / 2, 306, { a: 'c', z: 20, f }); }, ar = (x, s) => { R(x, 287, 40, 39, '#4a4a4a'); LN([[x + 20 - 5 * s, 297], [x + 20 + 5 * s, 306.500], [x + 20 - 5 * s, 316]], '#fff', 4.500); }; if (p.ok) { b(207, 132, 'CANCEL', '#fff'); ar(351, -1); ar(407, 1); b(460, 132, 'CONFIRM', AM); } else b(334, 132, 'OK', AM); }
function editor() {
  const e = ui.edit; R(0, 82, 800, 318, '#000'); R(3, 82, 793, 314, BODY); R(60, 92, 680, 34, HD); T(e.title, 400, 109.500, { a: 'c', z: 20 }); const W1 = Math.min(34, 640 / e.max), x0 = 400 - W1 * e.max / 2; for (let i = 0; i < e.max; i++) { const x = x0 + W1 * i; R(x, 140, W1 - 2, 42, '#111'); SR(x, 140, W1 - 2, 42, '#777'); if (e.s[i]) T(e.s[i], x + W1 / 2 - 1, 162, { a: 'c', z: 26 }); } if (performance.now() % 800 < 500) R(x0 + W1 * e.p - 2.500, 136, 3, 50, AM);
  CHARS.forEach((s, k) => { const y = 202 + 62 * k, n = s.length, w = Math.min(26, 700 / n), X = 400 - w * n / 2; R(X - 6, y, w * n + 12, 46, k === e.set ? '#2c2c2c' : '#3c3c3c'); if (k === e.set) SR(X - 6, y, w * n + 12, 46, AM, 1.500); [...s].forEach((c, i) => { const on = k === e.set && i === e.ch; if (on) R(X + w * i, y + 5, w, 36, AM); T(c === ' ' ? '_' : c, X + w * (i + .5), y + 23.500, { a: 'c', z: 20, f: on ? '#111' : k === e.set ? '#fff' : '#888' }); }); });
}
function draw() {
  R(0, 0, 800, 480, '#000'); if (ui.off) { T('It is now safe to switch off the console.', 400, 226, { a: 'c', z: 24, f: '#bbb' }); T('Push a key to start again.', 400, 262, { a: 'c', z: 17, f: '#777' }); return; }
  if (ui.bootT) { const p = clamp(1 - (ui.bootT - performance.now()) / 2400, 0, 1); T('FOH ACADEMY', 400, 200, { a: 'c', z: 34, w: 700 }); R(250, 250, 300, 8, '#333'); R(250, 250, 300 * p, 8, AM); T('Loading ...', 400, 284, { a: 'c', f: GR }); if (p >= 1) ui.bootT = 0; return; }
  if (ui.lock) { T('CONSOLE LOCKED', 400, 190, { a: 'c', z: 38, w: 700, f: AM }); T('Push encoder 6 three times to unlock.', 400, 240, { a: 'c', z: 20 }); const d = now(); T(`${pad(d.getHours())}:${pad(d.getMinutes())}`, 400, 320, { a: 'c', z: 64 }); return; }
  topBar(); const u = utilPage(), p = cur(), L = layer(); tabBar(u === utilTab);
  const full = p.full && !ui.mg && !ui.pop && !ui.edit; R(3, 82, 793, full ? 395 : 314, BODY); p.draw(L);
  if (!full) { R(0, 396, 800, 84, '#000'); const n = p.L || 1; const cs = cells(); for (let i = 0; i < 6; i++) { const e = cs[i]; g.cell(i, e); if (e && e.mg) { T(e.mg, g.EX[i] + 27, 431, { a: 'c', z: 34, w: 700 }); } } if (n > 1 && !ui.pop && !ui.edit && !ui.mg) for (let i = 0; i < n; i++) { const x = 787 - 12.500 * (n - i); R(x, 391, 12, 15, i === L ? AM : BT); T(i + 1, x + 6, 399, { a: 'c', z: 13, f: '#222' }); } }
  if (ui.edit) editor(); if (ui.pop) popup();
}

// ================= LED meters
const LV = [0, -1, -2, -3, -4, -6, -8, -10, -12, -15, -18, -21, -24, -27, -30, -33, -36, -39, -42, -45, -48, -51, -54, -57];
const lcd = $('#lcd').getContext('2d', { alpha: false }), led = $('#leds').getContext('2d');
let ls = 1, es = 1;
function size() {
  const d = Math.min(3, window.devicePixelRatio || 1); [['#lcd', 800, 480], ['#leds', 110, 242]].forEach(([q, w, h]) => { const c = $(q), b = c.getBoundingClientRect(); if (!b.width) return; const W = Math.round(b.width * d), H = Math.round(b.height * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } if (q === '#lcd') ls = [W / w, H / h]; else es = [W / w, H / h]; }); dirtyLed = 1;
}
let dirtyLed = 1, lastLed = '';
function leds() {
  const A = LV.filter(v => (M.isSolo ? M.solo : M.MC) >= v - .5).length, off = ui.off ? 0 : 1, l = off && LV.filter(v => M.L >= v - .5).length, r = off && LV.filter(v => M.R >= v - .5).length, a = off && A, k = [a, l, r, S.sys.led, es].join(); if (k === lastLed && !dirtyLed) return; lastLed = k; dirtyLed = 0;
  const c = led; c.setTransform(es[0], 0, 0, es[1], 0, 0); c.clearRect(0, 0, 110, 242); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b9b9b9'; c.font = "600 6.6px 'BarlowSC',sans-serif"; const br = .55 + .45 * S.sys.led / 100;
  LV.forEach((v, i) => { const y = 25 + 8.040 * i; c.globalAlpha = 1; c.fillStyle = '#b9b9b9'; c.fillText(i ? v : 'CLIP', 46.500, y + .4); [[27.500, a], [65.500, l], [88.500, r]].forEach(([x, n]) => { const on = LV.length - i <= n, col = i === 0 ? ['#ff2a1e', '#3b1512'] : i < 10 ? ['#ffc21e', '#38300f'] : ['#2cf53c', '#123614']; c.globalAlpha = on ? br : 1; if (on) { c.shadowColor = col[0]; c.shadowBlur = 5 * es[0]; } c.fillStyle = on ? col[0] : '#2c2b2b'; c.beginPath(); c.roundRect(x - 3.700, y - 1.200, 7.400, 2.400, 1); c.fill(); c.shadowBlur = 0; }); }); c.globalAlpha = 1; c.fillStyle = '#b9b9b9'; [['M/C', 27.500, 222], ['SOLO', 27.500, 230.500], ['L', 65.500, 222], ['R', 88.500, 222]].forEach(([t, x, y]) => c.fillText(t, x, y));
}
function keyLeds() { const on = { [S.ui.pg]: 1 }; if (S.ui.pg === 'HOME' && ui.util) on.HOME = 1; on['MUTE GRP'] = ui.mg ? 1 : 0; on.UTILITY = ui.util ? 1 : 0; const dead = ui.off || ui.lock || ui.bootT; document.querySelectorAll('[data-key]').forEach(b => { const v = !dead && !!on[b.dataset.key]; if (b.classList.contains('on') !== v) { b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); } }); const ch = $('#chl'), t = label(S.ui.ch); if (ch.textContent !== t) ch.textContent = t; }

// ================= loop
let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame); let dt = Math.min(.25, (t - last) / 1000); last = t; while (dt > 0) { const k = Math.min(.04, dt); tick(k); dt -= k; } usbTick();
  lcd.setTransform(ls[0], 0, 0, ls[1], 0, 0); try { draw(); ui.err = null; } catch (e) { if (ui.err !== e.message) { ui.err = e.message; console.error(e); } }
  leds(); keyLeds(); drawDesk();
}

// ================= input
document.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => key(b.dataset.key)));
const encs = [...document.querySelectorAll('.enc')], ang = seq(6, () => 0);
const spin = (i, d) => { ang[i] += d * 12; encs[i].style.setProperty('--a', ang[i] + 'deg'); };
let hot = 0, lastT = 0, lastDir = 0;
const accel = (i, dir) => { const n = performance.now(), dt = n - lastT, e = cells()[i]; lastT = n; const same = dir === lastDir; lastDir = dir; return e && e.fine && same && dt < 70 ? (dt < 22 ? 10 : dt < 40 ? 5 : 2) : 1; };
const detent = (i, dir) => { turn(i, dir * accel(i, dir)); spin(i, dir); };
encs.forEach((b, i) => {
  let id = null, x = 0, y = 0, acc = 0, moved = false, w = 0;
  b.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; acc = 0; moved = false; b.setPointerCapture(id); b.classList.add('down'); });
  b.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; acc += dx - dy; if (!moved && Math.abs(acc) > 5) { moved = true; b.classList.remove('down'); b.classList.add('turn'); } if (moved) while (Math.abs(acc) >= 7) { const s = Math.sign(acc); acc -= 7 * s; detent(i, s); } });
  const end = ok => e => { if (e.pointerId !== id) return; id = null; b.classList.remove('down', 'turn'); if (ok && !moved) push(i); }; b.addEventListener('pointerup', end(true)); b.addEventListener('pointercancel', end(false));
  b.addEventListener('wheel', e => { e.preventDefault(); const d = -(e.deltaY || e.deltaX) * (e.deltaMode ? 33 : 1); if (Math.sign(d) !== Math.sign(w)) w = 0; w += d; const st = Math.abs(d) >= 50 ? Math.abs(d) : 30; if (Math.abs(w) >= st) { detent(i, Math.sign(w)); w = 0; } }, { passive: false });
  b.addEventListener('pointerenter', () => { hot = i; }); b.addEventListener('focus', () => { hot = i; });
  b.addEventListener('click', e => { if (e.detail === 0) push(i); }); // keyboard or assistive technology
  b.addEventListener('contextmenu', e => { e.preventDefault(); const c = cells()[i]; if (c && c.reset) { c.reset(); changed(); } });
});
// wheel over the LCD turns the encoder below that column
$('#lcd').addEventListener('wheel', e => { e.preventDefault(); const b = e.currentTarget.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; if (y > .82) encs[clamp(Math.floor((e.clientX - b.left) / b.width * 6), 0, 5)].dispatchEvent(new WheelEvent('wheel', { deltaY: e.deltaY, deltaX: e.deltaX, deltaMode: e.deltaMode, cancelable: true })); }, { passive: false });
const UPK = 'qwerty', DNK = 'asdfgh';
addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || (e.target.closest && e.target.closest('select,input'))) return; const k = e.key;
  if (ui.edit) { if (k.length === 1 && CHARS.some(s => s.includes(k))) { ed.ins(k); e.preventDefault(); } else if (k === 'Backspace') ed.del(); else if (k === 'Enter') { ed.done(); e.preventDefault(); } else if (k === 'Escape') ed.quit(); else if (k === 'ArrowLeft') ui.edit.p = Math.max(0, ui.edit.p - 1); else if (k === 'ArrowRight') ui.edit.p = Math.min(ui.edit.s.length, ui.edit.p + 1); else return; return; }
  const l = k.toLowerCase(), u = UPK.indexOf(l), d = DNK.indexOf(l); if (l.length === 1 && u >= 0) detent(u, 1); else if (l.length === 1 && d >= 0) detent(d, -1); else if (k >= '1' && k <= '6' && k.length === 1) { push(+k - 1); flash(encs[+k - 1]); } else if (k === 'ArrowLeft') key('LEFT'); else if (k === 'ArrowRight') key('RIGHT'); else if (k === 'ArrowUp') key('UP'); else if (k === 'ArrowDown') key('DOWN'); else if (k === '+' || k === '=') detent(hot, 1); else if (k === '-') detent(hot, -1); else if (k === '[') selCh(-1); else if (k === ']') selCh(1); else if (k === 'Escape' && ui.pop) key('LEFT'); else if (k === 'Enter' && ui.pop) key('RIGHT'); else return; e.preventDefault();
});
const flash = b => { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110); };

// ================= training bar
const toast = t => { const o = $('#toast'); o.textContent = t; o.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => o.classList.remove('show'), 2600); };
ui.boot = () => { ui.off = false; ui.bootT = performance.now() + 2400; };
ui.exp = txt => { const a = document.createElement('a'), d = new Date(); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = `trainer-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Backup file saved'); };
ui.imp = () => $('#file').click();
$('#file').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 5e6) throw new Error('The file is too large.'); importState(await f.text()); for (const k in C) delete C[k]; save(true); toast('Backup loaded'); } catch (x) { toast('Import failed: ' + (x instanceof SyntaxError ? 'not a JSON file' : x.message)); } });
const act = { prev: () => selCh(-1), next: () => selCh(1), sig: b => { ctl.on = !ctl.on; b.classList.toggle('on', ctl.on); b.setAttribute('aria-pressed', ctl.on); toast(ctl.on ? 'Simulated signal is on' : 'Simulated signal is off'); }, exp: () => ui.exp(exportState()), imp: () => ui.imp(), help: () => $('#help').showModal(), demo: () => $('#reset').showModal(), full: () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); } };
document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => act[b.dataset.act](b)));
const sel = $('#chs'); [['Channels', 0, 32], ['Aux in / USB', 32, 40], ['FX returns', 40, 48], ['Mix buses', 48, 64], ['Matrix', 64, 70], ['Main', 70, 72]].forEach(([n, a, b]) => { const o = document.createElement('optgroup'); o.label = n; for (let i = a; i < b; i++) { const p = document.createElement('option'); p.value = i; o.append(p); p.textContent = label(i); } sel.append(o); });
sel.addEventListener('focus', () => { sel.value = S.ui.ch; }); sel.addEventListener('pointerdown', () => { sel.value = S.ui.ch; }); sel.addEventListener('change', () => { selCh(0, +sel.value); sel.blur(); });
$('#reset').addEventListener('close', e => { if (e.target.returnValue !== 'ok') return; loadDemo(); USB.mode = 'stop'; USB.t = 0; for (const k in C) delete C[k]; S.ui = { pg: 'HOME', tab: {}, ch: 0 }; Object.assign(ui, { pop: null, edit: null, mg: false, util: false, layer: {}, lock: false, off: false }); save(true); toast('Demo show loaded'); });
const views = [...document.querySelectorAll('[data-view]')]; let picked = null;
const autoView = () => { const w = innerWidth, h = innerHeight; return w >= 740 && h >= 640 ? 'both' : 'screen'; };
function setView(v) { picked = v || null; applyView(); }
function applyView() { const a = autoView(), small = a !== 'both'; let v = picked || a; if (small && v === 'both') v = 'screen'; document.body.dataset.v = v; views.forEach(b => { b.hidden = small && b.dataset.view === 'both'; const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); size(); }
views.forEach(b => b.addEventListener('click', () => setView(b.dataset.view))); document.body.classList.toggle('embed', EMBED);

// ================= start
addEventListener('resize', applyView); new ResizeObserver(size).observe($('#lcd')); addEventListener('pagehide', () => save(true));
load(); g.setCtx(lcd); if (!PAGES[S.ui.pg]) S.ui.pg = 'HOME';
await Promise.all([500, 600, 700].map(w => document.fonts.load(`${w} 16px BarlowSC`))).catch(() => {});
applyView(); if (EMBED) ctl.on = true; requestAnimationFrame(frame); document.body.classList.add('ready');
window.SIM = makeBridge({ PAGES, tabs, tabIndex: ti, setView, size });
export { S, ui, C, cells, cur, tabs, PAGES, draw, layer };
