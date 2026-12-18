// Check rules. server.py has the same rules for tests.
const IGNORE = ['sys.rta', 'sys.usb', 'sys.cf.view', 'sys.bank', 'lib.clip'];
const num = x => typeof x === 'number';
const tol = x => 1e-6 * Math.max(1, Math.abs(x));
export function same(a, b) { if (num(a) && num(b)) return Math.abs(a - b) <= Math.max(tol(a), tol(b)); if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i])); return a === b; }
const norm = s => String(s ?? '').trim().split(/\s+/).join(' ').toLowerCase();
export function checkOk(c, v) {
  if (c.op === 'any') return true;
  if (c.op === 'range') return num(v) && (c.lo == null || v >= c.lo - tol(c.lo)) && (c.hi == null || v <= c.hi + tol(c.hi));
  if (c.op === 'text') return typeof v === 'string' && norm(v) === norm(c.v);
  return same(v, c.v);
}
// changes that are not part of the recorded step
export function extras(step, changes) {
  if (!step.strict) return []; const known = new Set([...step.checks.map(c => c.p), ...step.after.map(a => a[0])]), wild = [...known].filter(k => k.endsWith('.*')).map(k => k.slice(0, -1));
  return changes.filter(c => !c.nav && !known.has(c.p) && !IGNORE.concat(wild).some(w => c.p.startsWith(w)));
}
