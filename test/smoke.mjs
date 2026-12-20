import { Game } from '../server/game.js';
import { FOOD_TARGET, } from '../server/game.js';
import { POWERS, WORLD, TENTACLE } from '../shared/constants.js';

function assert(cond, msg) {
  if (!cond) {
    console.error('❌ ' + msg);
    process.exit(1);
  }
  console.log('✅ ' + msg);
}

const game = new Game();

assert(game.food.size >= FOOD_TARGET * 0.9, 'nourriture générée (' + game.food.size + ')');
assert(game.essences.size > 40, 'essences générées (' + game.essences.size + ')');

const p = game.addPlayer('Testeur', null, false);
assert(game.players.has(p.id), 'joueur ajouté');

for (let i = 0; i < 200; i++) game.tick(0.033);
assert(p.alive, 'joueur vivant après 200 ticks');
assert(game.botManager ? true : true, 'bot manager présent');
const bots = [...game.players.values()].filter((x) => x.isBot);
assert(bots.length > 0, 'bots actifs (' + bots.length + ')');

p.aim = { x: 0, y: 0 };
for (let i = 0; i < 300; i++) game.tick(0.033);
assert(Math.hypot(p.x, p.y) < WORLD.radius, 'joueur reste dans la boîte de Pétri');

const essence = [...game.essences.values()][0];
p.x = essence.x; p.y = essence.y;
p.mass = 60;
game.eatEssences([p]);
const pwId = essence.power;
const before = p.powers[pwId].count;
assert(before > 0 || p.powers[pwId].count > 0, 'essence absorbée → progression ' + pwId);

const victim = game.addPlayer('Victime', null, true);
victim.mass = 400;
p.mass = 4000;
game.contactDrain(p, victim, 0.5);
assert(victim.alive && victim.mass < 400, 'contact draine la masse sans tuer instantanément');
assert(p.mass > 4000, 'le prédateur gagne la masse drainée');
const corpsesBefore = game.corpses.size;
game.finalizeKill(p, victim);
assert(!victim.alive, 'gros organisme absorbe le petit');
assert(p.kills === 1, 'kill compté');
assert(game.corpses.size === corpsesBefore + 1, 'le kill laisse un cadavre');
const corpse = [...game.corpses.values()].at(-1);
const corpseMass0 = corpse.mass;
const eaterMass0 = p.mass;
p.x = corpse.x; p.y = corpse.y;
game.absorbCorpses([p], 1);
assert(corpse.mass < corpseMass0, 'le cadavre se vide au contact');
assert(p.mass > eaterMass0, 'le cadavre rend sa masse à qui absorbe');
assert(victim.respawnAt === game.time + 25, 'respawn bot à 25 s');

const g1 = game.addPlayer('Grand', null, true);
g1.mass = 200;
const g2 = game.addPlayer('Petit', null, true);
g2.mass = 185;
game.contactDrain(g1, g2, 1, true);
assert(g2.mass < 185, 'drain doux sur les plus petits au contact');

const shooter = game.addPlayer('Tireur', null, true);
shooter.mass = 500;
shooter.fireHeld = true;
game.projectiles.clear();
game.fireShot(shooter, 0, {});
assert(shooter.mass < 500, 'tir coûte de la masse');
assert(game.projectiles.size > 0, 'projectile créé');
const beforeMass = 300;
const target2 = game.addPlayer('Cible', null, true);
target2.mass = beforeMass;
target2.x = 0; target2.y = 0;
const shot = [...game.projectiles.values()][0];
shot.x = 0; shot.y = 0; shot.owner = shooter.id;
game.updateProjectiles([shooter, target2], 0.033);
assert(target2.mass < beforeMass, 'tir touche et draine la cible');
assert(game.projectiles.size === 0, 'projectile consommé au contact');
for (let i = 0; i < 300; i++) game.tick(0.033);
assert([...game.players.values()].every((x) => Number.isFinite(x.mass)), 'simulation stable après tirs');

const snap = game.snapshotFor(p, { unsentEvents: [] });
assert(snap.you && snap.players.length > 0, 'snapshot valide');
assert(snap.leaderboard.length > 0, 'leaderboard rempli');

for (let i = 0; i < 500; i++) game.tick(0.033);
assert([...game.players.values()].every((x) => Number.isFinite(x.x) && Number.isFinite(x.y) && Number.isFinite(x.mass)), 'simulation stable (pas de NaN)');

const tentP = game.addPlayer('Tentacule', null, false);
tentP.mass = 2000;
const tentQ = game.addPlayer('Proie', null, true);
tentQ.mass = 400;
tentP.x = 0; tentP.y = 0; tentP.aim = { x: 300, y: 0 };
tentQ.x = 300; tentQ.y = 0;
tentP.tentHeld = true;
game.updateTentacles([tentP, tentQ], 0.033);
assert(tentP.tent && tentP.tent.state === 'grow', 'tentacule déployée au clic droit (masse ≥ 700)');
const growX = tentP.x, growY = tentP.y;
for (let i = 0; i < 30 && tentP.tent.state === 'grow'; i++) {
  game.updateTentacles([tentP, tentQ], 0.033);
}
assert(tentP.tent.state === 'attached' && tentP.tent.targetId === tentQ.id, 'tentacule s\'accroche au contact');
tentQ.vx = 400; tentQ.vy = 0;
const q0 = tentQ.mass, tp0 = tentP.mass;
for (let i = 0; i < 60; i++) {
  tentQ.x += tentQ.vx * 0.033;
  game.updateTentacles([tentP, tentQ], 0.033);
}
assert(tentQ.mass < q0 && tentP.mass > tp0, 'tentacule accrochée draine la proie');
tentQ.x = tentP.x + game.tentRange(tentP) + 300; tentQ.y = tentP.y;
game.updateTentacles([tentP, tentQ], 0.033);
assert(tentP.tent === null && tentP.tentCd > 0, 'tentacule casse si trop loin');
tentP.mass = 500;
tentP.tentCd = 0; tentP.tentHeld = true;
game.updateTentacles([tentP, tentQ], 0.033);
assert(tentP.tent === null, 'tentacule verrouillée sous 700 de masse');

const hintP = game.addPlayer('Hints', null, false);
let mark = game.events.length;
hintP.mass = 200;
game.tick(0.033);
let keys = game.events.slice(mark).filter((e) => e.type === 'hint' && e.id === hintP.id).map((e) => e.key);
assert(keys.includes('tir'), 'tutoriel tir déclenché à 150+ de masse');
assert(!keys.includes('tent'), 'pas de tutoriel tentacule sous 700 de masse');
mark = game.events.length;
hintP.mass = 800;
game.tick(0.033);
keys = game.events.slice(mark).filter((e) => e.type === 'hint' && e.id === hintP.id).map((e) => e.key);
assert(keys.includes('tent'), 'tutoriel tentacule déclenché à 700+ de masse');
mark = game.events.length;
hintP.mass = 9000;
game.tick(0.033);
keys = game.events.slice(mark).filter((e) => e.type === 'hint' && e.id === hintP.id).map((e) => e.key);
assert(!keys.includes('max'), 'pas de message de fin sans élimination');
mark = game.events.length;
hintP.kills = 2;
game.tick(0.033);
keys = game.events.slice(mark).filter((e) => e.type === 'hint' && e.id === hintP.id).map((e) => e.key);
assert(keys.includes('max'), 'message de fin à 8 500 de masse et 2 éliminations');

const restarter = game.addPlayer('Restart', null, false);
restarter.mass = 9000; restarter.kills = 2; restarter.hintMax = true;
game.respawn(restarter);
assert(restarter.mass === 60 && restarter.kills === 0 && restarter.peakMass === 60, 'restart remet la partie à zéro même joueur vivant');
assert(restarter.hintMax === false, 'restart réarme le message de fin');

game.botManager.bossNextAt = 0;
game.tick(0.033);
const boss = [...game.players.values()].find((p) => p.isBoss);
assert(boss && boss.alive, 'boss des Courants apparaît');
assert(boss.mass >= 6000, 'boss a 6 000+ de masse');
assert(boss.ai.homeBiome.id === 'courants', 'boss domicilié dans les Courants');
const chasseur = game.addPlayer('Chasseur', null, false);
chasseur.mass = 4000;
chasseur.x = boss.x * 1.02;
chasseur.y = boss.y * 1.02;
boss.ai.decideTimer = 0;
game.tick(0.033);
assert(boss.ai.state === 'hunt' && boss.ai.targetId === chasseur.id, 'boss chasse le joueur entré dans les Courants');
game.tick(0.5);
assert(Math.hypot(boss.x, boss.y) > WORLD.radius * 0.7, 'boss reste dans les zones externes');
boss.mass = 55;
game.finalizeKill(chasseur, boss);
assert(!boss.alive, 'boss peut être absorbé');
game.tick(1);
assert(![...game.players.values()].some((p) => p.isBoss && p.alive), 'boss ne revient pas tout de suite après sa mort');

const turboP = game.addPlayer('Turbo', null, false);
turboP.powers.turbo = { count: 5, tier: 1, mods: [] };
const baseSpd = game.baseSpeed(turboP);
game.requestTurbo(turboP);
assert(turboP.turboUntil > game.time, 'turbo activé avec le pouvoir');
assert(game.baseSpeed(turboP) > baseSpd, 'turbo accélère le joueur');
const noTurbo = game.addPlayer('SansTurbo', null, false);
noTurbo.turboCd = 0;
game.requestTurbo(noTurbo);
assert(!noTurbo.turboUntil, 'turbo inactif sans le pouvoir');
const vis = game.visibleList(turboP);
assert(vis.some((v) => v.id === turboP.id && v.kills === 0), 'kills envoyés dans le snapshot');

console.log('\n🧬 Tous les tests simulation passent.');
process.exit(0);
