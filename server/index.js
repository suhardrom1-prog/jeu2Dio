import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { Game, TICK_MS, SNAP_MS, DIFFICULTIES } from './game.js';
import { WORLD } from '../shared/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res) {
  const url = req.url.split('?')[0];
  let rel = url === '/' ? '/index.html' : url;
  let base = path.join(ROOT, 'client');
  if (rel.startsWith('/shared/')) {
    base = ROOT;
  }
  const filePath = path.normalize(path.join(base, rel));
  if (!filePath.startsWith(base)) {
    res.writeHead(403); res.end(); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const game = new Game();
const server = http.createServer(serveStatic);
const wss = new WebSocketServer({ server });
const clients = new Set();

wss.on('connection', (ws) => {
  const client = { ws, player: null, unsentEvents: [] };
  clients.add(client);

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const p = client.player;

    if (msg.type === 'join') {
      if (p) return;
      const difficulty = DIFFICULTIES[msg.difficulty] ? msg.difficulty : 'normal';
      game.botManager.setDifficulty(difficulty);
      client.player = game.addPlayer(msg.name, difficulty, false);
      ws.send(JSON.stringify({
        type: 'init',
        id: client.player.id,
        world: WORLD,
        difficulty,
      }));
      return;
    }
    if (!p || !p.alive) return;

    if (msg.type === 'input') {
      if (msg.aim && Number.isFinite(msg.aim.x) && Number.isFinite(msg.aim.y)) {
        const d = Math.hypot(msg.aim.x, msg.aim.y);
        const max = WORLD.radius;
        const s = d > max ? max / d : 1;
        p.aim = { x: msg.aim.x * s, y: msg.aim.y * s };
      }
      if (msg.turbo) game.requestTurbo(p);
      p.fireHeld = !!msg.fire;
      p.tentHeld = !!msg.tent;
    } else if (msg.type === 'choose') {
      game.choose(p, msg.power, msg.mod);
    } else if (msg.type === 'respawn') {
      if (!p.alive) game.respawn(p);
    } else if (msg.type === 'restart') {
      game.respawn(p);
    } else if (msg.type === 'pause') {
      game.paused = !!msg.paused;
    }
  });

  ws.on('close', () => {
    if (client.player) game.removePlayer(client.player.id);
    if (![...clients.values()].some((c) => c.player)) game.paused = false;
    clients.delete(client);
  });
});

setInterval(() => {
  game.tick(TICK_MS / 1000);
}, TICK_MS);

setInterval(() => {
  const events = game.events.splice(0, game.events.length);
  for (const client of clients) {
    client.unsentEvents.push(...events);
    if (client.player && client.ws.readyState === 1) {
      try {
        client.ws.send(JSON.stringify({ type: 'snapshot', ...game.snapshotFor(client.player, client) }));
      } catch {}
    }
  }
}, SNAP_MS);

server.listen(PORT, () => {
  console.log(`🧬 Symbiose.io lancé sur http://localhost:${PORT}`);
});
