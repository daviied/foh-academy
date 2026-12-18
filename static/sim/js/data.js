// Value types, lists and effect definitions.
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
export const clamp = cl;
export const pad = (n, w = 2) => String(n).padStart(w, '0');
export const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const rnd = (v, s) => Math.round(v / s) * s;

// ---- formatters
export const fF = v => v < 999.95 ? v.toFixed(1) : `${Math.floor(v / 1000 + 1e-9)}k${pad(Math.floor((v % 1000) / 10 + 1e-6))}`;
export const fS = d => v => (v < 0 ? '-' : '+') + Math.abs(v).toFixed(d);
export const fN = d => v => v.toFixed(d).replace(/^-(0(\.0*)?)$/, '$1');
export const fT = v => v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0);
export const fM = v => v <= -89.9 ? '-oo' : fN(1)(v);

// ---- types: f(value) -> 0..1, v(fraction) -> value, n = number of steps, arc = knob ring mode
export const lin = (a, b, s, fmt = fN(0), u = '', arc = 'min') => ({ a, b, n: Math.round((b - a) / s), f: v => (v - a) / (b - a), v: f => +cl(a + rnd(cl(f, 0, 1) * (b - a), s), a, b).toFixed(4), fmt, u, arc });
export const log = (a, b, n, fmt = fF, u = '', arc = 'min') => ({ a, b, n, f: v => Math.log(v / a) / Math.log(b / a), v: f => a * Math.pow(b / a, Math.round(cl(f, 0, 1) * n) / n), fmt, u, arc });
export const en = (list, u = '', arc = 'min') => ({ a: 0, b: list.length - 1, n: list.length - 1, en: list, f: v => list.length > 1 ? v / (list.length - 1) : 0, v: f => Math.round(cl(f, 0, 1) * (list.length - 1)), fmt: v => list[v], u, arc });
export const dbF = d => d <= -90 ? 0 : d < -60 ? (d + 90) / 480 : d < -30 ? (d + 70) / 160 : d < -10 ? (d + 50) / 80 : (d + 30) / 40;
export const fDb = f => f <= 0 ? -90 : f < .0625 ? f * 480 - 90 : f < .25 ? f * 160 - 70 : f < .5 ? f * 80 - 50 : f * 40 - 30;
const fad = (n, fmt, u = 'dB') => ({ a: -90, b: 10, n, f: dbF, v: f => fDb(Math.round(cl(f, 0, 1) * n) / n), fmt, u, arc: 'min' });
export const step = (t, v, d) => t.v((Math.round(t.f(v) * t.n) + d) / t.n);

export const RAT = ['1.1', '1.3', '1.5', '2.0', '2.5', '3.0', '4.0', '5.0', '7.0', '10', '20', '100'];
export const FT = ['LC6', 'LC12', 'HC6', 'HC12', '1.0', '2.0', '3.0', '5.0', '10.0'];
export const EQT = ['LCut', 'LShv', 'PEQ', 'VEQ', 'HShv', 'HCut'];
export const T = {
  gain: lin(-12, 60, .5, fS(1), 'dB', 'dot'), trim: lin(-18, 18, .25, fS(1), 'dB', 'mid'),
  locut: log(20, 400, 100, fN(0), 'Hz'), hps: en(['12', '18', '24'], 'dB'),
  dly: lin(.3, 500, .1, fN(1), 'ms'), thr: lin(-80, 0, .5, fN(1), 'dB'), range: lin(3, 60, 1, fN(1), 'dB'),
  gm: en(['EXP2', 'EXP3', 'EXP4', 'GATE', 'DUCK']), att: lin(0, 120, 1, fN(0), 'ms'), hold: log(.02, 2000, 100, fT, 'ms'), rel: log(5, 4000, 100, fN(0), 'ms'),
  ff: log(20, 20000, 200, fF, 'Hz', 'dot'), ft: en(FT, '', 'dot'),
  cthr: lin(-60, 0, .5, fN(1), 'dB', 'max'), rat: en(RAT), knee: lin(0, 5, 1), mg: lin(0, 24, .5, fN(2), 'dB'), mix: lin(0, 100, 5, fN(0), '%'),
  eg: lin(-15, 15, .25, fS(2), 'dB', 'mid'), ef: log(20, 20000, 200, fF, 'Hz', 'dot'),
  q: log(10, .3, 71, fN(1), '', 'dot'),
  fader: fad(1023, fM), send: fad(160, fM), pan: lin(-100, 100, 2, fS(0), '', 'mid'),
  aw: lin(-12, 12, .5, fS(1), 'dB', 'mid'),
};
export const COL = ['#000000', '#f51c1c', '#2bf92f', '#fcfa38', '#2a3cff', '#f52cf5', '#28e8f0', '#ffffff'];
export const COLN = ['OFF', 'RD', 'GN', 'YE', 'BL', 'MG', 'CY', 'WH'];
export const TAPS = ['IN/LC', 'PRE EQ', 'POST EQ', 'PRE FADER', 'POST FADER', 'SUB GROUP'];

// ---- lists
export const FXL = seq(16, i => `FX${(i >> 1) + 1}${'LR'[i & 1]}`);
const aux6 = seq(6, i => `Aux${i + 1}`), bus = seq(16, i => `Bus${pad(i + 1)}`), fxr = seq(8, i => `Fx${(i >> 1) + 1}${'LR'[i & 1]}`);
export const SRC = ['OFF', ...seq(32, i => `In${pad(i + 1)}`), ...aux6, 'USB L', 'USB R', ...fxr, ...bus];
export const SRCV = ['OFF', ...seq(32, i => `Ch${pad(i + 1)}`), ...aux6, 'USBL', 'USBR', ...fxr, ...bus];
export const KEY = ['Self', ...seq(32, i => `Channel ${pad(i + 1)}`), ...seq(6, i => `Aux ${i + 1}`), 'USB L', 'USB R', ...seq(8, i => `FX ${(i >> 1) + 1}${'LR'[i & 1]}`), ...seq(16, i => `Bus ${pad(i + 1)}`)];
const blk = (p, n, s = 8) => seq(n / s, i => `${p}${i * s + 1}-${(i + 1) * s}`);
export const IN8 = [...blk('Local ', 32), ...blk('AES50 A', 48), ...blk('AES50 B', 48), ...blk('Card ', 32), ...blk('User In ', 32)];
export const AUXIN = ['Aux Ins', 'Local 1-2', 'Local 1-4', 'Local 1-6', 'AES50 A1-2', 'AES50 A1-4', 'AES50 A1-6', 'AES50 B1-2', 'AES50 B1-4', 'AES50 B1-6', 'Card 1-2', 'Card 1-4', 'Card 1-6', 'User In 1-2', 'User In 1-4', 'User In 1-6'];
export const OUT8 = [...blk('Local ', 32), ...blk('AES50 A', 48), ...blk('AES50 B', 48), ...blk('Card ', 32), ...blk('Output ', 16), ...blk('P16 ', 16), 'Aux 1-6/Mon', 'AuxIn 1-6/TB', ...blk('User Out ', 48), ...blk('User In ', 32)];
const b4 = (p, n, o) => seq(n / 8, i => `${p}${i * 8 + 1 + o}-${i * 8 + 4 + o}`);
export const XLR4 = o => [...b4('Local ', 32, o), ...b4('AES50 A', 48, o), ...b4('AES50 B', 48, o), ...b4('Card ', 32, o), ...b4('Output ', 16, o), ...b4('P16 ', 16, o), o ? 'Aux 5-6/Mon' : 'Aux 1-4', o ? 'AuxIn 5-6/TB' : 'AuxIn 1-4', ...b4('User Out ', 48, o), ...b4('User In ', 32, o)];
// Output signal categories: [name, signals, first index]
export const CAT = [['OFF', ['OFF'], 0], ['Main (LRC)', ['Main L', 'Main R', 'Main M/C'], 1], ['Mix Bus', seq(16, i => `MixBus ${i + 1}`), 4], ['Matrix', seq(6, i => `Matrix ${i + 1}`), 20],
  ['Direct Out', [...seq(32, i => `DirOut Ch ${i + 1}`), ...seq(8, i => `DirOut Aux ${i + 1}`), ...seq(8, i => `DirOut FX ${(i >> 1) + 1}${'LR'[i & 1]}`)], 26], ['Monitor/TB', ['Monitor L', 'Monitor R', 'Talkback'], 74]];
export const OSIG = CAT.flatMap(c => c[1]);
export const catIn = (cats, i) => { let k = 0; cats.forEach((c, j) => { if (i >= c[2]) k = j; }); return k; };
export const TAP9 = ['IN/LC', 'IN/LC +M', 'PreEQ', 'PreEQ +M', 'PostEQ', 'PostEQ +M', 'PreFader', 'PreFader +M', 'Post Fader'];
const nn = (p, k) => seq(k, i => `${p}${i + 1}`);
export const UCI = [['OFF', ['OFF'], 0], ['Local In', nn('Local In ', 32), 1], ['AES-50 A In', nn('AES-50 A ', 48), 33], ['AES-50 B In', nn('AES-50 B ', 48), 81], ['Card In', nn('Card In ', 32), 129], ['Aux In', nn('Aux In ', 6), 161], ['Talkback', ['TB Internal', 'TB External'], 167]];
export const UCO = [...UCI, ['Output', nn('Output ', 16), 169], ['P16 Out', nn('P16 Out ', 16), 185], ['Aux Out', nn('Aux Out ', 6), 201], ['Monitor', ['Monitor L', 'Monitor R'], 207]];
export const INS = ['OFF', ...FXL, ...aux6];
export const IQ = { spk: ['-', 'iQ8', 'iQ10', 'iQ12', 'iQ15', 'iQ15B', 'iQ18B'], eq: ['None', 'Live', 'Speech', 'Playback', 'User'],
  mod: [['-'], ['iQ8', 'E8', 'F8+', 'UPJunior', 'PS8', 'NuQ8-DP'], ['iQ10', 'F10+', 'UPJ-1P', 'PS10-R2', 'NuQ10-DP'], ['iQ12', 'E12', 'JF29NT', 'ELX112P', 'PRX612M', 'F12+', 'UPA-1P', 'NuQ12-DP'], ['iQ15', 'JF59NT', 'ELX115P', 'PRX615M', 'F15+', 'UPQ-1P', 'PS15-R2', 'NuQ15-DP'], ['iQ15B', 'E15X', 'S15+', 'B-15DP'], ['iQ18B', 'ELX18P', 'PRX618S', 'S18+', 'B-18DP']] };
export const NAMES = ['', 'Kick', 'BD', 'BassDrum', 'SubKick', 'Synth BD', 'TriggerKick', 'Snare', 'SD', 'Piccolo SD', 'Snare Bot', 'Rim', 'Clap', 'Tom', 'HighTom', 'MidTom', 'LowTom', 'FloorTom', 'HiHat', 'Cymbal', 'Crash', 'Ride', 'Overhead L', 'Overhead R', 'Percussion', 'Congas', 'Bongos', 'Shaker', 'Loop', 'Bass', 'Bass DI', 'Bass Amp', 'Synth Bass', 'E-Guitar', 'E-Gtr L', 'E-Gtr R', 'A-Guitar', 'Solo Gtr', 'Keys', 'Keys L', 'Keys R', 'Piano', 'Organ', 'Synth', 'Strings', 'Brass', 'Trumpet', 'Trombone', 'Sax', 'Flute', 'Violin', 'Cello', 'Choir', 'Vocal', 'Lead Vox', 'Back Vox', 'Speech', 'Headset', 'Lectern', 'Handheld', 'Laptop', 'CD', 'Playback', 'Click', 'Talkback', 'Ambient', 'Monitor', 'Wedge', 'In-Ear', 'SideFill', 'DrumFill', 'Reverb', 'Delay', 'Chorus', 'FX', 'Drums', 'Band', 'Vocals', 'Sub', 'Front', 'Delay Line', 'Record', 'Stream'];
export const CHARS = ['ABCDEFGHIJKLMNOPQRSTUVWXYZ ', 'abcdefghijklmnopqrstuvwxyz ', '0123456789.:;-_,!?#&/()[]+* '];

// ---- effects. Parameter: [label, type]
const L = (a, b, s = 1, u = '', d = s < .1 ? 2 : s < 1 ? 1 : 0) => lin(a, b, s, a < 0 ? fS(d) : fN(d), u, a < 0 && b > 0 ? 'mid' : 'min');
const G = (a, b, u = '') => log(a, b, 100, u === 'Hz' && b > 20 ? fF : fT, u);
const B = en(['OFF', 'ON']); B.sw = 1;
const E = (s, u) => en(s.split(','), u);
const FAC = E('1/4,3/8,1/2,2/3,1,4/3,3/2,2,3'), PAT = E('1/4,1/3,3/8,1/2,2/3,3/4,1,1/4X,1/3X,3/8X,1/2X,2/3X,3/4X,1X');
const pc = L(0, 100, 1, '%'), lo = G(10, 500, 'Hz'), hi = G(200, 20000, 'Hz'), lv = L(-12, 12, .5, 'dB'), x10 = L(0, 10, .1), bi = L(-100, 100, 2, '%');
const ms = (a, b, s = 1) => L(a, b, s, 'ms'), w = (a, b) => G(a, b, 'ms'), ph = L(0, 180, 5, '°'), spd = G(.05, 5, 'Hz'), damp = G(1000, 20000, 'Hz');
const rv = (d1, d2, s1, s2) => [['Pre Delay', ms(0, 200)], ['Decay', G(d1, d2, 's')], ['Size', L(s1, s2)], ['Damping', damp], ['Diffuse', L(1, 30)], ['Level', lv], ['Lo Cut', lo], ['Hi Cut', hi]];
const echo = (a, g, m) => [[a + ' L', ms(0, m, 5)], [a + ' R', ms(0, m, 5)], [g + ' L', m > 500 ? bi : pc], [g + ' R', m > 500 ? bi : pc]];
const dl = [['Time', ms(1, 3000)], ['Pattern', PAT], ['Feed HiCut', damp], ['Feedback', pc], ['X-Feed', pc], ['Balance', bi]];
const ch2 = [['Pre Delay', ms(0, 200)], ['Decay', G(.1, 5, 's')], ['Size', L(2, 100)], ['Damping', damp], ['Lo Cut', lo], ['Mix', pc]];
const p1a = [['Active', B], ['Gain', lv], ['Lo Boost', x10], ['Lo Att', x10], ['Lo Freq', E('20,30,60,100', 'Hz')], ['Hi Width', x10], ['Hi Boost', x10], ['Hi Freq', E('3k,4k,5k,8k,10k,12k,16k', 'Hz')], ['Hi Att', x10], ['Att Sel', E('5k,10k,20k', 'Hz')], ['Transf', B]];
const pq5 = [['Active', B], ['Gain', lv], ['Lo Freq', E('200,300,500,700,1k', 'Hz')], ['Lo Boost', x10], ['Mid Freq', E('200,300,500,700,1k,1k5,2k,3k,4k,5k,7k', 'Hz')], ['Mid Cut', x10], ['Hi Freq', E('1k5,2k,3k,4k,5k', 'Hz')], ['Hi Boost', x10], ['Transf', B]];
const bd = L(-10, 10, .5, 'dB');
const cmb = [['Active', B], ['Solo', E('OFF,Bd1,Bd2,Bd3,Bd4,Bd5')], ['Mix', pc], ['Attack', L(0, 19)], ['Release', G(20, 3000, 'ms')], ['Autorel', B], ['SBC Spd', L(0, 10)], ['SBC', B], ['X-Over', L(-50, 50)], ['Slope', E('12,48', 'dB')], ['Ratio', E('1.1,1.2,1.3,1.5,1.7,2,2.5,3,3.5,4,5,7,10,LIM')], ['Thresh', L(-40, 0, .5, 'dB')], ['Gain', bd], ...seq(5, i => [[`Bd${i + 1} Thr`, bd], [`Bd${i + 1} Gain`, bd], [`Bd${i + 1} Lock`, B]]).flat(), ['Meter', E('GR,SBC,PEAK')]];
const fac = [['Active', B], ['In Gain', L(-20, 20, .5, 'dB')], ['Threshold', x10], ['Time', L(1, 6)], ['Bias', pc], ['Out Gain', L(-18, 6, .5, 'dB')], ['Balance', bi]];
const lec = [['Active', B], ['Gain', pc], ['Peak Red', pc], ['Mode', E('COMP,LIM')], ['Out Gain', L(-18, 6, .5, 'dB')]];
const ulc = [['Active', B], ['Input', L(-48, 0, .5, 'dB')], ['Output', L(-48, 0, .5, 'dB')], ['Attack', L(1, 7, .1)], ['Release', L(1, 7, .1)], ['Ratio', E('4,8,12,20,ALL')]];
const f50 = L(1, 50);
const enh = [['Out Gain', lv], ['Spread', pc], ['Bass Gain', pc], ['Bass Freq', f50], ['Mid Gain', pc], ['Mid Q', f50], ['Hi Gain', pc], ['Hi Freq', f50], ['Solo', B]];
const exc = [['Tune', G(1000, 10000, 'Hz')], ['Peak', pc], ['Zero Fill', pc], ['Timbre', L(-50, 50)], ['Harmonics', pc], ['Mix', pc], ['Solo', B]];
const amp = ['Preamp', 'Buzz', 'Punch', 'Crunch', 'Drive', 'Level', 'Low', 'High'].map(a => [a, x10]).concat([['Cabinet', B]]);
const drv = [['Drive', pc], ['Even', L(0, 50)], ['Odd', L(0, 50)], ['Gain', lv], ['Lo Cut', G(20, 200, 'Hz')], ['Hi Cut', G(4000, 20000, 'Hz')], ['Bass Gain', lv], ['Bass Freq', G(50, 400, 'Hz')], ['Treb Gain', lv], ['Treb Freq', G(1000, 10000, 'Hz')]];
const pit = [['Semitone', L(-12, 12)], ['Cent', L(-50, 50)], ['Delay', w(1, 500)], ['Lo Cut', lo], ['Hi Cut', G(2000, 20000, 'Hz')], ['Mix', pc]];
export const GF = '20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1k,1k25,1k6,2k,2k5,3k15,4k,5k,6k3,8k,10k,12k5,16k,20k'.split(',');
export const GFV = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
const geq = [...GF.map(f => [f, L(-15, 15, .5, 'dB')]), ['Master', L(-15, 15, .5, 'dB')]];
const mod = [['Speed', spd], ['Width L', pc], ['Width R', pc], ['Delay L', w(.5, 50)], ['Delay R', w(.5, 50)], ['Mix', pc], ['Lo Cut', lo], ['Hi Cut', hi], ['Phase', ph]];
const mods = (d, x) => [['Speed', spd], ['Depth', pc], ['Delay', w(.5, d)], ['Phase', ph], x];
// code: [name, category, params, dual]
export const FX = {
  HALL: ['Hall Reverb', 'Reverb', [...rv(.2, 5, 2, 100), ['Bass Mult', G(.5, 2)], ['Spread', L(0, 50)], ['Shape', L(0, 250)], ['Mod Speed', pc]]],
  AMBI: ['Ambience', 'Reverb', [...rv(.2, 7.3, 2, 100), ['Modulate', pc], ['Tail Gain', pc]]],
  RPLT: ['Rich Plate Reverb', 'Reverb', [...rv(.3, 29, 4, 39), ['Bass Mult', G(.25, 4)], ['Spread', L(0, 50)], ['Attack', pc], ['Spin', pc], ...echo('Echo', 'Echo Fd', 1200)]],
  ROOM: ['Room Reverb', 'Reverb', [...rv(.3, 29, 4, 72), ['Bass Mult', G(.25, 4)], ['Spread', L(0, 50)], ['Shape', L(0, 250)], ['Spin', pc], ...echo('Echo', 'Echo Fd', 1200)]],
  CHAM: ['Chamber Reverb', 'Reverb', [...rv(.3, 29, 4, 72), ['Bass Mult', G(.25, 4)], ['Spread', L(0, 50)], ['Shape', L(0, 250)], ['Spin', pc], ...echo('Reflect', 'Refl Gn', 500)]],
  PLAT: ['Plate Reverb', 'Reverb', [...rv(.2, 10, 2, 100), ['Bass Mult', G(.5, 2)], ['X-Over', lo], ['Mod Depth', L(0, 50)], ['Mod Speed', pc]]],
  VREV: ['Vintage Reverb', 'Vintage Reverb', [['Pre Delay', ms(0, 120)], ['Decay', G(.3, 4.5, 's')], ['Modulate', pc], ['Vintage', B], ['Position', E('FRONT,REAR')], ['Level', lv], ['Lo Cut', lo], ['Hi Cut', hi], ['Lo Multi', G(.5, 2)], ['Hi Multi', G(.25, 1)]]],
  VRM: ['Vintage Room', 'Vintage Reverb', [['Rev Delay', ms(0, 200)], ['Decay', G(.1, 20, 's')], ['Room Size', pc], ['Density', L(1, 30)], ['ER Level', pc], ['Level', lv], ['Low Mult', G(.1, 10)], ['High Mult', G(.1, 10)], ['Low Cut', lo], ['High Cut', hi], ['ER Delay L', ms(0, 200)], ['ER Delay R', ms(0, 200)], ['Freeze', B]]],
  GATE: ['Gated Reverb', 'Reverb', [['Pre Delay', ms(0, 200)], ['Decay', w(140, 1000)], ['Attack', L(0, 30)], ['Density', L(1, 50)], ['Spread', pc], ['Level', lv], ['Lo Cut', lo], ['HiShv Fr', hi], ['HiShv Gn', L(-30, 0, .5, 'dB')], ['Diffuse', L(1, 30)]]],
  RVRS: ['Reverse Reverb', 'Reverb', [['Pre Delay', ms(0, 200)], ['Decay', w(140, 1000)], ['Rise', L(0, 50)], ['Diffuse', L(1, 30)], ['Spread', pc], ['Level', lv], ['Lo Cut', lo], ['HiShv Fr', hi], ['HiShv Gn', L(-30, 0, .5, 'dB')]]],
  DLY: ['Stereo Delay', 'Delay', [['Mix', pc], ['Time', ms(1, 3000)], ['Mode', E('ST,X,M-X')], ['Factor L', FAC], ['Factor R', FAC], ['Offset LR', ms(-100, 100)], ['Lo Cut', lo], ['Hi Cut', hi], ['Feed LoCut', lo], ['Feed L', pc], ['Feed R', pc], ['Feed HiCut', hi]]],
  '3TAP': ['3-Tap Delay', 'Delay', [['Time', ms(1, 3000)], ['Gain Base', pc], ['Pan Base', bi], ['Feedback', pc], ['Lo Cut', lo], ['Hi Cut', hi], ['Factor A', FAC], ['Gain A', pc], ['Pan A', bi], ['Factor B', FAC], ['Gain B', pc], ['Pan B', bi], ['X-Feed', B], ['Mono', B], ['Dry', B]]],
  '4TAP': ['Rhythm Delay', 'Delay', [['Time', ms(1, 3000)], ['Gain Base', pc], ['Feedback', pc], ['Lo Cut', lo], ['Hi Cut', hi], ['Spread', L(0, 6)], ['Factor A', FAC], ['Gain A', pc], ['Factor B', FAC], ['Gain B', pc], ['Factor C', FAC], ['Gain C', pc], ['X-Feed', B], ['Mono', B], ['Dry', B]]],
  CRS: ['Stereo Chorus', 'Modulation', [...mod, ['Wave', pc], ['Spread', pc]]],
  FLNG: ['Stereo Flanger', 'Modulation', [...mod, ['Feed LC', lo], ['Feed HC', hi], ['Feed', L(-90, 90, 2, '%')]]],
  PHAS: ['Stereo Phaser', 'Modulation', [['Speed', spd], ['Depth', pc], ['Reso', L(0, 80, 1, '%')], ['Base', L(0, 50)], ['Stages', L(2, 12)], ['Mix', pc], ['Wave', L(-50, 50)], ['Phase', ph], ['Env Mod', bi], ['Attack', w(10, 1000)], ['Hold', w(1, 2000)], ['Release', w(10, 1000)]]],
  DIMC: ['Dimension-C', 'Modulation', [['Active', B], ['Mode', E('MONO,ST')], ['Dry', B], ['Mode 1', B], ['Mode 2', B], ['Mode 3', B], ['Mode 4', B]]],
  FILT: ['Mood Filter', 'Filter', [['Speed', G(.05, 20, 'Hz')], ['Depth', pc], ['Reso', pc], ['Base', G(20, 15000, 'Hz')], ['Mode', E('LP,HP,BP,NO')], ['Mix', pc], ['Wave', E('TRI,SIN,SAW,SAW-,RMP,SQU,RND')], ['Phase', ph], ['Env Mod', bi], ['Attack', w(10, 250)], ['Release', w(10, 500)], ['Drive', pc], ['4 Pole', B], ['Sidechain', B]]],
  ROTA: ['Rotary Speaker', 'Modulation', [['Lo Speed', G(.1, 4, 'Hz')], ['Hi Speed', G(2, 10, 'Hz')], ['Accel', pc], ['Distance', pc], ['Balance', bi], ['Mix', pc], ['Stop', B], ['Slow', B]]],
  PAN: ['Tremolo/Panner', 'Modulation', [['Speed', spd], ['Phase', ph], ['Wave', L(-50, 50)], ['Depth', pc], ['Env Speed', pc], ['Env Depth', pc], ['Attack', w(10, 1000)], ['Hold', w(1, 2000)], ['Release', w(10, 1000)]]],
  SUB: ['Suboctaver', 'Pitch', [['Active', B], ['Range', E('LO,MID,HI')], ['Direct', pc], ['Octave -1', pc], ['Octave -2', pc]], 1],
  'D/RV': ['Delay+Chamber', 'Dual FX', [...dl, ...ch2]],
  'CR/R': ['Chorus+Chamber', 'Dual FX', [...mods(50, ['Wave', pc]), ['Balance', bi], ...ch2]],
  'FL/R': ['Flanger+Chamber', 'Dual FX', [...mods(20, ['Feed', L(-90, 90, 2, '%')]), ['Balance', bi], ...ch2]],
  'D/CR': ['Delay+Chorus', 'Dual FX', [...dl, ...mods(50, ['Wave', pc]), ['Mix', pc]]],
  'D/FL': ['Delay+Flanger', 'Dual FX', [...dl, ...mods(20, ['Feed', L(-90, 90, 2, '%')]), ['Mix', pc]]],
  MODD: ['Modulation Delay', 'Dual FX', [['Time', ms(1, 3000)], ['Delay', E('1,1/2,2/3,3/2')], ['Feed', pc], ['Low Cut', lo], ['Hi Cut', hi], ['Depth', pc], ['Rate', G(.05, 10, 'Hz')], ['Setup', E('PAR,SER')], ['Type', E('AMB,CLUB,HALL')], ['Decay', L(1, 10, .1)], ['Hi Damp', damp], ['Balance', bi], ['Mix', pc]]],
  GEQ2: ['Dual Graphic EQ', 'Equalizer', geq, 1], GEQ: ['Stereo Graphic EQ', 'Equalizer', geq], TEQ2: ['Dual TruEQ', 'Equalizer', geq, 1], TEQ: ['Stereo TruEQ', 'Equalizer', geq],
  DES2: ['Dual DeEsser', 'Dynamics', [['Lo Band A', L(0, 50)], ['Hi Band A', L(0, 50)], ['Voice A', E('FEM,MALE')], ['Lo Band B', L(0, 50)], ['Hi Band B', L(0, 50)], ['Voice B', E('FEM,MALE')]]], DES: ['Stereo DeEsser', 'Dynamics', [['Lo Band L', L(0, 50)], ['Hi Band L', L(0, 50)], ['Voice', E('FEM,MALE')], ['Lo Band R', L(0, 50)], ['Hi Band R', L(0, 50)], ['Mode', E('ST,M/S')]]],
  P1A: ['Stereo Xtec EQ1', 'Equalizer', p1a], P1A2: ['Dual Xtec EQ1', 'Equalizer', p1a, 1], PQ5: ['Stereo Xtec EQ5', 'Equalizer', pq5], PQ5S: ['Dual Xtec EQ5', 'Equalizer', pq5, 1],
  WAVD: ['Wave Designer', 'Dynamics', ['A', 'B'].flatMap(s => [['Attack ' + s, bi], ['Sustain ' + s, bi], ['Gain ' + s, L(-24, 24, .5, 'dB')]])],
  LIM: ['Precision Limiter', 'Dynamics', [['In Gain', L(0, 18, .5, 'dB')], ['Out Gain', L(-18, 18, .5, 'dB')], ['Squeeze', pc], ['Knee', x10], ['Attack', w(.05, 1)], ['Release', w(20, 2000)], ['Link', B], ['Autogain', B]]],
  CMB: ['Combinator', 'Dynamics', cmb], CMB2: ['Dual Combinator', 'Dynamics', cmb, 1], FAC: ['Fair Comp', 'Dynamics', fac], FAC1M: ['M/S Fair Comp', 'Dynamics', fac, 1], FAC2: ['Dual Fair Comp', 'Dynamics', fac, 1],
  LEC: ['Leisure Comp', 'Dynamics', lec], LEC2: ['Dual Leisure Comp', 'Dynamics', lec, 1], ULC: ['Ultimo Comp', 'Dynamics', ulc], ULC2: ['Dual Ultimo Comp', 'Dynamics', ulc, 1],
  ENH2: ['Dual Enhancer', 'Enhancer', enh, 1], ENH: ['Stereo Enhancer', 'Enhancer', enh], EXC2: ['Dual Exciter', 'Enhancer', exc, 1], EXC: ['Stereo Exciter', 'Enhancer', exc],
  IMG: ['Stereo Imager', 'Imaging', [['Balance', bi], ['Mono Pan', bi], ['Stereo Pan', bi], ['Shv Gain', L(0, 12, .5, 'dB')], ['Shv Freq', G(100, 1000, 'Hz')], ['Shv Q', G(1, 10)], ['Out Gain', lv]]],
  EDI: ['Edison EX1', 'Imaging', [['Active', B], ['Input', E('ST,M/S')], ['Output', E('ST,M/S')], ['ST Spread', L(-50, 50)], ['LMF Sprd', L(-50, 50)], ['Balance', L(-50, 50)], ['Center', L(-50, 50)], ['Out Gain', lv]]],
  SON: ['Sound Maxer', 'Enhancer', ['A', 'B'].flatMap(s => [['Active ' + s, B], ['Lo Cont ' + s, x10], ['Process ' + s, x10], ['Gain ' + s, lv]])],
  AMP2: ['Dual Guitar Amp', 'Amp', amp, 1], AMP: ['Stereo Guitar Amp', 'Amp', amp], DRV2: ['Dual Tube Stage', 'Amp', drv, 1], DRV: ['Stereo Tube Stage', 'Amp', drv],
  PIT2: ['Dual Pitch Shifter', 'Pitch', [...['1', '2'].flatMap(s => [['Semi ' + s, L(-12, 12)], ['Cent ' + s, L(-50, 50)], ['Delay ' + s, w(1, 500)], ['Gain ' + s, pc], ['Pan ' + s, bi]]), ['Hi Cut', G(2000, 20000, 'Hz')], ['Mix', pc]]], PIT: ['Stereo Pitch', 'Pitch', pit],
};
export const FXT = Object.keys(FX);
export const FXT2 = 'GEQ2,GEQ,TEQ2,TEQ,DES2,DES,P1A,P1A2,PQ5,PQ5S,WAVD,LIM,FAC,FAC1M,FAC2,LEC,LEC2,ULC,ULC2,ENH2,ENH,EXC2,EXC,IMG,EDI,SON,AMP2,AMP,DRV2,DRV,PHAS,FILT,PAN,SUB'.split(',');
const DEF = { 'Pre Delay': 20, 'Lo Cut': 80, 'Low Cut': 80, 'Hi Cut': 10000, Damping: 5000, Feedback: 30, Mix: 100, Time: 300, Diffuse: 25, Size: 24, Active: 1, 'Active A': 1, 'Active B': 1, Ratio: 5, Cabinet: 1, Direct: 100, Link: 1, Speed: 1, 'Feed HiCut': 8000, 'Factor A': 2, 'Factor B': 5, 'Factor C': 7, 'Factor L': 4, 'Factor R': 4, 'Feed L': 30, 'Feed R': 30, Input: -18, Output: -18, Mode: 1, 'Mode 2': 1, SBC: 1 };
export const fxDef = t => {
  const one = FX[t][2].map(([n, p]) => {
    const d = DEF[n];
    if (d !== undefined && d >= p.a && d <= p.b) return p.v(p.f(d));
    if (p.arc === 'mid') return p.v(.5);
    return p.en ? 0 : p.v(n === 'Decay' ? .45 : .3);
  });
  return FX[t][3] ? [...one, ...one] : one;
};
export const FXPRE = [['Big Concert', 'HALL'], ['Vocal Plate', 'PLAT'], ['Cathedral', 'VRM'], ['Echo Hangar', 'VRM'], ['Drum Treat', 'VREV'], ['Sound Stage', 'AMBI'], ["Phil's Drums", 'GATE'], ['Backwards', 'RVRS'], ['Memory Man', 'DLY'], ['Triplets', '3TAP'], ['Ping Pong', '4TAP'], ['Wide Chorus', 'CRS'], ['Jet Flanger', 'FLNG'], ['Slow Phase', 'PHAS'], ['Auto Wah', 'FILT'], ['Leslie', 'ROTA'], ['Vox Delay+Verb', 'D/RV'], ['Wedge GEQ', 'GEQ2'], ['Bus Glue', 'ULC'], ['Master Limit', 'LIM']];
