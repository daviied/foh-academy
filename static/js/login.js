import { get, post, sw } from './ui.js';
const $ = s => document.querySelector(s), f = $('#f'), err = $('#err'); let up = location.hash === '#signup', info = { signup: false };
function show() {
  up = up && info.signup; document.querySelectorAll('[data-up]').forEach(e => { e.hidden = !up; }); $('#h').textContent = up ? 'Make your account' : 'Log in'; $('#go').textContent = up ? 'Make account' : 'Log in';
  f.name.required = up; f.password.autocomplete = up ? 'new-password' : 'current-password'; f.password.minLength = up ? 8 : 0; $('#swap').hidden = !info.signup; $('#swap span').textContent = up ? 'You have an account?' : 'New here?'; $('#swap button').textContent = up ? 'Log in' : 'Make an account'; err.hidden = true;
}
$('#swap button').addEventListener('click', () => { up = !up; show(); (up ? f.elements.name : f.username).focus(); });
f.addEventListener('submit', async e => {
  e.preventDefault(); err.hidden = true; $('#go').disabled = true;
  try { const v = k => f.elements[k].value; if (up) await post('register', { name: v('name'), username: v('username'), password: v('password'), website: v('website') }); else await post('login', { username: v('username'), password: v('password') }); location.href = '/'; }
  catch (x) { err.textContent = x.message; err.hidden = false; $('#go').disabled = false; }
});
try { info = await get('public'); $('#school').textContent = info.school; document.title = info.school; } catch { /* keep the defaults */ } show(); sw();
