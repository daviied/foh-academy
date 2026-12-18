// Interface between the simulator and the training pages (same origin, window.SIM).
import { clamp } from './data.js';
import { S, clone, diff, exportState, importState, loadDemo, resetAll } from './state.js';
import { USB } from './sim.js';
import { C, ui } from './kit.js';
import { info, text, say, suggest, want } from './describe.js';
import * as F from './faders.js';

const SKIP = /^(sys\.(rta|usb|toff|cf\.view)|lib\.(clip|cues))(\.|$)/, NAV = /^(page|sel|sys\.bank\.\d)$/, OBJ = /^lib\.(scenes|snips|lch|lfx|lrt|laes)$/;
const ok = p => !/(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(p);

export function makeBridge({ PAGES, tabs, tabIndex, setView, size }) {
  const page = () => `${S.ui.pg}/${ui.mg ? 'MUTE GRP' : ui.util ? 'UTILITY' : tabs()[tabIndex()].n}`;
  const goPage = v => { const [p, t] = String(v).split('/'); if (!PAGES[p]) return; S.ui.pg = p; ui.mg = t === 'MUTE GRP'; ui.util = t === 'UTILITY'; const i = tabs().findIndex(x => x.n === t); if (i >= 0) S.ui.tab[p] = i; };
  const clean = () => { for (const k in C) delete C[k]; Object.assign(ui, { pop: null, edit: null, mg: false, util: false, layer: {}, lock: false, off: false, bootT: 0 }); USB.mode = 'stop'; USB.t = 0; };
  const get = p => { if (p === 'page') return page(); if (p === 'sel') return S.ui.ch; let o = S; for (const k of p.split('.')) { if (o == null) return null; o = o[k]; } if (o && typeof o === 'object' && !Array.isArray(o) && 'name' in o) return o.name; return o === undefined ? null : o; };
  const set = (p, v) => {
    if (!ok(p)) return; if (p === 'page') return goPage(v); if (p === 'sel') { S.ui.ch = clamp(+v || 0, 0, 71); return; }
    const a = p.split('.'), k = a.pop(); if (!['mix', 'sys', 'lib'].includes(a[0])) return; let o = S; for (const x of a) { if (o[x] == null || typeof o[x] !== 'object') o[x] = {}; o = o[x]; }
    if (v === null) delete o[k]; else o[k] = clone(v);
  };
  const snap = () => clone({ mix: S.mix, sys: S.sys, lib: S.lib, page: page(), sel: S.ui.ch });
  const restore = s => { const c = clone(s); S.mix = c.mix; S.sys = c.sys; S.lib = c.lib; S.ui.ch = c.sel; clean(); goPage(c.page); };
  // changes between a snapshot and the current state: [{p, v, nav, set:[path, value]}]
  const changes = s => {
    const out = []; const add = (p, v, full) => { if (!SKIP.test(p)) out.push({ p, v, nav: NAV.test(p), set: [p, full === undefined ? clone(v) : clone(full)] }); };
    const walk = (p, a, b) => {
      if (a === b) return; const oa = a && typeof a === 'object', ob = b && typeof b === 'object';
      if (OBJ.test(p)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!b[k]) add(`${p}.${k}`, null); else if (diff(a[k], b[k]) !== undefined) add(`${p}.${k}`, b[k].name ?? '', b[k]); return; }
      if (!oa || !ob || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) { if (JSON.stringify(a) !== JSON.stringify(b)) add(p, b === undefined ? null : b); return; }
      for (const k in b) walk(`${p}.${k}`, a[k], b[k]);
    };
    if (s.sel !== S.ui.ch) add('sel', S.ui.ch); if (s.page !== page()) add('page', page());
    for (const k of ['mix', 'sys', 'lib']) walk(k, s[k], S[k]); return out;
  };
  let glowing = null, want_ = null;
  const locate = t => {
    const a = t.split(':'), vis = e => e && e.offsetParent !== null; let e = null;
    if (a[0] === 'key') e = [...document.querySelectorAll('[data-key]')].find(b => b.dataset.key === a[1]); else if (a[0] === 'enc') e = document.querySelectorAll('.enc')[a[1]]; else e = F.find(t);
    return vis(e) ? e : document.querySelector(`[data-view="${a[0] === 'key' || a[0] === 'enc' ? 'screen' : 'faders'}"]`);
  };
  const reglow = () => { const e = want_ ? locate(want_) : null; if (e !== glowing) { glowing?.classList.remove('glow'); glowing = e; if (e) { e.classList.add('glow'); e.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } } };
  setInterval(reglow, 150);
  const subs = new Set();
  ui.ev = (c, l, d) => { for (const f of subs) f({ c, l, d }); };
  return {
    load(start) { clean(); if (start === 'factory') { resetAll(); S.lib.scenes = {}; } else if (start && typeof start === 'object') importState(JSON.stringify({ ...start, v: 1 })); else loadDemo(); S.sys.bank = [0, 0]; S.sys.sof = 0; S.ui.ch = 0; S.ui.tab = {}; S.ui.pg = 'HOME'; if (start && start.page) goPage(start.page); if (start && start.sel) S.ui.ch = clamp(start.sel, 0, 71); },
    save: () => ({ ...JSON.parse(exportState()), page: page(), sel: S.ui.ch }),
    snap, restore, get, changes, info, text, say, suggest, want, page,
    apply(list) { for (const [p, v] of list) if (p !== 'page' && p !== 'sel') set(p, v); for (const [p, v] of list) if (p === 'sel') set(p, v); for (const [p, v] of list) if (p === 'page') { ui.pop = ui.edit = null; set(p, v); } for (const k in C) delete C[k]; },
    on: f => { subs.add(f); return () => subs.delete(f); },
    busy: () => !!(ui.hold || ui.pop || ui.edit || document.querySelector('.enc.down,.enc.turn')),
    glow: t => { want_ = t || null; reglow(); },
    view: setView, size,
  };
}
