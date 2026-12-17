// Millie's Adventures: an original dinosaur pack game for the iPad.
// Everything (art, sound, music) is made in code: no image or audio files.
'use strict';
(function () {

const TITLE = "Millie's Adventures";
const VERSION = '2.0.0';
const FONT = '"Chalkboard SE","Comic Sans MS","Marker Felt","Avenir Next",sans-serif';
const SAVE_KEY = 'dino-stuff-save-v2';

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
  { hex: '#5f9e3a', spike: '#d98a3a' }, // green
  { hex: '#d9822b', spike: '#f2cf5b' }, // orange
  { hex: '#8a63b8', spike: '#e8c35a' }, // purple
  { hex: '#d9708f', spike: '#f6e3c8' }, // pink
  { hex: '#3f86c4', spike: '#e8c35a' }, // blue
  { hex: '#d9b23a', spike: '#c4602d' }, // yellow
  { hex: '#c4483d', spike: '#f2cf5b' }, // red
  { hex: '#2a9d8f', spike: '#e8956f' }, // teal
];
const palCache = {};
function palette(i) {
  if (palCache[i]) return palCache[i];
  const c = COLORS[i] || COLORS[0];
  return (palCache[i] = {
    body: c.hex, light: shade(c.hex, 0.22), dark: shade(c.hex, -0.32), line: shade(c.hex, -0.68),
    belly: shade(c.hex, 0.5), mark: shade(c.hex, -0.45), wing: shade(c.hex, -0.08), spike: c.spike,
    heart: i === 3 ? '#f6e3c8' : '#e0507f',
  });
}
const PATTERNS = 4; // none, spots, stripes, hearts
const EXTRAS = ['', '\u{1F380}', '\u{1F3A9}', '\u{1F576}️', '\u{1F451}', '\u{1F33C}']; // bow, top hat, sunglasses, crown, daisy

const BIOMES = {
  jungle:   { ground: '#8cc66a', edge: '#3f7a3a', icon: '\u{1F334}', song: 'jungle',   kinds: ['bush', 'tree'] },
  desert:   { ground: '#e9cb86', edge: '#b4844f', icon: '\u{1F335}', song: 'desert',   kinds: ['rock', 'cactus'] },
  volcano:  { ground: '#b39383', edge: '#4e352d', icon: '\u{1F30B}', song: 'volcano',  kinds: ['lava', 'darkrock'] },
  mountain: { ground: '#e6eef4', edge: '#6f8296', icon: '\u{1F3D4}️', song: 'mountain', kinds: ['pine', 'ice'] },
};
// Each level is a little harder than the one before: a bigger goal, less time,
// more rival packs that are smarter (they chase sooner and run faster), more obstacles.
const LEVELS = [
  { biome: 'jungle',   stage: 0, goal: 6,  time: 110, rivals: [1],                 smart: 0.15, obstacles: 5,  w: 1900, h: 1300 },
  { biome: 'jungle',   stage: 0, goal: 10, time: 110, rivals: [1, 2],              smart: 0.25, obstacles: 7,  w: 2000, h: 1400 },
  { biome: 'jungle',   stage: 0, goal: 13, time: 105, rivals: [2, 2, 3],           smart: 0.35, obstacles: 9,  w: 2100, h: 1450 },
  { biome: 'desert',   stage: 1, goal: 14, time: 105, rivals: [2, 3, 3],           smart: 0.40, obstacles: 10, w: 2200, h: 1500 },
  { biome: 'desert',   stage: 1, goal: 17, time: 100, rivals: [2, 3, 4, 4],        smart: 0.45, obstacles: 12, w: 2300, h: 1550 },
  { biome: 'desert',   stage: 1, goal: 20, time: 100, rivals: [3, 4, 4, 5],        smart: 0.50, obstacles: 13, w: 2400, h: 1600 },
  { biome: 'volcano',  stage: 2, goal: 21, time: 100, rivals: [3, 4, 5, 6],        smart: 0.55, obstacles: 13, w: 2400, h: 1650 },
  { biome: 'volcano',  stage: 2, goal: 24, time: 100, rivals: [4, 5, 5, 6, 7],     smart: 0.60, obstacles: 15, w: 2500, h: 1700 },
  { biome: 'volcano',  stage: 2, goal: 28, time: 100, rivals: [3, 4, 5, 6, 7],     smart: 0.65, obstacles: 16, w: 2600, h: 1800 },
  { biome: 'mountain', stage: 3, goal: 28, time: 95,  rivals: [3, 4, 5, 6, 7],     smart: 0.70, obstacles: 16, w: 2700, h: 1850 },
  { biome: 'mountain', stage: 3, goal: 32, time: 95,  rivals: [3, 4, 5, 6, 7, 8],  smart: 0.75, obstacles: 18, w: 2800, h: 1900 },
  { biome: 'mountain', stage: 3, goal: 36, time: 95,  rivals: [4, 5, 6, 7, 8, 9],  smart: 0.80, obstacles: 20, w: 2900, h: 2000 },
];
const STAGES = [
  { name: 'Baby Dino', speed: 175, turn: 5.4, r: 22, spacing: 30, baby: 0.55, height: 58 },
  { name: 'Raptor',    speed: 205, turn: 5.0, r: 26, spacing: 40, baby: 0.48, height: 68 },
  { name: 'T. rex',    speed: 220, turn: 4.5, r: 32, spacing: 50, baby: 0.42, height: 94 },
  { name: 'Dragon',    speed: 235, turn: 4.4, r: 34, spacing: 58, baby: 0.4,  height: 116 },
];
const LAST_STAGE = STAGES.length - 1;

// ---------------------------------------------------------------- save
// Version 2 restarts everyone's progress (new levels, new difficulty) but keeps
// the dinosaur's look, its name and the mute setting from version 1.
const OLD_SAVE_KEY = 'dino-stuff-save-v1';
function defaultSave() {
  return { beaten: 0, stars: LEVELS.map(() => 0), look: { color: 0, pattern: 1, extra: 1 },
    dinoName: '', muted: false, seenStage: 0, unlockAll: false, finaleSeen: false };
}
function loadSave() {
  const d = defaultSave();
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && Array.isArray(s.stars)) {
      const out = Object.assign(d, s, { look: Object.assign(d.look, s.look || {}) });
      while (out.stars.length < LEVELS.length) out.stars.push(0);
      return out;
    }
    const old = JSON.parse(localStorage.getItem(OLD_SAVE_KEY));
    if (old) {
      Object.assign(d.look, old.look || {});
      d.dinoName = old.dinoName || ''; d.muted = !!old.muted;
    }
  } catch (e) { /* ignore */ }
  return d;
}
let save = loadSave();
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
const earnedStage = () => Math.min(LAST_STAGE, Math.floor(save.beaten / 3));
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
    } else if (stage === 3) {
      tone(220, 1.1, { to: 70, type: 'sawtooth', vol: 0.2 });
      tone(900, 0.5, { delay: 0.05, to: 400, type: 'sawtooth', vol: 0.05 });
      noise(1.2, { freq: 900, vol: 0.32 });
      noise(0.8, { delay: 0.3, ftype: 'bandpass', freq: 400, vol: 0.25 });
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
  mountain: { bpm: 112, root: 64, mel: [0, 3, 7, 10, 7, 3, 5, 7, 0, null, 3, 5, 7, 12, 10, 7], bass: [0, 0, -4, -4, -2, -2, 3, 3] },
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
// Storybook style: one silhouette per stage, shaded from top to bottom, with a scale texture,
// a lighter belly, markings from her pattern choice, and small details (claws, teeth, irises).
// Every stage faces right with its feet at y = 0; the body bobs by `by`, the feet do not.
let scaleTile = null;
function scalePattern() {
  if (scaleTile) return scaleTile;
  const c = document.createElement('canvas');
  c.width = 24; c.height = 20;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.strokeStyle = 'rgba(0,0,0,0.17)'; g.lineWidth = 0.8;
  for (const p of [[0, 0], [12, 0], [6, 5], [0, 10], [12, 10], [6, 15]]) {
    g.beginPath(); g.arc(p[0], p[1], 4.3, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke();
  }
  scaleTile = ctx.createPattern(c, 'repeat');
  if (scaleTile.setTransform && window.DOMMatrix) scaleTile.setTransform(new DOMMatrix().scale(0.5, 0.5));
  return scaleTile;
}
const SPOTS = [[-0.5, -0.35, 0.3], [0.1, -0.55, 0.26], [0.5, -0.15, 0.24], [-0.1, 0.2, 0.22], [-0.8, 0.1, 0.2], [0.75, -0.5, 0.18]];
function drawPattern(kind, cx, cy, rx, ry, pal) {
  if (kind === 1) {
    ctx.fillStyle = pal.mark;
    for (const s of SPOTS) { ell(cx + s[0] * rx, cy + s[1] * ry, s[2] * ry * 1.2, s[2] * ry); ctx.fill(); }
  } else if (kind === 2) {
    ctx.fillStyle = pal.mark;
    for (let k = -4; k <= 4; k++) {
      ctx.save(); ctx.translate(cx + k * rx * 0.26, cy); ctx.rotate(0.35);
      ctx.beginPath(); ctx.ellipse(0, -ry * 0.6, rx * 0.06, ry * 1.2, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  } else if (kind === 3) {
    ctx.fillStyle = pal.heart;
    for (const s of SPOTS) { heartPath(cx + s[0] * rx, cy + s[1] * ry, s[2] * ry * 1.25); ctx.fill(); }
  }
}
// Fills a silhouette: shading, belly, markings, scales, then the outline.
function skin(sil, y0, y1, pal, look, m) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, pal.light); g.addColorStop(0.45, pal.body); g.addColorStop(1, pal.dark);
  sil(); ctx.fillStyle = g; ctx.fill();
  ctx.save();
  sil(); ctx.clip();
  ctx.globalAlpha = 0.6; ctx.fillStyle = pal.belly; m.belly(); ctx.fill();
  if (look.pattern) { ctx.globalAlpha = 0.55; drawPattern(look.pattern, m.cx, m.cy, m.rx, m.ry, pal); }
  ctx.globalAlpha = 1; ctx.fillStyle = scalePattern(); ctx.fillRect(m.x0, y0 - 4, m.x1 - m.x0, y1 - y0 + 8);
  ctx.restore();
  sil(); ctx.stroke();
}
function eye(x, y, r, blink, slit) {
  if (blink) {
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.5, x + r, y); ctx.stroke();
    return;
  }
  circ(x, y, r); ctx.fillStyle = '#e9b43c'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b1208';
  if (slit) { ell(x + r * 0.1, y, r * 0.24, r * 0.8); ctx.fill(); } else { circ(x + r * 0.15, y, r * 0.5); ctx.fill(); }
  circ(x + r * 0.4, y - r * 0.35, r * 0.2); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
}
function brow(x0, y0, x1, y1, pal) {
  ctx.save(); ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 2, x1, y1); ctx.stroke();
  ctx.restore();
}
function limb(pts, col, w, pal) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = pal.line; ctx.lineWidth = w + 3; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  ctx.restore();
}
function claws(x, y, s, n, big) {
  ctx.save(); ctx.fillStyle = '#efe3c8'; ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.lineWidth = 0.8;
  for (let k = 0; k < n; k++) {
    const cx = x - k * 3.2 * s;
    ctx.beginPath(); ctx.moveTo(cx - 1.2 * s, y - 2.2 * s); ctx.quadraticCurveTo(cx + 3.5 * s, y - 2 * s, cx + 4 * s, y + 0.3 * s);
    ctx.lineTo(cx - 0.5 * s, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (big) { // the raptor's sickle claw, held up off the ground
    const cx = x - 4 * s, cy = y - 4 * s;
    ctx.beginPath(); ctx.moveTo(cx - 2 * s, cy + 1 * s); ctx.quadraticCurveTo(cx + 1 * s, cy - 6 * s, cx + 5 * s, cy - 3 * s);
    ctx.quadraticCurveTo(cx + 1.5 * s, cy - 2.5 * s, cx + 0.5 * s, cy + 1.5 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
// A two-legged walker's hind leg: thigh, shin, foot and claws.
function hindLeg(hx, hy, step, s, col, pal, big) {
  ell(hx, hy, 9 * s, 12 * s, -0.35); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
  const kx = hx - 3 * s + step * 0.3, ky = hy + 10 * s;
  const ax = hx + 2 * s + step * 0.8, ay = -5 * s;
  limb([[hx, hy + 4 * s], [kx, Math.min(ky, -6 * s)], [ax, ay], [ax + 8 * s, -1]], col, 5 * s, pal);
  claws(ax + 9 * s, -0.5, s * 0.8, 3, big);
}
function teeth(x0, x1, y, step, h, up) {
  ctx.save(); ctx.fillStyle = '#f6efdc'; ctx.strokeStyle = 'rgba(60,40,20,0.5)'; ctx.lineWidth = 0.6;
  for (let x = x0; x <= x1; x += step) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + step * 0.45, y + (up ? -h : h)); ctx.lineTo(x + step * 0.9, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function spikeRow(pts, s, pal) {
  ctx.save(); ctx.fillStyle = pal.spike; ctx.lineWidth = 1.4;
  for (const p of pts) {
    ctx.beginPath(); ctx.moveTo(p[0] - s, p[1] + 1); ctx.quadraticCurveTo(p[0] - s * 0.2, p[1] - s * 0.8, p[0] - s * 0.6, p[1] - s * 1.7);
    ctx.quadraticCurveTo(p[0] + s * 0.5, p[1] - s * 0.6, p[0] + s, p[1] + 1); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function hatchling(pal, look, by, la, lb, blink) {
  const sil = () => {
    ctx.beginPath();
    ctx.moveTo(-46, -20 + by);
    ctx.quadraticCurveTo(-30, -29 + by, -12, -31 + by);
    ctx.quadraticCurveTo(4, -35 + by, 13, -35 + by);
    ctx.quadraticCurveTo(18, -37 + by, 20, -43 + by);
    ctx.quadraticCurveTo(22, -54 + by, 33, -54 + by);
    ctx.quadraticCurveTo(43, -54 + by, 47, -47 + by);
    ctx.quadraticCurveTo(49, -42 + by, 45, -40 + by);
    ctx.lineTo(33, -38 + by);
    ctx.quadraticCurveTo(26, -36 + by, 23, -31 + by);
    ctx.quadraticCurveTo(18, -19 + by, 5, -16 + by);
    ctx.quadraticCurveTo(-8, -13 + by, -17, -19 + by);
    ctx.quadraticCurveTo(-28, -21 + by, -46, -20 + by);
    ctx.closePath();
  };
  hindLeg(-6, -20 + by, lb, 0.8, pal.dark, pal);
  limb([[14, -27 + by], [18, -22 + by], [22, -23 + by]], pal.dark, 3, pal);
  spikeRow([[-8, -32 + by], [0, -34.5 + by], [8, -35.5 + by]], 3, pal);
  skin(sil, -55 + by, -14 + by, pal, look, { belly: () => ell(6, -18 + by, 18, 6), cx: -4, cy: -26 + by, rx: 22, ry: 9, x0: -48, x1: 50 });
  hindLeg(-1, -20 + by, la, 0.85, pal.body, pal);
  limb([[17, -26 + by], [21, -20 + by], [25, -21 + by]], pal.body, 3.2, pal);
  eye(34, -46 + by, 4.6, blink);
  brow(29, -51 + by, 38, -51 + by, pal);
  ctx.beginPath(); ctx.moveTo(45, -40 + by); ctx.quadraticCurveTo(39, -38 + by, 33, -38.5 + by); ctx.stroke();
  circ(44, -48 + by, 0.9); ctx.fillStyle = pal.line; ctx.fill();
}
function raptor(pal, look, by, la, lb, blink) {
  const sil = () => {
    ctx.beginPath();
    ctx.moveTo(-80, -42 + by);
    ctx.quadraticCurveTo(-45, -50 + by, -14, -44 + by);
    ctx.quadraticCurveTo(6, -42 + by, 16, -44 + by);
    ctx.quadraticCurveTo(22, -48 + by, 26, -56 + by);
    ctx.quadraticCurveTo(30, -64 + by, 42, -63 + by);
    ctx.quadraticCurveTo(52, -62 + by, 60, -55 + by);
    ctx.quadraticCurveTo(62, -52 + by, 58, -50 + by);
    ctx.lineTo(40, -48 + by);
    ctx.quadraticCurveTo(32, -46 + by, 28, -40 + by);
    ctx.quadraticCurveTo(24, -32 + by, 18, -26 + by);
    ctx.quadraticCurveTo(8, -18 + by, -6, -20 + by);
    ctx.quadraticCurveTo(-20, -22 + by, -28, -32 + by);
    ctx.quadraticCurveTo(-50, -38 + by, -80, -42 + by);
    ctx.closePath();
  };
  hindLeg(-10, -30 + by, lb, 1.15, pal.dark, pal, true);
  limb([[16, -32 + by], [22, -24 + by], [27, -27 + by]], pal.dark, 3.5, pal);
  // feathers: a crest on the head and a fan at the tail tip
  ctx.save(); ctx.fillStyle = pal.spike; ctx.lineWidth = 1.2;
  for (const f of [[30, -61, -0.9], [27, -58, -1.2], [24, -55, -1.5]]) { ell(f[0] + by * 0, f[1] + by - 4, 2.6, 8, f[2]); ctx.fill(); ctx.stroke(); }
  for (const f of [[-80, -43, 0.2], [-77, -45, -0.15], [-74, -40, 0.5]]) { ell(f[0] - 6, f[1] + by, 9, 2.6, f[2]); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  skin(sil, -64 + by, -18 + by, pal, look, { belly: () => ell(4, -22 + by, 22, 6), cx: -10, cy: -36 + by, rx: 30, ry: 10, x0: -82, x1: 62 });
  hindLeg(-5, -29 + by, la, 1.2, pal.body, pal, true);
  limb([[19, -31 + by], [25, -22 + by], [30, -25 + by]], pal.body, 3.6, pal);
  claws(32, -25 + by, 0.6, 2);
  eye(44, -57 + by, 3.4, blink);
  brow(39, -60 + by, 49, -59 + by, pal);
  teeth(42, 56, -48.6 + by, 3.4, 2.8);
  ctx.beginPath(); ctx.moveTo(58, -50 + by); ctx.lineTo(40, -48 + by); ctx.quadraticCurveTo(37, -48.5 + by, 35, -51 + by); ctx.stroke();
  circ(56, -55 + by, 0.9); ctx.fillStyle = pal.line; ctx.fill();
}
function trex(pal, look, by, la, lb, blink) {
  const sil = () => {
    ctx.beginPath();
    ctx.moveTo(-100, -38 + by);
    ctx.quadraticCurveTo(-60, -56 + by, -22, -60 + by);
    ctx.quadraticCurveTo(4, -64 + by, 20, -62 + by);
    ctx.quadraticCurveTo(30, -62 + by, 34, -70 + by);
    ctx.quadraticCurveTo(38, -86 + by, 58, -88 + by);
    ctx.quadraticCurveTo(76, -89 + by, 84, -80 + by);
    ctx.quadraticCurveTo(88, -74 + by, 84, -66 + by);
    ctx.quadraticCurveTo(70, -58 + by, 50, -58 + by);
    ctx.quadraticCurveTo(40, -56 + by, 36, -48 + by);
    ctx.quadraticCurveTo(32, -34 + by, 20, -26 + by);
    ctx.quadraticCurveTo(0, -16 + by, -20, -22 + by);
    ctx.quadraticCurveTo(-34, -28 + by, -40, -34 + by);
    ctx.quadraticCurveTo(-64, -40 + by, -100, -38 + by);
    ctx.closePath();
  };
  hindLeg(-14, -38 + by, lb, 1.75, pal.dark, pal);
  limb([[30, -42 + by], [35, -35 + by], [39, -37 + by]], pal.dark, 3.5, pal);
  spikeRow([[-70, -48 + by], [-50, -55 + by], [-30, -59 + by], [-10, -62 + by], [8, -63 + by]], 3.4, pal);
  skin(sil, -90 + by, -16 + by, pal, look, { belly: () => ell(8, -24 + by, 26, 9), cx: -10, cy: -42 + by, rx: 36, ry: 15, x0: -102, x1: 90 });
  hindLeg(-8, -37 + by, la, 1.85, pal.body, pal);
  limb([[33, -41 + by], [38, -33 + by], [42, -35 + by]], pal.body, 3.8, pal);
  claws(44, -35 + by, 0.55, 2);
  teeth(52, 80, -67.5 + by, 4.2, 4);
  teeth(56, 78, -64.5 + by, 4.6, 3, true);
  ctx.beginPath(); ctx.moveTo(84, -68 + by); ctx.quadraticCurveTo(66, -64 + by, 50, -66 + by); ctx.quadraticCurveTo(47, -67 + by, 46, -70 + by); ctx.stroke();
  eye(62, -80 + by, 4.2, blink);
  brow(55, -84 + by, 69, -85 + by, pal);
  circ(80, -81 + by, 1.3); ctx.fillStyle = pal.line; ctx.fill();
}
function dragonWing(pal, by, flap, far) {
  const sx = far ? 20 : 12, sy = -56 + by - (far ? 4 : 0);
  const lift = flap * 16;
  const wx = sx - 8, wy = sy - 58 - lift;
  const tips = [[sx - 98, sy - 66 - lift * 0.8], [sx - 108, sy - 34 - lift * 0.4], [sx - 84, sy - 8], [sx - 50, sy + 2]];
  ctx.save();
  if (far) ctx.globalAlpha *= 0.9;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(wx, wy); ctx.lineTo(tips[0][0], tips[0][1]);
  let prev = tips[0];
  for (let k = 1; k < tips.length; k++) {
    const t = tips[k];
    const mx = (prev[0] + t[0]) / 2, my = (prev[1] + t[1]) / 2;
    ctx.quadraticCurveTo(lerp(mx, wx, 0.3), lerp(my, wy, 0.3), t[0], t[1]);
    prev = t;
  }
  ctx.quadraticCurveTo(sx - 24, sy - 6, sx, sy);
  ctx.closePath();
  const g = ctx.createLinearGradient(wx, wy, sx - 50, sy);
  g.addColorStop(0, far ? pal.dark : pal.wing); g.addColorStop(1, pal.dark);
  ctx.fillStyle = g; ctx.fill(); ctx.stroke();
  ctx.lineCap = 'round';
  for (const t of tips) { ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(t[0], t[1]); ctx.lineWidth = 2.2; ctx.strokeStyle = pal.line; ctx.stroke(); }
  limb([[sx, sy], [wx, wy]], far ? pal.dark : pal.body, 4.5, pal);
  claws(wx + 2, wy - 2, 0.5, 1);
  ctx.restore();
}
function dragon(pal, look, by, la, lb, blink, ph, moving) {
  const flap = moving ? Math.sin(ph * 0.5) : Math.sin(ph * 0.25) * 0.3;
  const sil = () => {
    ctx.beginPath();
    ctx.moveTo(-110, -40 + by);
    ctx.quadraticCurveTo(-70, -58 + by, -30, -53 + by);
    ctx.quadraticCurveTo(0, -58 + by, 20, -57 + by);
    ctx.quadraticCurveTo(32, -60 + by, 38, -74 + by);
    ctx.quadraticCurveTo(42, -91 + by, 57, -95 + by);
    ctx.quadraticCurveTo(71, -97 + by, 81, -89 + by);
    ctx.quadraticCurveTo(87, -85 + by, 83, -80 + by);
    ctx.quadraticCurveTo(69, -76 + by, 56, -76 + by);
    ctx.quadraticCurveTo(48, -74 + by, 46, -64 + by);
    ctx.quadraticCurveTo(44, -48 + by, 32, -36 + by);
    ctx.quadraticCurveTo(10, -24 + by, -20, -28 + by);
    ctx.quadraticCurveTo(-40, -32 + by, -52, -40 + by);
    ctx.quadraticCurveTo(-80, -42 + by, -110, -40 + by);
    ctx.closePath();
  };
  dragonWing(pal, by, flap, true);
  // far legs
  hindLeg(-36, -38 + by, lb, 1.3, pal.dark, pal);
  limb([[24, -36 + by], [20 + la * 0.4, -18], [26 + la, -5], [33 + la, -1]], pal.dark, 6, pal);
  claws(35 + la, -0.5, 0.75, 3);
  // horns, back spines and the spade at the tail tip
  ctx.save(); ctx.fillStyle = '#efe3c8'; ctx.lineWidth = 1.4;
  for (const h of [[50, 0], [56, 3]]) {
    ctx.beginPath(); ctx.moveTo(h[0], -92 + by + h[1]); ctx.quadraticCurveTo(h[0] - 12, -100 + by + h[1], h[0] - 16, -112 + by + h[1]);
    ctx.quadraticCurveTo(h[0] - 4, -104 + by + h[1], h[0] + 7, -94 + by + h[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  spikeRow([[-92, -46 + by], [-74, -51 + by], [-56, -54 + by], [-38, -55 + by], [-20, -56 + by], [-2, -58 + by], [16, -58 + by], [30, -64 + by], [37, -77 + by]], 3.6, pal);
  ctx.beginPath(); ctx.moveTo(-107, -40 + by); ctx.lineTo(-116, -47 + by); ctx.lineTo(-126, -40 + by); ctx.lineTo(-116, -34 + by); ctx.closePath();
  ctx.fillStyle = pal.spike; ctx.fill(); ctx.stroke();
  skin(sil, -97 + by, -24 + by, pal, look, { belly: () => ell(2, -30 + by, 34, 8), cx: -14, cy: -44 + by, rx: 42, ry: 12, x0: -112, x1: 90 });
  // near legs
  hindLeg(-30, -38 + by, la, 1.35, pal.body, pal);
  limb([[28, -36 + by], [24 + lb * 0.4, -18], [30 + lb, -5], [37 + lb, -1]], pal.body, 6.5, pal);
  claws(39 + lb, -0.5, 0.8, 3);
  dragonWing(pal, by, flap, false);
  teeth(60, 79, -79.8 + by, 3.8, 2.6);
  ctx.beginPath(); ctx.moveTo(82, -81 + by); ctx.quadraticCurveTo(70, -79 + by, 58, -80 + by); ctx.quadraticCurveTo(55, -81 + by, 54, -83 + by); ctx.stroke();
  eye(68, -87 + by, 3.9, blink, true);
  brow(62, -91 + by, 74, -92 + by, pal);
  circ(80, -87 + by, 1.2); ctx.fillStyle = pal.line; ctx.fill();
}
const ANCH = [
  { top: [34, -57], eye: [34, -46], ear: [24, -53], s: 0.85 },
  { top: [40, -67], eye: [44, -57], ear: [30, -63], s: 0.85 },
  { top: [62, -93], eye: [62, -80], ear: [46, -87], s: 1.05 },
  { top: [66, -99], eye: [68, -87], ear: [46, -98], s: 1.05 },
];
function drawExtra(stage, e, by) {
  const a = ANCH[stage];
  ctx.save();
  if (e === 1 || e === 5) { ctx.translate(a.ear[0], a.ear[1] + by); ctx.rotate(-0.35); emoji(EXTRAS[e], 0, 0, 18 * a.s); }
  else if (e === 2) { ctx.translate(a.top[0], a.top[1] + by); ctx.rotate(0.12); emoji(EXTRAS[e], 0, 0, 22 * a.s); }
  else if (e === 3) { emoji(EXTRAS[e], a.eye[0] + 2, a.eye[1] + by + 1, 17 * a.s); }
  else if (e === 4) { ctx.translate(a.top[0], a.top[1] + by + 2); ctx.rotate(0.1); emoji(EXTRAS[e], 0, 0, 20 * a.s); }
  ctx.restore();
}
const SHADOW_W = [26, 36, 48, 58];
// o: {scale, face, phase, moving, blink, extra, alpha, shadow}
function drawDino(x, y, stage, look, o) {
  o = o || {};
  const sc = o.scale || 1;
  const pal = palette(look.color);
  ctx.save();
  ctx.translate(x, y);
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ell(0, 1 * sc, SHADOW_W[stage] * sc, 6.5 * sc); ctx.fill();
  }
  ctx.scale((o.face || 1) * sc, sc);
  const ph = o.phase || 0, mv = o.moving ? 1 : 0;
  const by = mv ? -Math.abs(Math.sin(ph)) * 2.5 : Math.sin(ph * 0.3) * 1;
  const la = Math.sin(ph) * 6 * mv, lb = -la;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 1.8; ctx.strokeStyle = pal.line;
  if (stage === 0) hatchling(pal, look, by, la, lb, o.blink);
  else if (stage === 1) raptor(pal, look, by, la, lb, o.blink);
  else if (stage === 2) trex(pal, look, by, la, lb, o.blink);
  else dragon(pal, look, by, la, lb, o.blink, ph, o.moving);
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
    if (p.fire) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); circ(0, 0, p.w / 2); ctx.fill(); }
    else if (p.star) { starPath(0, 0, p.w, 0); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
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
    time: L.time, t: 0, phase: 'intro', phaseT: 0, eggTimer: 0, lastTick: 99, player: null, stars: 0, rivalCap: Math.max(3, Math.ceil(L.goal * 0.3)) };
  const w = world;
  const cx = w.w / 2, cy = w.h / 2;
  // obstacles (same layout every try of a level)
  let guard = 0;
  while (w.obstacles.length < L.obstacles && guard++ < 500) {
    const kind = B.kinds[Math.floor(rng() * B.kinds.length)];
    const rad = kind === 'lava' ? r(60, 95) : kind === 'ice' ? r(40, 64) : r(38, 70);
    const x = r(160, w.w - 160), y = r(180, w.h - 140);
    if (dist(x, y, cx, cy) < 260 + rad) continue;
    if (w.obstacles.some((o) => dist(x, y, o.x, o.y) < o.r + rad + 110)) continue;
    const o = { x, y, r: rad, kind, sy: kind === 'lava' ? 0.72 : 1, seed: rng() * 100 };
    if (kind === 'rock' || kind === 'darkrock' || kind === 'ice') {
      o.pts = [];
      for (let k = 0; k < 9; k++) o.pts.push(r(0.85, 1.1));
    }
    w.obstacles.push(o);
  }
  // ground decorations
  const nd = Math.floor((w.w * w.h) / 26000);
  for (let k = 0; k < nd; k++) w.deco.push({ x: r(0, w.w), y: r(0, w.h), v: rng(), s: r(0.7, 1.3) });
  w.patches = [];
  for (let k = 0; k < Math.floor((w.w * w.h) / 90000); k++) w.patches.push({ x: r(0, w.w), y: r(0, w.h), r: r(90, 240), rot: r(0, 3), light: rng() < 0.5 });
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
  w.eggTarget = 9 + 2 * L.rivals.length;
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
    world.parts.push({ x, y: y - 20, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, g: kind === 'star' ? 0 : kind === 'fire' ? -120 : 300,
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
    if (dpl < 360 + 200 * L.smart && pl.invuln <= 0 && p.chaseCD <= 0 && mine >= theirs + 2 && Math.random() < 0.1 + L.smart * 0.5) p.mode = 'chase';
    else if (dpl < 300 && mine < theirs && Math.random() < 0.25 + L.smart * 0.6) p.mode = 'flee';
    else if (mine < w.rivalCap && w.eggs.length) {
      let best = null, bd = 1e9;
      for (const e of w.eggs) { const d = dist(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
      if (best && bd < 500) { p.mode = 'egg'; p.tx = best.x; p.ty = best.y; }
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
  steerPack(p, desired, dt, 0.74 + 0.22 * L.smart);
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
    w.hits = (w.hits || 0) + 1;
    lose.invuln = 2.5; win.chaseCD = 7; win.mode = 'wander'; win.think = 1;
    bounce(win, lose);
    sfx.oops();
    floater(lose.x, headTop(lose) - 10, 'Oops!', '#ffe066');
  } else {
    const n = lose.babies.length;
    if (n > 0) transfer(lose, win, n);
    poof(lose);
    if (win.isPlayer) w.wins = (w.wins || 0) + 1;
    if (win.stage === 3) burst(win.x + win.face * 80, headTop(win) + 30, 'fire', 14, '#ff9a2e');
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
  } else if (b === 'mountain') {
    if (d.v < 0.6) { ctx.fillStyle = 'rgba(120,150,180,0.25)'; ell(0, 0, 16, 4); ctx.fill(); }
    else { const g = 0.5 + 0.5 * Math.sin(t * 2 + d.v * 50); ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * g) + ')'; starPath(0, 0, 3 + g * 2, 0); ctx.fill(); }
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
  } else if (b === 'mountain') {
    ctx.strokeStyle = '#4a5866';
    ell(0, -16, 34, 24); fs('#7f8fa0'); ell(0, -30, 26, 11); ctx.fillStyle = '#f6fafd'; ctx.fill();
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
  } else if (o.kind === 'pine') {
    ctx.fillStyle = 'rgba(40,60,90,0.18)'; ell(x, y + 4, r * 0.9, r * 0.32); ctx.fill();
    ctx.strokeStyle = '#3d2a1a'; rrPath(x - 7, y - r * 0.5, 14, r * 0.5 + 4, 4); fs('#6b4a2b');
    ctx.strokeStyle = '#1f3d2b';
    for (let k = 0; k < 3; k++) {
      const by = y - r * 0.4 - k * r * 0.62, hw = r * (1 - k * 0.24);
      ctx.beginPath(); ctx.moveTo(x - hw, by); ctx.lineTo(x, by - r * 1.0); ctx.lineTo(x + hw, by); ctx.closePath(); fs(k === 1 ? '#2f6145' : '#2a573e');
      ctx.beginPath(); ctx.moveTo(x - hw * 0.45, by - r * 0.55); ctx.lineTo(x, by - r * 1.0); ctx.lineTo(x + hw * 0.45, by - r * 0.55);
      ctx.quadraticCurveTo(x, by - r * 0.45, x - hw * 0.45, by - r * 0.55); ctx.fillStyle = '#f4f8fb'; ctx.fill();
    }
  } else if (o.kind === 'ice') {
    ctx.fillStyle = 'rgba(40,60,90,0.18)'; ell(x, y + 4, r * 1.05, r * 0.36); ctx.fill();
    ctx.strokeStyle = '#4f86a3'; ctx.lineWidth = 2.5;
    const shards = [[-0.45, 0.9, -0.35], [0.4, 1.0, 0.3], [0, 1.5, 0]];
    shards.forEach((sh, k) => {
      const bx = x + sh[0] * r, h = sh[1] * r * o.pts[k];
      ctx.save(); ctx.translate(bx, y); ctx.rotate(sh[2]);
      ctx.beginPath(); ctx.moveTo(-r * 0.24, 0); ctx.lineTo(-r * 0.2, -h * 0.8); ctx.lineTo(0, -h); ctx.lineTo(r * 0.2, -h * 0.8); ctx.lineTo(r * 0.24, 0); ctx.closePath();
      const g = ctx.createLinearGradient(-r * 0.24, 0, r * 0.24, 0); g.addColorStop(0, '#e6f6fd'); g.addColorStop(0.5, '#a8dcf0'); g.addColorStop(1, '#6fb8d6');
      ctx.fillStyle = g; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.08, -h * 0.15); ctx.lineTo(-r * 0.06, -h * 0.75); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore(); ctx.strokeStyle = '#4f86a3'; ctx.lineWidth = 2.5;
    });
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
  for (const pa of w.patches) {
    if (!inView(pa.x, pa.y, pa.r)) continue;
    ctx.fillStyle = pa.light ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.028)';
    ell(pa.x, pa.y, pa.r, pa.r * 0.6, pa.rot); ctx.fill();
  }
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
    else if (q.kind === 'fire') { const k = clamp(q.life / q.max, 0, 1); circ(0, 0, q.size * (1.6 - k * 0.6)); ctx.fillStyle = k > 0.6 ? '#ffe07a' : k > 0.3 ? '#ff9a2e' : '#d9482b'; ctx.fill(); }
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
function startFinale() { save.finaleSeen = true; store(); goScene('finale'); setSong('finale'); confetti(140); setTimeout(() => sfx.roar(LAST_STAGE), 400); }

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
  text('Levels finished: ' + save.beaten + ' of ' + LEVELS.length + '   \u00B7   v' + VERSION, W / 2, py + 108 * U, 22 * U, '#7a6a5a', { weight: 400 });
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
const MAP_NODES = LEVELS.map((L, i) => [0.075 + (i * 0.85) / (LEVELS.length - 1), i % 2 ? 0.37 : 0.63]);
const MAP_BANDS = [['jungle', '#8cc66a'], ['desert', '#e9cb86'], ['volcano', '#c3a394'], ['mountain', '#e6eef4']];
function drawMap(t) {
  // one band per world, split halfway between its last level and the next world's first
  MAP_BANDS.forEach((b, k) => {
    const first = LEVELS.findIndex((L) => L.biome === b[0]);
    const lastI = first + LEVELS.filter((L) => L.biome === b[0]).length - 1;
    const x = first === 0 ? 0 : ((MAP_NODES[first - 1][0] + MAP_NODES[first][0]) / 2) * W;
    const x2 = lastI === LEVELS.length - 1 ? W : ((MAP_NODES[lastI][0] + MAP_NODES[lastI + 1][0]) / 2) * W;
    ctx.fillStyle = b[1]; ctx.fillRect(x, 0, x2 - x + 1, H);
  });
  const deco = [['\u{1F334}', 0.04, 0.17], ['\u{1F333}', 0.2, 0.86], ['\u{1F335}', 0.33, 0.83], ['\u{1F335}', 0.42, 0.17],
    ['\u{1F30B}', 0.58, 0.16], ['\u{1F525}', 0.62, 0.86], ['\u{1F3D4}️', 0.82, 0.15], ['\u{2744}️', 0.9, 0.86], ['\u{1F332}', 0.97, 0.2]];
  for (const d of deco) emoji(d[0], d[1] * W, d[2] * H, 62 * U);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  MAP_NODES.forEach((n, i) => (i ? ctx.lineTo(n[0] * W, n[1] * H) : ctx.moveTo(n[0] * W, n[1] * H)));
  ctx.lineWidth = 30 * U; ctx.strokeStyle = 'rgba(110,80,50,0.3)'; ctx.stroke();
  ctx.setLineDash([4 * U, 22 * U]); ctx.lineWidth = 9 * U; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
  ctx.restore();
  const next = Math.min(save.beaten, LEVELS.length - 1);
  MAP_NODES.forEach((n, i) => {
    const x = n[0] * W, y = n[1] * H, r = 40 * U;
    const open = levelUnlocked(i);
    const isNext = i === next;
    const s = isNext ? 1 + 0.07 * Math.sin(t * 5) : 1;
    button('lvl' + i, x - r * s, y - r * s, r * 2 * s, r * 2 * s, open ? String(i + 1) : '', {
      color: open ? (isNext ? '#ff8c42' : '#ffb703') : '#b8b2a7', r: r * s, size: 38 * U,
      draw: open ? null : (cx, cy) => emoji('\u{1F512}', cx, cy, 34 * U),
    }, open ? () => playLevel(i) : null);
    if (open && save.stars[i]) {
      ctx.save(); ctx.translate(x, y + r + 24 * U); ctx.scale(0.36, 0.36); ctx.translate(-x, -(y + r + 24 * U));
      drawStars(x, y + r + 24 * U, save.stars[i], 40 * U);
      ctx.restore();
    }
  });
  // your dinosaur stands under the next level
  const n = MAP_NODES[next], st = earnedStage();
  const up = next % 2 === 1; // the node sits high: stand above it, else below its stars
  drawDino(n[0] * W + 10 * U, n[1] * H + (up ? -54 : 150) * U, st, save.look, { scale: [1.3, 1.05, 0.85, 0.7][st] * U, face: 1, phase: t * 2, moving: false, blink: (t % 3) < 0.12 });
  button('mback', 20 * U, 18 * U, 74 * U, 74 * U, '\u{1F3E0}', { color: '#ffffff', emoji: true, size: 38 * U }, goTitle);
  muteButton();
}
function drawCustom(t) {
  drawSky(t, '#8fd16a');
  const stage = earnedStage();
  const look = save.look;
  // preview
  const px = W * 0.25, py = H * 0.74;
  const sc = [3.1, 2.6, 2.0, 1.75][stage] * U;
  for (let k = 2; k >= 1; k--) {
    drawDino(px - (k * [62, 70, 80, 95][stage] + [60, 90, 120, 160][stage]) * U, py + 10 * U, stage, look, { scale: sc * STAGES[stage].baby, face: 1, phase: t * 3 + k, moving: false, extra: false });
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
  if (e.to === LAST_STAGE && t >= swap && t < swap + 1.2) { const fx = W / 2 + 160 * U, fy = H * 0.78 - 160 * U; for (let k = 0; k < 3; k++) uiParts.push({ x: fx, y: fy, vx: rnd(120, 320) * U, vy: rnd(-90, 30), rot: 0, vr: 0, life: rnd(0.4, 0.8), col: pick(['#ffe07a', '#ff9a2e', '#d9482b']), w: rnd(14, 26) * U, h: rnd(14, 26) * U, star: false, fire: true }); }
  const sc = [3.0, 2.7, 2.2, 1.9][stage] * U * (t >= swap ? 1 + 0.1 * Math.max(0, 1 - (t - swap) * 3) : 1);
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
    const x = W / 2 + (k < 3 ? -1 : 1) * (260 + (k % 3) * 95) * U;
    drawDino(x, H * 0.86 - Math.abs(Math.sin(t * 5 + k)) * 30 * U, LAST_STAGE, look, { scale: 0.7 * U, face: k < 3 ? 1 : -1, phase: t * 8 + k, moving: true, extra: false });
  }
  drawDino(W / 2, H * 0.86 - Math.abs(Math.sin(t * 2.5)) * 20 * U, LAST_STAGE, look, { scale: 2.0 * U, face: 1, phase: t * 3, moving: false });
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
      // a bot that plays like a careful child: it runs from bigger packs, chases smaller ones
      // nearby, and otherwise heads for the nearest egg (it turns at the dinosaur's own rate)
      setInterval(() => {
        const p = world.player; const n = p.babies.length;
        let tgt = null, bd = 1e9, flee = null, fd = 260;
        for (const q of world.packs) {
          if (q === p || !q.alive) continue;
          const d = dist(p.x, p.y, q.x, q.y);
          if (q.babies.length > n && d < fd) { fd = d; flee = q; }
          if (q.babies.length < n && d < 320 && d < bd) { bd = d; tgt = q; }
        }
        if (!tgt) for (const e of world.eggs) { const d = dist(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; tgt = e; } }
        const a2 = flee ? Math.atan2(p.y - flee.y, p.x - flee.x) : tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.angle;
        const sx = W / 2 + Math.cos(a2) * 200, sy = H / 2 + Math.sin(a2) * 200;
        steerId = -1; const c = toWorld(sx, sy); const want = toWorld(W / 2, H / 2);
        steerX = sx + (p.x - want.x) * Z; steerY = sy + (p.y - 20 - want.y) * Z; void c;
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
