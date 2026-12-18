// Lesson builder: do the task on the console, and each step is recorded with its checks and guide lights.
import { h, put, btn, ibtn, ico, get, post, toast, field, toggle, modal, sure, fail } from './ui.js';
import { simFrame, play } from './player.js';

export async function editor(root, id) {
  const L = await get('admin/lessons/' + id); let sel = L.steps.length ? 0 : -1, tab = L.steps.length ? 'step' : 'lesson', dirty = false, rec = null, setup = false, view = 'before', SIM, off, timer, preview = null;
  const frame = simFrame(), list = h('ol', { class: 'steps' }), side = h('section', { class: 'props' }), bar = h('div', { class: 'recbar' }), state = h('span', { class: 'dim saved' });
  const title = h('input', { class: 'etitle', value: L.title, maxlength: 120, 'aria-label': 'Lesson title', oninput: e => { L.title = e.target.value; touch(); } });
  const touch = () => { dirty = true; state.textContent = 'Not saved'; };
  const pubT = h('input', { type: 'checkbox', checked: !!L.published, onchange: async () => { const v = pubT.checked; try { await save({ published: v ? 1 : 0 }); L.published = v ? 1 : 0; toast(v ? 'Published' : 'Hidden from learners'); } catch (e) { pubT.checked = !v; fail(e); } } });
  const page = h('div', { class: 'editor' }, h('header', { class: 'pbar' }, ibtn('back', 'Back to courses', () => { location.hash = '#/courses'; }), title, state, btn('Preview', () => show(), '', 'play'), btn('Save', () => save(), 'pri'), h('label', { class: 'switch' }, pubT, h('i'), h('span', null, 'Published'))),
    h('aside', { class: 'steplist' }, list, h('div', { class: 'addsteps' }, btn('Record steps', () => record(), 'rec', null), btn('Information', () => insert({ kind: 'info', title: '', text: '', hint: '', ask: '' })), btn('Question', () => insert({ kind: 'quiz', title: '', text: '', hint: '', ask: '', choices: ['', ''], answer: 0 })))),
    h('div', { class: 'estage' }, bar, frame), side);
  put(root, page);
  const guard = e => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', guard);

  async function save(extra = {}) {
    if (rec) commit(false); const r = await post('admin/lessons/' + id, { title: L.title, summary: L.summary, minutes: L.minutes, practice: L.practice, test: L.test, pass: L.pass, start: L.start, steps: L.steps, base: L.updated, published: L.published, ...extra });
    L.updated = r.updated; dirty = false; state.textContent = 'Saved'; if (!('published' in extra)) toast('Lesson saved');
  }
  // ---- console state for a step
  const goTo = n => { SIM.load(L.start); for (let k = 0; k < n; k++) SIM.apply(L.steps[k].after || []); };
  const showState = () => { if (rec || setup || !SIM) return; goTo(sel < 0 ? L.steps.length : sel + (view === 'after' ? 1 : 0)); };
  const pick = n => { if (rec || setup || !SIM) return; sel = n; tab = n < 0 ? 'lesson' : 'step'; showState(); draw(); };
  const insert = s => { if (rec || setup || !SIM) return; const n = sel < 0 ? L.steps.length : sel + 1; L.steps.splice(n, 0, s); touch(); pick(n); side.querySelector('input,textarea')?.focus(); };

  // ---- recorder
  function record(over = -1) { if (rec || setup || !SIM) return; const n = over >= 0 ? over : sel < 0 ? L.steps.length : sel + 1; goTo(n); begin(n, over >= 0); tab = 'step'; draw(); }
  function begin(n, over) { rec = { n, over, base: SIM.snap(), route: [] }; live(); }
  const words = r => r.map(e => { const t = e.n > 1 ? ` ${e.n} times` : '', a = e.c.split(':'); return a[0] === 'enc' ? (a[2] === 'turn' ? `Turn encoder ${+a[1] + 1}${e.l ? ` (${e.l})` : ''}.` : `Press encoder ${+a[1] + 1}${e.l ? ` (${e.l})` : ''}${t}.`) : a[2] === 'fader' ? `Move the ${e.l}.` : `Press \`${e.l}\`${t}.`; });
  function capture() {
    const ch = SIM.changes(rec.base), real = ch.filter(c => !c.nav), nav = ch.filter(c => c.nav), checks = [];
    const mix = real.filter(c => c.p.startsWith('mix.')), big = mix.length > 40, at = new Map(real.map(c => [c.p, c.v]));
    for (const c of real) {
      if (big && c.p.startsWith('mix.')) continue; const k = SIM.suggest(c.p, c.v), m = /^mix\.st\.(\d+)\.(.+)$/.exec(c.p);
      if (m && m[1] & 1 && SIM.get(`mix.st.${m[1] - 1}.link`) && at.has(`mix.st.${m[1] - 1}.${m[2]}`)) k.op = 'any'; // second half of a stereo pair follows the first
      checks.push(k);
    }
    if (big) checks.push({ p: 'mix.*', op: 'any', v: null, label: `${mix.length} more mix settings`, want: 'not checked' });
    const main = nav.some(c => c.p[0] !== 's' || c.p === 'sel'); // page or channel
    for (const c of nav) { const k = SIM.suggest(c.p, c.v); if (real.length || (main && c.p.startsWith('sys.'))) k.op = 'any'; checks.push(k); }
    return { checks, after: ch.map(c => c.set), route: rec.route.map(({ c, l, n }) => ({ c, l: String(l).slice(0, 80), n })) };
  }
  const auto = r => { const on = r.checks.filter(x => x.op !== 'any'), saved = on.some(x => x.p.startsWith('lib.scenes.')), c = on.filter(x => !(saved && x.p === 'lib.cur')).map(x => SIM.say(x.p, x.v).replace('Load or save', 'Load')); return { title: (c[0] || 'New step').slice(0, 120), text: c.slice(0, 5).map(x => x + '.').join('\n') + (c.length > 5 ? `\nThere are ${c.length - 5} more settings.` : ''), hint: words(r.route).join(' ').slice(0, 1900) }; };
  function commit(more) {
    const r = capture(); if (!r.checks.some(c => c.op !== 'any')) { if (more) throw new Error('Change something on the console first.'); rec = null; showState(); draw(); return; }
    const a = auto(r), old = rec.over && L.steps[rec.n], keep = old && old.kind === 'do' && !old.auto;
    const s = { kind: 'do', strict: old ? old.strict ?? true : true, ask: old?.ask || '', ...(keep ? { title: old.title, text: old.text, hint: old.hint, auto: false } : { ...a, auto: true }), ...r };
    L.steps.splice(rec.n, rec.over ? 1 : 0, s); touch(); sel = rec.n; const n = rec.n + 1; rec = null; if (more) begin(n, false); else showState(); draw();
  }
  let lastLive = '';
  function live() { // recorder bar
    if (!SIM) return; if (setup) return;
    if (!rec) { const n = sel, k = [n, view, L.steps.length].join(); if (k === lastLive) return; lastLive = k; put(bar, n < 0 ? h('span', { class: 'dim' }, L.steps.length ? 'The console shows the end of the lesson.' : 'Press Record steps, then do the task on the console.') : [h('span', { class: 'dim' }, `Step ${n + 1}. Console state:`), h('div', { class: 'seg' }, ['before', 'after'].map(v => h('button', { type: 'button', class: v === view ? 'on' : '', 'aria-pressed': String(v === view), onclick: () => { view = v; lastLive = ''; showState(); live(); } }, v === 'before' ? 'Before' : 'After')))]); return; }
    const c = capture().checks.filter(x => x.op !== 'any').map(x => SIM.say(x.p, x.v)), k = 'r' + rec.n + c.join('|'); if (k === lastLive) return; lastLive = k;
    put(bar, h('span', { class: 'onair' }, `Recording step ${rec.n + 1}`), h('span', { class: 'live' }, c.length ? c.slice(0, 3).join(' · ') + (c.length > 3 ? ` · ${c.length - 3} more` : '') : 'Do one task on the console.'), h('div', { class: 'acts' }, !rec.over && btn('Next step', () => commit(true), 'pri'), btn('Finish', () => commit(false), rec.over ? 'pri' : ''), btn('Discard', () => { rec = null; lastLive = ''; showState(); draw(); })));
  }
  function startSetup() { if (rec || !SIM) return; SIM.load(L.start); setup = true; lastLive = ''; put(bar, h('span', { class: 'onair' }, 'Start state'), h('span', { class: 'live' }, 'Set the console as you want it at the start of the lesson.'), h('div', { class: 'acts' }, btn('Use this state', () => { L.start = SIM.save(); setup = false; touch(); showState(); draw(); toast('Start state set'); }, 'pri'), btn('Cancel', () => { setup = false; showState(); draw(); }))); draw(true); }

  // ---- panels
  const bind = (o, k, e, f) => { e.value = o[k] ?? ''; e.addEventListener('input', () => { o[k] = f ? f(e.value) : e.value; if (k !== 'ask' && o.kind === 'do') o.auto = false; touch(); if (k === 'title') drawList(); }); return e; };
  function drawList() {
    put(list, h('li', { class: sel < 0 ? 'on' : '' }, h('button', { type: 'button', onclick: () => pick(-1) }, h('span', { class: 'num' }, '•'), h('span', null, 'Lesson settings'))),
      L.steps.map((s, i) => h('li', { class: (i === sel && !rec ? 'on ' : '') + (rec && rec.over && rec.n === i ? 'recd' : ''), draggable: true, ondragstart: e => { e.dataTransfer.setData('text/plain', String(i)); }, ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); const f = +e.dataTransfer.getData('text/plain'); if (f !== i && f >= 0) move(f, i); } },
        h('button', { type: 'button', onclick: () => pick(i) }, h('span', { class: 'num' }, i + 1), h('span', null, s.title || 'No title', h('small', null, s.kind === 'do' ? `${s.checks.filter(c => c.op !== 'any').length} check${s.checks.filter(c => c.op !== 'any').length === 1 ? '' : 's'}` : s.kind === 'info' ? 'Information' : 'Question'))))),
      rec && !rec.over && h('li', { class: 'recd' }, h('button', { type: 'button' }, h('span', { class: 'num' }, rec.n + 1), h('span', null, 'Recording…'))));
  }
  function move(a, b) { if (rec || setup || b < 0 || b >= L.steps.length) return; const [s] = L.steps.splice(a, 1); L.steps.splice(b, 0, s); touch(); pick(b); }
  function draw(busy) { lastLive = setup ? lastLive : ''; drawList(); live(); page.classList.toggle('recording', !!rec || setup); if (rec || busy === true || setup) { put(side, h('div', { class: 'tips' }, h('h2', null, setup ? 'Start state' : 'How to record'), h('ul', null, (setup ? ['Change the console. Nothing is recorded as a step.', 'Press “Use this state” when it is ready.'] : ['Do one task, then press “Next step”.', 'The software writes the instructions, the checks and the guide lights for you.', 'You can change all text after you finish.', 'To select a channel, use the SELECT keys in the fader section.']).map(t => h('li', null, t))))); return; } if (sel < 0 || tab === 'lesson') lessonPanel(); else stepPanel(L.steps[sel]); }
  function lessonPanel() {
    const n = (k, lo, hi) => bind(L, k, h('input', { type: 'number', min: lo, max: hi }), v => Math.min(hi, Math.max(lo, Math.round(+v) || lo)));
    const st = typeof L.start === 'string' ? L.start : 'own', start = h('select', { onchange: e => { const v = e.target.value; if (v === 'own') { startSetup(); return; } L.start = v; touch(); showState(); } }, [['demo', 'Demo band (channels 1-16 set)'], ['factory', 'Empty console'], ['own', st === 'own' ? 'My own state' : 'My own state…']].map(([v, t]) => h('option', { value: v }, t))); start.value = st;
    put(side, h('h2', null, 'Lesson settings'), h('div', { class: 'stack' }, field('Summary', bind(L, 'summary', h('textarea', { rows: 3, maxlength: 400 }))), field('Console at the start', start), st === 'own' && btn('Change the start state', startSetup, '', 'edit'),
      toggle('Practice mode', L.practice, v => { L.practice = v ? 1 : 0; touch(); }), toggle('Test mode', L.test, v => { L.test = v ? 1 : 0; touch(); }), h('div', { class: 'pair' }, field('Pass mark (%)', n('pass', 1, 100)), field('Time (minutes)', n('minutes', 1, 240)))));
  }
  function stepPanel(s) {
    const body = h('div', { class: 'stack' }, field('Title', bind(s, 'title', h('input', { maxlength: 120 }))), field(s.kind === 'quiz' ? 'Question' : 'Instructions', bind(s, 'text', h('textarea', { rows: s.kind === 'info' ? 10 : 5, maxlength: 4000 })), 'Use **bold**, `KEY` for a console key, and “- ” for a list.'));
    if (s.kind === 'quiz') body.append(choices(s)); if (s.kind === 'do') body.append(checks(s));
    if (s.kind === 'do') body.append(field('Hint', bind(s, 'hint', h('textarea', { rows: 3, maxlength: 2000 })), 'Practice shows this when the learner asks for it.'), field('Task text for the test', bind(s, 'ask', h('textarea', { rows: 2, maxlength: 4000 })), 'Optional. Write the goal, not the steps. If this is empty, the test shows the instructions.'));
    put(side, h('header', null, h('h2', null, `Step ${sel + 1}`), h('div', { class: 'acts' }, sel > 0 && ibtn('up', 'Move step up', () => move(sel, sel - 1)), sel < L.steps.length - 1 && ibtn('down', 'Move step down', () => move(sel, sel + 1)), ibtn('trash', 'Delete step', async () => { if (!await sure('Delete this step?', 'Later steps can depend on its console changes.')) return; L.steps.splice(sel, 1); touch(); pick(Math.min(sel, L.steps.length - 1)); }))), body);
  }
  function choices(s) {
    const box = h('fieldset', { class: 'ans' }), dr = () => put(box, h('legend', null, 'Answers. Mark the correct one.'), s.choices.map((c, i) => h('div', null, h('input', { type: 'radio', name: 'ans', checked: i === s.answer, 'aria-label': `Answer ${i + 1} is correct`, onchange: () => { s.answer = i; touch(); } }), h('input', { value: c, maxlength: 300, 'aria-label': `Answer ${i + 1}`, oninput: e => { s.choices[i] = e.target.value; touch(); } }), s.choices.length > 2 && ibtn('x', 'Remove answer', () => { s.choices.splice(i, 1); if (s.answer >= i && s.answer > 0) s.answer--; touch(); dr(); }))), s.choices.length < 8 && btn('Add answer', () => { s.choices.push(''); touch(); dr(); }, '', 'plus')); dr(); return box;
  }
  function checks(s) {
    const box = h('fieldset', { class: 'chk' }); const upd = c => { c.want = SIM.want(c); touch(); };
    const line = c => {
      const on = c.op !== 'any', wild = c.p.endsWith('.*'), t = wild ? {} : SIM.info(c.p).t, ranged = typeof c.v === 'number' && t.f && t.n >= 12, word = typeof c.v === 'string' && c.p !== 'page';
      const numIn = k => h('input', { type: 'number', step: 'any', value: c[k] == null ? '' : String(+(+c[k]).toPrecision(5)), 'aria-label': k === 'lo' ? 'Minimum' : 'Maximum', oninput: e => { const v = e.target.value === '' ? null : +e.target.value; c[k] = Number.isFinite(v) ? v : null; upd(c); w.textContent = c.want; } });
      const w = h('span', { class: 'want' }, on ? c.want : 'Allowed, not checked'), mode = c.op === 'range' ? (c.lo == null ? 'max' : c.hi == null ? 'min' : 'mid') : c.op;
      const opts = ranged ? [['eq', 'Exactly'], ['mid', 'Between'], ['min', 'At least'], ['max', 'At most']] : word ? [['text', 'Same text'], ['eq', 'Same text and case']] : null;
      const op = on && opts && h('select', { 'aria-label': 'Comparison', onchange: e => { const v = e.target.value, d = SIM.suggest(c.p, c.v); if (v === 'eq' || v === 'text') { c.op = v; delete c.lo; delete c.hi; } else { c.op = 'range'; c.lo = v === 'max' ? null : c.lo ?? d.lo ?? c.v; c.hi = v === 'min' ? null : c.hi ?? d.hi ?? c.v; } upd(c); draw_(); } }, opts.map(([v, x]) => h('option', { value: v }, x))); if (op) op.value = mode;
      return h('li', { class: on ? '' : 'offc' }, h('label', null, h('input', { type: 'checkbox', checked: on, disabled: wild, onchange: e => { if (e.target.checked) Object.assign(c, SIM.suggest(c.p, c.v)); else { c.op = 'any'; delete c.lo; delete c.hi; } touch(); drawList(); draw_(); } }), h('span', null, c.label)), w, on && op && h('div', { class: 'rng' }, op, c.op === 'range' && c.lo != null && numIn('lo'), c.op === 'range' && c.hi != null && numIn('hi'), c.op === 'range' && t.u && h('span', null, t.u)));
    };
    const draw_ = () => put(box, h('legend', null, 'What must be correct'), h('ul', null, s.checks.map(line)), toggle('Fail if other settings change', s.strict, v => { s.strict = v; touch(); }), btn('Record this step again', () => record(sel), 'rec')); draw_(); return box;
  }
  async function show() { // preview in a full window, from the selected step
    if (rec) commit(false); if (!L.steps.length) throw new Error('Add a step first.'); const p = h('div', { class: 'overlay' }); document.body.append(p); page.inert = true;
    const end = () => { preview?.(); preview = null; p.remove(); page.inert = false; }; preview = await play(p, structuredClone(L), { mode: 'practice', preview: true, from: Math.max(0, sel), exit: end });
  }

  put(bar, h('span', { class: 'dim' }, 'The console starts…')); drawList();
  SIM = await frame.sim; if (!frame.isConnected) return; showState(); draw();
  off = SIM.on(e => { if (!rec) return; const r = rec.route, l = r[r.length - 1], turn = /:(turn|fader)$/.test(e.c); if (l && l.c === e.c) { if (!turn) l.n++; l.l = e.l; } else r.push({ c: e.c, l: e.l, n: 1 }); });
  timer = setInterval(() => { if (rec) live(); }, 300);
  const stop = () => { clearInterval(timer); off(); preview?.(); document.querySelector('.overlay')?.remove(); removeEventListener('beforeunload', guard); };
  stop.ask = async () => { if (!dirty && !rec) return true; const a = await modal('Save this lesson?', h('p', null, 'There are changes that are not saved.'), [['Keep editing', null], ['Discard changes', 'drop'], ['Save', async () => { await save(); return 'ok'; }, 'pri']]); return !!a; };
  return stop;
}
