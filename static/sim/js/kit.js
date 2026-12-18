// Encoder helpers, cursors, popups.
import { clamp, step } from './data.js';
import { S, st, save, syncLink } from './state.js';

export const C = {};                       // list cursors (not stored)
export const cu = (k, d = 0) => (C[k] ??= d);
export const ui = { pop: null, edit: null, mg: false, util: false, layer: {}, lock: false, off: false, toast: null, go: null };
export const id = () => S.ui.ch;
export const cs = () => st(S.ui.ch);

// continuous parameter
export const kn = (l, t, o, k, x = {}) => ({ ic: 'knob', l, v: t.fmt(o[k]), u: t.u, f: t.f(o[k]), arc: t.arc, turn: d => { o[k] = step(t, o[k], d); }, fine: t.n > 120, reset: t.arc === 'mid' ? () => { o[k] = t.v(.5); } : null, ...x });
// on/off push
export const tg = (o, k) => () => { o[k] = o[k] ? 0 : 1; };
// list cursor
export const li = (l, key, n, b, push, x = {}) => ({ ic: 'ud', l, turn: d => { C[key] = clamp(cu(key) + d, 0, n - 1); }, push, b, ...x });
export const em = null;

export const confirm = (lines, ok, force) => { if (!force && !S.sys.cf.pop[0]) return ok(); ui.pop = { t: 'WARNING', lines, ok }; };
export const ask = (lines, ok, t = 'WARNING') => { ui.pop = { t, lines, ok }; };
export const notice = (lines, t = 'INFORMATION') => { ui.pop = { t, lines, ok: null }; };
export const editName = (title, text, ok, max = 12) => { ui.edit = { title, s: text || '', p: (text || '').length, ch: 0, set: 0, ok, max }; };

export const changed = () => { if (S.ui.ch < 70) syncLink(S.ui.ch); save(); };
