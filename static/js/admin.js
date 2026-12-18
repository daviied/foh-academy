// Administration pages
import { h, put, btn, ibtn, get, post, del, strip, COL, COLN, account, logout, fail, sw, toast, modal, sure, field, toggle, ago, review } from './ui.js';
import { editor } from './editor.js';
const root = document.querySelector('#app'); let me, pub, stop = null;
const NAV = [['', 'Overview'], ['courses', 'Courses'], ['people', 'People'], ['results', 'Results'], ['settings', 'Settings']];
const shell = (page, title, acts, ...kids) => put(root, h('div', { class: 'admin' }, h('aside', null, h('a', { class: 'brand', href: '#/' }, h('img', { src: '/icons/icon.svg', alt: '', width: 32, height: 32 }), h('span', null, pub.school, h('small', null, 'Admin'))),
  h('nav', null, NAV.map(([k, t]) => h('a', { href: '#/' + k, class: k === page ? 'on' : '' }, t))), h('div', { class: 'me' }, h('a', { href: '/' }, 'Learner site'), h('button', { type: 'button', onclick: () => account(me) }, me.name), h('button', { type: 'button', onclick: logout }, 'Log out'))),
h('main', null, h('header', { class: 'ahead' }, h('h1', null, title), h('div', { class: 'acts' }, acts)), ...kids)));
const table = (heads, rows, none) => rows.length ? h('div', { class: 'tbl' }, h('table', null, h('thead', null, h('tr', null, heads.map(t => h('th', { scope: 'col' }, t)))), h('tbody', null, rows))) : h('p', { class: 'none' }, none);
const row = (cells, on) => h('tr', on ? { class: 'click', tabindex: '0', onclick: e => { if (!e.target.closest('button,a,label')) on(); }, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) on(); } } : null, cells.map(c => h('td', null, c)));
const badge = (t, c) => h('span', { class: 'badge ' + c }, t);
const outcome = r => r.mode === 'practice' ? badge('Practiced', '') : badge(`${r.score}% ${r.passed ? 'passed' : 'not passed'}`, r.passed ? 'ok' : 'no');
const mins = r => { const s = Math.max(0, r.finished - r.started); return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`; };

async function overview() {
  const o = await get('admin/overview');
  shell('', 'Overview', null, h('dl', { class: 'stats' }, [['Learners', o.learners, ''], ['Active in 7 days', o.active, ''], ['Tests in 7 days', o.tests, o.tests ? `${Math.round(100 * o.passed / o.tests)}% passed` : 'No tests yet'], ['Published lessons', o.lessons, o.drafts ? `${o.drafts} draft${o.drafts > 1 ? 's' : ''}` : '']].map(([t, n, s]) => h('div', null, h('dt', null, t), h('dd', null, String(n)), h('small', null, s)))),
    h('div', { class: 'two' }, h('section', null, h('h2', null, 'Recent activity'), table(['Learner', 'Lesson', 'Result', 'When'], o.recent.map(r => row([r.name, r.lesson, outcome(r), ago(r.finished)], () => result(r.id))), 'Results show here after a learner completes a lesson.')),
      h('section', null, h('h2', null, 'Steps that learners miss'), o.hard.length ? h('ul', { class: 'hard' }, o.hard.map(m => h('li', null, h('div', null, h('b', null, m.step), h('small', null, m.lesson)), h('span', { class: 'bar' }, h('i', { style: { '--f': m.bad / m.n } })), h('span', null, `${m.bad} of ${m.n}`)))) : h('p', { class: 'none' }, 'No test step was missed yet.'))));
}

// ---- courses
async function courseForm(c) {
  const t = h('input', { value: c?.title || '', maxlength: 120 }), s = h('textarea', { rows: 3, maxlength: 600 }, c?.summary || ''); let col = c?.color || 6;
  const sw_ = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Strip color' }, [1, 2, 3, 4, 5, 6, 7].map(k => h('label', { title: COLN[k], style: { '--c': COL[k] } }, h('input', { type: 'radio', name: 'col', checked: k === col, 'aria-label': COLN[k], onchange: () => { col = k; } }), h('i'))));
  return modal(c ? 'Course details' : 'New course', h('div', { class: 'stack' }, field('Title', t), field('Summary', s), h('div', { class: 'field' }, h('span', null, 'Strip color'), sw_)), [['Cancel', null], [c ? 'Save' : 'Make course', async () => { const r = await post('admin/courses' + (c ? '/' + c.id : ''), { title: t.value, summary: s.value, color: col }); return r; }, 'pri']]);
}
async function courses() {
  const cs = await get('admin/courses'), again = () => courses().catch(fail);
  const move = async (kind, list, i, d) => { const ids = list.map(x => x.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; await post(`admin/${kind}/order`, { ids }); again(); };
  const arrows = (kind, list, i) => list.length > 1 && [['up', 'Move up', -1, i > 0], ['down', 'Move down', 1, i < list.length - 1]].map(([c, t, d, ok]) => { const b = ibtn(c, t, () => move(kind, list, i, d)); b.disabled = !ok; return b; });
  const publish = (path, x) => toggle('Published', x.published, async (v, box) => { try { await post(path, { published: v ? 1 : 0 }); toast(v ? 'Published' : 'Hidden from learners'); } catch (e) { box.checked = !v; fail(e); } });
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; try { let d; try { d = JSON.parse(await f.text()); } catch { throw new Error('This is not a course file.'); } await post('admin/courses/import', d); toast('Course imported as a draft'); again(); } catch (x) { fail(x); } } });
  shell('courses', 'Courses', [file, btn('Import', () => file.click(), '', 'up2'), btn('New course', async () => { if (await courseForm()) again(); }, 'pri', 'plus')],
    cs.length ? cs.map((c, i) => h('section', { class: 'acourse' }, h('header', null, strip(c.color, c.title, `C ${String(i + 1).padStart(2, '0')}`, 'big'), h('p', null, c.summary || 'No summary'), h('div', { class: 'acts' }, publish('admin/courses/' + c.id, c), arrows('courses', cs, i), ibtn('edit', 'Edit course details', async () => { if (await courseForm(c)) again(); }),
      ibtn('down2', 'Export course', async () => { const d = await get(`admin/courses/${c.id}/export`), a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })), download: c.title.replace(/[^\w-]+/g, '-').toLowerCase() + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }),
      ibtn('trash', 'Delete course', async () => { if (await sure(`Delete “${c.title}”?`, 'This deletes the course, its lessons and all results for them. You cannot undo this.')) { await del('admin/courses/' + c.id); again(); } }))),
    c.lessons.length > 0 && h('ol', null, c.lessons.map((l, k) => h('li', null, h('a', { href: '#/lesson/' + l.id }, h('b', null, l.title), h('small', null, `${l.steps} steps · ${[l.practice && 'practice', l.test && 'test'].filter(Boolean).join(' and ')}`)), h('div', { class: 'acts' }, publish('admin/lessons/' + l.id, l), arrows('lessons', c.lessons, k), ibtn('copy', 'Copy lesson', async () => { await post(`admin/lessons/${l.id}/copy`); again(); }),
      ibtn('trash', 'Delete lesson', async () => { if (await sure(`Delete “${l.title}”?`, 'This deletes the lesson and all results for it. You cannot undo this.')) { await del('admin/lessons/' + l.id); again(); } }))))),
    btn('New lesson', async () => { const r = await post(`admin/courses/${c.id}/lessons`, { title: 'New lesson' }); location.hash = '#/lesson/' + r.id; }, '', 'plus')))
      : h('div', { class: 'empty' }, h('h2', null, 'Make your first course'), h('p', null, 'A course holds lessons. You make a lesson when you do the task on the console, and the software records it.')));
}

// ---- people
async function people() {
  const us = await get('admin/users'), again = () => people().catch(fail); const list = h('div');
  const draw = s => { const f = us.filter(u => (u.name + ' ' + u.username).toLowerCase().includes(s.toLowerCase())); put(list, table(['Name', 'Username', 'Role', 'Progress', 'Last login', ''], f.map(u => row([h('b', null, u.name), u.username, u.active ? badge(u.role === 'admin' ? 'Admin' : 'Learner', u.role === 'admin' ? 'key' : '') : badge('Blocked', 'no'), `${u.done} of ${u.total}`, ago(u.seen), btn('Manage', () => person(u, again))], () => person(u, again))), 'No person has this name.')); };
  shell('people', 'People', btn('Add a person', async () => { const n = h('input', { maxlength: 60 }), u = h('input', { maxlength: 40, autocapitalize: 'none' }), p = h('input', { value: temp() }), r = h('select', null, h('option', { value: 'learner' }, 'Learner'), h('option', { value: 'admin' }, 'Admin'));
    if (await modal('Add a person', h('div', { class: 'stack' }, field('Name', n), field('Username', u), field('Temporary password', p, 'Give this to the person. They must change it at the first login.'), field('Role', r)), [['Cancel', null], ['Add', () => post('admin/users', { name: n.value, username: u.value, password: p.value, role: r.value }), 'pri']])) again(); }, 'pri', 'plus'),
  us.length > 8 && h('input', { class: 'search', type: 'search', placeholder: 'Find a person', 'aria-label': 'Find a person', oninput: e => draw(e.target.value) }), list); draw('');
}
const temp = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
async function person(u, again) {
  const rs = await get('admin/users/' + u.id), self = u.id === me.id; let close = null;
  const act = f => async () => { await f(); close = true; return true; };
  await modal(u.name, h('div', { class: 'stack' }, h('p', { class: 'dim' }, `${u.username} · joined ${new Date(u.created * 1000).toLocaleDateString()} · ${u.done} of ${u.total} lessons complete`), table(['Lesson', 'Result', 'When'], rs.slice(0, 50).map(r => row([r.lesson, outcome(r), ago(r.finished)], () => result(r.id))), 'No results yet.')),
    [...(self ? [] : [['Delete', act(async () => { if (!await sure(`Delete ${u.name}?`, 'This deletes the account and all its results. You cannot undo this.')) return; await del('admin/users/' + u.id); })], [u.active ? 'Block' : 'Unblock', act(() => post('admin/users/' + u.id, { active: u.active ? 0 : 1 }))], [u.role === 'admin' ? 'Remove admin' : 'Make admin', act(async () => { if (u.role !== 'admin' && !await sure(`Make ${u.name} an admin?`, 'An admin can change courses, accounts and settings.', 'Make admin', 'pri')) return; await post('admin/users/' + u.id, { role: u.role === 'admin' ? 'learner' : 'admin' }); })],
      ['Reset password', async () => { const p = temp(); await post('admin/users/' + u.id, { password: p }); await modal('Temporary password', h('div', null, h('p', null, `Give this password to ${u.name}. They must change it at the next login.`), h('p', { class: 'secret' }, p))); return false; }]]), ['Close', null]]);
  if (close) again();
}

// ---- results
async function results() {
  const rs = await get('admin/results'); let mode = '', s = ''; const list = h('div');
  const draw = () => put(list, table(['Learner', 'Course', 'Lesson', 'Result', 'Time used', 'When'], rs.filter(r => (!mode || r.mode === mode) && (r.name + r.username + r.lesson + r.course).toLowerCase().includes(s)).map(r => row([h('b', null, r.name), r.course, r.lesson, outcome(r), mins(r), ago(r.finished)], () => result(r.id))), 'No results.'));
  const csv = () => { const q = x => { let t = String(x ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }, a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [['Name', 'Username', 'Course', 'Lesson', 'Mode', 'Score', 'Passed', 'Finished'], ...rs.map(r => [r.name, r.username, r.course, r.lesson, r.mode, r.score, r.passed ? 'yes' : 'no', new Date(r.finished * 1000).toISOString()])].map(l => l.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'results.csv' }); a.click(); };
  shell('results', 'Results', rs.length > 0 && btn('Export CSV', csv, '', 'down2'), h('div', { class: 'filters' }, h('input', { class: 'search', type: 'search', placeholder: 'Find a person or lesson', 'aria-label': 'Find a person or lesson', oninput: e => { s = e.target.value.toLowerCase(); draw(); } }), h('select', { 'aria-label': 'Type of result', onchange: e => { mode = e.target.value; draw(); } }, h('option', { value: '' }, 'Tests and practice'), h('option', { value: 'test' }, 'Tests'), h('option', { value: 'practice' }, 'Practice'))), list); draw();
}
async function result(id) {
  const r = await get('admin/results/' + id);
  await modal(`${r.name}: ${r.lesson}`, h('div', { class: 'stack' }, h('p', null, outcome(r), ` ${new Date(r.finished * 1000).toLocaleString()} · ${mins(r)}`, r.mode === 'practice' && ` · help used in ${r.hints} steps`), r.detail.length > 0 && review(r.detail)));
}

function settings() {
  const n = h('input', { value: pub.school, maxlength: 40 });
  shell('settings', 'Settings', null, h('section', { class: 'card set' }, h('div', { class: 'stack' }, field('Site name', n, 'Learners see this name at the top of each page.'), h('div', null, btn('Save name', async () => { await post('admin/settings', { school: n.value }); pub = await get('public'); settings(); toast('Saved'); }, 'pri')))),
    h('section', { class: 'card set' }, toggle('Open sign-up', pub.signup, async (v, b) => { try { await post('admin/settings', { signup: v }); pub.signup = v; toast(v ? 'Sign-up is open' : 'Sign-up is closed'); } catch (e) { b.checked = !v; fail(e); } }), h('p', { class: 'dim' }, 'When this is on, each person who finds the site can make a learner account. When it is off, only an admin can add people.')));
}

async function route() {
  const old = stop; stop = null; old?.(); const [, p, id] = location.hash.split('/'); document.title = `${pub.school} admin`; scrollTo(0, 0);
  try { if (p === 'lesson' && +id) { stop = await editor(root, +id); return; } await ({ courses, people, results, settings }[p] || overview)(); } catch (e) { fail(e); if (p === 'lesson') location.hash = '#/courses'; }
}
// the editor can refuse to close when there are unsaved changes
let here = location.hash, skip = false;
addEventListener('hashchange', async () => { if (skip) { skip = false; return; } const to = location.hash; if (stop?.ask && !await stop.ask()) { skip = true; location.hash = here; return; } here = to; route(); });
try { me = await get('me'); pub = await get('public'); if (me.must_change) account(me, true); else await route(); } catch (e) { fail(e); } sw();
