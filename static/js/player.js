// Lesson player: console on one side, the current step on the other.
import { h, put, btn, ibtn, ico, post, rich, review, toggle, sure, fail } from './ui.js';
import { checkOk, extras } from './grade.js';

export function simFrame(q = 'embed=1') {
  const f = h('iframe', { class: 'sim', title: 'Console simulator', src: '/sim/?' + q });
  f.sim = new Promise((ok, no) => { const t0 = Date.now(), k = setInterval(() => { let s; try { s = f.contentWindow?.SIM; } catch { /* not loaded */ } if (s) { clearInterval(k); ok(s); } else if (Date.now() - t0 > 20000) { clearInterval(k); no(new Error('The console simulator did not start. Load the page again.')); } }, 60); });
  return f;
}

// L: lesson from the server. o: { mode: 'practice'|'test', preview, from, exit(), next: {title, go()} }
export async function play(root, L, o) {
  const test = o.mode === 'test', N = L.steps.length, frame = simFrame(), panel = h('section', { class: 'step', 'aria-live': 'polite' }), segs = h('span', { class: 'leds', 'aria-hidden': 'true' }, L.steps.map(() => h('i')));
  const count = h('span', { class: 'count' }), t0 = Date.now();
  const leave = async () => { if (!o.preview && i < N && (i > 0 || touched) && !await sure('Stop this lesson?', test ? 'This test attempt will not count.' : 'You will start again from the first step.', 'Stop', 'bad')) return; stop(); o.exit(); };
  put(root, h('div', { class: 'player' + (test ? ' test' : '') }, h('header', { class: 'pbar' }, ibtn('back', 'Leave the lesson', leave), h('div', { class: 'ptitle' }, h('b', null, L.title), h('small', null, o.preview ? 'Preview' : test ? 'Test' : 'Practice')), segs, count), panel, frame));
  put(panel, h('p', { class: 'dim' }, 'The console starts…'));
  let i = o.from || 0, base = null, touched = false, at = 0, n = 0, okAt = 0, passed = false, guide = false, helped = new Set(), dead = false, timer = 0, off = () => {}, sendBusy = false;
  const SIM = await frame.sim; if (!frame.isConnected) return;
  const stop = () => { dead = true; clearInterval(timer); off(); SIM.glow(null); };
  SIM.load(L.start); for (let k = 0; k < i; k++) SIM.apply(L.steps[k].after || []);
  const S = () => L.steps[i], route = () => S()?.route || [];
  const light = () => SIM.glow(guide && !test && !passed ? route()[at]?.c : null);
  off = SIM.on(e => {
    touched = true; if (test) return; const r = route(), turn = c => /:(turn|fader)$/.test(c);
    if (r[at] && e.c !== r[at].c && turn(r[at].c) && r[at + 1]?.c === e.c) { at++; n = 0; } // a turn ends when the next control is used
    if (r[at]?.c === e.c && !turn(e.c) && ++n >= r[at].n) { at++; n = 0; } setTimeout(light);
  });

  let rows = [], note, foot, nextB, hintBox;
  function enter() {
    touched = passed = false; at = n = okAt = 0; base = SIM.snap(); const s = S();
    [...segs.children].forEach((e, k) => { e.className = k < i ? 'on' : k === i ? 'now' : ''; }); count.textContent = `${Math.min(i + 1, N)} / ${N}`;
    if (!s) return finish(); rows = []; note = h('div', { class: 'note', role: 'status' }); foot = h('div', { class: 'foot' }); hintBox = h('div', { class: 'hint', hidden: true }, rich(s.hint));
    const head = [h('p', { class: 'kind' }, s.kind === 'do' ? (test ? 'Task' : 'Do this') : s.kind === 'quiz' ? 'Question' : 'Read'), s.title && h('h1', null, s.title), rich(s.text)];
    if (s.kind === 'info') { nextB = btn(i + 1 < N ? 'Continue' : 'Finish', () => go(), 'pri', 'go'); put(foot, nextB); put(panel, head, foot); SIM.glow(null); return; }
    if (s.kind === 'quiz') return quiz(s, head);
    if (test) { const b = btn(i + 1 < N ? 'Submit and continue' : 'Submit and finish', () => submit(), 'pri', 'go'); put(foot, b, btn('Undo this task', () => { SIM.restore(base); touched = false; }, '', 'undo')); put(panel, head, h('p', { class: 'dim' }, 'Do the task on the console, then submit it. You get one try for each task.'), note, foot); return; }
    const want = s.checks.filter(c => c.op !== 'any');
    rows = want.map(c => { const v = h('span', { class: 'now' }), e = h('li', null, h('span', { class: 'mark' }, ico('check')), h('span', null, c.label), v); return { c, e, v }; });
    nextB = btn(i + 1 < N ? 'Next step' : 'Finish', () => go(), 'pri', 'go'); nextB.disabled = true;
    put(foot, nextB, btn('Start step again', () => { SIM.restore(base); touched = passed = false; at = n = 0; light(); }, '', 'undo'));
    put(panel, head, h('ul', { class: 'checks' }, rows.map(r => r.e)), note, h('div', { class: 'help' }, route().length > 0 && toggle('Guide lights', guide, v => { guide = v; if (v) helped.add(i); light(); }), s.hint && btn('Show hint', e => { hintBox.hidden = !hintBox.hidden; e.currentTarget?.blur(); helped.add(i); })), hintBox, foot);
    if (guide) helped.add(i); light(); tick();
  }
  function quiz(s, head) {
    let pick = -1; const name = 'q' + i, b = btn(test ? 'Submit' : 'Check answer', () => {
      if (test) return send({ answer: pick }); if (passed) return go(); const ok = pick === s.answer; put(note, h('p', { class: ok ? 'good' : 'warn' }, ok ? 'Correct.' : 'That is not correct. Try again.')); if (ok) { passed = true; b.lastChild.textContent = i + 1 < N ? 'Next step' : 'Finish'; list.disabled = true; } else helped.add(i);
    }, 'pri', 'go'); b.disabled = true;
    const list = h('fieldset', { class: 'choices' }, h('legend', { class: 'sr' }, s.title || 'Answers'), s.choices.map((c, k) => h('label', null, h('input', { type: 'radio', name, onchange: () => { pick = k; b.disabled = false; } }), h('span', null, c))));
    put(foot, b); put(panel, head, list, note, foot); SIM.glow(null);
  }
  function tick() {
    const s = S(); if (dead || test || !s || s.kind !== 'do' || !base) return; let all = true;
    for (const r of rows) { const v = SIM.get(r.c.p), ok = checkOk(r.c, v), t = SIM.text(r.c.p, v); all = all && ok; r.e.className = ok ? 'ok' : ''; if (r.v.textContent !== t) r.v.textContent = t; }
    const now = performance.now(); if (!all) { okAt = 0; set(false, ''); return; } if (SIM.busy()) return; okAt ||= now; if (now - okAt < 450) return;
    const ex = extras(s, SIM.changes(base));
    if (ex.length) return set(false, 'warn', `The task is correct, but you also changed ${ex.slice(0, 3).map(c => SIM.info(c.p).l).join(', ')}${ex.length > 3 ? ` and ${ex.length - 3} more` : ''}. Undo that, or start the step again.`);
    set(true, 'good', touched ? 'Correct.' : 'This is already set. You can continue.');
  }
  let last = ''; function set(ok, c, t = '') { const k = [i, ok, t].join('|'); if (k === last) return; last = k; if (ok !== passed) { passed = ok; panel.classList.toggle('passed', ok); light(); } nextB.disabled = !ok; put(note, t && h('p', { class: c }, t)); }
  function go() { panel.classList.remove('passed'); last = ''; i++; enter(); panel.scrollTop = 0; }
  async function send(body) {
    if (sendBusy) return; sendBusy = true;
    try { const r = await post('tests/' + L.attempt, { i, ...body }); if (r.fix) { SIM.restore(base); SIM.apply(r.fix); } if (r.result) { i = N; [...segs.children].forEach((e, k) => { e.className = r.result.detail[k].ok ? 'on' : 'miss'; }); stop(); return done(r.result); } go(); } finally { sendBusy = false; }
  }
  async function submit() {
    const s = S(); if (SIM.busy()) throw new Error('Close the message or editor on the console first.');
    if (!touched && !await sure('Submit without a change?', 'You did not use the console in this task.', 'Submit', 'pri')) return;
    const seen = {}, texts = {}; for (const p of s.paths) { seen[p] = SIM.get(p); texts[p] = SIM.text(p, seen[p]); }
    await send({ seen, texts, changed: SIM.changes(base).filter(c => !c.nav).slice(0, 2000).map(c => [c.p, `${SIM.info(c.p).l}: ${SIM.text(c.p, c.v)}`]) });
  }
  const finish = async () => { stop(); if (!o.preview) await post(`lessons/${L.id}/practice`, { seconds: Math.round((Date.now() - t0) / 1000), hints: helped.size }).catch(fail); done(null); };
  function done(r) {
    const can = !r && L.test && !o.preview; count.textContent = `${N} / ${N}`;
    put(root, h('div', { class: 'finish' }, h('div', { class: 'card fin' }, h('p', { class: 'kind' }, L.title), r ? [h('div', { class: 'score ' + (r.passed ? 'ok' : 'no') }, `${r.score}%`), h('h1', null, r.passed ? 'You passed the test' : 'Not passed yet'), h('p', null, r.passed ? `The pass mark is ${r.pass}%.` : `The pass mark is ${r.pass}%. Look at the steps below, then try again.`), review(r.detail)]
      : [h('div', { class: 'score ok' }, ico('check')), h('h1', null, o.preview ? 'End of the preview' : 'Practice complete'), h('p', null, helped.size ? `You used help in ${helped.size} of ${N} steps.` : 'You used no help.', can ? ' You are ready for the test.' : '')],
    h('div', { class: 'acts' }, can && btn('Start the test', () => o.test(), 'pri', 'go'), r && !r.passed && btn('Try again', () => o.test(), 'pri', 'undo'), (!can && !(r && !r.passed) && o.next) && btn(`Next: ${o.next.title}`, () => o.next.go(), 'pri', 'go'), btn(o.preview ? 'Back to the editor' : 'Back to the course', () => o.exit())))));
  }
  timer = setInterval(tick, 150); enter();
  return stop;
}
