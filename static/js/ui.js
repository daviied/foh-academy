// Small helpers for all pages. All user text goes in as text nodes, never as HTML.
export const COL = ['#202326', '#f0483e', '#43d64f', '#f6e23c', '#5b74ff', '#ee5fe6', '#45dbe6', '#f4f5f3']; // scribble strip colors
export const COLN = ['', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'];

export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) e.style.setProperty(a, b);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids); return e;
}
export const add = (e, kids) => { for (const k of kids.flat(9)) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : String(k)); return e; };
export const put = (e, ...kids) => { e.replaceChildren(); return add(e, kids); };

const P = { back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', play: 'M8 5l11 7-11 7z', check: 'M5 12.5l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18', copy: 'M9 9h10v11H9zM5 15V4h10', down2: 'M12 4v11M7 11l5 5 5-5M5 20h14', up2: 'M12 16V5M7 9l5-5 5 5M5 20h14', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-4', light: 'M12 3a6 6 0 00-3.500 10.900V17h7v-3.100A6 6 0 0012 3zM9.500 20.500h5', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', go: 'M5 12h14M13 6l6 6-6 6' };
export function ico(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', P[n]); s.append(p); return s; }

export async function api(method, path, body) {
  let r; try { r = await fetch('/api/' + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Error('There is no connection to the server.'); }
  const d = await r.json().catch(() => ({ error: 'The server sent an answer that is not valid.' }));
  if (r.status === 401 && path !== 'login') { location.href = '/login'; throw new Error('Log in first.'); }
  if (!r.ok) { const e = new Error(d.error || 'The request failed.'); e.status = r.status; throw e; } return d;
}
export const get = p => api('GET', p), post = (p, b = {}) => api('POST', p, b), del = p => api('DELETE', p);

let box; export function toast(t, bad) { box ||= document.body.appendChild(h('div', { id: 'toast', role: 'status' })); box.textContent = t; box.className = 'show' + (bad ? ' bad' : ''); clearTimeout(box.t); box.t = setTimeout(() => { box.className = ''; }, bad ? 5200 : 2600); }
export const fail = e => { console.warn(e); toast(e.message, true); };
export const btn = (t, on, c = '', icon) => h('button', { type: 'button', class: 'btn ' + c, onclick: async e => { const b = e.currentTarget; if (b.dataset.busy) return; b.dataset.busy = 1; try { await on(e); } catch (x) { fail(x); } finally { delete b.dataset.busy; } } }, icon && ico(icon), t);
export const ibtn = (icon, label, on, c = '') => { const b = btn('', on, 'icon ' + c, icon); b.setAttribute('aria-label', label); b.title = label; return b; };

// modal(title, content, [[text, value, class]]) -> promise of value. If the value is a function, its result closes the dialog.
export function modal(title, body, acts = [['Close', null]]) {
  return new Promise(res => {
    const err = h('p', { class: 'err', role: 'alert', hidden: true }), d = h('dialog', { class: 'modal' }); let out = null;
    const run = async v => { if (typeof v !== 'function') { out = v; return d.close(); } err.hidden = true; try { out = await v(); if (out !== false) d.close(); } catch (e) { err.textContent = e.message; err.hidden = false; } };
    const prime = acts.find(a => /pri|bad/.test(a[2] || ''));
    const f = h('form', { onsubmit: e => { e.preventDefault(); if (prime) run(prime[1]); } }, h('h2', null, title), body, err, h('div', { class: 'acts' }, acts.map(a => h('button', { type: a === prime ? 'submit' : 'button', class: 'btn ' + (a[2] || ''), onclick: a === prime ? null : () => run(a[1]) }, a[0]))));
    d.append(f); d.addEventListener('close', () => { d.remove(); res(out); }); document.body.append(d); d.showModal();
  });
}
export const sure = (title, text, yes = 'Delete', c = 'bad') => modal(title, h('p', null, text), [['Cancel', false], [yes, true, c]]);
export const field = (label, input, note) => h('label', { class: 'field' }, h('span', null, label), input, note && h('small', null, note));
export const toggle = (label, on, change) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!on, onchange: e => change(e.target.checked, e.target) }), h('i'), h('span', null, label));

export const ago = t => { if (!t) return 'Never'; const s = Date.now() / 1000 - t; return s < 90 ? 'Just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : s < 7 * 86400 ? `${Math.round(s / 86400)} d ago` : new Date(t * 1000).toLocaleDateString(); };
export const strip = (color, top, sub, c = '') => h('span', { class: 'strip ' + c, style: { '--c': COL[color] || COL[6], '--t': color === 1 || color === 4 ? '#fff' : '#111' } }, h('b', null, top), sub && h('small', null, sub));
// one LED segment for each item
export const leds = (done, total, label) => h('span', { class: 'leds', role: 'img', 'aria-label': label || `${done} of ${total} complete` }, Array.from({ length: total }, (_, i) => h('i', { class: i < done ? 'on' : '' })));

// **bold**, `KEY`, "- " lists and blank lines
export function rich(t) {
  const line = s => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map(x => x.startsWith('**') && x.length > 4 ? h('strong', null, x.slice(2, -2)) : x.startsWith('`') && x.length > 2 ? h('kbd', null, x.slice(1, -1)) : x);
  return h('div', { class: 'rich' }, String(t || '').split(/\n\s*\n/).filter(x => x.trim()).map(b => { const l = b.trim().split('\n'); return l.every(x => /^\s*- /.test(x)) ? h('ul', null, l.map(x => h('li', null, line(x.replace(/^\s*- /, ''))))) : h('p', null, l.flatMap((x, i) => i ? [h('br'), ...line(x)] : line(x))); }));
}
export function review(detail) {
  return h('ol', { class: 'review' }, detail.map(s => h('li', { class: s.ok ? 'ok' : 'no' }, h('span', { class: 'mark' }, ico(s.ok ? 'check' : 'x')), h('div', null, h('b', null, s.title), !s.ok && h('div', { class: 'why' },
    s.items.filter(i => !i.ok).map(i => h('p', null, `${i.label}: `, h('span', { class: 'was' }, i.got || 'not set'), ' Correct: ', h('strong', null, i.want))), s.extra.length > 0 && h('p', null, 'You also changed: ', s.extra.join('; ')))))));
}
export const logout = async () => { await post('logout').catch(() => {}); location.href = '/login'; };
export async function account(me, forced) {
  const n = h('input', { value: me.name, maxlength: 60, autocomplete: 'name' }), c = h('input', { type: 'password', autocomplete: 'current-password' }), p = h('input', { type: 'password', autocomplete: 'new-password', minlength: 8 });
  const r = await modal(forced ? 'Set your own password' : 'Your account', h('div', { class: 'stack' }, forced && h('p', null, 'An administrator made your password. Set a new one to continue.'), !forced && field('Name', n), field('Current password', c, forced ? '' : 'Necessary only to change the password.'), field('New password', p, '8 characters or more.')),
    [...(forced ? [['Log out', () => logout()]] : [['Cancel', null]]), ['Save', async () => { if (forced && !p.value) throw new Error('Enter a new password.'); await post('me', { ...(forced ? {} : { name: n.value }), ...(p.value ? { password: p.value, current: c.value } : {}) }); return true; }, 'pri']]);
  if (r) location.reload(); else if (forced) account(me, true);
}
export function sw() { if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {}); }
