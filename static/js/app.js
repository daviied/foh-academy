// Learner pages
import { h, put, btn, ico, get, post, strip, leds, COL, account, logout, fail, sw, toast } from './ui.js';
import { play, simFrame } from './player.js';
const root = document.querySelector('#app'); let me, courses = [], stop = null;

const doneOf = c => c.lessons.filter(l => l.done).length;
const next = () => { for (const c of courses) for (const l of c.lessons) if (!l.done) return [c, l]; return null; };
const shell = (page, ...kids) => put(root, h('header', { class: 'top' }, h('a', { class: 'brand', href: '#/' }, h('img', { src: '/icons/icon.svg', alt: '', width: 34, height: 34 }), me.school),
  h('nav', null, h('a', { href: '#/', class: page === 'home' ? 'on' : '' }, 'Courses'), h('a', { href: '#/free', class: page === 'free' ? 'on' : '' }, 'Free practice'), me.role === 'admin' && h('a', { href: '/admin' }, 'Admin')),
  h('details', { class: 'menu' }, h('summary', null, me.name), h('div', null, h('button', { type: 'button', onclick: () => account(me) }, 'Your account'), h('button', { type: 'button', onclick: logout }, 'Log out')))), ...kids);

function home() {
  const n = next(), all = courses.flatMap(c => c.lessons), started = all.some(l => Object.keys(l.progress).length);
  if (!courses.length) return shell('home', h('main', { class: 'wrap' }, h('div', { class: 'empty' }, h('h1', null, 'No courses yet'), h('p', null, me.role === 'admin' ? 'Make the first course on the admin page.' : 'Your administrator has not published a course. You can use the console in free practice.'), me.role === 'admin' ? h('a', { class: 'btn pri', href: '/admin#/courses' }, 'Make a course') : h('a', { class: 'btn pri', href: '#/free' }, 'Open free practice'))));
  shell('home', h('main', null, h('section', { class: 'hero' }, h('div', { class: 'wrap' }, h('div', { class: 'say' },
    n ? [h('p', { class: 'kind' }, started ? 'Continue' : 'Start here'), h('h1', null, n[1].title), h('p', null, n[1].summary || n[0].title), h('div', { class: 'acts' }, n[1].practice ? btn('Practice', () => open(n[1].id, 'practice'), 'pri', 'play') : null, n[1].test ? btn('Take the test', () => open(n[1].id, 'test'), n[1].practice ? 'ghost' : 'pri') : null)]
      : [h('p', { class: 'kind' }, 'All complete'), h('h1', null, 'You completed every lesson'), h('p', null, 'Keep your skills current in free practice.'), h('div', { class: 'acts' }, h('a', { class: 'btn pri', href: '#/free' }, 'Open free practice'))]),
  h('div', { class: 'rack', 'aria-label': 'Your progress in each course' }, courses.slice(0, 8).map((c, i) => { const d = doneOf(c), t = c.lessons.length || 1; return h('a', { href: '#/course/' + c.id, class: 'chan', 'aria-label': `${c.title}: ${d} of ${c.lessons.length} lessons complete` }, strip(c.color, c.title, 'C ' + String(i + 1).padStart(2, '0')), h('span', { class: 'slot' }, h('i', { style: { '--f': d / t } })), h('small', null, `${d}/${c.lessons.length}`)); })))),
  h('section', { class: 'wrap' }, h('h2', null, 'Courses'), h('div', { class: 'courses' }, courses.map(c => { const d = doneOf(c); return h('a', { class: 'course', href: '#/course/' + c.id, style: { '--c': COL[c.color] } }, h('h3', null, c.title), h('p', null, c.summary), c.lessons.length > 0 && leds(d, c.lessons.length), h('small', null, !c.lessons.length ? 'Lessons come soon' : d === c.lessons.length ? 'Complete' : `${d} of ${c.lessons.length} lessons · ${c.lessons.reduce((a, l) => a + l.minutes, 0)} min`)); })))));
}
function course(id) {
  const c = courses.find(x => x.id === id); if (!c) { location.hash = '#/'; return; } const d = doneOf(c);
  shell('home', h('main', { class: 'wrap' }, h('div', { class: 'chead', style: { '--c': COL[c.color] } }, h('a', { class: 'crumb', href: '#/' }, ico('back'), 'Courses'), h('h1', null, c.title), h('p', null, c.summary), c.lessons.length > 0 && h('div', { class: 'cprog' }, leds(d, c.lessons.length), h('span', null, `${d} of ${c.lessons.length} complete`))),
    h('ol', { class: 'lessons' }, c.lessons.map((l, i) => { const p = l.progress.practice, t = l.progress.test; return h('li', { class: l.done ? 'done' : '' }, h('span', { class: 'num' }, l.done ? ico('check') : i + 1), h('div', { class: 'ltext' }, h('h3', null, l.title), h('p', null, l.summary), h('small', null, `${l.steps} steps · ${l.minutes} min`, p && ' · Practiced', t && ` · Best test score ${t.best}%`)),
      h('div', { class: 'acts' }, l.practice ? btn('Practice', () => open(l.id, 'practice'), l.done || p ? '' : 'pri', 'play') : null, l.test ? btn('Test', () => open(l.id, 'test'), !l.done && (p || !l.practice) ? 'pri' : '') : null)); }))));
}
const open = (id, mode) => { const h0 = `#/${mode}/${id}`; if (location.hash === h0) route(); else location.hash = h0; };
async function lesson(id, mode) {
  put(root, h('div', { class: 'loading' }, 'The lesson loads…')); const L = mode === 'test' ? await post(`lessons/${id}/test`) : await get('lessons/' + id);
  const c = courses.find(x => x.lessons.some(l => l.id === id)), k = c ? c.lessons.findIndex(l => l.id === id) : -1, nx = c && c.lessons[k + 1];
  stop = await play(root, L, { mode, exit: () => { location.hash = c ? '#/course/' + c.id : '#/'; }, test: () => open(id, 'test'), next: nx && { title: nx.title, go: () => open(nx.id, nx.practice ? 'practice' : 'test') } });
}
function free() { shell('free', h('main', { class: 'free' }, simFrame('u=' + me.id))); }

async function route() {
  stop?.(); stop = null; const [, p, id] = location.hash.split('/'); document.title = me.school; scrollTo(0, 0);
  try {
    if (p === 'free') return free(); if ((p === 'practice' || p === 'test') && +id) return await lesson(+id, p);
    courses = await get('courses'); if (p === 'course') course(+id); else home();
  } catch (e) { fail(e); if (p) location.hash = '#/'; else put(root, h('div', { class: 'loading' }, e.message)); }
}
try { me = await get('me'); if (me.must_change) account(me, true); else { courses = await get('courses'); addEventListener('hashchange', route); await route(); } } catch (e) { toast(e.message, true); put(root, h('div', { class: 'loading' }, e.message)); }
addEventListener('click', e => document.querySelectorAll('details.menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; })); sw();
