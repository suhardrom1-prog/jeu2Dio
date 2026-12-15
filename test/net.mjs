import http from 'http';
import WebSocket from 'ws';

function get(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: 3999, path }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, len: data.length, head: data.slice(0, 60) }));
    }).on('error', reject);
  });
}

const results = {};
for (const p of ['/', '/js/main.js', '/shared/constants.js', '/style.css']) {
  const r = await get(p);
  results[p] = r.status + ' (' + r.len + 'b)';
}

const ws = new WebSocket('ws://127.0.0.1:3999');
let init = null, snaps = 0, lastSnap = null;
ws.on('message', (raw) => {
  const m = JSON.parse(raw);
  if (m.type === 'init') init = m;
  if (m.type === 'snapshot') { snaps++; lastSnap = m; }
});
await new Promise((r) => ws.on('open', r));
ws.send(JSON.stringify({ type: 'join', name: 'NetTest', difficulty: 'difficile' }));
await new Promise((r) => setTimeout(r, 2500));
ws.send(JSON.stringify({ type: 'input', aim: { x: 500, y: 300 }, dash: false }));
await new Promise((r) => setTimeout(r, 1500));
const okInit = !!(init && init.id && init.world.radius);
const okSnaps = snaps > 40;
const me = lastSnap && lastSnap.players.find((p) => p.id === (init && init.id));
const moved = me && (Math.abs(me.x - (init ? 0 : 0)) !== 0);
console.log(JSON.stringify({
  http: results,
  initOk: okInit,
  snapshotCount: snaps,
  botsInSnap: lastSnap ? lastSnap.players.filter((p) => p.isBot).length : 0,
  foodInSnap: lastSnap ? lastSnap.food.length : 0,
  meFound: !!me,
  mePos: me ? { x: Math.round(me.x), y: Math.round(me.y) } : null,
}, null, 2));
ws.close();
process.exit(okInit && okSnaps ? 0 : 1);
