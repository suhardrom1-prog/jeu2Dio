import { WORLD, BIOMES, BIOME_GATES, POWERS, TIERS, tierFromCount, SHOT, TENTACLE, TURBO } from '/shared/constants.js';
import { Net } from './net.js';
import { Effects } from './effects.js';
import { sfx } from './audio.js';
import { drawWorld, drawMinimap, setGfx } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const hud = document.getElementById('hud');
const menu = document.getElementById('menu');
const deathOverlay = document.getElementById('death');
const choiceOverlay = document.getElementById('choice');
const settingsOverlay = document.getElementById('settings');
const tutorialOverlay = document.getElementById('tutorial');
const tutorialTitle = document.getElementById('tutorial-title');
const tutorialText = document.getElementById('tutorial-text');
const tutorialOk = document.getElementById('tutorial-ok');
const tutorialContinue = document.getElementById('tutorial-continue');
const tutorialAgain = document.getElementById('tutorial-again');
const tutorialMenu = document.getElementById('tutorial-menu');

const RECORDS_KEY = 'symbiose-records';
const MISSIONS_KEY = 'symbiose-missions';
const MISSIONS = [
  { id: 'kill1', label: 'Absorbe un organisme' },
  { id: 'mass1000', label: 'Atteins 1 000 🧬' },
  { id: 'glacier', label: 'Atteins le Glacier' },
  { id: 'win', label: 'Deviens l\'organisme le plus puissant' },
];

function loadStore(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}
function saveStore(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function zoneNameFor(mass) {
  let name = BIOMES[0].name;
  for (const b of BIOMES) {
    const g = BIOME_GATES[b.id];
    if (g && mass >= g) name = b.name;
  }
  return name;
}

function completeMission(id) {
  const store = loadStore(MISSIONS_KEY);
  store.done = store.done || {};
  if (store.done[id]) return;
  store.done[id] = true;
  saveStore(MISSIONS_KEY, store);
  const def = MISSIONS.find((m) => m.id === id);
  const you = state.you;
  if (you) {
    effects.text(you.x, you.y - you.r - 60, `🎯 Mission : ${def ? def.label : id}`, '#7dffb0', 17);
    sfx.chime();
  }
  renderMenuMeta();
}

function checkMissions() {
  const you = state.you;
  if (!you || !state.playing) return;
  if ((you.kills || 0) >= 1) completeMission('kill1');
  if (you.mass >= 1000) completeMission('mass1000');
  if (Math.max(state.peakMass || 0, you.peak || 0) >= BIOME_GATES.glacier) completeMission('glacier');
}

function fmtSurvived(s) {
  const m = Math.floor((s || 0) / 60);
  const sec = Math.floor((s || 0) % 60);
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

function updateEndRecords(victory) {
  const you = state.you;
  if (!you) return {};
  const store = loadStore(RECORDS_KEY);
  const before = { ...store };
  const mass = Math.round(Math.max(state.peakMass || 0, you.mass || 0));
  const kills = you.kills || 0;
  const survived = Math.round(you.survived || 0);
  store.games = (store.games || 0) + 1;
  store.bestMass = Math.max(store.bestMass || 0, mass);
  store.bestKills = Math.max(store.bestKills || 0, kills);
  store.bestSurvived = Math.max(store.bestSurvived || 0, survived);
  if (victory) {
    store.wins = (store.wins || 0) + 1;
    completeMission('win');
  }
  saveStore(RECORDS_KEY, store);
  renderMenuMeta();
  const news = [];
  if (mass > (before.bestMass || 0) && (before.games || 0) > 0) news.push('🆕 Record de masse !');
  if (kills > (before.bestKills || 0) && (before.games || 0) > 0) news.push('🆕 Record de kills !');
  if (survived > (before.bestSurvived || 0) && (before.games || 0) > 0) news.push('🆕 Record de survie !');
  if (victory && !(before.wins > 0)) news.push('👑 Première victoire !');
  return { news, mass, kills, survived };
}

function buildSummaryHtml(victory) {
  const stats = updateEndRecords(victory);
  const rank = state.rank ? (state.rank === 1 ? '1ᵉʳ' : `${state.rank}ᵉ`) : '—';
  const prey = state.biggestPrey
    ? `${escapeHtml(state.biggestPreyName || 'Organisme')} (${state.biggestPrey} 🧬)`
    : '—';
  const newsHtml = stats.news.length
    ? `<div class="rec-news">${stats.news.join('<br>')}</div>`
    : '';
  return `<div class="sum-grid">` +
    `<span>Zone max atteinte</span><b>${zoneNameFor(stats.mass)}</b>` +
    `<span>Rang final</span><b>${rank}</b>` +
    `<span>Plus grosse proie</span><b>${prey}</b>` +
    `<span>Masse max</span><b>${stats.mass} 🧬</b>` +
    `<span>Organismes absorbés</span><b>${stats.kills}</b>` +
    `<span>Temps de survie</span><b>${fmtSurvived(stats.survived)}</b>` +
    `</div>${newsHtml}`;
}

function renderMenuMeta() {
  const recEl = document.getElementById('menu-records');
  const misEl = document.getElementById('menu-missions');
  if (!recEl || !misEl) return;
  const r = loadStore(RECORDS_KEY);
  if (r.games) {
    recEl.classList.remove('hidden');
    recEl.innerHTML = `<div class="meta-title">🏆 Records</div><div class="sum-grid">` +
      `<span>Masse max</span><b>${r.bestMass || 0} 🧬</b>` +
      `<span>Kills max</span><b>${r.bestKills || 0}</b>` +
      `<span>Survie max</span><b>${fmtSurvived(r.bestSurvived)}</b>` +
      `<span>Victoires</span><b>${r.wins || 0}</b>` +
      `<span>Parties</span><b>${r.games}</b></div>`;
  } else {
    recEl.classList.add('hidden');
  }
  const done = (loadStore(MISSIONS_KEY).done) || {};
  const count = MISSIONS.filter((m) => done[m.id]).length;
  misEl.classList.remove('hidden');
  misEl.innerHTML = `<div class="meta-title">🎯 Missions (${count}/${MISSIONS.length})</div>` +
    MISSIONS.map((m) => `<div class="mission${done[m.id] ? ' done' : ''}">${done[m.id] ? '✅' : '⬜'} ${m.label}</div>`).join('');
}

const state = {
  youId: null,
  you: null,
  players: new Map(),
  food: new Map(),
  essences: new Map(),
  corpses: new Map(),
  leaderboard: [],
  pending: null,
  playing: false,
  peakMass: 60,
  deathShown: false,
  tutorial: null,
};

const cam = { x: 0, y: 0, zoom: 0.8, shakeX: 0, shakeY: 0 };
const effects = new Effects();
const net = new Net(onMessage);

let mouse = { x: innerWidth / 2, y: innerHeight / 2 };
let myAim = { x: 0, y: 0 };
let animT = 0;
let lastFrame = performance.now();
let fpsFrames = 0;
let fpsLast = performance.now();
let difficulty = 'normal';
let myKillerName = null;
let hudTimer = 0;
let inputTimer = 0;
let lastBiomeId = null;
let turboQueued = false;
let firing = false;
let tentHeld = false;

const dpr = Math.min(1.5, window.devicePixelRatio || 1);

function resize() {
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  minimap.width = 230 * dpr;
  minimap.height = 230 * dpr;
  minimap.style.width = '230px';
  minimap.style.height = '230px';
}
addEventListener('resize', resize);
resize();

const KEYBIND_DEFAULTS = { shot: 'Mouse0', tent: 'Mouse2', turbo: 'KeyT' };
const KEYBIND_LABELS = { shot: 'Tir de masse', tent: 'Tentacule', turbo: 'Turbo' };
let keybinds = (() => {
  try { return { ...KEYBIND_DEFAULTS, ...JSON.parse(localStorage.getItem('symbiose-keybinds') || '{}') }; }
  catch { return { ...KEYBIND_DEFAULTS }; }
})();
let captureBind = null;

function saveKeybinds() {
  try { localStorage.setItem('symbiose-keybinds', JSON.stringify(keybinds)); } catch {}
}

function keyLabel(code) {
  if (code === 'Mouse0') return 'Clic gauche';
  if (code === 'Mouse1') return 'Clic molette';
  if (code === 'Mouse2') return 'Clic droit';
  if (code === 'Space') return 'Espace';
  const named = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Maj', ShiftRight: 'Maj dr', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dr', AltLeft: 'Alt', AltRight: 'Alt dr', Tab: 'Tab' };
  if (named[code]) return named[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function renderKeybinds() {
  const box = document.getElementById('keybinds');
  box.innerHTML = '';
  for (const action of Object.keys(KEYBIND_DEFAULTS)) {
    const row = document.createElement('div');
    row.className = 'kb-row';
    const label = document.createElement('span');
    label.textContent = KEYBIND_LABELS[action];
    const btn = document.createElement('button');
    btn.className = 'secondary kb-btn' + (captureBind === action ? ' listening' : '');
    btn.textContent = captureBind === action ? 'Appuyez…' : keyLabel(keybinds[action]);
    btn.addEventListener('click', () => {
      captureBind = captureBind === action ? null : action;
      renderKeybinds();
    });
    row.appendChild(label);
    row.appendChild(btn);
    box.appendChild(row);
  }
}

function setBind(action, code) {
  for (const other of Object.keys(keybinds)) {
    if (other !== action && keybinds[other] === code) keybinds[other] = keybinds[action];
  }
  keybinds[action] = code;
  captureBind = null;
  saveKeybinds();
  renderKeybinds();
}

const actionFor = (code) => Object.keys(keybinds).find((a) => keybinds[a] === code);

addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('mousedown', (e) => {
  if (captureBind) { setBind(captureBind, 'Mouse' + e.button); e.preventDefault(); return; }
  if (e.target !== canvas) return;
  const act = actionFor('Mouse' + e.button);
  if (act === 'shot') firing = true;
  else if (act === 'tent') tentHeld = true;
  else if (act === 'turbo') turboQueued = true;
});
addEventListener('mouseup', (e) => {
  const act = actionFor('Mouse' + e.button);
  if (act === 'shot') firing = false;
  else if (act === 'tent') tentHeld = false;
});
addEventListener('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
addEventListener('blur', () => { firing = false; tentHeld = false; });
addEventListener('keydown', (e) => {
  if (captureBind) {
    if (e.code !== 'Escape') setBind(captureBind, e.code);
    else { captureBind = null; renderKeybinds(); }
    e.preventDefault();
    return;
  }
  const act = actionFor(e.code);
  if (act === 'turbo') turboQueued = true;
  if (state.pending && (e.code === 'Digit1' || e.code === 'Digit2')) {
    const idx = e.code === 'Digit1' ? 0 : 1;
    const opt = state.pending.options[idx];
    if (opt) chooseMod(opt.id);
  }
  if (e.code === 'Escape') {
    if (state.pending && settingsOverlay.classList.contains('hidden')) return;
    const inGame = state.playing && state.you && state.you.alive !== false;
    settingsOverlay.classList.toggle('hidden');
    settingsOverlay.classList.toggle('at-menu', !inGame);
    syncPause();
  }
});

document.getElementById('resume-btn').addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
  syncPause();
});
document.getElementById('settings-close').addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
  syncPause();
});
document.getElementById('settings-btn').addEventListener('click', () => {
  settingsOverlay.classList.remove('hidden');
  settingsOverlay.classList.add('at-menu');
  syncPause();
});
document.getElementById('fullscreen-btn').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen();
});
document.getElementById('quit-btn').addEventListener('click', () => location.reload());

const GFX_KEY = 'symbiose-gfx';
let graphics = 'normal';
try { graphics = localStorage.getItem(GFX_KEY) || 'normal'; } catch {}
setGfx(graphics);
const applyFxScale = () => effects.setFxScale(graphics === 'perf' ? 0.5 : graphics === 'ultra' ? 1.6 : 1);
applyFxScale();
document.querySelectorAll('.gfx-btn').forEach((btn) => {
  btn.classList.toggle('selected', btn.dataset.gfx === graphics);
  btn.addEventListener('click', () => {
    graphics = btn.dataset.gfx;
    try { localStorage.setItem(GFX_KEY, graphics); } catch {}
    setGfx(graphics);
    applyFxScale();
    document.querySelectorAll('.gfx-btn').forEach((b) => b.classList.toggle('selected', b === btn));
  });
});

document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('selected'));
    btn.classList.add('selected');
    difficulty = btn.dataset.diff;
  });
});

const nameInput = document.getElementById('name-input');
nameInput.value = localStorage.getItem('symbiose-name') || '';

document.getElementById('play-btn').addEventListener('click', startGame);
nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') startGame(); });

document.getElementById('respawn-btn').addEventListener('click', () => {
  deathOverlay.classList.add('hidden');
  state.deathShown = false;
  closeTutorial();
  net.send({ type: 'respawn' });
});

document.getElementById('menu-btn').addEventListener('click', () => location.reload());

function startGame() {
  const name = nameInput.value.trim() || 'Organisme';
  localStorage.setItem('symbiose-name', name);
  net.connect()
    .then(() => net.send({ type: 'join', name, difficulty }))
    .catch(() => alert('Impossible de se connecter au serveur.'));
}

function onMessage(msg) {
  if (msg.type === 'init') {
    state.youId = msg.id;
    state.playing = true;
    state.deathShown = false;
    state.biggestPrey = 0;
    state.biggestPreyName = null;
    state.rank = null;
    state.peakMass = 0;
    closeTutorial();
    menu.classList.add('hidden');
    hud.classList.remove('hidden');
    deathOverlay.classList.add('hidden');
    return;
  }
  if (msg.type !== 'snapshot') return;

  const sy = msg.you;
  if (!state.you) {
    state.you = { ...sy, x: sy.x, y: sy.y, tx: sy.x, ty: sy.y, eye: 0, seed: sy.seed };
    cam.x = sy.x; cam.y = sy.y;
  }
  const you = state.you;
  you.mass = sy.mass;
  you.alive = sy.alive;
  you.orbs = sy.orbs;
  you.hue = sy.hue;
  you.r = sy.r;
  you.shieldCd = sy.shieldCd;
  you.turboCd = sy.turboCd;
  you.poison = sy.poison;
  you.kills = sy.kills;
  you.peak = sy.peak;
  you.survived = sy.survived;
  state.peakMass = Math.max(state.peakMass, sy.mass);

  const d = Math.hypot(sy.x - you.x, sy.y - you.y);
  you.sx = sy.x; you.sy = sy.y;
  you.svx = sy.vx; you.svy = sy.vy;
  you.st = performance.now();
  if (d > 160) {
    you.x = sy.x; you.y = sy.y;
    you.vx = sy.vx; you.vy = sy.vy;
  } else {
    you.vx = you.vx * 0.7 + sy.vx * 0.3;
    you.vy = you.vy * 0.7 + sy.vy * 0.3;
  }

  state.players.clear();
  for (const pl of msg.players) {
    let e = { ...pl };
    if (pl.id === state.youId) {
      e.x = you.x; e.y = you.y; e.vx = you.vx; e.vy = you.vy;
      e.eye = you.eye || pl.eye;
    } else {
      e.x = pl.x; e.y = pl.y;
      e.tx = pl.x; e.ty = pl.y;
    }
    state.players.set(pl.id, e);
  }
  const meEntry = state.players.get(state.youId);
  if (meEntry && meEntry.name) you.name = meEntry.name;

  state.food = mergeSmoothed(state.food, msg.food);
  state.essences = mergeSmoothed(state.essences, msg.essences);
  state.corpses = new Map((msg.corpses || []).map((c) => [c.id, c]));
  state.shots = msg.shots || [];
  state.leaderboard = msg.leaderboard;
  const li = (msg.leaderboard || []).findIndex((row) => row.id === state.youId);
  state.rank = li >= 0 ? li + 1 : null;

  for (const ev of msg.events) handleEvent(ev);
  handlePending(msg.pending);

  if (you.alive === false && !state.deathShown && state.playing) {
    state.deathShown = true;
    showDeath();
  }
}

function nearCam(x, y) {
  const you = state.you;
  if (!you) return false;
  return Math.hypot(x - you.x, y - you.y) < 1300;
}

function handleEvent(ev) {
  const def = POWERS[ev.power];
  switch (ev.type) {
    case 'kill': {
      const kr = Math.max(24, ev.size || 30);
      effects.fragments(ev.x, ev.y, kr, ev.hue, 18);
      effects.burst(ev.x, ev.y, `hsl(${ev.hue},85%,65%)`, 40, 420, 4.5, 0.8);
      effects.burst(ev.x, ev.y, '#ffd76b', 16, 260, 3, 1);
      effects.ring(ev.x, ev.y, `hsl(${ev.hue},85%,72%)`, kr * 4, 0.7, 5);
      effects.ring(ev.x, ev.y, '#ffd76b', kr * 6, 0.9, 3);
      if (ev.killerId === state.youId) {
        if ((ev.mass || 0) > (state.biggestPrey || 0)) {
          state.biggestPrey = ev.mass;
          state.biggestPreyName = ev.victimName;
        }
        effects.slowmo(0.24);
        effects.addShake(Math.min(30, 14 + kr * 0.25));
        effects.doFlash('#ffffff', 0.28);
        effects.ring(ev.x, ev.y, '#ffffff', kr * 7, 0.5, 6);
        sfx.boom();
        sfx.crunch();
        effects.text(ev.x, ev.y - kr, '☠ ABSORBÉ !', '#ffd76b', 24);
        effects.text(ev.x, ev.y - kr - 34, `+${ev.loot || 0} 🧬 à absorber`, '#ffe9a8', 17);
        showKillFeed(ev.victimName, ev.mass);
        showKillBanner(ev.victimName, ev.loot || 0);
      } else if (ev.victimId === state.youId) {
        myKillerName = ev.killerName;
        effects.addShake(10);
        effects.doFlash('#ff3b5c', 0.3);
        sfx.death();
      } else if (nearCam(ev.x, ev.y)) {
        effects.addShake(5);
      }
      break;
    }
    case 'absorb': {
      if (ev.id !== state.youId || !state.you || !nearCam(ev.x, ev.y)) break;
      sfx.pop(0.55 + Math.random() * 0.2);
      effects.spiral(ev.x, ev.y, `hsl(${ev.hue},10%,72%)`, () => ({ x: state.you.x, y: state.you.y }), (tx, ty, color) => {
        effects.burst(tx, ty, color, 5, 130, 2.4, 0.5);
      });
      break;
    }
    case 'essence': {
      if (!def) break;
      if (ev.id === state.youId) {
        sfx.chime();
        effects.spiral(ev.x, ev.y, def.color, () => ({ x: state.you.x, y: state.you.y }), (tx, ty, color) => {
          effects.burst(tx, ty, color, 14, 200, 3.5);
          effects.ring(tx, ty, color, 90, 0.45, 3.5);
        });
        effects.text(ev.x, ev.y, '+' + def.name, def.color, 17);
      } else if (nearCam(ev.x, ev.y)) {
        effects.burst(ev.x, ev.y, def.color, 8, 150, 3);
      }
      break;
    }
    case 'tierup': {
      if (ev.id === state.youId && state.you) {
        sfx.tier();
        effects.ring(state.you.x, state.you.y, POWERS[ev.power].color, 150, 0.8, 6);
        effects.text(state.you.x, state.you.y - state.you.r - 30, 'Palier ' + (TIERS[ev.tier - 1] || ev.tier) + ' !', POWERS[ev.power].color, 21);
      }
      break;
    }
    case 'eat': {
      if (ev.id === state.youId) {
        sfx.pop(0.8 + Math.random() * 0.5);
        effects.burst(ev.x, ev.y, ev.color, 4, 130, 2.5, 0.4);
      }
      break;
    }
    case 'shield': {
      if (ev.id === state.youId) sfx.shield();
      effects.ring(ev.x, ev.y, '#7fd6ff', 130, 0.55, 5);
      effects.doFlash('#7fd6ff', 0.12);
      break;
    }
    case 'spikes': {
      if (nearCam(ev.x, ev.y)) {
        if (ev.id === state.youId) sfx.spikes();
        effects.burst(ev.x, ev.y, '#ff8a3d', 10, 220, 3);
      }
      if (ev.killerId === state.youId && state.you) {
        effects.addShake(4);
        effects.text(state.you.x, state.you.y - state.you.r - 40, '- Épines !', '#ff8a3d', 17);
      }
      break;
    }
    case 'venom': {
      if (nearCam(ev.x, ev.y)) effects.burst(ev.x, ev.y, '#7dff7d', 8, 170, 3);
      if (ev.id === state.youId && state.you) {
        effects.text(state.you.x, state.you.y - state.you.r - 40, '☠ Empoisonné !', '#7dff7d', 18);
        effects.doFlash('#7dff7d', 0.12);
      }
      break;
    }
    case 'shot': {
      if (nearCam(ev.x, ev.y)) effects.burst(ev.x, ev.y, `hsl(${ev.hue},85%,65%)`, 5, 120, 2);
      if (ev.id === state.youId) effects.addShake(1.5);
      break;
    }
    case 'unlock': {
      if (ev.id === state.youId) {
        effects.text(state.you ? state.you.x : ev.x, state.you ? state.you.y - (state.you.r || 30) - 50 : ev.y, `🔓 ${ev.zone} débloquée !`, '#7dffb0', 18);
      }
      break;
    }
    case 'shotHit': {
      if (nearCam(ev.x, ev.y)) {
        effects.burst(ev.x, ev.y, `hsl(${ev.hue},85%,65%)`, 10, 200, 3);
        if (graphics === 'ultra') {
          effects.ring(ev.x, ev.y, `hsl(${ev.hue},90%,75%)`, 64, 0.32, 3);
          effects.burst(ev.x, ev.y, '#ffffff', 6, 320, 2, 0.35);
        }
      }
      if (ev.ownerId === state.youId) {
        effects.hitmarker(ev.x, ev.y);
        if (ev.dmg) effects.text(ev.x, ev.y - 20, `-${ev.dmg}`, '#ff8080', 17);
      }
      if (ev.id === state.youId && state.you) {
        effects.doFlash('#ff4040', 0.1);
        effects.addShake(4);
        effects.text(state.you.x, state.you.y - state.you.r - 30, 'Touché par un tir !', '#ff9a9a', 16);
      }
      break;
    }
    case 'graze': {
      if (nearCam(ev.x, ev.y)) effects.burst(ev.x, ev.y, '#ff5c5c', 6, 140, 2.5);
      if (ev.killerId === state.youId) effects.hitmarker(ev.x, ev.y);
      if (ev.id === state.youId && state.you) {
        effects.doFlash('#ff4040', 0.09);
        effects.addShake(3);
        if (!state.grazeWarnAt || performance.now() - state.grazeWarnAt > 2000) {
          state.grazeWarnAt = performance.now();
          effects.text(state.you.x, state.you.y - state.you.r - 34, '⚠ Tu te fais dévorer — fuis !', '#ff7a8a', 17);
        }
      }
      break;
    }
    case 'tentStart': {
      if (nearCam(ev.x, ev.y)) {
        effects.ring(ev.x, ev.y, `hsl(${ev.hue},70%,60%)`, 90, 0.4, 3);
        sfx.dash();
      }
      break;
    }
    case 'tentAttach': {
      if (nearCam(ev.x, ev.y)) {
        effects.burst(ev.x, ev.y, `hsl(${ev.hue},75%,62%)`, 16, 240, 3.2, 0.5);
        effects.ring(ev.x, ev.y, `hsl(${ev.hue},75%,66%)`, 120, 0.45, 4);
        sfx.shield();
      }
      if (ev.targetId === state.youId) {
        effects.addShake(6);
        effects.text(ev.x, ev.y - 40, '🐙 Accroché !', `hsl(${ev.hue},75%,70%)`, 16);
      }
      break;
    }
    case 'tentDrain': {
      if (ev.id === state.youId && state.you && nearCam(ev.x, ev.y)) {
        effects.spiral(ev.x, ev.y, `hsl(${ev.hue},70%,58%)`, () => ({ x: state.you.x, y: state.you.y }), (tx, ty, color) => {
          effects.burst(tx, ty, color, 4, 110, 2.2, 0.4);
        });
      }
      break;
    }
    case 'tentBreak': {
      if (nearCam(ev.x, ev.y)) {
        effects.burst(ev.x, ev.y, 'rgba(170,175,185,0.8)', 10, 160, 2.6, 0.45);
        if (ev.reason === 'far' && ev.id === state.youId) {
          effects.text(ev.x, ev.y - 30, 'Tentacule cassée !', '#aab', 15);
        }
      }
      break;
    }
    case 'hint': {
      if (ev.id === state.youId) showTutorial(ev.key);
      break;
    }
    case 'turbo': {
      if (nearCam(ev.x, ev.y)) {
        effects.burst(ev.x, ev.y, '#b06bff', 22, 320, 3.5, 0.5);
        effects.ring(ev.x, ev.y, '#b06bff', 110, 0.4, 4);
        sfx.dash();
      }
      if (ev.id === state.youId && state.you) {
        const orb = (state.you.orbs || []).find((o) => o.id === 'turbo');
        const tier = (orb && orb.tier) || 0;
        state.you.turboPredUntil = animT + TURBO.dur + TURBO.durPerTier * tier;
        effects.text(ev.x, ev.y - 50, '⚡ TURBO !', '#b06bff', 20);
      }
      break;
    }
    case 'gate': {
      if (ev.id === state.youId && state.you) {
        effects.addShake(5);
        effects.doFlash('#ff5c5c', 0.1);
        effects.text(state.you.x, state.you.y - state.you.r - 30, `🔒 Zone verrouillée — masse ${ev.req} requise`, '#ff7a8a', 17);
      }
      break;
    }
    case 'mod': {
      if (ev.id === state.youId && state.you && def) {
        const mod = def.modifiers.find((m) => m.id === ev.mod);
        if (mod) effects.text(state.you.x, state.you.y - state.you.r - 20, mod.name + ' !', def.color, 19);
      }
      break;
    }
  }
}

function setPaused(v) {
  if (state.paused === v) return;
  state.paused = v;
  net.send({ type: 'pause', paused: v });
}

function syncPause() {
  const inGame = state.playing && state.you && state.you.alive !== false;
  setPaused(inGame && (!settingsOverlay.classList.contains('hidden') || !!state.pending || !!state.tutorial));
}

const TUTORIAL_ART = {
  tir: `<svg viewBox="0 0 200 96">
    <circle cx="46" cy="48" r="24" fill="rgba(77,227,255,0.35)" stroke="#4de3ff" stroke-width="2.5"/>
    <circle cx="54" cy="44" r="5" fill="#fff"/>
    <path d="M72 48 Q110 34 148 44" stroke="rgba(255,215,107,0.6)" stroke-width="2" stroke-dasharray="5 6" fill="none"/>
    <circle cx="152" cy="45" r="7" fill="#ffd76b"/>
    <circle cx="152" cy="45" r="12" fill="rgba(255,215,107,0.18)"/>
    <circle cx="172" cy="48" r="16" fill="rgba(255,107,125,0.25)" stroke="#ff6b7d" stroke-width="2"/>
    <text x="100" y="88" fill="#8a93b8" font-size="11" text-anchor="middle">clic gauche maintenu</text>
  </svg>`,
  tent: `<svg viewBox="0 0 200 96">
    <circle cx="40" cy="50" r="22" fill="rgba(77,227,255,0.35)" stroke="#4de3ff" stroke-width="2.5"/>
    <path d="M60 48 C 95 30, 110 70, 145 52" stroke="rgba(176,107,255,0.9)" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M60 48 C 95 30, 110 70, 145 52" stroke="rgba(220,180,255,0.7)" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="152" cy="50" r="17" fill="rgba(255,107,125,0.25)" stroke="#ff6b7d" stroke-width="2"/>
    <circle cx="147" cy="46" r="4" fill="#fff"/>
    <text x="100" y="88" fill="#8a93b8" font-size="11" text-anchor="middle">clic droit maintenu</text>
  </svg>`,
  max: `<svg viewBox="0 0 200 96">
    <circle cx="100" cy="54" r="28" fill="rgba(255,215,107,0.22)" stroke="#ffd76b" stroke-width="3"/>
    <circle cx="93" cy="48" r="6" fill="#fff"/>
    <path d="M82 30 L88 18 L96 28 L100 14 L106 28 L113 18 L119 30 Z" fill="#ffd76b"/>
    <path d="M136 26 l4 8 8 1 -6 6 2 8 -8-4 -8 4 2-8 -6-6 8-1 Z" fill="#ffe9a8"/>
    <text x="100" y="92" fill="#8a93b8" font-size="11" text-anchor="middle">8 500 🧬 + 2 éliminations — record absolu</text>
  </svg>`,
};

const TUTORIALS = {
  tir: {
    title: '🎯 Tir de masse débloqué !',
    text: 'Maintiens le clic gauche pour projeter des boules de masse légèrement guidées vers tes ennemis. Chaque tir te coûte un peu de masse, mais touche à distance — parfait pour affaiblir une proie avant de l\'absorber !',
    again: false,
  },
  tent: {
    title: '🐙 Tentacule débloquée !',
    text: 'Maintiens le clic droit : ton organisme s\'arrête et une tentacule pousse vers ta souris. Elle s\'accroche toute seule au premier ennemi touché ! Une fois accrochée, tu peux rebouger : elle aspire sa masse — mais reste à portée, sinon elle casse !',
    again: false,
  },
  max: {
    title: '👑 Organisme le plus puissant !',
    text: 'Tu as atteint 8 500 🧬 et remporté 2 éliminations : tu es devenu l\'organisme le plus puissant de la boîte de Pétri. Tu as accompli ton devoir… La suite t\'appartient : recommence l\'aventure ou retourne au menu, champion. 🧬',
    again: true,
  },
};

function showTutorial(key) {
  const def = TUTORIALS[key];
  if (!def || state.tutorial === key) return;
  state.tutorial = key;
  tutorialTitle.textContent = def.title;
  document.getElementById('tutorial-art').innerHTML = TUTORIAL_ART[key] || '';
  tutorialText.textContent = def.text;
  tutorialOk.classList.toggle('hidden', def.again);
  tutorialContinue.classList.toggle('hidden', key !== 'max');
  tutorialAgain.classList.toggle('hidden', !def.again);
  tutorialMenu.classList.toggle('hidden', !def.again);
  tutorialOverlay.classList.remove('hidden');
  if (key === 'max') {
    document.getElementById('tutorial-stats').innerHTML = buildSummaryHtml(true);
    sfx.tier();
  } else {
    document.getElementById('tutorial-stats').innerHTML = '';
  }
  syncPause();
}

function closeTutorial() {
  state.tutorial = null;
  tutorialOverlay.classList.add('hidden');
  syncPause();
}

tutorialOk.addEventListener('click', closeTutorial);
tutorialContinue.addEventListener('click', closeTutorial);
tutorialAgain.addEventListener('click', () => {
  closeTutorial();
  net.send({ type: 'restart' });
});
tutorialMenu.addEventListener('click', () => location.reload());
renderKeybinds();
renderMenuMeta();

function handlePending(pending) {
  state.pending = pending;
  if (!pending) {
    choiceOverlay.classList.add('hidden');
    syncPause();
    return;
  }
  syncPause();
  const def = POWERS[pending.power];
  if (!def) return;
  document.getElementById('choice-title').textContent = '🧬 ' + def.name + ' — évolution !';
  const box = document.getElementById('choice-options');
  const key = pending.power + ':' + pending.options.map((o) => o.id).join(',');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = '';
  pending.options.forEach((opt, i) => {
    const card = document.createElement('div');
    card.className = 'choice-card';
    card.style.borderColor = def.color + '88';
    card.innerHTML = `<div class="c-name" style="color:${def.color}">${opt.name}</div>
      <div class="c-desc">${opt.desc}</div>
      <span class="c-key">Touche ${i + 1}</span>`;
    card.addEventListener('click', () => chooseMod(opt.id));
    box.appendChild(card);
  });
  choiceOverlay.classList.remove('hidden');
}

function chooseMod(modId) {
  if (!state.pending) return;
  net.send({ type: 'choose', power: state.pending.power, mod: modId });
  state.pending = null;
  choiceOverlay.classList.add('hidden');
  syncPause();
}

function showDeath() {
  const you = state.you;
  document.getElementById('death-info').textContent = myKillerName
    ? `Absorbé par ${myKillerName}`
    : 'Ton organisme a disparu dans la boîte de Pétri…';
  document.getElementById('death-stats').innerHTML = buildSummaryHtml(false);
  deathOverlay.classList.remove('hidden');
}

function updatePrediction(dt) {
  const you = state.you;
  if (!you || !you.alive || !state.playing) return;

  const r = you.r;
  let turboMult = 1;
  if (you.turboPredUntil && animT < you.turboPredUntil) {
    const orb = (you.orbs || []).find((o) => o.id === 'turbo');
    turboMult = TURBO.baseMult + TURBO.speedMult * ((orb && orb.tier) || 0);
  }
  const base = 190 * Math.pow(18 / r, 0.18) * turboMult;
  let dx = myAim.x - you.x, dy = myAim.y - you.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    const k = 1 - Math.exp(-6 * dt);
    you.vx += ((dx / d) * base - you.vx) * k;
    you.vy += ((dy / d) * base - you.vy) * k;
  } else {
    const k = 1 - Math.exp(-6 * dt);
    you.vx -= you.vx * k;
    you.vy -= you.vy * k;
  }
  you.x += you.vx * dt;
  you.y += you.vy * dt;

  if (you.sx !== undefined) {
    const age = Math.min(0.2, (performance.now() - (you.st || 0)) / 1000);
    const tx = you.sx + (you.svx || 0) * age;
    const ty = you.sy + (you.svy || 0) * age;
    const k = Math.min(1, dt * 10);
    you.x += (tx - you.x) * k;
    you.y += (ty - you.y) * k;
  }

  const dist = Math.hypot(you.x, you.y);
  const maxDist = WORLD.radius - r * 0.5;
  if (dist > maxDist) {
    const s = maxDist / dist;
    you.x *= s; you.y *= s;
    you.vx *= 0.4; you.vy *= 0.4;
  }
  if (d > 4) you.eye = Math.atan2(dy, dx);

  const me = state.players.get(state.youId);
  if (me) { me.x = you.x; me.y = you.y; me.vx = you.vx; me.vy = you.vy; me.eye = you.eye; }
}

function smoothEntities(dt) {
  const k = Math.min(1, dt * 14);
  for (const p of state.players.values()) {
    if (p.id === state.youId || p.tx === undefined) continue;
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
  }
  const kf = Math.min(1, dt * 12);
  for (const f of state.food.values()) {
    if (f.tx !== undefined) { f.x += (f.tx - f.x) * kf; f.y += (f.ty - f.y) * kf; }
  }
  for (const e of state.essences.values()) {
    if (e.tx !== undefined) { e.x += (e.tx - e.x) * kf; e.y += (e.ty - e.y) * kf; }
  }
}

function mergeSmoothed(prevMap, list) {
  const m = new Map();
  for (const item of list) {
    const prev = prevMap.get(item.id);
    if (prev && prev.tx !== undefined && Math.hypot(prev.tx - item.x, prev.ty - item.y) < 300) {
      m.set(item.id, { ...item, x: prev.x, y: prev.y, tx: item.x, ty: item.y });
    } else {
      m.set(item.id, { ...item, x: item.x, y: item.y, tx: item.x, ty: item.y });
    }
  }
  return m;
}

function updateCamera(dt) {
  const you = state.you;
  if (you) {
    cam.x += (you.x - cam.x) * Math.min(1, dt * 5);
    cam.y += (you.y - cam.y) * Math.min(1, dt * 5);
    const targetZoom = Math.max(0.35, Math.min(1.3, 1.1 * Math.pow(24 / (you.r + 8), 0.32)));
    cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 3);
  }
  cam.shakeX = effects.shakeX * dpr;
  cam.shakeY = effects.shakeY * dpr;
}

function sendInput(dt) {
  inputTimer -= dt;
  if (inputTimer > 0 || !state.playing) return;
  inputTimer = 0.05;
  const w = canvas.width, h = canvas.height;
  myAim.x = cam.x + (mouse.x * dpr - w / 2) / (cam.zoom * dpr);
  myAim.y = cam.y + (mouse.y * dpr - h / 2) / (cam.zoom * dpr);
  const you = state.you;
  if (firing && you && you.mass < SHOT.minMass && performance.now() - (state.shotHintAt || 0) > 1500) {
    state.shotHintAt = performance.now();
    effects.text(you.x, you.y - you.r - 24, `🧬 ${SHOT.minMass} requis pour tirer`, '#ffd76b', 15);
  }
  if (tentHeld && you && you.mass < TENTACLE.unlockMass && performance.now() - (state.tentHintAt || 0) > 1500) {
    state.tentHintAt = performance.now();
    effects.text(you.x, you.y - you.r - 24, `🐙 Tentacule : ${TENTACLE.unlockMass} 🧬 requis`, '#8a8f99', 15);
  }
  net.send({ type: 'input', aim: { x: Math.round(myAim.x), y: Math.round(myAim.y) }, turbo: turboQueued, fire: firing, tent: tentHeld });
  turboQueued = false;
}

function updateHud(dt) {
  hudTimer -= dt;
  if (hudTimer > 0) return;
  hudTimer = 0.2;
  const you = state.you;
  if (!you) return;
  checkMissions();

  document.getElementById('mass-value').textContent = Math.round(you.mass);

  const frac = Math.max(0, Math.min(1, (Math.sqrt(you.mass) - Math.sqrt(50)) / (Math.sqrt(20000) - Math.sqrt(50))));
  const massbar = document.getElementById('massbar');
  if (massbar) {
    massbar.style.width = (190 + 190 * frac) + 'px';
    document.getElementById('massbar-fill').style.width = (frac * 100) + '%';
    const tierSum = (you.orbs || []).reduce((s, o) => s + (o.tier || 0), 0);
    const poisoned = you.poison > 0;
    massbar.classList.toggle('poison', poisoned);
    document.getElementById('massbar-label').textContent = `🧬 ${Math.round(you.mass)}  ·  ${tierSum} ⚡${poisoned ? '  ☠' : ''}`;
  }

  const lb = document.getElementById('leaderboard');
  let html = '<div class="lb-title">Classement</div>';
  state.leaderboard.forEach((row, i) => {
    const me = row.id === state.youId ? ' me' : '';
    const bot = row.isBot ? ' 🤖' : '';
    html += `<div class="row${me}"><span>${i + 1}. ${escapeHtml(row.name)}${bot}</span><span class="score">${row.mass}</span></div>`;
  });
  lb.innerHTML = html;

  const bar = document.getElementById('powerbar');
  let phtml = '';
  for (const id of Object.keys(POWERS)) {
    const def = POWERS[id];
    const orb = you.orbs && you.orbs.find((o) => o.id === id);
    if (!orb || orb.count <= 0) continue;
    const tiers = def.tiers;
    const tier = orb.tier;
    const prev = tier > 0 ? tiers[tier - 1] : 0;
    const next = tier < tiers.length ? tiers[tier] : tiers[tiers.length - 1];
    const frac = tier >= tiers.length ? 1 : Math.max(0, Math.min(1, (orb.count - prev) / (next - prev)));
    const mods = (orb.mods || []).map((m) => {
      const md = def.modifiers.find((x) => x.id === m);
      return md ? `<span class="p-mod">${md.name}</span>` : '';
    }).join('');
    let cd = 0, cdTotal = 1;
    if (id === 'turbo' && tier > 0) {
      cd = Math.max(0, you.turboCd || 0);
      let total = TURBO.cd - TURBO.cdPerTier * tier;
      if ((orb.mods || []).includes('recharge')) total -= 3;
      cdTotal = Math.max(TURBO.cdMin, total);
    } else if (id === 'regen' && (orb.mods || []).includes('carapace')) {
      cd = Math.max(0, you.shieldCd || 0);
      cdTotal = 20;
    }
    let cdHtml = '';
    if (cd > 0) {
      const C = 2 * Math.PI * 15;
      const frac = Math.max(0, Math.min(1, cd / cdTotal));
      const secs = cd >= 10 ? Math.ceil(cd) : (Math.ceil(cd * 10) / 10).toFixed(1);
      cdHtml = `<div class="p-cd"><svg viewBox="0 0 36 36"><circle class="p-cd-bg" cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" style="stroke:${def.color};stroke-dasharray:${C.toFixed(2)};stroke-dashoffset:${(C * (1 - frac)).toFixed(2)}"/></svg><span>${secs}</span></div>`;
    }
    phtml += `<div class="power-slot" style="border-color:${def.color}44">
      <div class="p-head">
        <span class="p-dot" style="background:${def.color};color:${def.color}"></span>
        <span class="p-name">${def.name}</span>
        ${tier > 0 ? `<span class="p-tier" style="color:${def.color}">${TIERS[tier - 1]}</span>` : ''}
      </div>
      <div class="p-bar"><div class="p-fill" style="width:${frac * 100}%;background:${def.color}"></div></div>
      ${mods ? `<div class="p-mods">${mods}</div>` : ''}
      ${cdHtml}
    </div>`;
  }
  bar.innerHTML = phtml;

  const b = biomeAtPoint(you.x, you.y);
  if (b && b.id !== lastBiomeId) {
    lastBiomeId = b.id;
    const banner = document.getElementById('biome-banner');
    banner.textContent = b.name;
    banner.style.color = b.accent;
    banner.classList.add('show');
    clearTimeout(banner._t);
    banner._t = setTimeout(() => banner.classList.remove('show'), 3500);
  }
}

let killFeedTimer = null;

function showKillBanner(victimName, loot) {
  const el = document.getElementById('kill-banner');
  if (!el) return;
  el.textContent = `☠ KILL ! ${victimName} (+${loot} 🧬 à absorber)`;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 1400);
}

function showKillFeed(victimName, mass) {
  const el = document.getElementById('kill-feed');
  if (!el) return;
  el.textContent = `🧬 Tu as absorbé ${escapeHtml(victimName || 'un organisme')} (+${mass} masse)`;
  el.classList.add('show');
  clearTimeout(killFeedTimer);
  killFeedTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

let vignetteLevel = 0;

function drawDangerVignette(dt, now) {
  const you = state.you;
  let intensity = 0;
  if (you && you.alive && state.playing) {
    for (const p of state.players.values()) {
      if (p.id === state.youId) continue;
      if (p.mass > you.mass * 1.25) {
        const d = Math.hypot(p.x - you.x, p.y - you.y);
        const dangerR = p.r + you.r + 320;
        if (d < dangerR) intensity = Math.max(intensity, 1 - d / dangerR);
      }
    }
  }
  vignetteLevel += (intensity - vignetteLevel) * Math.min(1, dt * 6);
  const el = document.getElementById('massbar');
  if (el) el.classList.toggle('danger', vignetteLevel > 0.25);
  if (vignetteLevel < 0.02 && !(you && you.poison > 0)) return;

  const w = canvas.width, h = canvas.height;

  if (vignetteLevel >= 0.02) {
    const pulse = 0.75 + 0.25 * Math.sin(now / 160);
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(255,40,70,0)');
    g.addColorStop(1, `rgba(255,40,70,${(0.5 * vignetteLevel * pulse).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  if (you && you.poison > 0) {
    const pInt = Math.min(1, you.poison / 8) * (0.7 + 0.3 * Math.sin(now / 220));
    const gp = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.7);
    gp.addColorStop(0, 'rgba(90,255,110,0)');
    gp.addColorStop(1, `rgba(90,255,110,${(0.4 * pInt).toFixed(3)})`);
    ctx.fillStyle = gp;
    ctx.fillRect(0, 0, w, h);
  }
}

function biomeAtPoint(x, y) {
  const d = Math.hypot(x, y) / WORLD.radius;
  for (const b of BIOMES) if (d >= b.inner && d < b.outer) return b;
  return null;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  fpsFrames++;
  if (now - fpsLast >= 500) {
    const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
    fpsFrames = 0;
    fpsLast = now;
    const el = document.getElementById('fps-counter');
    if (el) {
      el.textContent = fps + ' FPS';
      el.className = fps >= 50 ? 'good' : fps >= 30 ? 'mid' : 'bad';
    }
    const kEl = document.getElementById('kill-counter');
    if (kEl && state.you) {
      kEl.textContent = '☠ ' + (state.you.kills || 0);
    }
  }

  if (state.paused) {
    drawWorld(ctx, state, { ...cam, zoom: cam.zoom * dpr }, effects, animT);
    drawMinimap(mctx, state);
    updateHud(0);
    requestAnimationFrame(frame);
    return;
  }

  effects.update(rawDt);
  animT += rawDt * effects.timeScale;

  updatePrediction(rawDt);
  smoothEntities(rawDt);
  updateCamera(rawDt);
  sendInput(rawDt);

  cam.zoomR = cam.zoom * dpr;
  drawWorld(ctx, state, { ...cam, zoom: cam.zoomR }, effects, animT);
  drawDangerVignette(rawDt, now);
  drawMinimap(mctx, state);
  updateHud(rawDt);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
