// Plain-language names and values for each path in the console state.
import { T, FX, COLN, TAPS, SRC, KEY, EQT, INS, IN8, AUXIN, OUT8, OSIG, TAP9, pad, en } from './data.js';
import { S, label, haOf } from './state.js';

const ON = en(['Off', 'On']), PP = en(['Pre', 'Post']);
const list = a => en(a);
const num = u => ({ fmt: v => String(v), u: u || '' });
const bits = (word, none) => ({ fmt: v => { const a = []; for (let i = 0; i < 8; i++) if (v >> i & 1) a.push(i + 1); return a.length ? `${word} ${a.join(', ')}` : none; }, u: '', whole: 1 });
const str = { fmt: v => v ? `“${v}”` : 'empty', u: '', text: 1 };
const col = list(COLN.map((c, i) => ['Off', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'][i]));

const STRIP = {
  name: ['name', str], icon: ['icon', num()], col: ['color', col], ci: ['inverted color', ON], src: ['source', list(SRC)], inv: ['polarity invert', ON], link: ['stereo link', ON],
  don: ['delay', ON], dt: ['delay time', T.dly], hp: ['low cut', ON], hpf: ['low cut frequency', T.locut], hps: ['low cut slope', T.hps], trim: ['trim', T.trim],
  lr: ['main LR assign', ON], mono: ['mono/center assign', ON], ml: ['mono/center level', T.send], pan: ['pan', T.pan], fdr: ['fader', T.fader], mute: ['mute', ON], solo: ['solo', ON],
  dca: ['DCA assign', bits('DCA', 'no DCA')], mg: ['mute group assign', bits('group', 'no group')], am: ['automix', list(['Off', 'X', 'Y'])], aw: ['automix weight', T.aw], safe: ['scene safe', ON],
};
const GATE = { on: ['gate', ON], mode: ['gate mode', T.gm], thr: ['gate threshold', T.thr], range: ['gate range', T.range], att: ['gate attack', T.att], hold: ['gate hold', T.hold], rel: ['gate release', T.rel], fon: ['gate key filter', ON], ft: ['gate key filter type', T.ft], ff: ['gate key frequency', T.ff], key: ['gate key source', list(KEY)], sol: ['gate key solo', ON] };
const DYN = { on: ['compressor', ON], mode: ['dynamics mode', list(['Compressor', 'Expander'])], rms: ['dynamics detection', list(['Peak', 'RMS'])], log: ['dynamics envelope', list(['Linear', 'Log'])], thr: ['compressor threshold', T.cthr], rat: ['compressor ratio', T.rat], knee: ['compressor knee', T.knee], mg: ['compressor gain', T.mg], att: ['compressor attack', T.att], hold: ['compressor hold', T.hold], rel: ['compressor release', T.rel], auto: ['compressor auto time', ON], mix: ['compressor mix', T.mix], pos: ['dynamics position', list(['Pre EQ', 'Post EQ'])], fon: ['compressor key filter', ON], ft: ['compressor key filter type', T.ft], ff: ['compressor key frequency', T.ff], key: ['compressor key source', list(KEY)], sol: ['compressor key solo', ON] };
const BAND = { t: ['type', list(EQT)], f: ['frequency', T.ef], g: ['gain', T.eg], q: ['Q', T.q] };
const N4 = ['low', 'low-mid', 'high-mid', 'high'], N6 = ['low', 'low 2', 'low-mid', 'high-mid', 'high 2', 'high'];
const DCA = { name: ['name', str], icon: ['icon', num()], col: ['color', col], ci: ['inverted color', ON], fdr: ['fader', T.fader], mute: ['mute', ON], solo: ['solo', ON] };
const MON = { lvl: ['Monitor level', num('dB')], mute: ['Monitor mute', ON], dim: ['Monitor dim', ON], mono: ['Monitor mono', ON], src: ['Monitor source', num()], don: ['Monitor delay', ON], d: ['Monitor delay time', T.dly], da: ['Dim attenuation', num('dB')] };
const BANK = [['CH 1-16', 'CH 17-32', 'AUX / USB / FX', 'BUS MASTERS'], ['DCA 1-8', 'BUS 1-8', 'BUS 9-16', 'MATRIX / MC']];
const scene = v => v < 0 ? 'none' : `${pad(v)}${S.lib.scenes[v] ? ' ' + S.lib.scenes[v].name : ''}`;

const who = id => { const s = S.mix.st[id]; return label(id) + (s && s.name ? ` ${s.name}` : ''); };
export const whoDca = n => `DCA ${n + 1}` + (S.mix.dca[n].name ? ` ${S.mix.dca[n].name}` : '');
export { who, BANK };

// path -> { l: label, t: value type }
export function info(p) {
  const a = p.split('.'), n = +a[2], k = a[3];
  if (p === 'page') return { l: 'Screen page', t: { fmt: v => String(v).replace('/', ' › '), u: '' }, nav: 1 };
  if (p === 'sel') return { l: 'Selected channel', t: { fmt: v => who(v), u: '' }, nav: 1 };
  if (a[0] === 'mix') {
    if (a[1] === '*') return { l: 'Other mix settings', t: num() };
    if (a[1] === 'st' && a.length > 3) {
      const w = who(n);
      if (k === 'eq') { if (a[4] === 'on') return { l: `${w} EQ`, t: ON }; const b = S.mix.st[n].eq.b.length, d = BAND[a[6]]; if (d) return { l: `${w} EQ ${(b === 4 ? N4 : N6)[a[5]]} ${d[0]}`, t: d[1] }; }
      if (k === 'gate' && GATE[a[4]]) return { l: `${w} ${GATE[a[4]][0]}`, t: GATE[a[4]][1] };
      if (k === 'dyn' && DYN[a[4]]) return { l: `${w} ${DYN[a[4]][0]}`, t: DYN[a[4]][1] };
      if (k === 'ins') return { l: `${w} insert${{ on: '', pos: ' position', sel: ' connection' }[a[4]] || ''}`, t: { on: ON, pos: PP, sel: list(INS) }[a[4]] || num() };
      if (k === 'send' && a[5]) { const to = who((n < 48 ? 48 : 64) + +a[4]); return { l: `${w} send to ${to}${{ on: ' on/off', pan: ' pan' }[a[5]] || ''}`, t: { on: ON, lvl: T.send, pan: T.pan }[a[5]] || num() }; }
      if (k === 'tap') return { l: `${w} send tap ${a[4] * 2 + 1}/${a[4] * 2 + 2}`, t: list(TAPS) };
      if (STRIP[k]) return { l: `${w} ${STRIP[k][0]}`, t: STRIP[k][1] };
    }
    if (a[1] === 'dca' && DCA[k]) return { l: `${whoDca(n)} ${DCA[k][0]}`, t: DCA[k][1] };
    if (a[1] === 'mg') return { l: `Mute group ${n + 1}`, t: ON };
    if (a[1] === 'ha') { const i = S.mix.st.findIndex((s, j) => j < 40 && haOf(j) === n), w = i >= 0 ? who(i) : n < 32 ? `Local input ${n + 1}` : n < 80 ? `AES50 A input ${n - 31}` : `AES50 B input ${n - 79}`; return { l: `${w} ${k === 'p' ? '48V phantom power' : 'gain'}`, t: k === 'p' ? ON : T.gain }; }
    if (a[1] === 'fx') { const f = S.mix.fx[n], w = `FX ${n + 1}`; if (k === 't') return { l: `${w} effect`, t: { fmt: v => FX[v] ? FX[v][0] : String(v), u: '' } }; if (k === 'p') { const ps = FX[f.t][2], d = ps[a[4] % ps.length]; if (d) return { l: `${w} ${d[0]}${a[4] >= ps.length ? ' (B)' : ''}`, t: d[1] }; } return { l: `${w} ${{ l: 'input left', r: 'input right', ml: 'return left mute', mr: 'return right mute' }[k] || k}`, t: k[0] === 'm' ? ON : num() }; }
    if (a[1] === 'r') { const g = a[2], i = +a[3]; if (g === 'play') return { l: 'Routing mode', t: list(['Record', 'Playback']) }; if (g === 'inp' || g === 'pinp') return { l: `${g === 'inp' ? 'Input' : 'Playback'} routing ${i < 4 ? `${i * 8 + 1}-${i * 8 + 8}` : 'aux'}`, t: list(i < 4 ? IN8 : AUXIN) }; const w = { aa: 'AES50 A output', ab: 'AES50 B output', card: 'Card output' }[g]; if (w) return { l: `${w} ${i * 8 + 1}-${i * 8 + 8}`, t: list(OUT8) }; if (g === 'xlr') return { l: `XLR output ${i * 4 + 1}-${i * 4 + 4}`, t: num() }; }
    if (a[1] === 'out' || a[1] === 'axo' || a[1] === 'p16') { const w = `${{ out: 'Output', axo: 'Aux output', p16: 'P16 output' }[a[1]]} ${n + 1}`, d = { s: ['signal', list(OSIG)], t: ['tap', list(TAP9)], inv: ['invert', ON], on: ['delay', ON], d: ['delay time', T.dly] }[k]; if (d) return { l: `${w} ${d[0]}`, t: d[1] }; }
    if (a[1] === 'mon' && MON[a[2]]) return { l: MON[a[2]][0], t: MON[a[2]][1] };
    if (a[1] === 'osc') return { l: `Oscillator ${{ on: 'on/off', lvl: 'level', f1: 'frequency 1', f2: 'frequency 2', type: 'type', use: 'frequency select', dst: 'destination' }[a[2]] || a[2]}`, t: a[2] === 'on' ? ON : a[2][0] === 'f' ? T.ef : num(a[2] === 'lvl' ? 'dB' : '') };
    if (a[1] === 'tb') return { l: `Talkback ${'AB'[n]} ${{ on: 'on/off', ext: 'mic', lvl: 'level', auto: 'auto dim', latch: 'latch', dst: 'destination' }[k] || k}`, t: k === 'lvl' ? num('dB') : k === 'ext' ? list(['Internal', 'External']) : k === 'dst' ? num() : ON };
    if (a[1] === 'lcr') return { l: 'LCR mode', t: ON };
  }
  if (a[0] === 'sys') {
    if (a[1] === 'sof') return { l: 'Sends on fader', t: ON };
    if (a[1] === 'bank') return { l: n ? 'Right fader bank' : 'Left fader bank', t: list(BANK[n]), nav: 1 };
    if (a[1] === 'fs') return { l: 'Sample rate', t: list(['48 kHz', '44.1 kHz']) };
    if (a[1] === 'lcd' || a[1] === 'led' || a[1] === 'con') return { l: { lcd: 'Screen brightness', led: 'LED brightness', con: 'Screen contrast' }[a[1]], t: num('%') };
    if (a[1] === 'net') return { l: `${['IP address', 'Subnet mask', 'Gateway'][n]} part ${+a[3] + 1}`, t: num() };
  }
  if (a[0] === 'lib') {
    if (a[1] === 'cur') return { l: 'Current scene', t: { fmt: scene, u: '' } };
    if (a[1] === 'scenes') return { l: `Scene ${pad(n)}`, t: str };
    if (a[1] === 'snips') return { l: `Snippet ${pad(n)}`, t: str };
    if (a[1] === 'show') return { l: 'Show name', t: str };
    const w = { lch: 'Channel preset', lfx: 'Effect preset', lrt: 'Routing preset' }[a[1]]; if (w) return { l: `${w} ${pad(n)}`, t: str };
  }
  return { l: a.slice(1).join(' '), t: num() };
}

export function text(p, v) {
  if (v === undefined || v === null) return 'not set';
  if (typeof v === 'object') return Array.isArray(v) ? v.join(', ') || 'none' : v.name || 'set';
  const { t } = info(p); let s; try { s = t.fmt(v); } catch { s = undefined; }
  return s === undefined ? String(v) : s === '-oo' ? '-∞ dB' : t.u ? `${s} ${t.u}` : String(s);
}

// instruction for one setting
export function say(p, v) {
  const { l, t } = info(p), a = p.split('.'), last = a[a.length - 1];
  if (p === 'page') return `Open the ${text(p, v)} page`;
  if (p === 'sel') return `Select ${text(p, v)}`;
  if (a[1] === 'bank') return `Open the ${text(p, v)} fader bank`;
  if (last === 'mute' && typeof v === 'number') return `${v ? 'Mute' : 'Unmute'} ${l.replace(/ mute$/, '')}`;
  if (last === 'solo') return `${v ? 'Solo' : 'Turn off solo on'} ${l.replace(/ solo$/, '')}`;
  if (p === 'lib.cur') return `Load or save scene ${text(p, v)}`;
  if (a[1] === 'scenes') return v == null ? `Delete scene ${pad(+a[2])}` : `Save scene ${pad(+a[2])} with the name ${text(p, v)}`;
  if (t === ON) return `Turn ${v ? 'on' : 'off'} ${l.replace(/ on\/off$/, '')}`;
  if (last === 'name') return `Name ${label(+a[2]) && a[1] === 'st' ? label(+a[2]) : `DCA ${+a[2] + 1}`} ${text(p, v)}`;
  return `Set ${l} to ${text(p, v)}`;
}

// default check for a recorded value
export function suggest(p, v) {
  const { l, t } = info(p), c = { p, label: l, op: 'eq', v, want: text(p, v) };
  if (typeof v === 'string' && p !== 'page') { c.op = 'text'; return c; }
  if (typeof v !== 'number' || t.en || t.whole || !t.f || !t.n || t.n < 12) return c;
  const k = Math.max(1, Math.round(t.n * .02)), i = Math.round(t.f(v) * t.n), e = [t.v(Math.max(0, i - k) / t.n), t.v(Math.min(t.n, i + k) / t.n)].sort((x, y) => x - y).map(x => +x.toPrecision(5));
  if (i <= 0 || i >= t.n) return c; // at the end stop: exact
  c.op = 'range'; c.lo = Math.min(e[0], v); c.hi = Math.max(e[1], v); c.want = want(c); return c;
}
export function want(c) {
  const f = v => text(c.p, v);
  if (c.op === 'range') return c.lo == null && c.hi == null ? 'any value' : c.lo == null ? `${f(c.hi)} or less` : c.hi == null ? `${f(c.lo)} or more` : `${f(c.lo)} to ${f(c.hi)}`;
  return c.op === 'any' ? 'not checked' : f(c.v);
}
