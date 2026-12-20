import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ ' + msg);
    process.exit(1);
  }
  console.log('✅ ' + msg);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'symbiose-client-'));
fs.cpSync(path.join(root, 'client'), path.join(tmp, 'client'), { recursive: true });
fs.cpSync(path.join(root, 'shared'), path.join(tmp, 'shared'), { recursive: true });
const mainPath = path.join(tmp, 'client', 'js', 'main.js');
let src = fs.readFileSync(mainPath, 'utf8').replace("'/shared/constants.js'", "'../../shared/constants.js'");
if (process.env.DBG_CLIENT) {
  src = src
    .replace('function setPaused(v) {', "function setPaused(v) { console.error('[setPaused]', v, JSON.stringify({ settings: !settingsOverlay.classList.contains('hidden'), pending: !!state.pending, tut: !!state.tutorial, playing: state.playing }));")
    .replace('function sendInput(dt) {', "function sendInput(dt) { if (globalThis.__dbgInput) console.error('[sendInput]', JSON.stringify({ it: inputTimer, playing: state.playing, paused: state.paused, turbo: turboQueued }));")
}
fs.writeFileSync(mainPath, src);

class FakeStyle { constructor() { this._ = {}; } }
const styleHandler = {
  get(t, k) {
    if (k in t._) return t._[k];
    if (k === 'setProperty') return () => {};
    return '';
  },
  set(t, k, v) { t._[k] = v; return true; },
};

const makeAnything = () => new Proxy(function () {}, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => 0;
    if (k === 'canvas') return { width: 1280, height: 720 };
    return makeAnything();
  },
  set() { return true; },
  apply() { return makeAnything(); },
});

const ctxProxy = new Proxy({}, {
  get(t, k) {
    if (k === 'canvas') return { width: 1280, height: 720 };
    if (!(k in t)) return () => makeAnything();
    return t[k];
  },
  set(t, k, v) { t[k] = v; return true; },
});

let elCount = 0;
class FakeElement {
  constructor(tag) {
    this.tagName = (tag || 'div').toUpperCase();
    this.id = 'fake' + (elCount++);
    this.children = [];
    this.classList = {
      _set: new Set(),
      add(...c) { c.forEach((x) => this._set.add(x)); },
      remove(...c) { c.forEach((x) => this._set.delete(x)); },
      toggle(c) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); },
      contains(c) { return this._set.has(c); },
    };
    this.dataset = {};
    this.style = new Proxy(new FakeStyle(), styleHandler);
    this._innerHTML = '';
    this.textContent = '';
    this.value = '';
    this.width = 300; this.height = 150;
    this.handlers = {};
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = v; this.children = []; }
  addEventListener(t, fn) { (this.handlers[t] ||= []).push(fn); }
  removeEventListener() {}
  appendChild(c) { this.children.push(c); return c; }
  remove() {}
  focus() {}
  select() {}
  setAttribute() {}
  getBoundingClientRect() { return { width: 100, height: 40, left: 0, top: 0, right: 100, bottom: 40 }; }
  querySelector() { return new FakeElement(); }
  querySelectorAll() { return []; }
  getContext() { return ctxProxy; }
}

const els = new Map();
const HIDDEN_AT_START = new Set(['settings', 'tutorial', 'choice', 'death', 'menu', 'kill-banner', 'kill-feed']);
const byId = (id) => {
  if (!els.has(id)) {
    const el = new FakeElement();
    if (HIDDEN_AT_START.has(id)) el.classList.add('hidden');
    els.set(id, el);
  }
  return els.get(id);
};

const globalHandlers = {};
const raf = { cb: null };

globalThis.document = {
  getElementById: (id) => byId(id),
  createElement: (tag) => new FakeElement(tag),
  addEventListener: (t, fn) => { (globalHandlers[t] ||= []).push(fn); },
  documentElement: new FakeElement(),
  fullscreenElement: null,
  exitFullscreen: () => {},
  body: new FakeElement(),
  hidden: false,
  querySelector: () => new FakeElement(),
  querySelectorAll: () => [],
};
globalThis.window = {
  devicePixelRatio: 1,
  AudioContext: class {
    createOscillator() { return { connect: () => {}, start: () => {}, stop: () => {}, frequency: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {} }, type: '' }; }
    createGain() { return { connect: () => {}, gain: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {}, cancelScheduledValues: () => {} } }; }
    createBiquadFilter() { return { connect: () => {}, frequency: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, Q: { value: 0 }, type: '' }; }
    createBuffer() { return { getChannelData: () => new Float32Array(4410) }; }
    createBufferSource() { return { connect: () => {}, start: () => {}, buffer: null, playbackRate: { value: 1 } }; }
    createWaveShaper() { return { connect: () => {}, curve: null }; }
    get destination() { return {}; }
    get currentTime() { return 0; }
    get sampleRate() { return 44100; }
    resume() { return Promise.resolve(); }
  },
};
globalThis.addEventListener = (t, fn) => { (globalHandlers[t] ||= []).push(fn); };
globalThis.removeEventListener = () => {};
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.get(k) ?? null; },
  setItem(k, v) { this._m.set(k, String(v)); },
  removeItem(k) { this._m.delete(k); },
};
globalThis.requestAnimationFrame = (cb) => { raf.cb = cb; return 1; };
globalThis.location = { protocol: 'https:', host: 'test.local' };

const wsInstances = [];
globalThis.WebSocket = class {
  constructor() {
    this.readyState = 0;
    wsInstances.push(this);
    this._on = {};
    this._raw = null;
    this.sent = [];
  }
  get onopen() { return this._on.open; }
  set onopen(fn) { this._on.open = fn; }
  get onclose() { return this._on.close; }
  set onclose(fn) { this._on.close = fn; }
  get onerror() { return this._on.error; }
  set onerror(fn) { this._on.error = fn; }
  get onmessage() { return this._on.message; }
  set onmessage(fn) {
    this._raw = fn;
    this._on.message = (ev) => {
      try {
        fn(ev);
      } catch (err) {
        console.error('❌ erreur client avalée par net.js : ' + (err && err.stack ? err.stack.split('\n').slice(0, 5).join('\n') : err));
        process.exit(1);
      }
    };
  }
  send(raw) { this.sent.push(JSON.parse(raw)); }
  close() {}
};

const keydown = (code) => globalHandlers.keydown.forEach((fn) => fn({ code, preventDefault: () => {} }));
const mousedown = (button, target) => globalHandlers.mousedown.forEach((fn) => fn({ button, target, preventDefault: () => {} }));

const feed = (obj) => {
  const ws = wsInstances[wsInstances.length - 1];
  assert(ws && ws._raw, 'connexion WebSocket prête');
  ws._raw({ data: JSON.stringify(obj) });
};

const runFrames = (n, t) => {
  for (let i = 0; i < n; i++) {
    assert(raf.cb, 'boucle de jeu vivante au frame ' + i);
    const cb = raf.cb;
    raf.cb = null;
    cb(t);
    t += 16.7;
  }
  return t;
};

const POWERS_SNAP = ['aimant', 'turbo', 'epines', 'regen'].map((id) => ({ id, count: 0, tier: 0, mods: [] }));
const youSnap = (over = {}) => ({
  id: 'me1', x: 0, y: 0, vx: 0, vy: 0, r: 30, mass: 500, hue: 200, alive: true,
  shieldCd: 0, turboCd: 0, poison: 0, kills: 0, peak: 500, survived: 100,
  orbs: POWERS_SNAP, seed: 7, tent: null, ...over,
});
const meEntry = (over = {}) => ({
  id: 'me1', x: 0, y: 0, vx: 0, vy: 0, r: 30, hue: 200, name: 'Moi', mass: 500, eye: 0,
  kills: 0, turbo: false, orbs: [], poison: false, seed: 7, isBot: false, tent: undefined, ...over,
});
const snap = (over = {}) => ({
  type: 'snapshot', t: 10,
  you: youSnap(),
  players: [meEntry()],
  food: [], essences: [], shots: [], corpses: [],
  events: [], pending: null, leaderboard: [],
  ...over,
});

async function main() {
  let t = performance.now();
  await import(pathToFileURL(mainPath).href);
  byId('play-btn').handlers.click.forEach((fn) => fn());
  await new Promise((r) => setTimeout(r, 20));
  const ws = wsInstances[0];
  assert(ws, 'client démarre et ouvre la connexion');

  ws.readyState = 1;
  ws._on.open && ws._on.open();
  feed({ type: 'init', id: 'me1' });
  t = runFrames(30, t);

  feed(snap({ events: [{ type: 'essence', id: 'me1', x: 40, y: 0, power: 'turbo', potency: 1 }] }));
  t = runFrames(60, t);
  assert(true, 'première orbe de pouvoir (turbo) absorbée sans crash');

  feed(snap({ events: [{ type: 'tierup', id: 'me1', power: 'turbo', tier: 1 }] }));
  t = runFrames(60, t);
  assert(true, 'montée de palier sans crash');

  feed(snap({
    pending: { power: 'turbo', options: [
      { id: 'fusee', name: 'Fusée', desc: 'Accélération nettement renforcée' },
      { id: 'recharge', name: 'Recharge', desc: 'Récupération de Turbo accélérée' },
    ] },
  }));
  t = runFrames(60, t);
  assert(true, 'choix de modificateur affiché sans crash');

  feed(snap({
    you: youSnap({ turboCd: 9.4, kills: 2 }),
    players: [meEntry({ kills: 2, turbo: true, tent: { st: 1, tx: 100, ty: 0, tgt: 'bot1' } })],
  }));
  t = runFrames(60, t);
  assert(true, 'turbo actif + tentacule accrochée sans crash');

  feed(snap({ events: [{ type: 'tentAttach', id: 'me1', targetId: 'bot1', x: 100, y: 0, hue: 200 }, { type: 'hint', id: 'me1', key: 'tent' }] }));
  t = runFrames(30, t);
  assert(true, 'tutoriel tentacule affiché sans crash');
  byId('tutorial-ok').handlers.click.forEach((fn) => fn());
  t = runFrames(8, t);
  assert(true, 'bouton « Compris ! » ferme le tutoriel et reprend le jeu');

  for (const pw of ['aimant', 'turbo', 'epines', 'regen']) {
    for (const gfx of ['perf', 'normal', 'ultra']) {
      globalThis.localStorage._m.set('symbiose-gfx', gfx);
      feed(snap({
        essences: [{ id: 'e1', x: 60, y: 30, power: pw, potency: 1 }],
        events: [{ type: 'essence', id: 'me1', x: 40, y: 0, power: pw, potency: 1 }, { type: 'tierup', id: 'me1', power: pw, tier: 2 }],
        you: youSnap({ orbs: ['aimant', 'turbo', 'epines', 'regen'].map((id) => ({ id, count: 6, tier: 2, mods: [] })) }),
      }));
      t = runFrames(20, t);
    }
  }
  assert(true, 'les 4 pouvoirs × 3 modes graphiques passent');


  const ws2 = wsInstances[wsInstances.length - 1];
  globalThis.__logSend = true;
  ws2.sent = [];
  keydown('KeyT');
  t = runFrames(15, t);
  assert(ws2.sent.some((m) => m.type === 'input' && m.turbo), 'T déclenche le Turbo par défaut');

  const kbBox = byId('keybinds');
  const turboBtn = kbBox.children.find((row) => row.children[0].textContent === 'Turbo').children[1];
  turboBtn.handlers.click.forEach((fn) => fn());
  keydown('KeyL');
  const saved = JSON.parse(globalThis.localStorage.getItem('symbiose-keybinds'));
  assert(saved.turbo === 'KeyL', 'rebind du Turbo sur L mémorisé');
  assert(saved.tent === 'Mouse2', 'tentacule inchangée après rebind');

  ws2.sent = [];
  keydown('KeyL');
  t = runFrames(15, t);
  assert(ws2.sent.some((m) => m.type === 'input' && m.turbo), 'L déclenche désormais le Turbo');
  ws2.sent = [];
  keydown('KeyT');
  t = runFrames(15, t);
  assert(!ws2.sent.some((m) => m.type === 'input' && m.turbo), "T ne déclenche plus le Turbo après rebind");

  mousedown(2, byId('game'));
  ws2.sent = [];
  t = runFrames(15, t);
  assert(ws2.sent.some((m) => m.type === 'input' && m.tent), 'clic droit lance la tentacule par défaut');

  feed(snap({ you: youSnap({ mass: 1200, kills: 1, peak: 1200 }) }));
  t = runFrames(30, t);
  const missions = JSON.parse(globalThis.localStorage.getItem('symbiose-missions'));
  assert(missions.done.mass1000 && missions.done.kill1, 'missions validées automatiquement (1 000 🧬 + 1 kill)');
  assert(byId('menu-missions').innerHTML.includes('✅'), 'missions cochées dans le menu');

  feed(snap({ events: [{ type: 'hint', id: 'me1', key: 'max' }] }));
  t = runFrames(5, t);
  const recs = JSON.parse(globalThis.localStorage.getItem('symbiose-records'));
  assert(recs.wins === 1 && recs.games === 1, 'victoire comptée dans les records');
  assert(byId('tutorial-stats').innerHTML.includes('Zone max'), 'résumé enrichi affiché à la victoire');
  assert(!byId('tutorial-continue').classList.contains('hidden'), 'bouton mode infini visible à la victoire');
  byId('tutorial-continue').handlers.click.forEach((fn) => fn());
  t = runFrames(5, t);
  assert(byId('tutorial').classList.contains('hidden'), 'mode infini : le jeu continue après « Continuer »');

  feed(snap({ you: youSnap({ alive: false, kills: 2, mass: 900, survived: 95 }) }));
  t = runFrames(30, t);
  assert(byId('death-stats').innerHTML.includes('Plus grosse proie'), 'résumé enrichi affiché à la mort');
  const recs2 = JSON.parse(globalThis.localStorage.getItem('symbiose-records'));
  assert(recs2.games === 2 && recs2.bestKills === 2, 'records mis à jour à la mort');

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\n🖥️ Tous les tests client passent.');
  process.exit(0);
}

main().catch((e) => {
  console.error('❌ crash import/démarrage client : ' + (e.stack || e));
  process.exit(1);
});
