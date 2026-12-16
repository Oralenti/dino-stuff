// Millie's Adventures: an original dinosaur pack game for the iPad.
// Everything (art, sound, music) is made in code: no image or audio files.
'use strict';
(function () {

const TITLE = "Millie's Adventures";
const VERSION = '1.0.0';
const FONT = '"Chalkboard SE","Comic Sans MS","Marker Felt","Avenir Next",sans-serif';
const SAVE_KEY = 'dino-stuff-save-v1';

// ---------------------------------------------------------------- canvas
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const nameInput = document.getElementById('dinoName');
let W = 0, H = 0, DPR = 1, U = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  U = Math.min(W / 1024, H / 768);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
resize();

// ---------------------------------------------------------------- helpers
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- data
const COLORS = [
  { hex: '#6cc24a', spike: '#ffb347' }, // green
  { hex: '#ff9f43', spike: '#ffe066' }, // orange
  { hex: '#a77bdb', spike: '#ffd23f' }, // purple
  { hex: '#ff7eb6', spike: '#ffffff' }, // pink
  { hex: '#4fb3ff', spike: '#ffd23f' }, // blue
  { hex: '#ffd23f', spike: '#ff8c42' }, // yellow
  { hex: '#ff6161', spike: '#ffe066' }, // red
  { hex: '#2ec4b6', spike: '#ff9fc8' }, // teal
];
const palCache = {};
function palette(i) {
  if (palCache[i]) return palCache[i];
  const c = COLORS[i] || COLORS[0];
  return (palCache[i] = {
    body: c.hex, dark: shade(c.hex, -0.22), line: shade(c.hex, -0.6),
    belly: shade(c.hex, 0.55), spike: c.spike, heart: i === 3 ? '#ffffff' : '#ff4f9a',
  });
}
const PATTERNS = 4; // none, spots, stripes, hearts
const EXTRAS = ['', '\u{1F380}', '\u{1F3A9}', '\u{1F576}️', '\u{1F451}', '\u{1F33C}']; // bow, top hat, sunglasses, crown, daisy

const BIOMES = {
  jungle:  { ground: '#8fd16a', edge: '#3f8a3a', icon: '\u{1F334}', song: 'jungle',  kinds: ['bush', 'tree'] },
  desert:  { ground: '#f2d48a', edge: '#c2925a', icon: '\u{1F335}', song: 'desert',  kinds: ['rock', 'cactus'] },
  volcano: { ground: '#bf9d8c', edge: '#5d4037', icon: '\u{1F30B}', song: 'volcano', kinds: ['lava', 'darkrock'] },
};
const LEVELS = [
  { biome: 'jungle',  stage: 0, goal: 6,  time: 120, rivals: [1],             smart: 0.10, obstacles: 5,  w: 1900, h: 1300 },
  { biome: 'jungle',  stage: 0, goal: 9,  time: 120, rivals: [1, 2],          smart: 0.20, obstacles: 7,  w: 2000, h: 1400 },
  { biome: 'jungle',  stage: 0, goal: 12, time: 120, rivals: [1, 2, 3],       smart: 0.30, obstacles: 9,  w: 2100, h: 1450 },
  { biome: 'desert',  stage: 1, goal: 12, time: 120, rivals: [2, 3],          smart: 0.30, obstacles: 9,  w: 2200, h: 1500 },
  { biome: 'desert',  stage: 1, goal: 15, time: 120, rivals: [2, 3, 4],       smart: 0.40, obstacles: 11, w: 2300, h: 1550 },
  { biome: 'desert',  stage: 1, goal: 18, time: 125, rivals: [2, 3, 4, 5],    smart: 0.50, obstacles: 13, w: 2400, h: 1600 },
  { biome: 'volcano', stage: 2, goal: 18, time: 125, rivals: [3, 4, 5],       smart: 0.50, obstacles: 12, w: 2400, h: 1650 },
  { biome: 'volcano', stage: 2, goal: 22, time: 130, rivals: [3, 4, 5, 6],    smart: 0.60, obstacles: 14, w: 2500, h: 1700 },
  { biome: 'volcano', stage: 2, goal: 26, time: 135, rivals: [3, 4, 5, 6, 7], smart: 0.70, obstacles: 16, w: 2600, h: 1800 },
];
const STAGES = [
  { name: 'Baby Dino', speed: 175, turn: 5.4, r: 22, spacing: 30, baby: 0.55, height: 56 },
  { name: 'Raptor',    speed: 205, turn: 5.0, r: 26, spacing: 36, baby: 0.5,  height: 62 },
  { name: 'T. rex',    speed: 220, turn: 4.5, r: 32, spacing: 44, baby: 0.45, height: 90 },
];

// ---------------------------------------------------------------- save
function defaultSave() {
  return { beaten: 0, stars: [0, 0, 0, 0, 0, 0, 0, 0, 0], look: { color: 0, pattern: 1, extra: 1 },
    dinoName: '', muted: false, seenStage: 0, unlockAll: false, finaleSeen: false };
}
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && Array.isArray(s.stars)) {
      const d = defaultSave();
      return Object.assign(d, s, { look: Object.assign(d.look, s.look || {}) });
    }
  } catch (e) { /* ignore */ }
  return defaultSave();
}
let save = loadSave();
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const earnedStage = () => Math.min(2, Math.floor(save.beaten / 3));
const levelUnlocked = (i) => save.unlockAll || i <= save.beaten;

// ---------------------------------------------------------------- sound
const Snd = { ctx: null, master: null, music: null, fx: null, noise: null, song: null, step: 0, next: 0 };
function audioUnlock() {
  try {
    if (!Snd.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = new AC();
      Snd.ctx = c;
      Snd.master = c.createGain(); Snd.master.connect(c.destination);
      Snd.music = c.createGain(); Snd.music.gain.value = 0.5; Snd.music.connect(Snd.master);
      Snd.fx = c.createGain(); Snd.fx.gain.value = 0.9; Snd.fx.connect(Snd.master);
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      Snd.noise = buf;
      applyMute();
      Snd.next = c.currentTime + 0.1;
    }
    if (Snd.ctx.state !== 'running') Snd.ctx.resume();
  } catch (e) { /* no audio */ }
}
function applyMute() { if (Snd.master) Snd.master.gain.value = save.muted ? 0 : 1; }
function tone(f, dur, o) {
  o = o || {};
  const c = Snd.ctx; if (!c || save.muted) return;
  const t0 = o.at || c.currentTime + (o.delay || 0);
  const osc = c.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(f, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(o.dest || Snd.fx);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noise(dur, o) {
  o = o || {};
  const c = Snd.ctx; if (!c || save.muted || !Snd.noise) return;
  const t0 = c.currentTime + (o.delay || 0);
  const src = c.createBufferSource(); src.buffer = Snd.noise;
  const f = c.createBiquadFilter(); f.type = o.ftype || 'lowpass'; f.frequency.value = o.freq || 1000;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(Snd.fx);
  src.start(t0); src.stop(t0 + dur + 0.05);
}
const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', vol: 0.15 }); },
  pop() { tone(500, 0.09, { to: 1100, vol: 0.22 }); tone(1300, 0.06, { delay: 0.06, vol: 0.1, type: 'triangle' }); },
  boing() { tone(260, 0.3, { to: 120, type: 'triangle', vol: 0.25 }); },
  yay() { [0, 4, 7, 12].forEach((s, i) => tone(midi(72 + s), 0.13, { delay: i * 0.07, type: 'triangle', vol: 0.18 })); },
  oops() { tone(520, 0.18, { to: 340, type: 'triangle', vol: 0.2 }); tone(340, 0.25, { delay: 0.16, to: 250, type: 'triangle', vol: 0.2 }); },
  poof() { noise(0.3, { ftype: 'highpass', freq: 1400, vol: 0.22 }); tone(300, 0.2, { to: 900, vol: 0.08 }); },
  tick() { tone(1000, 0.05, { type: 'square', vol: 0.05 }); },
  win() { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(midi(67 + s), 0.2, { delay: i * 0.11, type: 'triangle', vol: 0.2 })); },
  lose() { [7, 5, 3, 0].forEach((s, i) => tone(midi(60 + s), 0.28, { delay: i * 0.22, type: 'triangle', vol: 0.17, to: midi(59 + s) })); },
  sparkle() { [0, 3, 7, 10, 14, 19].forEach((s, i) => tone(midi(84 + s), 0.12, { delay: i * 0.05, vol: 0.1 })); },
  roar(stage) {
    if (stage === 0) {
      tone(700, 0.12, { to: 1150, type: 'square', vol: 0.07 });
      tone(1150, 0.2, { delay: 0.11, to: 620, type: 'square', vol: 0.07 });
    } else if (stage === 1) {
      tone(460, 0.4, { to: 260, type: 'sawtooth', vol: 0.11 });
      noise(0.4, { freq: 2200, vol: 0.12 });
    } else {
      tone(150, 0.9, { to: 75, type: 'sawtooth', vol: 0.2 });
      tone(156, 0.9, { to: 80, type: 'square', vol: 0.07 });
      noise(0.9, { freq: 650, vol: 0.28 });
    }
  },
};
const SONGS = {
  title:   { bpm: 108, root: 60, mel: [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, null], bass: [0, 0, 5, 5, 7, 7, 0, 0] },
  jungle:  { bpm: 120, root: 62, mel: [0, 2, 4, 7, 4, 2, 0, null, 4, 7, 9, 7, 4, 2, 4, null], bass: [0, 0, 7, 7, 5, 5, 7, 7] },
  desert:  { bpm: 100, root: 57, mel: [0, 3, 5, 7, 10, 7, 5, 3, 0, null, 3, 5, 3, 0, -2, null], bass: [0, 0, 0, 0, 5, 5, 7, 7] },
  volcano: { bpm: 132, root: 55, mel: [0, null, 0, 3, 5, null, 7, 5, 3, null, 3, 5, 7, 10, 7, 5], bass: [0, 0, 0, 0, -2, -2, 3, 3] },
  finale:  { bpm: 124, root: 60, mel: [0, 4, 7, 12, 7, 12, 16, 12, 9, 12, 16, 19, 16, 12, 7, null], bass: [0, 0, 5, 5, 7, 7, 0, 0] },
};
function setSong(n) {
  if (Snd.song === n) return;
  Snd.song = n; Snd.step = 0;
  if (Snd.ctx) Snd.next = Snd.ctx.currentTime + 0.15;
}
function musicTick() {
  const c = Snd.ctx;
  if (!c || !Snd.song || save.muted || c.state !== 'running') return;
  const s = SONGS[Snd.song];
  const st = 60 / s.bpm / 2;
  if (Snd.next < c.currentTime) Snd.next = c.currentTime + 0.05;
  while (Snd.next < c.currentTime + 0.25) {
    const i = Snd.step;
    const m = s.mel[i % s.mel.length];
    if (m !== null) tone(midi(s.root + 12 + m), st * 0.9, { at: Snd.next, type: 'triangle', vol: 0.06, dest: Snd.music });
    if (i % 2 === 0) {
      const b = s.bass[(i / 2) % s.bass.length];
      tone(midi(s.root - 12 + b), st * 1.8, { at: Snd.next, vol: 0.11, dest: Snd.music });
    }
    Snd.step++; Snd.next += st;
  }
}

// ---------------------------------------------------------------- drawing primitives
function rrPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function ell(x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function fs(c) { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); }
function text(str, x, y, size, color, o) {
  o = o || {};
  ctx.font = (o.weight || 700) + ' ' + Math.round(size) + 'px ' + FONT;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.base || 'middle';
  if (o.outline) {
    ctx.lineWidth = o.ow || size * 0.2; ctx.strokeStyle = o.outline; ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function emoji(e, x, y, size) {
  ctx.font = Math.round(size) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
  ctx.fillText(e, x, y);
}
function heartPath(x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.4);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.3, x - s * 0.5, y - s * 1.1, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.1, y - s * 0.3, x, y + s * 0.4);
  ctx.closePath();
}
function starPath(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (rot || 0) - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------- dinosaurs
const SPOTS = [[-0.5, -0.35, 0.26], [0.12, -0.6, 0.22], [0.5, -0.1, 0.2], [-0.12, 0.15, 0.18], [-0.78, 0.12, 0.16]];
function drawPattern(kind, cx, cy, rx, ry, pal) {
  if (kind === 1) {
    ctx.fillStyle = pal.dark;
    for (const s of SPOTS) { circ(cx + s[0] * rx, cy + s[1] * ry, s[2] * ry); ctx.fill(); }
  } else if (kind === 2) {
    ctx.fillStyle = pal.dark;
    for (let k = -3; k <= 3; k++) {
      ctx.save(); ctx.translate(cx + k * rx * 0.36, cy); ctx.rotate(0.3);
      ctx.fillRect(-rx * 0.08, -ry * 1.6, rx * 0.16, ry * 3.2);
      ctx.restore();
    }
  } else if (kind === 3) {
    ctx.fillStyle = pal.heart;
    for (const s of SPOTS) { heartPath(cx + s[0] * rx, cy + s[1] * ry, s[2] * ry * 1.15); ctx.fill(); }
  }
}
function patterned(look, pal, pathFn, cx, cy, rx, ry) {
  if (!look.pattern) return;
  ctx.save(); pathFn(); ctx.clip();
  drawPattern(look.pattern, cx, cy, rx, ry, pal);
  ctx.restore();
  pathFn(); ctx.stroke();
}
function eye(x, y, r, blink) {
  if (blink) {
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.7, x + r, y); ctx.stroke();
    return;
  }
  circ(x, y, r); fs('#ffffff');
  circ(x + r * 0.28, y + r * 0.05, r * 0.58); ctx.fillStyle = '#222'; ctx.fill();
  circ(x + r * 0.48, y - r * 0.22, r * 0.22); ctx.fillStyle = '#fff'; ctx.fill();
}
function limb(pts, col, w, pal) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = pal.line; ctx.lineWidth = w + 5; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  ctx.restore();
}
function spike(x, y, s, pal) {
  ctx.beginPath(); ctx.moveTo(x - s, y + s); ctx.lineTo(x, y - s * 1.2); ctx.lineTo(x + s, y + s); ctx.closePath();
  fs(pal.spike);
}
function babyDino(pal, look, by, la, lb, blink) {
  ctx.beginPath(); ctx.moveTo(-13, -24 + by); ctx.quadraticCurveTo(-30, -26 + by, -40, -13 + by);
  ctx.quadraticCurveTo(-26, -8 + by, -12, -11 + by); ctx.closePath(); fs(pal.body);
  rrPath(-11 + lb, -13, 10, 13, 4.5); fs(pal.dark);
  spike(-12, -31 + by, 4.5, pal); spike(-3, -34.5 + by, 4.5, pal); spike(6, -34 + by, 4.5, pal);
  const bp = () => ell(0, -20 + by, 21, 15.5);
  bp(); fs(pal.body); patterned(look, pal, bp, 0, -20 + by, 21, 15.5);
  ell(6, -15 + by, 11, 8.5); ctx.fillStyle = pal.belly; ctx.fill();
  rrPath(3 + la, -13, 10, 13, 4.5); fs(pal.body);
  circ(21, -37 + by, 16.5); fs(pal.body);
  circ(27, -29 + by, 4); ctx.fillStyle = 'rgba(255,110,140,0.45)'; ctx.fill();
  eye(25, -40 + by, 6.5, blink);
  circ(35.5, -37 + by, 1.3); ctx.fillStyle = pal.line; ctx.fill();
  ctx.beginPath(); ctx.arc(30, -34 + by, 5, 0.25 * Math.PI, 0.8 * Math.PI); ctx.stroke();
}
function raptorDino(pal, look, by, la, lb, blink) {
  ctx.beginPath(); ctx.moveTo(-14, -33 + by); ctx.quadraticCurveTo(-46, -44 + by, -70, -34 + by);
  ctx.quadraticCurveTo(-44, -24 + by, -12, -19 + by); ctx.closePath(); fs(pal.body);
  limb([[-3, -22 + by], [-8 + lb * 0.5, -10], [-2 + lb, 0], [6 + lb, 0]], pal.dark, 6, pal);
  const bp = () => ell(0, -27 + by, 24, 13.5, -0.12);
  bp(); fs(pal.body); patterned(look, pal, bp, 0, -27 + by, 24, 13.5);
  ell(6, -22 + by, 13, 7, -0.12); ctx.fillStyle = pal.belly; ctx.fill();
  ell(18, -38 + by, 8, 13, 0.55); fs(pal.body);
  limb([[5, -21 + by], [1 + la * 0.5, -10], [7 + la, 0], [15 + la, 0]], pal.body, 6.5, pal);
  limb([[17, -29 + by], [22, -22 + by], [26, -24 + by]], pal.dark, 4, pal);
  ell(14, -54 + by, 3.5, 7, -0.7); fs(pal.spike);
  ell(19, -57 + by, 3.8, 7.5, -0.5); fs(pal.spike);
  ell(25, -57 + by, 3.5, 7, -0.3); fs(pal.spike);
  ell(31, -46 + by, 17, 10.5, -0.08); fs(pal.body);
  ctx.beginPath(); ctx.moveTo(32, -40 + by); ctx.quadraticCurveTo(40, -36 + by, 46, -41 + by); ctx.stroke();
  eye(32, -49 + by, 5.2, blink);
  circ(44.5, -49 + by, 1.2); ctx.fillStyle = pal.line; ctx.fill();
}
function trexDino(pal, look, by, la, lb, blink) {
  ctx.beginPath(); ctx.moveTo(-20, -46 + by); ctx.quadraticCurveTo(-58, -46 + by, -80, -26 + by);
  ctx.quadraticCurveTo(-50, -18 + by, -18, -18 + by); ctx.closePath(); fs(pal.body);
  ell(-8, -22 + by, 12, 15); fs(pal.dark);
  rrPath(-16 + lb, -9, 18, 9, 4.5); fs(pal.dark);
  spike(-18, -54 + by, 6, pal); spike(-7, -59 + by, 6, pal); spike(4, -60 + by, 6, pal);
  const bp = () => ell(0, -38 + by, 30, 22, -0.3);
  bp(); fs(pal.body); patterned(look, pal, bp, 0, -38 + by, 30, 22);
  ell(10, -31 + by, 15, 13, -0.3); ctx.fillStyle = pal.belly; ctx.fill();
  ell(4, -20 + by, 12, 14); fs(pal.body);
  rrPath(-2 + la, -9, 19, 9, 4.5); fs(pal.body);
  limb([[24, -40 + by], [30, -35 + by], [33, -37 + by]], pal.body, 4, pal);
  rrPath(14, -86 + by, 46, 30, 13); fs(pal.body);
  rrPath(20, -63 + by, 36, 11, 5.5); fs(pal.belly);
  ctx.fillStyle = '#ffffff';
  for (let tx = 25; tx <= 49; tx += 6) {
    ctx.beginPath(); ctx.moveTo(tx, -62 + by); ctx.lineTo(tx + 3, -57.5 + by); ctx.lineTo(tx + 6, -62 + by); ctx.closePath(); ctx.fill();
  }
  circ(48, -66 + by, 4); ctx.fillStyle = 'rgba(255,110,140,0.4)'; ctx.fill();
  eye(42, -76 + by, 5.5, blink);
  ctx.beginPath(); ctx.moveTo(36, -84 + by); ctx.lineTo(48, -83 + by); ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 2.6;
  circ(56, -79 + by, 1.6); ctx.fillStyle = pal.line; ctx.fill();
}
const ANCH = [
  { top: [19, -58], eye: [27, -40], ear: [9, -48], s: 1 },
  { top: [28, -60], eye: [34, -49], ear: [18, -58], s: 0.9 },
  { top: [36, -90], eye: [44, -76], ear: [22, -86], s: 1.15 },
];
function drawExtra(stage, e, by) {
  const a = ANCH[stage];
  ctx.save();
  if (e === 1 || e === 5) { ctx.translate(a.ear[0], a.ear[1] + by); ctx.rotate(-0.35); emoji(EXTRAS[e], 0, 0, 20 * a.s); }
  else if (e === 2) { ctx.translate(a.top[0], a.top[1] + by); ctx.rotate(0.15); emoji(EXTRAS[e], 0, 0, 26 * a.s); }
  else if (e === 3) { emoji(EXTRAS[e], a.eye[0] + 2, a.eye[1] + by + 1, 21 * a.s); }
  else if (e === 4) { ctx.translate(a.top[0], a.top[1] + by + 2); ctx.rotate(0.1); emoji(EXTRAS[e], 0, 0, 24 * a.s); }
  ctx.restore();
}
// o: {scale, face, phase, moving, blink, extra, alpha, shadow}
function drawDino(x, y, stage, look, o) {
  o = o || {};
  const sc = o.scale || 1;
  const pal = palette(look.color);
  ctx.save();
  ctx.translate(x, y);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ell(0, 1 * sc, [24, 30, 40][stage] * sc, 6.5 * sc); ctx.fill();
  }
  ctx.scale((o.face || 1) * sc, sc);
  const ph = o.phase || 0, mv = o.moving ? 1 : 0;
  const by = mv ? -Math.abs(Math.sin(ph)) * 3 : Math.sin(ph * 0.3) * 1.2;
  const la = Math.sin(ph) * 5 * mv, lb = -la;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = pal.line;
  if (stage === 0) babyDino(pal, look, by, la, lb, o.blink);
  else if (stage === 1) raptorDino(pal, look, by, la, lb, o.blink);
  else trexDino(pal, look, by, la, lb, o.blink);
  if (o.extra !== false && look.extra > 0) drawExtra(stage, look.extra, by);
  ctx.restore();
}
function drawEgg(x, y, t, sc) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ell(0, 1, 12, 4); ctx.fill();
  ctx.rotate(Math.sin(t * 3 + x * 0.01) * 0.1);
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#b49a6a';
  ell(0, -14, 11, 14); fs('#fff8e8');
  ctx.fillStyle = '#7cc6ff';
  circ(-4, -18, 3); ctx.fill(); circ(4, -10, 2.6); ctx.fill(); circ(3.5, -22, 2); ctx.fill(); circ(-3, -7, 1.8); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- UI widgets
let buttons = [];
let pressedId = null, pressedPointer = null;
function button(id, x, y, w, h, label, o, onTap) {
  o = o || {};
  const col = o.color || '#ffb703';
  const down = pressedId === id;
  const dy = down ? 5 * U : 0;
  const r = o.r !== undefined ? o.r : Math.min(w, h) * 0.3;
  ctx.save();
  if (o.disabled) ctx.globalAlpha *= 0.45;
  rrPath(x, y + 7 * U, w, h, r); ctx.fillStyle = shade(col, -0.35); ctx.fill();
  rrPath(x, y + dy, w, h, r); ctx.fillStyle = o.selected ? shade(col, 0.15) : col; ctx.fill();
  ctx.lineWidth = (o.selected ? 7 : 3.5) * U; ctx.strokeStyle = o.selected ? '#ffffff' : shade(col, -0.45); ctx.stroke();
  rrPath(x + 7 * U, y + dy + 5 * U, w - 14 * U, h * 0.32, r * 0.6); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  if (o.draw) o.draw(x + w / 2, y + h / 2 + dy);
  if (label) {
    if (o.emoji) emoji(label, x + w / 2, y + h / 2 + dy + 2 * U, o.size || h * 0.5);
    else text(label, x + w / 2, y + h / 2 + dy + 2 * U, o.size || h * 0.42, o.textColor || '#ffffff', { outline: shade(col, -0.5) });
  }
  ctx.restore();
  if (!o.disabled && onTap) buttons.push({ id, x, y, w, h: h + 7 * U, onTap });
}
function hitButton(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}
function panel(x, y, w, h, col) {
  rrPath(x, y + 10 * U, w, h, 36 * U); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill();
  rrPath(x, y, w, h, 36 * U); ctx.fillStyle = col || '#fff6dc'; ctx.fill();
  ctx.lineWidth = 6 * U; ctx.strokeStyle = '#e0b96a'; ctx.stroke();
}
function muteButton() {
  const s = 74 * U;
  button('mute', W - s - 20 * U, 18 * U, s, s, save.muted ? '\u{1F507}' : '\u{1F50A}', { color: '#ffffff', emoji: true, size: s * 0.5 }, () => {
    save.muted = !save.muted; store(); applyMute();
    if (!save.muted) Snd.next = Snd.ctx ? Snd.ctx.currentTime + 0.1 : 0;
  });
}
function drawStars(cx, y, n, size, t0, t) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * size * 2.3;
    const appear = t === undefined ? 1 : clamp((t - t0 - i * 0.35) * 4, 0, 1);
    const filled = i < n && appear > 0;
    const s = size * (filled ? 0.6 + 0.4 * Math.sin(appear * Math.PI * 0.5) + (appear < 1 ? 0.3 * Math.sin(appear * Math.PI) : 0) : 1);
    starPath(x, y - (i === 1 ? size * 0.35 : 0), s, 0);
    ctx.fillStyle = filled ? '#ffd23f' : '#d9cdb5'; ctx.fill();
    ctx.lineWidth = 4 * U; ctx.strokeStyle = filled ? '#c77d00' : '#b8a888'; ctx.stroke();
  }
}

// ---------------------------------------------------------------- particles
let uiParts = [];
function confetti(n) {
  const cols = ['#ff6161', '#ffd23f', '#4fb3ff', '#6cc24a', '#ff7eb6', '#a77bdb'];
  for (let i = 0; i < n; i++) {
    uiParts.push({ x: rnd(0, W), y: rnd(-H * 0.5, -10), vx: rnd(-60, 60), vy: rnd(120, 260), rot: rnd(0, 6), vr: rnd(-6, 6),
      life: rnd(3, 5), col: pick(cols), w: rnd(8, 14) * U, h: rnd(5, 9) * U, star: Math.random() < 0.25 });
  }
}
function updateUiParts(dt) {
  for (const p of uiParts) { p.x += p.vx * dt; p.y += p.vy * dt * U; p.rot += p.vr * dt; p.life -= dt; }
  uiParts = uiParts.filter((p) => p.life > 0 && p.y < H + 40);
}
function drawUiParts() {
  for (const p of uiParts) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col;
    if (p.star) { starPath(0, 0, p.w, 0); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the world
let world = null;
let cam = { x: 0, y: 0 };
let Z = 1;
let packId = 1;
let steerId = null, steerX = 0, steerY = 0;
const keys = {};

function newBaby(x, y) { return { x, y, face: 1, phase: Math.random() * 6, joining: false, pop: 0 }; }
function makePack(isPlayer, x, y, stage, look, n, angle) {
  const st = STAGES[stage];
  const p = { id: packId++, isPlayer, x, y, angle, stage, look, babies: [], path: [], r: st.r, speed: st.speed, turn: st.turn,
    phase: Math.random() * 6, alive: true, respawnT: 0, invuln: 0, clashCD: 0, chaseCD: 0, think: 0, tx: x, ty: y,
    mode: 'wander', face: Math.cos(angle) < 0 ? -1 : 1, blinkT: rnd(1, 4), blink: 0, pop: 0 };
  const w = world;
  for (let k = Math.ceil(((n + 2) * st.spacing) / 6); k >= 1; k--) {
    p.path.push({ x: clamp(x - Math.cos(angle) * k * 6, 0, w.w), y: clamp(y - Math.sin(angle) * k * 6, 0, w.h) });
  }
  for (let i = 0; i < n; i++) {
    const b = newBaby(clamp(x - Math.cos(angle) * (i + 1) * st.spacing, 0, w.w), clamp(y - Math.sin(angle) * (i + 1) * st.spacing, 0, w.h));
    b.pop = 1; p.babies.push(b);
  }
  return p;
}
function freeSpot(minFromPlayer, tries) {
  const w = world;
  let best = null, bestD = -1;
  for (let k = 0; k < (tries || 40); k++) {
    const x = rnd(140, w.w - 140), y = rnd(160, w.h - 120);
    let ok = true;
    for (const o of w.obstacles) if (dist(x, y, o.x, o.y) < o.r + 70) { ok = false; break; }
    if (!ok) continue;
    const d = w.player ? dist(x, y, w.player.x, w.player.y) : 1e9;
    if (d >= minFromPlayer) return { x, y };
    if (d > bestD) { bestD = d; best = { x, y }; }
  }
  return best || { x: w.w / 2, y: w.h / 2 };
}
function startLevel(i) {
  const L = LEVELS[i];
  const B = BIOMES[L.biome];
  const rng = mulberry32(4242 + i * 97);
  const r = (a, b) => a + rng() * (b - a);
  world = { i, L, B, w: L.w, h: L.h, obstacles: [], eggs: [], packs: [], parts: [], floaters: [], deco: [], border: [],
    time: L.time, t: 0, phase: 'intro', phaseT: 0, eggTimer: 0, lastTick: 99, player: null, stars: 0, rivalCap: Math.max(3, Math.ceil(L.goal * 0.4)) };
  const w = world;
  const cx = w.w / 2, cy = w.h / 2;
  // obstacles (same layout every try of a level)
  let guard = 0;
  while (w.obstacles.length < L.obstacles && guard++ < 500) {
    const kind = B.kinds[Math.floor(rng() * B.kinds.length)];
    const rad = kind === 'lava' ? r(60, 95) : r(38, 70);
    const x = r(160, w.w - 160), y = r(180, w.h - 140);
    if (dist(x, y, cx, cy) < 260 + rad) continue;
    if (w.obstacles.some((o) => dist(x, y, o.x, o.y) < o.r + rad + 110)) continue;
    const o = { x, y, r: rad, kind, sy: kind === 'lava' ? 0.72 : 1, seed: rng() * 100 };
    if (kind === 'rock' || kind === 'darkrock') {
      o.pts = [];
      for (let k = 0; k < 9; k++) o.pts.push(r(0.85, 1.1));
    }
    w.obstacles.push(o);
  }
  // ground decorations
  const nd = Math.floor((w.w * w.h) / 26000);
  for (let k = 0; k < nd; k++) w.deco.push({ x: r(0, w.w), y: r(0, w.h), v: rng(), s: r(0.7, 1.3) });
  // border
  for (let x = 0; x <= w.w; x += 64) { w.border.push({ x, y: -14, s: r(0.8, 1.2) }); w.border.push({ x, y: w.h + 26, s: r(0.8, 1.2) }); }
  for (let y = 50; y <= w.h; y += 64) { w.border.push({ x: -18, y, s: r(0.8, 1.2) }); w.border.push({ x: w.w + 18, y, s: r(0.8, 1.2) }); }
  // packs
  const stage = Math.max(earnedStage(), L.stage);
  w.player = makePack(true, cx, cy, stage, save.look, 0, 0);
  w.packs.push(w.player);
  const used = [save.look.color];
  L.rivals.forEach((n) => {
    const s = freeSpot(520);
    let c; do { c = Math.floor(Math.random() * COLORS.length); } while (used.includes(c) && used.length < COLORS.length);
    used.push(c);
    const look = { color: c, pattern: Math.floor(Math.random() * 3), extra: 0 };
    const p = makePack(false, s.x, s.y, L.stage, look, n, rnd(0, TAU));
    p.pop = 1; w.packs.push(p);
  });
  w.player.pop = 1;
  w.eggTarget = 10 + 2 * L.rivals.length;
  for (let k = 0; k < w.eggTarget; k++) spawnEgg(true);
  cam.x = cx; cam.y = cy;
  steerId = null;
  setSong(null);
}
function spawnEgg(initial) {
  const w = world;
  for (let k = 0; k < 30; k++) {
    const x = rnd(90, w.w - 90), y = rnd(110, w.h - 70);
    if (w.obstacles.some((o) => dist(x, y, o.x, o.y) < o.r + 40)) continue;
    if (!initial && w.packs.some((p) => p.alive && dist(x, y, p.x, p.y) < 160)) continue;
    if (initial && dist(x, y, w.w / 2, w.h / 2) < 80) continue;
    w.eggs.push({ x, y, pop: initial ? 1 : 0 });
    return;
  }
}
function burst(x, y, kind, n, col) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), s = rnd(60, 220);
    world.parts.push({ x, y: y - 20, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, g: kind === 'star' ? 0 : 300,
      life: rnd(0.5, 0.9), max: 0.9, kind, col, rot: rnd(0, 6), vr: rnd(-8, 8), size: rnd(5, 10) });
  }
}
function floater(x, y, str, col) { world.floaters.push({ x, y, str, col: col || '#ffffff', t: 0 }); }

function layoutTrail(p) {
  const sp = STAGES[p.stage].spacing;
  const n = p.babies.length;
  let px = p.x, py = p.y, acc = 0, k = 0, target = sp, cut = -1;
  const need = (n + 2) * sp + 40;
  for (let j = p.path.length - 1; j >= 0; j--) {
    const q = p.path[j];
    const dx = q.x - px, dy = q.y - py;
    const seg = Math.hypot(dx, dy);
    if (seg > 0.0001) {
      while (k < n && acc + seg >= target) {
        const t = (target - acc) / seg;
        p.babies[k].tx = px + dx * t; p.babies[k].ty = py + dy * t;
        k++; target += sp;
      }
    }
    acc += seg; px = q.x; py = q.y;
    if (acc > need && cut < 0) cut = j;
  }
  for (; k < n; k++) { p.babies[k].tx = px; p.babies[k].ty = py; }
  if (cut > 0) p.path.splice(0, cut);
}
function updateBabies(p, dt) {
  layoutTrail(p);
  for (const b of p.babies) {
    const dx = b.tx - b.x, dy = b.ty - b.y;
    const d = Math.hypot(dx, dy);
    let step = d * Math.min(1, dt * 12);
    if (b.joining) { step = Math.min(d, 420 * dt); if (d < 24) b.joining = false; }
    if (d > 0.01) {
      b.x += (dx / d) * step; b.y += (dy / d) * step;
      if (Math.abs(dx) > 0.6) b.face = dx < 0 ? -1 : 1;
    }
    b.moving = step > 30 * dt;
    b.phase += dt * (b.moving ? 16 : 2);
    b.pop = Math.min(1, b.pop + dt * 4);
  }
}
function steerPack(p, desired, dt, mul) {
  const d = angDiff(p.angle, desired);
  const m = p.turn * dt;
  p.angle += clamp(d, -m, m);
  const sp = p.speed * mul;
  p.x += Math.cos(p.angle) * sp * dt;
  p.y += Math.sin(p.angle) * sp * dt;
  p.phase += (dt * sp) / 10;
  const c = Math.cos(p.angle);
  if (c > 0.15) p.face = 1; else if (c < -0.15) p.face = -1;
}
function collidePack(p) {
  const w = world;
  let hit = false;
  if (p.x < 40) { p.x = 40; hit = true; }
  if (p.x > w.w - 40) { p.x = w.w - 40; hit = true; }
  if (p.y < 70) { p.y = 70; hit = true; }
  if (p.y > w.h - 25) { p.y = w.h - 25; hit = true; }
  for (const o of w.obstacles) {
    const dx = p.x - o.x, dy = (p.y - o.y) / o.sy;
    const d = Math.hypot(dx, dy);
    const min = o.r + p.r * 0.5;
    if (d < min) {
      const nx = d > 0.001 ? dx / d : 1, ny = d > 0.001 ? dy / d : 0;
      p.x = o.x + nx * min; p.y = o.y + ny * min * o.sy;
      hit = true;
    }
  }
  return hit;
}
function recordPath(p) {
  const last = p.path[p.path.length - 1];
  if (!last || dist(last.x, last.y, p.x, p.y) >= 4) p.path.push({ x: p.x, y: p.y });
}
function toWorld(sx, sy) { return { x: (sx - W / 2) / Z + cam.x, y: (sy - H / 2) / Z + cam.y }; }

function updatePlayer(p, dt) {
  let desired = p.angle;
  if (steerId !== null) {
    const t = toWorld(steerX, steerY);
    if (dist(p.x, p.y - 20, t.x, t.y) > 14) desired = Math.atan2(t.y - (p.y - 20), t.x - p.x);
  }
  const kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
  const ky = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.w ? 1 : 0);
  if (kx || ky) desired = Math.atan2(ky, kx);
  steerPack(p, desired, dt, 1);
  collidePack(p);
  recordPath(p);
}
function updateRival(p, dt) {
  const w = world, L = w.L, pl = w.player;
  p.think -= dt; p.chaseCD -= dt;
  if (p.think <= 0) {
    p.think = rnd(0.25, 0.5);
    const dpl = dist(p.x, p.y, pl.x, pl.y);
    const mine = p.babies.length, theirs = pl.babies.length;
    if (dpl < 400 && pl.invuln <= 0 && p.chaseCD <= 0 && mine >= theirs + 2 && Math.random() < 0.1 + L.smart * 0.6) p.mode = 'chase';
    else if (dpl < 300 && mine < theirs && Math.random() < 0.25 + L.smart * 0.6) p.mode = 'flee';
    else if (mine < w.rivalCap && w.eggs.length) {
      let best = null, bd = 1e9;
      for (const e of w.eggs) { const d = dist(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
      if (best && bd < 700) { p.mode = 'egg'; p.tx = best.x; p.ty = best.y; }
      else if (p.mode !== 'wander') { p.mode = 'wander'; p.tx = rnd(150, w.w - 150); p.ty = rnd(150, w.h - 150); }
    } else if (p.mode !== 'wander') { p.mode = 'wander'; p.tx = rnd(150, w.w - 150); p.ty = rnd(150, w.h - 150); }
    if (p.mode === 'wander' && dist(p.x, p.y, p.tx, p.ty) < 80) { p.tx = rnd(150, w.w - 150); p.ty = rnd(150, w.h - 150); }
  }
  if (p.mode === 'chase') {
    if (pl.invuln > 0) { p.mode = 'wander'; p.think = 0.6; }
    p.tx = pl.x + Math.cos(pl.angle) * 70 * L.smart; p.ty = pl.y + Math.sin(pl.angle) * 70 * L.smart;
  } else if (p.mode === 'flee') {
    p.tx = clamp(p.x + (p.x - pl.x), 120, w.w - 120); p.ty = clamp(p.y + (p.y - pl.y), 120, w.h - 120);
  }
  let desired = Math.atan2(p.ty - p.y, p.tx - p.x);
  const ax = p.x + Math.cos(desired) * 80, ay = p.y + Math.sin(desired) * 80;
  for (const o of w.obstacles) {
    if (dist(ax, ay, o.x, o.y) < o.r + p.r + 10) {
      desired += angDiff(desired, Math.atan2(o.y - p.y, o.x - p.x)) > 0 ? -1.1 : 1.1;
      break;
    }
  }
  steerPack(p, desired, dt, 0.74 + 0.16 * L.smart);
  if (collidePack(p) && p.mode !== 'chase') { p.mode = 'wander'; p.tx = rnd(150, w.w - 150); p.ty = rnd(150, w.h - 150); p.think = 1; }
  recordPath(p);
}
function headTop(p) { return p.y - STAGES[p.stage].height; }
function touchesLine(head, other) {
  const rr = head.r * 0.6 + 14;
  for (const b of other.babies) if (b.pop > 0.9 && !b.joining && dist(head.x, head.y, b.x, b.y) < rr) return true;
  return false;
}
function checkClashes() {
  const ps = world.packs.filter((p) => p.alive && p.pop > 0.9);
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const A = ps[i], B = ps[j];
      if (!A.alive || !B.alive || A.clashCD > 0 || B.clashCD > 0) continue;
      if ((A.isPlayer && A.invuln > 0) || (B.isPlayer && B.invuln > 0)) continue;
      const touch = dist(A.x, A.y, B.x, B.y) < (A.r + B.r) * 0.85 || touchesLine(A, B) || touchesLine(B, A);
      if (touch) resolveClash(A, B);
    }
  }
}
function bounce(A, B) {
  const a = Math.atan2(B.y - A.y, B.x - A.x);
  A.x -= Math.cos(a) * 34; A.y -= Math.sin(a) * 34; A.angle = a + Math.PI;
  B.x += Math.cos(a) * 34; B.y += Math.sin(a) * 34; B.angle = a;
  collidePack(A); collidePack(B);
}
function transfer(from, to, n) {
  const moved = from.babies.splice(from.babies.length - n, n);
  for (const b of moved) { b.joining = true; to.babies.push(b); }
  for (const b of moved) burst(b.x, b.y, 'heart', 1, '#ff6fa8');
}
function poof(p) {
  p.alive = false; p.respawnT = 4.5;
  burst(p.x, p.y - 20, 'leaf', 16, '#58b947');
  burst(p.x, p.y - 20, 'leaf', 8, '#9be07a');
}
function resolveClash(A, B) {
  const w = world;
  const a = A.babies.length, b = B.babies.length;
  A.clashCD = B.clashCD = 0.8;
  const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
  const involved = A.isPlayer || B.isPlayer;
  // Computer packs only bump each other: if they could win babies from each other,
  // one of them would snowball into a giant pack nobody can catch.
  if (a === b || !involved) {
    bounce(A, B);
    burst(mx, my, 'star', 6, '#ffe066');
    if (involved) sfx.boing();
    return;
  }
  const win = a > b ? A : B, lose = a > b ? B : A;
  if (lose.isPlayer) {
    const n = Math.ceil(lose.babies.length / 2);
    if (n > 0) transfer(lose, win, n);
    lose.invuln = 2.5; win.chaseCD = 7; win.mode = 'wander'; win.think = 1;
    bounce(win, lose);
    sfx.oops();
    floater(lose.x, headTop(lose) - 10, 'Oops!', '#ffe066');
  } else {
    const n = lose.babies.length;
    if (n > 0) transfer(lose, win, n);
    poof(lose);
    if (involved) {
      sfx.poof(); setTimeout(() => sfx.yay(), 120);
      if (n > 0) floater(win.x, headTop(win) - 10, '+' + n, '#ffffff');
    }
  }
  if (w.player.babies.length >= w.L.goal) winLevel();
}
function respawnRival(p, idx) {
  const w = world;
  const s = freeSpot(600);
  const np = makePack(false, s.x, s.y, p.stage, p.look, Math.floor(rnd(0, 3)), rnd(0, TAU));
  np.pop = 0;
  w.packs[idx] = np;
  burst(s.x, s.y - 20, 'star', 6, '#ffffff');
}
function updateWorld(dt) {
  const w = world;
  w.t += dt; w.phaseT += dt;
  for (const p of w.packs) {
    p.blinkT -= dt;
    if (p.blinkT < 0) { p.blink = 0.12; p.blinkT = rnd(2, 5); }
    p.blink -= dt;
  }
  if (w.phase === 'run') {
    w.time -= dt;
    if (w.time <= 10 && Math.ceil(w.time) < w.lastTick && w.time > 0) { w.lastTick = Math.ceil(w.time); sfx.tick(); }
    const pl = w.player;
    updatePlayer(pl, dt);
    pl.invuln = Math.max(0, pl.invuln - dt);
    w.packs.forEach((p, idx) => {
      p.clashCD -= dt;
      p.pop = Math.min(1, p.pop + dt * 3);
      if (!p.alive) { p.respawnT -= dt; if (p.respawnT <= 0) respawnRival(p, idx); return; }
      if (!p.isPlayer) updateRival(p, dt);
    });
    // eggs
    for (const p of w.packs) {
      if (!p.alive) continue;
      for (let k = w.eggs.length - 1; k >= 0; k--) {
        const e = w.eggs[k];
        if (e.pop < 0.8) continue;
        if (dist(p.x, p.y, e.x, e.y) < p.r + 20) {
          w.eggs.splice(k, 1);
          if (!p.isPlayer && p.babies.length >= w.rivalCap) { w.eggs.push(e); continue; }
          const tail = p.babies.length ? p.babies[p.babies.length - 1] : p;
          const b = newBaby(e.x, e.y);
          b.joining = true; b.tx = tail.x; b.ty = tail.y;
          p.babies.push(b);
          burst(e.x, e.y, 'shell', 7, '#fff8e8');
          if (p.isPlayer) { sfx.pop(); floater(e.x, e.y - 40, '+1', '#ffffff'); }
          w.eggTimer = Math.max(w.eggTimer, 0.6);
        }
      }
    }
    if (w.eggs.length < w.eggTarget) { w.eggTimer -= dt; if (w.eggTimer <= 0) { spawnEgg(false); w.eggTimer = 0.6; } }
    checkClashes();
    if (w.phase === 'run' && pl.babies.length >= w.L.goal) winLevel();
    if (w.phase === 'run' && w.time <= 0) loseLevel();
  }
  for (const p of w.packs) if (p.alive) updateBabies(p, dt);
  for (const e of w.eggs) e.pop = Math.min(1, e.pop + dt * 3);
  for (const q of w.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.vx *= 0.98; q.rot += q.vr * dt; q.life -= dt; }
  w.parts = w.parts.filter((q) => q.life > 0);
  for (const f of w.floaters) f.t += dt;
  w.floaters = w.floaters.filter((f) => f.t < 1.2);
  // camera
  const pl = w.player;
  const vw = W / Z, vh = H / Z;
  let tx = pl.x, ty = pl.y - 30;
  tx = vw >= w.w + 120 ? w.w / 2 : clamp(tx, vw / 2 - 60, w.w - vw / 2 + 60);
  ty = vh >= w.h + 140 ? w.h / 2 : clamp(ty, vh / 2 - 90, w.h - vh / 2 + 60);
  const k = Math.min(1, dt * 6);
  cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, k);
}
function winLevel() {
  const w = world;
  if (w.phase !== 'run') return;
  w.phase = 'won'; w.phaseT = 0; steerId = null;
  const frac = w.time / w.L.time;
  w.stars = frac >= 0.45 ? 3 : frac >= 0.2 ? 2 : 1;
  save.stars[w.i] = Math.max(save.stars[w.i] || 0, w.stars);
  if (w.i + 1 > save.beaten) save.beaten = w.i + 1;
  store();
  setSong(null);
  sfx.win();
  setTimeout(() => sfx.roar(w.player.stage), 900);
  confetti(90);
}
function loseLevel() {
  const w = world;
  w.phase = 'lost'; w.phaseT = 0; steerId = null;
  setSong(null);
  sfx.lose();
}

// ---------------------------------------------------------------- world drawing
function drawDeco(w, d, t) {
  const b = w.L.biome;
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
  if (b === 'jungle') {
    if (d.v < 0.75) {
      ctx.strokeStyle = '#6fb14f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-9, -10); ctx.moveTo(0, 0); ctx.lineTo(0, -13); ctx.moveTo(6, 0); ctx.lineTo(9, -10); ctx.stroke();
    } else {
      const col = ['#ffffff', '#ffe066', '#ff9fc8'][Math.floor(d.v * 30) % 3];
      ctx.fillStyle = col;
      for (let k = 0; k < 5; k++) { circ(Math.cos((k * TAU) / 5) * 5, Math.sin((k * TAU) / 5) * 5, 4); ctx.fill(); }
      circ(0, 0, 3.5); ctx.fillStyle = '#ffb703'; ctx.fill();
    }
  } else if (b === 'desert') {
    if (d.v < 0.6) { ctx.fillStyle = '#dcb76d'; ell(0, 0, 7, 4); ctx.fill(); ell(10, 4, 4, 2.5); ctx.fill(); }
    else { ctx.strokeStyle = '#e2bd70'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 18, 26, -2.4, -0.7); ctx.stroke(); }
  } else {
    if (d.v < 0.65) {
      ctx.strokeStyle = '#8f6f63'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-5, 3); ctx.lineTo(4, -5); ctx.lineTo(16, 2); ctx.stroke();
    } else {
      const g = 0.5 + 0.5 * Math.sin(t * 3 + d.v * 40);
      ctx.fillStyle = 'rgba(255,140,40,' + (0.35 + 0.45 * g) + ')';
      circ(0, 0, 4 + g * 2); ctx.fill();
    }
  }
  ctx.restore();
}
function drawBorderItem(w, it) {
  const b = w.L.biome;
  ctx.save(); ctx.translate(it.x, it.y); ctx.scale(it.s, it.s);
  ctx.lineWidth = 3;
  if (b === 'jungle') {
    ctx.strokeStyle = '#2f6b2c';
    circ(-16, -18, 24); fs('#3f8a3a'); circ(14, -20, 26); fs('#4a9d43'); circ(0, -34, 24); fs('#58b04e');
  } else if (b === 'desert') {
    ctx.strokeStyle = '#8a5f33';
    ell(0, -16, 34, 22); fs('#c99a62'); ell(-8, -24, 12, 6); ctx.fillStyle = '#dcb27c'; ctx.fill();
  } else {
    ctx.strokeStyle = '#2e1f1a';
    ell(0, -16, 34, 24); fs('#5d4037'); ell(-8, -26, 12, 6); ctx.fillStyle = '#7a5a4f'; ctx.fill();
  }
  ctx.restore();
}
function drawObstacle(o, t) {
  ctx.save();
  ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const x = o.x, y = o.y, r = o.r;
  if (o.kind === 'bush') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ell(x, y + 4, r * 1.05, r * 0.35); ctx.fill();
    ctx.strokeStyle = '#2b6328';
    circ(x - r * 0.45, y - r * 0.5, r * 0.62); fs('#3f8a3a');
    circ(x + r * 0.45, y - r * 0.5, r * 0.62); fs('#3f8a3a');
    circ(x, y - r * 0.85, r * 0.7); fs('#4fa246');
    circ(x - r * 0.2, y - r * 1.05, r * 0.25); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    ctx.fillStyle = '#ff5a6e';
    circ(x + r * 0.3, y - r * 0.6, 4.5); ctx.fill(); circ(x - r * 0.4, y - r * 0.35, 4.5); ctx.fill(); circ(x + r * 0.05, y - r * 1.1, 4.5); ctx.fill();
  } else if (o.kind === 'tree') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ell(x, y + 4, r * 1.1, r * 0.4); ctx.fill();
    ctx.strokeStyle = '#5a3a1c';
    rrPath(x - 10, y - r * 1.3, 20, r * 1.3 + 4, 6); fs('#8b5a2b');
    ctx.strokeStyle = '#2b6328';
    circ(x, y - r * 1.75, r * 0.95); fs('#3f9a3e');
    circ(x - r * 0.55, y - r * 1.45, r * 0.55); fs('#4aa847');
    circ(x + r * 0.55, y - r * 1.5, r * 0.55); fs('#4aa847');
    circ(x - r * 0.25, y - r * 2.05, r * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  } else if (o.kind === 'rock' || o.kind === 'darkrock') {
    const dark = o.kind === 'darkrock';
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ell(x, y + 4, r * 1.05, r * 0.38); ctx.fill();
    ctx.strokeStyle = dark ? '#2e1f1a' : '#7a5a35';
    ctx.beginPath();
    o.pts.forEach((k, i) => {
      const a = (i / o.pts.length) * TAU;
      const px = x + Math.cos(a) * r * k, py = y - r * 0.45 + Math.sin(a) * r * k * 0.7;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath(); fs(dark ? '#5d4037' : '#c99a62');
    ell(x - r * 0.3, y - r * 0.75, r * 0.3, r * 0.14, -0.2); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
  } else if (o.kind === 'cactus') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ell(x, y + 4, r * 0.8, r * 0.3); ctx.fill();
    ctx.strokeStyle = '#2d6b2a';
    const h = r * 2.1;
    rrPath(x - r * 0.4 - 18, y - h * 0.75, 18, h * 0.35, 9); fs('#5aa64a');
    rrPath(x - r * 0.4 - 4, y - h * 0.5, r * 0.4 + 6, 14, 7); fs('#5aa64a');
    rrPath(x + r * 0.4, y - h * 0.9, 18, h * 0.4, 9); fs('#5aa64a');
    rrPath(x - 2, y - h * 0.62, r * 0.4 + 6, 14, 7); fs('#5aa64a');
    rrPath(x - 15, y - h, 30, h + 4, 15); fs('#64b553');
    ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - h + 10); ctx.lineTo(x, y - 4); ctx.stroke();
    circ(x, y - h - 2, 6); ctx.fillStyle = '#ff7eb6'; ctx.fill();
  }
  ctx.restore();
}
function drawLava(o, t) {
  ctx.save();
  ctx.lineWidth = 5; ctx.strokeStyle = '#6b2a10';
  ell(o.x, o.y, o.r * 1.04, o.r * o.sy * 1.04); fs('#ff6b1a');
  ell(o.x, o.y + 2, o.r * 0.72, o.r * o.sy * 0.6); ctx.fillStyle = '#ffb020'; ctx.fill();
  for (let k = 0; k < 4; k++) {
    const ph = (t * 0.8 + k * 0.27 + o.seed) % 1;
    const a = o.seed * 7 + k * 1.7;
    const bx = o.x + Math.cos(a) * o.r * 0.45, by = o.y + Math.sin(a) * o.r * 0.3;
    circ(bx, by, 3 + ph * 9); ctx.fillStyle = 'rgba(255,240,150,' + (1 - ph) + ')'; ctx.fill();
  }
  ctx.restore();
}
function drawWorld(t) {
  const w = world;
  Z = Math.min(W / 950, H / 660);
  const vw = W / Z, vh = H / Z;
  const x0 = cam.x - vw / 2, y0 = cam.y - vh / 2;
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(Z, Z); ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = w.B.edge; ctx.fillRect(x0 - 10, y0 - 10, vw + 20, vh + 20);
  ctx.fillStyle = w.B.ground; ctx.fillRect(0, 0, w.w, w.h);
  const inView = (x, y, m) => x > x0 - m && x < x0 + vw + m && y > y0 - m && y < y0 + vh + m;
  for (const d of w.deco) if (inView(d.x, d.y, 40)) drawDeco(w, d, t);
  for (const o of w.obstacles) if (o.kind === 'lava' && inView(o.x, o.y, o.r * 1.2)) drawLava(o, t);
  const list = [];
  for (const o of w.obstacles) if (o.kind !== 'lava' && inView(o.x, o.y, o.r * 2.5)) list.push({ y: o.y, f: () => drawObstacle(o, t) });
  for (const it of w.border) if (inView(it.x, it.y, 80)) list.push({ y: it.y, f: () => drawBorderItem(w, it) });
  for (const e of w.eggs) if (inView(e.x, e.y, 40)) list.push({ y: e.y, f: () => drawEgg(e.x, e.y, t, e.pop) });
  for (const p of w.packs) {
    if (!p.alive) continue;
    const bs = STAGES[p.stage].baby;
    for (const b of p.babies) {
      if (!inView(b.x, b.y, 60)) continue;
      list.push({ y: b.y, f: () => drawDino(b.x, b.y, p.stage, p.look, { scale: bs * b.pop, face: b.face, phase: b.phase, moving: b.moving, extra: false }) });
    }
    if (!inView(p.x, p.y, 120)) continue;
    list.push({ y: p.y + 0.5, f: () => {
      if (p.isPlayer) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.25 * Math.sin(t * 5)) + ')'; ctx.lineWidth = 4;
        ell(p.x, p.y + 1, p.r * 1.5, p.r * 0.5); ctx.stroke();
        ctx.restore();
      }
      const alpha = p.isPlayer && p.invuln > 0 ? (Math.sin(t * 30) > 0 ? 0.35 : 1) : 1;
      drawDino(p.x, p.y, p.stage, p.look, { scale: p.pop, face: p.face, phase: p.phase, moving: w.phase === 'run', blink: p.blink > 0, alpha });
    } });
  }
  list.sort((a, b) => a.y - b.y);
  for (const it of list) it.f();
  // badges and the name tag on top
  for (const p of w.packs) {
    if (!p.alive || !inView(p.x, p.y, 120)) continue;
    const by = headTop(p) - 22;
    const n = p.babies.length;
    let col = '#ffffff', tc = '#3b2a1a';
    if (!p.isPlayer) {
      const mine = w.player.babies.length;
      col = n > mine ? '#ff5a5a' : n < mine ? '#4cd964' : '#ffcc00'; tc = '#ffffff';
    }
    ctx.save();
    ctx.globalAlpha = p.pop;
    circ(p.x, by, 17); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    text(String(n), p.x, by + 1, 20, tc);
    if (p.isPlayer && save.dinoName) {
      ctx.font = '700 18px ' + FONT;
      const tw = ctx.measureText(save.dinoName).width + 18;
      rrPath(p.x - tw / 2, by - 50, tw, 28, 14); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill();
      text(save.dinoName, p.x, by - 35, 18, '#3b2a1a');
    }
    ctx.restore();
  }
  for (const q of w.parts) {
    ctx.save(); ctx.globalAlpha = clamp(q.life / 0.5, 0, 1); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
    ctx.fillStyle = q.col;
    if (q.kind === 'leaf') { ell(0, 0, q.size, q.size * 0.5); ctx.fill(); }
    else if (q.kind === 'shell') { ctx.beginPath(); ctx.moveTo(-q.size, 0); ctx.lineTo(0, -q.size); ctx.lineTo(q.size * 0.7, q.size * 0.4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#b49a6a'; ctx.lineWidth = 1.5; ctx.stroke(); }
    else if (q.kind === 'star') { starPath(0, 0, q.size, 0); ctx.fill(); }
    else if (q.kind === 'heart') { heartPath(0, 0, q.size * 1.3); ctx.fill(); }
    ctx.restore();
  }
  for (const f of w.floaters) {
    ctx.save(); ctx.globalAlpha = clamp(1.6 - f.t * 1.4, 0, 1);
    text(f.str, f.x, f.y - f.t * 60, 34, f.col, { outline: '#3b2a1a', ow: 7 });
    ctx.restore();
  }
  ctx.restore();
}
function drawHud(t) {
  const w = world;
  // pause
  const s = 74 * U;
  button('pause', 20 * U, 18 * U, s, s, '⏸️', { color: '#ffffff', emoji: true, size: s * 0.5 }, () => {
    if (w.phase === 'run') { w.phase = 'paused'; steerId = null; }
  });
  muteButton();
  // babies vs goal
  const bw = 420 * U, bh = 64 * U, bx = W / 2 - bw / 2 - 70 * U, byy = 22 * U;
  rrPath(bx, byy, bw, bh, bh / 2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
  ctx.lineWidth = 4 * U; ctx.strokeStyle = '#e0b96a'; ctx.stroke();
  const n = w.player.babies.length, g = w.L.goal;
  const fw = (bw - 100 * U) * clamp(n / g, 0, 1);
  rrPath(bx + 80 * U, byy + 14 * U, bw - 100 * U, bh - 28 * U, (bh - 28 * U) / 2); ctx.fillStyle = '#f0e3c4'; ctx.fill();
  if (fw > 4) { rrPath(bx + 80 * U, byy + 14 * U, fw, bh - 28 * U, (bh - 28 * U) / 2); ctx.fillStyle = '#6cc24a'; ctx.fill(); }
  ctx.save(); ctx.translate(bx + 42 * U, byy + bh - 8 * U); drawEgg(0, 0, t, 1.7 * U); ctx.restore();
  text(n + ' / ' + g, bx + 80 * U + (bw - 100 * U) / 2, byy + bh / 2 + 2 * U, 30 * U, '#3b2a1a', { outline: '#ffffff', ow: 6 * U });
  // timer
  const tw = 150 * U, tx = bx + bw + 20 * U;
  const low = w.time <= 10;
  const pulse = low ? 1 + 0.08 * Math.sin(t * 12) : 1;
  rrPath(tx, byy, tw, bh, bh / 2); ctx.fillStyle = low ? '#ff6161' : 'rgba(255,255,255,0.9)'; ctx.fill();
  ctx.strokeStyle = low ? '#b33' : '#e0b96a'; ctx.stroke();
  emoji('⏱️', tx + 34 * U, byy + bh / 2, 32 * U);
  text(String(Math.max(0, Math.ceil(w.time))), tx + 96 * U, byy + bh / 2 + 2 * U, 34 * U * pulse, low ? '#ffffff' : '#3b2a1a');
}
function overlayDim(a) { ctx.fillStyle = 'rgba(30,20,10,' + a + ')'; ctx.fillRect(0, 0, W, H); }
function drawIntro(t) {
  const w = world;
  overlayDim(0.35);
  const pw = 560 * U, ph = 470 * U, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  panel(px, py, pw, ph);
  emoji(w.B.icon, W / 2 - 150 * U, py + 70 * U, 64 * U);
  emoji(w.B.icon, W / 2 + 150 * U, py + 70 * U, 64 * U);
  text('Level ' + (w.i + 1), W / 2, py + 72 * U, 56 * U, '#ff8c42', { outline: '#7a3e00', ow: 10 * U });
  drawEgg(W / 2 - 110 * U, py + 205 * U, t, 3.2 * U);
  text('× ' + w.L.goal, W / 2 + 40 * U, py + 170 * U, 72 * U, '#3b2a1a');
  emoji('⏱️', W / 2 - 70 * U, py + 265 * U, 40 * U);
  text(w.L.time + 's', W / 2 + 20 * U, py + 267 * U, 40 * U, '#3b2a1a');
  if (w.i === 0) emoji('\u{1F446}', W / 2 + 200 * U, py + 230 * U + Math.sin(t * 4) * 8 * U, 54 * U);
  button('go', W / 2 - 130 * U, py + ph - 150 * U, 260 * U, 110 * U, '▶', { color: '#38c172', size: 64 * U }, () => {
    w.phase = 'run'; w.phaseT = 0; setSong(w.B.song);
    sfx.roar(w.player.stage);
  });
  button('introMap', px + 26 * U, py + ph - 120 * U, 90 * U, 84 * U, '\u{1F5FA}️', { color: '#4fb3ff', emoji: true, size: 44 * U }, goMap);
}
function drawPaused() {
  overlayDim(0.45);
  const pw = 520 * U, ph = 300 * U, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  panel(px, py, pw, ph);
  const b = 120 * U, gap = 40 * U, y = py + ph / 2 - b / 2;
  button('resume', W / 2 - b / 2, y, b, b, '▶', { color: '#38c172', size: 64 * U }, () => { world.phase = 'run'; });
  button('restart', W / 2 - b * 1.5 - gap, y, b, b, '\u{1F504}', { color: '#ffb703', emoji: true, size: 56 * U }, () => startLevel(world.i));
  button('pmap', W / 2 + b / 2 + gap, y, b, b, '\u{1F5FA}️', { color: '#4fb3ff', emoji: true, size: 56 * U }, goMap);
}
function drawWon(t) {
  const w = world;
  overlayDim(clamp(w.phaseT, 0, 0.4));
  if (w.phaseT < 0.8) return;
  const pw = 620 * U, ph = 480 * U, px = W / 2 - pw / 2, py = H / 2 - ph / 2 + (1 - clamp((w.phaseT - 0.8) * 4, 0, 1)) * 60 * U;
  panel(px, py, pw, ph);
  text('Yay!', W / 2, py + 70 * U, 76 * U, '#ffd23f', { outline: '#a0522d', ow: 12 * U });
  drawStars(W / 2, py + 175 * U, w.stars, 44 * U, 1.0, w.phaseT);
  const pl = w.player;
  const nShow = Math.min(pl.babies.length, 7);
  for (let k = 0; k < nShow; k++) {
    const x = W / 2 + (k - (nShow - 1) / 2) * 56 * U;
    drawDino(x, py + 300 * U - Math.abs(Math.sin(t * 6 + k)) * 14 * U, pl.stage, pl.look, { scale: 0.8 * U, face: 1, phase: t * 8 + k, moving: true, extra: false });
  }
  const b = 110 * U, y = py + ph - 140 * U;
  const last = w.i === LEVELS.length - 1;
  button('wmap', W / 2 - 230 * U, y, b, b, '\u{1F5FA}️', { color: '#4fb3ff', emoji: true, size: 52 * U }, goMap);
  button('wagain', W / 2 - 100 * U, y, b, b, '\u{1F504}', { color: '#ffb703', emoji: true, size: 52 * U }, () => startLevel(w.i));
  button('wnext', W / 2 + 40 * U, y, 190 * U, b, last ? '\u{1F3C6}' : '▶', { color: '#38c172', emoji: last, size: 60 * U }, () => {
    if (earnedStage() > save.seenStage) startEvolve(() => (last ? goMap() : startLevel(w.i + 1)));
    else if (last) startFinale();
    else startLevel(w.i + 1);
  });
}
function drawLost(t) {
  const w = world;
  overlayDim(clamp(w.phaseT, 0, 0.4));
  if (w.phaseT < 0.5) return;
  const pw = 560 * U, ph = 440 * U, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  panel(px, py, pw, ph);
  emoji('⏰', W / 2, py + 80 * U, 72 * U);
  text("Time's up!", W / 2, py + 165 * U, 56 * U, '#ff8c42', { outline: '#7a3e00', ow: 10 * U });
  text('Try again?', W / 2, py + 225 * U, 32 * U, '#7a5a3a');
  const b = 120 * U, y = py + ph - 150 * U;
  button('lmap', W / 2 - 200 * U, y, b, b, '\u{1F5FA}️', { color: '#4fb3ff', emoji: true, size: 56 * U }, goMap);
  button('lagain', W / 2 - 40 * U, y, 240 * U, b, '\u{1F504}', { color: '#38c172', emoji: true, size: 64 * U }, () => startLevel(w.i));
}

// ---------------------------------------------------------------- scenes
let scene = 'title';
let sceneT = 0;
let hold = null; // grown-ups corner press
let grown = null; // grown-ups menu state
let evolve = null;
function goScene(s) {
  scene = s; sceneT = 0; uiParts = []; steerId = null;
  if (s !== 'custom') { nameInput.style.display = 'none'; nameInput.blur(); }
}
function goTitle() { goScene('title'); setSong('title'); }
function goMap() {
  if (earnedStage() > save.seenStage) { startEvolve(goMap); return; }
  goScene('map'); setSong('title');
}
function playLevel(i) { startLevel(i); goScene('play'); }
function startEvolve(then) {
  const to = earnedStage();
  evolve = { from: save.seenStage, to, then, roared: false };
  save.seenStage = to; store();
  goScene('evolve'); setSong(null); sfx.sparkle();
}
function startFinale() { save.finaleSeen = true; store(); goScene('finale'); setSong('finale'); confetti(140); setTimeout(() => sfx.roar(2), 400); }

function drawSky(t, ground) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7fd3ff'); g.addColorStop(0.65, '#d4f3ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  circ(W - 170 * U, 150 * U, 60 * U); ctx.fillStyle = '#ffe066'; ctx.fill();
  for (let k = 0; k < 4; k++) {
    const x = ((t * (14 + k * 6) * U + k * 330 * U) % (W + 300 * U)) - 150 * U, y = (90 + k * 55) * U;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    circ(x, y, 30 * U); ctx.fill(); circ(x + 34 * U, y - 12 * U, 36 * U); ctx.fill(); circ(x + 70 * U, y, 28 * U); ctx.fill();
  }
  ctx.fillStyle = shade(ground, -0.08);
  for (let k = 0; k < 6; k++) { circ((k / 5) * W, H * 0.72, 190 * U); ctx.fill(); }
  ctx.fillStyle = ground; ctx.fillRect(0, H * 0.7, W, H * 0.3);
}
function drawParade(t, y, sc) {
  const stage = earnedStage();
  const sp = STAGES[stage].spacing * sc * 1.25;
  const span = W + 600 * U;
  const lead = ((t * 110 * U) % span) - 150 * U;
  for (let k = 3; k >= 1; k--) {
    drawDino(lead - k * sp - 30 * U, y, stage, save.look, { scale: sc * STAGES[stage].baby, face: 1, phase: t * 14 + k, moving: true, extra: false });
  }
  drawDino(lead, y, stage, save.look, { scale: sc, face: 1, phase: t * 12, moving: true, blink: (t % 3.2) < 0.12 });
}
function drawTitle(t) {
  drawSky(t, '#8fd16a');
  const wob = Math.sin(t * 2) * 0.03;
  ctx.save(); ctx.translate(W / 2, H * 0.19); ctx.rotate(wob);
  text(TITLE, 0, 0, 84 * U, '#ffcf3f', { outline: '#7a3e00', ow: 16 * U });
  ctx.restore();
  button('play', W / 2 - 170 * U, H * 0.36, 230 * U, 120 * U, '▶', { color: '#38c172', size: 72 * U }, goMap);
  button('custom', W / 2 + 80 * U, H * 0.36, 120 * U, 120 * U, '\u{1F3A8}', { color: '#ff7eb6', emoji: true, size: 60 * U }, () => goScene('custom'));
  drawParade(t, H * 0.86, 2.0 * U);
  muteButton();
  if (hold) {
    const p = clamp((performance.now() - hold.start) / 3000, 0, 1);
    ctx.beginPath(); ctx.arc(60 * U, 60 * U, 30 * U, -Math.PI / 2, -Math.PI / 2 + p * TAU);
    ctx.lineWidth = 8 * U; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    if (p >= 1) { hold = null; grown = { confirm: false }; }
  }
  if (grown) drawGrownups();
}
function drawGrownups() {
  overlayDim(0.55);
  const pw = 600 * U, ph = 520 * U, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  panel(px, py, pw, ph, '#ffffff');
  text('Grown-ups', W / 2, py + 56 * U, 44 * U, '#3b2a1a');
  text('Levels finished: ' + save.beaten + ' of 9   ·   v' + VERSION, W / 2, py + 108 * U, 22 * U, '#7a6a5a', { weight: 400 });
  const bw = 440 * U, bh = 80 * U, bx = W / 2 - bw / 2;
  button('gUnlock', bx, py + 150 * U, bw, bh, 'Unlock all levels: ' + (save.unlockAll ? 'ON' : 'OFF'), { color: '#4fb3ff', size: 30 * U }, () => {
    save.unlockAll = !save.unlockAll; store();
  });
  button('gReset', bx, py + 260 * U, bw, bh, grown.confirm ? 'Tap again to erase everything' : 'Reset progress', { color: '#ff6161', size: 28 * U }, () => {
    if (!grown.confirm) { grown.confirm = true; return; }
    const keep = { look: save.look, dinoName: save.dinoName, muted: save.muted };
    save = Object.assign(defaultSave(), keep); store(); grown.confirm = false;
  });
  button('gClose', bx, py + 380 * U, bw, bh, 'Close', { color: '#38c172', size: 32 * U }, () => { grown = null; });
}
const MAP_NODES = [[0.12, 0.66], [0.21, 0.4], [0.3, 0.64], [0.42, 0.38], [0.51, 0.64], [0.6, 0.38], [0.72, 0.62], [0.81, 0.36], [0.9, 0.6]];
function drawMap(t) {
  const bands = [['#8fd16a', '#7cc55a'], ['#f2d48a', '#e8c676'], ['#c9a596', '#b58e80']];
  for (let k = 0; k < 3; k++) {
    const x = k === 0 ? 0 : (k === 1 ? 0.36 : 0.66) * W, x2 = k === 0 ? 0.36 * W : k === 1 ? 0.66 * W : W;
    ctx.fillStyle = bands[k][0]; ctx.fillRect(x, 0, x2 - x + 1, H);
  }
  const deco = [['\u{1F334}', 0.05, 0.2], ['\u{1F333}', 0.27, 0.85], ['\u{1F334}', 0.3, 0.18], ['\u{1F335}', 0.4, 0.82], ['\u{1F335}', 0.56, 0.2],
    ['\u{1FAA8}', 0.62, 0.84], ['\u{1F30B}', 0.74, 0.2], ['\u{1F30B}', 0.94, 0.86], ['\u{1F525}', 0.86, 0.82]];
  for (const d of deco) emoji(d[0], d[1] * W, d[2] * H, 70 * U);
  // path
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  MAP_NODES.forEach((n, i) => (i ? ctx.lineTo(n[0] * W, n[1] * H) : ctx.moveTo(n[0] * W, n[1] * H)));
  ctx.lineWidth = 34 * U; ctx.strokeStyle = 'rgba(120,80,40,0.35)'; ctx.stroke();
  ctx.setLineDash([4 * U, 26 * U]); ctx.lineWidth = 10 * U; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
  ctx.restore();
  const next = Math.min(save.beaten, 8);
  MAP_NODES.forEach((n, i) => {
    const x = n[0] * W, y = n[1] * H, r = 48 * U;
    const open = levelUnlocked(i);
    const isNext = i === next;
    const s = isNext ? 1 + 0.07 * Math.sin(t * 5) : 1;
    button('lvl' + i, x - r * s, y - r * s, r * 2 * s, r * 2 * s, open ? String(i + 1) : '', {
      color: open ? (isNext ? '#ff8c42' : '#ffb703') : '#b8b2a7', r: r * s, size: 46 * U,
      draw: open ? null : (cx, cy) => emoji('\u{1F512}', cx, cy, 40 * U),
    }, open ? () => playLevel(i) : null);
    if (open && save.stars[i]) {
      ctx.save(); ctx.translate(x, y + r + 26 * U); ctx.scale(0.42, 0.42); ctx.translate(-x, -(y + r + 26 * U));
      drawStars(x, y + r + 26 * U, save.stars[i], 40 * U);
      ctx.restore();
    }
  });
  // your dino stands at the next level
  const n = MAP_NODES[next];
  drawDino(n[0] * W - 70 * U, n[1] * H + 30 * U, earnedStage(), save.look, { scale: 1.3 * U, face: 1, phase: t * 2, moving: false, blink: (t % 3) < 0.12 });
  button('mback', 20 * U, 18 * U, 74 * U, 74 * U, '\u{1F3E0}', { color: '#ffffff', emoji: true, size: 38 * U }, goTitle);
  muteButton();
}
function drawCustom(t) {
  drawSky(t, '#8fd16a');
  const stage = earnedStage();
  const look = save.look;
  // preview
  const px = W * 0.25, py = H * 0.74;
  const sc = (stage === 2 ? 2.6 : 3.2) * U;
  for (let k = 2; k >= 1; k--) {
    drawDino(px - (k * 62 + 60) * U, py + 10 * U, stage, look, { scale: sc * STAGES[stage].baby, face: 1, phase: t * 3 + k, moving: false, extra: false });
  }
  drawDino(px, py, stage, look, { scale: sc, face: 1, phase: t * 3, moving: false, blink: (t % 3.5) < 0.12 });
  // name box
  const iw = 320 * U, ih = 60 * U;
  nameInput.style.display = 'block';
  nameInput.style.left = px - iw / 2 + 'px'; nameInput.style.top = H * 0.16 + 'px';
  nameInput.style.width = iw + 'px'; nameInput.style.height = ih + 'px';
  nameInput.style.fontSize = Math.round(28 * U) + 'px';
  emoji('✏️', px - iw / 2 - 36 * U, H * 0.16 + ih / 2, 36 * U);
  // choices
  const x0 = W * 0.52, cell = 92 * U, sz = 76 * U;
  const panelW = W * 0.45;
  rrPath(x0 - 24 * U, 110 * U, panelW, H - 160 * U, 36 * U); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  let y = 140 * U;
  COLORS.forEach((c, i) => {
    const x = x0 + (i % 4) * cell, yy = y + Math.floor(i / 4) * cell;
    button('col' + i, x, yy, sz, sz, '', { color: c.hex, r: sz / 2, selected: look.color === i }, () => { look.color = i; store(); });
  });
  y += cell * 2 + 14 * U;
  for (let i = 0; i < PATTERNS; i++) {
    const x = x0 + i * cell;
    button('pat' + i, x, y, sz, sz, '', { color: '#fff6dc', selected: look.pattern === i, draw: (cx, cy) => {
      const pal = palette(look.color);
      ctx.save(); ctx.lineWidth = 2.5 * U; ctx.strokeStyle = pal.line;
      const pf = () => circ(cx, cy, sz * 0.33);
      pf(); ctx.fillStyle = pal.body; ctx.fill(); ctx.stroke();
      if (i) { ctx.save(); pf(); ctx.clip(); drawPattern(i, cx, cy, sz * 0.36, sz * 0.36, pal); ctx.restore(); }
      ctx.restore();
    } }, () => { look.pattern = i; store(); });
  }
  y += cell + 14 * U;
  EXTRAS.forEach((e, i) => {
    const x = x0 + (i % 3) * cell * 1.3, yy = y + Math.floor(i / 3) * cell;
    button('ext' + i, x, yy, sz * 1.2, sz, e || '—', { color: '#fff6dc', emoji: !!e, textColor: '#b09a7a', size: sz * 0.55, selected: look.extra === i }, () => { look.extra = i; store(); });
  });
  button('cdone', W - 200 * U, H - 140 * U, 160 * U, 100 * U, '✔', { color: '#38c172', size: 60 * U }, () => {
    store(); sfx.roar(stage); goTitle();
  });
  button('cback', 20 * U, 18 * U, 74 * U, 74 * U, '\u{1F3E0}', { color: '#ffffff', emoji: true, size: 38 * U }, () => { store(); goTitle(); });
}
function drawEvolve(t) {
  const e = evolve;
  const g = ctx.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, Math.max(W, H) * 0.7);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#b388ff'); g.addColorStop(1, '#3b1f6b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H * 0.58); ctx.rotate(t * 0.3);
  for (let k = 0; k < 12; k++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40 * U, -900 * U); ctx.lineTo(40 * U, -900 * U); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
  }
  ctx.restore();
  const swap = 2.2;
  let stage = e.from;
  if (t > 0.9 && t < swap) stage = Math.floor(t * (4 + t * 4)) % 2 ? e.to : e.from;
  if (t >= swap) stage = e.to;
  if (t >= swap && !e.roared) { e.roared = true; sfx.roar(e.to); confetti(80); }
  const sc = (stage === 2 ? 2.4 : 3.0) * U * (t >= swap ? 1 + 0.1 * Math.max(0, 1 - (t - swap) * 3) : 1);
  const flash = t < swap ? clamp((t - 0.5) / 1.5, 0, 1) : clamp(1 - (t - swap) * 2, 0, 1);
  drawDino(W / 2, H * 0.78, stage, save.look, { scale: sc, face: 1, phase: t * 3, moving: false });
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash * 0.75 + ')'; ctx.fillRect(0, 0, W, H); }
  text('Wow!', W / 2, H * 0.14, 80 * U, '#ffd23f', { outline: '#5a2d91', ow: 14 * U });
  if (t >= swap) {
    text(STAGES[e.to].name + '!', W / 2, H * 0.27, 64 * U, '#ffffff', { outline: '#5a2d91', ow: 12 * U });
    if (t > swap + 1) button('evgo', W / 2 - 110 * U, H * 0.84, 220 * U, 100 * U, '▶', { color: '#38c172', size: 60 * U }, () => { const f = e.then; evolve = null; f(); });
  }
}
function drawFinale(t) {
  drawSky(t, '#8fd16a');
  const cols = ['#ff6161', '#ff9f43', '#ffd23f', '#6cc24a', '#4fb3ff', '#a77bdb'];
  ctx.save(); ctx.lineWidth = 26 * U;
  cols.forEach((c, i) => { ctx.beginPath(); ctx.arc(W / 2, H * 0.95, (420 - i * 26) * U, Math.PI, TAU); ctx.strokeStyle = c; ctx.stroke(); });
  ctx.restore();
  text('You did it!', W / 2, H * 0.14, 84 * U, '#ffd23f', { outline: '#7a3e00', ow: 16 * U });
  text(TITLE, W / 2, H * 0.26, 44 * U, '#ffffff', { outline: '#7a3e00', ow: 9 * U });
  const look = Object.assign({}, save.look);
  for (let k = 0; k < 6; k++) {
    const x = W / 2 + (k < 3 ? -1 : 1) * (190 + (k % 3) * 80) * U;
    drawDino(x, H * 0.86 - Math.abs(Math.sin(t * 5 + k)) * 30 * U, 2, look, { scale: 0.9 * U, face: k < 3 ? 1 : -1, phase: t * 8 + k, moving: true, extra: false });
  }
  drawDino(W / 2, H * 0.86 - Math.abs(Math.sin(t * 2.5)) * 20 * U, 2, look, { scale: 2.6 * U, face: 1, phase: t * 3, moving: false });
  if (Math.random() < 0.05) confetti(8);
  button('fmap', 30 * U, H - 130 * U, 110 * U, 100 * U, '\u{1F5FA}️', { color: '#4fb3ff', emoji: true, size: 50 * U }, goMap);
  button('fhome', W - 140 * U, H - 130 * U, 110 * U, 100 * U, '\u{1F3E0}', { color: '#ffb703', emoji: true, size: 50 * U }, goTitle);
  muteButton();
}
function drawRotate(t) {
  ctx.fillStyle = '#5bbf4a'; ctx.fillRect(0, 0, W, H);
  const s = Math.min(W, H);
  ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.rotate(Math.sin(t * 2) * 0.8 - 0.8);
  rrPath(-s * 0.12, -s * 0.17, s * 0.24, s * 0.34, s * 0.03); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.lineWidth = s * 0.015; ctx.strokeStyle = '#3b2a1a'; ctx.stroke();
  ctx.restore();
  emoji('\u{1F504}', W / 2, H * 0.7, s * 0.14);
  text('Turn me sideways!', W / 2, H * 0.84, s * 0.07, '#ffffff', { outline: '#2f6b2c', ow: s * 0.014 });
}

// ---------------------------------------------------------------- input
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audioUnlock();
  if (document.activeElement === nameInput) nameInput.blur();
  const x = e.clientX, y = e.clientY;
  const b = hitButton(x, y);
  if (b) { pressedId = b.id; pressedPointer = e.pointerId; return; }
  if (scene === 'play' && world && world.phase === 'run' && steerId === null) { steerId = e.pointerId; steerX = x; steerY = y; return; }
  if (scene === 'title' && !grown && x < 130 * U && y < 130 * U) hold = { id: e.pointerId, start: performance.now() };
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === steerId) { steerX = e.clientX; steerY = e.clientY; }
  if (hold && e.pointerId === hold.id && (e.clientX > 160 * U || e.clientY > 160 * U)) hold = null;
});
function endPointer(e, cancelled) {
  if (e.pointerId === pressedPointer) {
    const b = cancelled ? null : hitButton(e.clientX, e.clientY);
    const id = pressedId;
    pressedId = null; pressedPointer = null;
    if (b && b.id === id) { sfx.click(); b.onTap(); }
  }
  if (e.pointerId === steerId) steerId = null;
  if (hold && e.pointerId === hold.id) hold = null;
}
canvas.addEventListener('pointerup', (e) => endPointer(e, false));
canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => { keys[e.key] = true; if (e.key === ' ' && scene === 'play' && world.phase === 'intro') { world.phase = 'run'; setSong(world.B.song); } });
window.addEventListener('keyup', (e) => { keys[e.key] = false; });
nameInput.addEventListener('input', () => { save.dinoName = nameInput.value.slice(0, 12); store(); });
nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });
nameInput.value = save.dinoName;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (scene === 'play' && world && world.phase === 'run') { world.phase = 'paused'; steerId = null; }
    if (Snd.ctx) Snd.ctx.suspend();
  } else if (Snd.ctx) Snd.ctx.resume();
});

// ---------------------------------------------------------------- main loop
let last = performance.now();
let clock = 0;
function frame(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.05) dt = 0.05; if (dt < 0) dt = 0;
  clock += dt; sceneT += dt;
  buttons = [];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (H > W * 1.05) {
    nameInput.style.display = 'none';
    if (scene === 'play' && world && world.phase === 'run') world.phase = 'paused';
    drawRotate(clock);
  } else {
    if (scene === 'title') drawTitle(clock);
    else if (scene === 'map') drawMap(clock);
    else if (scene === 'custom') drawCustom(clock);
    else if (scene === 'evolve') drawEvolve(sceneT);
    else if (scene === 'finale') drawFinale(clock);
    else if (scene === 'play') {
      updateWorld(dt);
      drawWorld(clock);
      const ph = world.phase;
      if (ph === 'intro') drawIntro(clock);
      else if (ph === 'paused') drawPaused();
      else if (ph === 'won') drawWon(clock);
      else if (ph === 'lost') drawLost(clock);
      else drawHud(clock);
    }
    updateUiParts(dt);
    drawUiParts();
  }
  musicTick();
  requestAnimationFrame(frame);
}
function drawIcon() {
  const s = Math.min(W, H);
  const g = ctx.createRadialGradient(s / 2, s * 0.4, s * 0.05, s / 2, s / 2, s * 0.75);
  g.addColorStop(0, '#b6ec8f'); g.addColorStop(1, '#4aa83c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  circ(s * 0.8, s * 0.2, s * 0.11); ctx.fillStyle = '#ffe066'; ctx.fill();
  drawEgg(s * 0.86, s * 0.9, 0, s / 120);
  drawDino(s * 0.47, s * 0.84, 0, { color: 0, pattern: 1, extra: 1 }, { scale: s / 100, face: 1, shadow: true });
}
// Development hooks, read from the address: #icon draws the Home Screen icon;
// #test=<scene>[,<level>] jumps to a scene (title, map, custom, play, run, won, lost, evolve, finale).
const hash = location.hash;
if (hash === '#icon') {
  const iconLoop = () => { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); drawIcon(); requestAnimationFrame(iconLoop); };
  requestAnimationFrame(iconLoop);
  return;
}
goTitle();
if (hash.indexOf('#test=') === 0) {
  const a = hash.slice(6).split(',');
  const lv = parseInt(a[1] || '0', 10);
  const sc = a[0];
  if (sc === 'map') goMap();
  else if (sc === 'custom') goScene('custom');
  else if (sc === 'evolve') { save.seenStage = 0; save.beaten = Math.max(save.beaten, 3); startEvolve(goMap); }
  else if (sc === 'finale') startFinale();
  else if (sc === 'play' || sc === 'run' || sc === 'won' || sc === 'lost') {
    playLevel(lv);
    if (sc !== 'play') {
      world.phase = 'run';
      // a simple bot that steers toward the nearest egg, so a screenshot shows a live game
      setInterval(() => {
        const p = world.player; let best = null, bd = 1e9;
        for (const e of world.eggs) { const d = dist(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
        if (best) { const a2 = Math.atan2(best.y - p.y, best.x - p.x); p.angle = a2; }
      }, 100);
    }
    if (sc === 'won') setTimeout(() => { while (world.player.babies.length < world.L.goal) world.player.babies.push(newBaby(world.player.x, world.player.y)); winLevel(); }, 1500);
    if (sc === 'lost') setTimeout(() => { world.time = 0.01; }, 1500);
  }
}
requestAnimationFrame(frame);

// For testing in a desktop browser: window.__dino exposes the game state.
window.__dino = { get world() { return world; }, get scene() { return scene; }, playLevel, goMap, startFinale, startEvolve, get save() { return save; } };
})();
