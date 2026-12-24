// Emberfall Wilds — game state and loop.
// Quest: gather 12 ember shards, visit 5 landmarks, light the Frostpeak Beacon.
// Cross the world on foot (sprint on stamina) or ride Bramble the horse.

import { WORLD, VILLAGE, BEACON, LANDMARKS, SHARDS, NPCS, WOLF_DENS, HOUSES, QUEST } from './config.js';
import { clamp, dist, makeRng } from './random.js';
import { biomeAt, scatterDecor, paintTerrain } from './world.js';
import { drawWorld, darknessAt } from './render.js';
import { drawHud, drawBigMap, drawTitle, drawPause, drawVictory } from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');
const input = new Input(canvas);
const sound = new SoundBank();

function createGame() {
  const rng = makeRng(seed * 31 + 5);
  const game = {
    view: { w: innerWidth, h: innerHeight },
    mouse: input.mouse,
    time: 0,
    elapsed: 0,
    dayT: 0.34,
    state: 'title',
    mapOpen: false,
    beaconLit: false,
    celebrateT: 0,
    banner: null,
    dialogue: null,
    prompt: null,
    moveTarget: null,
    startButton: null,
    terrain: paintTerrain(seed),
    decor: scatterDecor(seed),
    shards: SHARDS.map((s) => ({ ...s, taken: false })),
    shardsTaken: 0,
    landmarksVisited: new Set(['village']),
    npcs: NPCS.map((n) => ({ ...n })),
    player: {
      x: VILLAGE.x + 30, y: VILLAGE.y + 90, face: 1, aimX: 1, aimY: 0,
      moving: false, phase: 0, speed: 0, hp: 100, maxHp: 100,
      stamina: 100, hurtT: 0, swingT: 0, swingCd: 0,
    },
    horse: { x: 1840, y: 2470, face: -1, phase: 0, speed: 0, mounted: false, called: false },
    wolves: WOLF_DENS.map(([x, y], i) => ({
      x: x + rng() * 80 - 40, y: y + rng() * 80 - 40, denX: x, denY: y,
      face: i % 2 ? 1 : -1, phase: rng() * 6, speed: 0, hp: 3, maxHp: 3,
      aggro: false, fleeing: false, biteCd: 0, wanderT: rng() * 3, tx: x, ty: y, respawnT: 0,
    })),
    particles: [],
    cam: { x: VILLAGE.x + 170, y: VILLAGE.y - 10 },
    objective() {
      if (this.beaconLit) return 'Quest complete — the Wilds are lit again';
      if (this.shardsTaken < QUEST.shards) {
        let best = null;
        let bestD = Infinity;
        for (const s of this.shards) {
          if (s.taken) continue;
          const d = dist(this.player.x, this.player.y, s.x, s.y);
          if (d < bestD) { bestD = d; best = s; }
        }
        return `Gather ember shards ${this.shardsTaken}/${QUEST.shards} · nearest: ${best.place}`;
      }
      if (this.landmarksVisited.size < QUEST.landmarks) {
        const next = LANDMARKS.find((lm) => !this.landmarksVisited.has(lm.id));
        return `Visit the landmarks ${this.landmarksVisited.size}/${QUEST.landmarks} · next: ${next.name}`;
      }
      return 'Ride to Frostpeak and light the beacon (E)';
    },
    rank() {
      const score = this.player.hp - this.elapsed / 18;
      if (score > 55) return 'S · Ember Legend';
      if (score > 25) return 'A · Beacon Keeper';
      if (score > -10) return 'B · Wilds Rider';
      return 'C · Ember Walker';
    },
  };
  game.colliders = buildColliders(game);
  return game;
}

function buildColliders(game) {
  const colliders = [];
  for (const [x, y, w, h] of HOUSES) colliders.push({ x, y: y + 14, r: Math.max(w, h) * 0.42 });
  for (const lm of LANDMARKS) {
    if (lm.id !== 'village') colliders.push({ x: lm.x, y: lm.y + 30, r: lm.id === 'ruins' ? 60 : 52 });
  }
  colliders.push({ x: 1840, y: 2400, r: 86 }); // stable
  colliders.push({ x: 1520, y: 2180, r: 44 }); // well
  for (const d of game.decor) {
    if (d.kind === 'pine' || d.kind === 'snowpine' || d.kind === 'oak' || d.kind === 'cactus' || d.kind === 'rock') {
      colliders.push({ x: d.x, y: d.y, r: 17 * d.s });
    }
  }
  return colliders;
}

let game = createGame();
applyShotSetup();

function resize() {
  game.view.w = innerWidth;
  game.view.h = innerHeight;
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
addEventListener('resize', resize);
resize();

// Screenshot staging: ?shot=start|explore|map|beacon&seed=1 poses the world
// deterministically so each frame shows the quest at a glance.
function applyShotSetup() {
  if (!shot) return;
  const takeShards = (n) => {
    game.shards.forEach((s, i) => { s.taken = i < n; });
    game.shardsTaken = n;
  };
  if (shot === 'start') {
    game.state = 'title';
    game.dayT = 0.4;
    game.player.x = 1640;
    game.player.y = 2260;
    game.horse.x = 1890;
    game.horse.y = 2270;
    game.horse.face = -1;
    game.cam.x = 1620;
    game.cam.y = 2080;
  } else if (shot === 'explore') {
    game.state = 'playing';
    game.dayT = 0.66;
    // Seven gathered, but the east-road shard still glows ahead of the rider.
    for (const i of [0, 1, 2, 3, 4, 6, 8]) game.shards[i].taken = true;
    game.shardsTaken = 7;
    game.landmarksVisited = new Set(['village', 'lighthouse']);
    game.horse.mounted = true;
    game.horse.x = game.player.x = 2190;
    game.horse.y = game.player.y = 2132;
    game.horse.face = game.player.face = 1;
    game.horse.speed = 430;
    game.horse.phase = 1.2;
    game.player.phase = 1.2;
    game.cam.x = 2260;
    game.cam.y = 2060;
    game.freezeCam = true;
    input.mouse.x = 980;
    input.mouse.y = 360;
  } else if (shot === 'map') {
    game.state = 'playing';
    game.mapOpen = true;
    game.dayT = 0.42;
    takeShards(8);
    game.landmarksVisited = new Set(['village', 'lighthouse', 'ruins']);
    game.horse.mounted = true;
    game.horse.x = game.player.x = 3180;
    game.horse.y = game.player.y = 2140;
    game.cam.x = 3180;
    game.cam.y = 2140;
  } else if (shot === 'beacon') {
    game.state = 'playing';
    game.dayT = 0.765;
    takeShards(12);
    game.landmarksVisited = new Set(LANDMARKS.map((lm) => lm.id));
    game.beaconLit = true;
    game.player.x = 4306;
    game.player.y = 726;
    game.player.face = 1;
    game.horse.x = 4200;
    game.horse.y = 902;
    game.horse.face = 1;
    game.cam.x = 4380;
    game.cam.y = 650;
    game.freezeCam = true;
    input.mouse.x = 980;
    input.mouse.y = 330;
    burst(game.player.x + 60, game.player.y - 120, 40, '#ffb347');
  }
  // Pre-warm ambient particles so staged frames are alive, not empty.
  for (let i = 0; i < 70; i++) spawnAmbient(true);
}

function showBanner(text, sub = '') {
  game.banner = { text, sub, t: 3.2 };
  statusEl.textContent = sub ? `${text}. ${sub}` : text;
}

function burst(x, y, count, color, speed = 150) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.7 + Math.random() * 0.7, maxLife: 1.4,
      size: 3 + Math.random() * 5, color, shrink: true, grav: 160,
    });
  }
}

function spawnAmbient(anywhere = false) {
  const dark = darknessAt(game.dayT);
  const x = game.cam.x + (Math.random() - 0.5) * (anywhere ? 1500 : 1400);
  const y = game.cam.y + (Math.random() - 0.5) * (anywhere ? 1000 : 900);
  game.particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 26 + 10,
    vy: -8 - Math.random() * 22,
    life: 2.4 + Math.random() * 2.4, maxLife: 4.8,
    size: dark > 0.15 ? 3.4 : 2.4,
    color: dark > 0.15 ? '#ffd98a' : 'rgba(255,240,200,0.9)',
    shrink: false, grav: -6,
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  game.time += dt;
  if (game.banner) game.banner.t -= dt * 0.55;
  updateParticles(dt);
  if (Math.random() < dt * 9) spawnAmbient();
  if (Math.random() < dt * 2.2) chimneySmoke();

  if (input.justPressed('KeyN')) {
    sound.unlock();
    showBanner(sound.toggleMute() ? 'Sound off' : 'Sound on');
  }

  if (game.state === 'title') {
    game.cam.x = 1620 + Math.sin(game.time * 0.07) * 90;
    game.cam.y = 2080 + Math.cos(game.time * 0.05) * 40;
    const click = input.mouse.clicked;
    const b = game.startButton;
    if (input.justPressed('Enter', 'Space') ||
        (click && b && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h)) {
      startQuest();
    }
    return;
  }

  if (input.justPressed('KeyM')) {
    game.mapOpen = !game.mapOpen;
    sound.unlock();
  }
  if (game.mapOpen) {
    if (input.justPressed('Escape')) game.mapOpen = false;
    return;
  }
  if (input.justPressed('Escape', 'KeyP')) {
    game.state = game.state === 'paused' ? 'playing' : 'paused';
  }
  if (game.state === 'paused') return;
  if (game.state === 'won') {
    if (input.justPressed('KeyR')) {
      const keepShot = shot;
      game = createGame();
      resize();
      if (!keepShot) startQuest();
    }
    updateCamera(dt);
    return;
  }

  game.elapsed += dt;
  game.dayT = (game.dayT + dt / 420) % 1;
  sound.updateMusic(dt, true);

  if (game.state === 'celebrating') {
    game.celebrateT -= dt;
    if (Math.random() < dt * 14) {
      burst(BEACON.x + (Math.random() - 0.5) * 260, BEACON.y - 220 - Math.random() * 160, 16,
        ['#ffb347', '#ff8fa3', '#7fd4ff', '#8be0a4'][Math.floor(Math.random() * 4)], 210);
    }
    if (game.celebrateT <= 0) game.state = 'won';
  }

  updatePlayer(dt);
  updateHorse(dt);
  updateWolves(dt);
  updateQuest(dt);
  updateCamera(dt);
}

function startQuest() {
  sound.unlock();
  game.state = 'playing';
  game.elapsed = 0;
  showBanner('✦ The Emberfall Quest ✦', 'Gather 12 shards · visit 5 landmarks · light the beacon');
  statusEl.textContent = 'Quest started. Gather twelve ember shards, visit five landmarks, light the Frostpeak Beacon.';
}

function updatePlayer(dt) {
  const p = game.player;
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);

  // Aim follows the mouse; movement keys override click-to-move.
  const mouseWorldX = game.cam.x - game.view.w / 2 + input.mouse.x;
  const mouseWorldY = game.cam.y - game.view.h / 2 + input.mouse.y;
  const aimDx = mouseWorldX - p.x;
  const aimDy = mouseWorldY - p.y;
  if (Math.hypot(aimDx, aimDy) > 24) {
    const len = Math.hypot(aimDx, aimDy);
    p.aimX = aimDx / len;
    p.aimY = aimDy / len;
  }

  let move = input.moveVector();
  if (move.x !== 0 || move.y !== 0) {
    game.moveTarget = null;
    sound.unlock();
  } else if (input.mouse.down && game.state === 'playing' && !game.dialogue) {
    game.moveTarget = { x: mouseWorldX, y: mouseWorldY };
  }
  if (game.moveTarget && move.x === 0 && move.y === 0) {
    const dx = game.moveTarget.x - p.x;
    const dy = game.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 26) game.moveTarget = null;
    else move = { x: dx / d, y: dy / d };
  }
  if (game.dialogue) move = { x: 0, y: 0 };

  const biome = biomeAt(p.x, p.y);
  const terrainFactor = game.horse.mounted
    ? (biome === 'lake' ? 0.55 : 1)
    : biome === 'lake' ? 0.42 : biome === 'shore' ? 0.8 : biome === 'snow' ? 0.82 : biome === 'desert' ? 0.9 : 1;
  const sprinting = input.down('ShiftLeft', 'ShiftRight') && p.stamina > 1 && !game.horse.mounted;
  const baseSpeed = game.horse.mounted ? 540 : sprinting ? 372 : 238;
  p.moving = move.x !== 0 || move.y !== 0;
  p.speed = p.moving ? baseSpeed * terrainFactor : 0;

  if (p.moving) {
    p.x += move.x * p.speed * dt;
    p.y += move.y * p.speed * dt;
    if (Math.abs(move.x) > 0.12) p.face = move.x > 0 ? 1 : -1;
    p.phase += dt * (game.horse.mounted ? 11 : sprinting ? 13 : 9.5);
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 26);
    if (biome === 'lake' && Math.random() < dt * 16) splash(p.x, p.y);
    if (game.horse.mounted && Math.random() < dt * 20) dust(p.x, p.y + 6);
  }
  if (!sprinting) p.stamina = Math.min(100, p.stamina + dt * (p.moving ? 9 : 17));

  p.x = clamp(p.x, 70, WORLD.w - 70);
  p.y = clamp(p.y, 70, WORLD.h - 70);
  resolveCollisions(p, game.horse.mounted ? 30 : 20);

  if (game.horse.mounted) {
    game.horse.x = p.x;
    game.horse.y = p.y;
    game.horse.face = p.face;
    game.horse.speed = p.speed;
    game.horse.phase = p.phase;
  }

  // Lantern swing: SPACE, F, or right-click.
  const rightClick = input.mouse.clicked && input.mouse.clicked.button === 2;
  if ((input.justPressed('Space', 'KeyF') || rightClick) && p.swingCd <= 0 && !game.dialogue) {
    sound.unlock();
    p.swingT = 0.28;
    p.swingCd = 0.42;
    sound.swing();
    let hitAny = false;
    for (const wolf of game.wolves) {
      if (wolf.hp <= 0) continue;
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      if (d > 118) continue;
      const dot = ((wolf.x - p.x) / (d || 1)) * p.aimX + ((wolf.y - p.y) / (d || 1)) * p.aimY;
      if (dot < 0.05 && d > 52) continue;
      hitAny = true;
      wolf.hp -= 1;
      wolf.fleeing = true;
      wolf.aggro = false;
      const kb = 150;
      wolf.x += ((wolf.x - p.x) / (d || 1)) * kb * 0.4;
      wolf.y += ((wolf.y - p.y) / (d || 1)) * kb * 0.4;
      burst(wolf.x, wolf.y - 36, 12, '#ffd98a');
      if (wolf.hp <= 0) {
        wolf.respawnT = 75;
        burst(wolf.x, wolf.y - 30, 26, '#c9d4de');
        showBanner('The wolf flees into the wilds', 'The road is safe again');
        sound.wolfDown();
      }
    }
    if (!hitAny && Math.random() < 0.5) burst(p.x + p.aimX * 70, p.y - 30 + p.aimY * 40, 4, '#ffe9a8', 70);
  }

  handleInteract();
}

function resolveCollisions(body, radius) {
  for (const c of game.colliders) {
    const dx = body.x - c.x;
    const dy = body.y - c.y;
    const d = Math.hypot(dx, dy);
    const min = c.r + radius;
    if (d > 0.01 && d < min) {
      body.x = c.x + (dx / d) * min;
      body.y = c.y + (dy / d) * min;
    }
  }
}

function nearestNpc() {
  let best = null;
  let bestD = 120;
  for (const npc of game.npcs) {
    const d = dist(game.player.x, game.player.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}

function handleInteract() {
  const p = game.player;
  game.prompt = null;

  if (game.dialogue) {
    game.prompt = null;
    if (input.justPressed('KeyE', 'Space', 'Enter')) {
      sound.talk();
      game.dialogue.index++;
      if (game.dialogue.index >= game.dialogue.lines.length) {
        if (game.dialogue.npcId === 'mira' && p.hp < p.maxHp) {
          p.hp = p.maxHp;
          showBanner('Mira patches you up', 'Health restored');
        }
        game.dialogue = null;
      }
    }
    return;
  }

  const nearBeacon = dist(p.x, p.y, BEACON.x, BEACON.y + 60) < 215;
  const npc = nearestNpc();
  const nearHorse = !game.horse.mounted && dist(p.x, p.y, game.horse.x, game.horse.y) < 125;

  if (nearBeacon && !game.beaconLit) game.prompt = 'E — Light the Frostpeak Beacon';
  else if (npc) game.prompt = `E — Talk to ${npc.name}`;
  else if (nearHorse) game.prompt = 'E — Ride Bramble the horse';
  else if (dist(p.x, p.y, game.horse.x, game.horse.y) > 420) game.prompt = 'H — Whistle for Bramble';

  if (input.justPressed('KeyH') && !game.horse.mounted) {
    game.horse.called = true;
    sound.mount();
    showBanner('You whistle for Bramble', 'Hooves answer across the Wilds');
  }

  if (!input.justPressed('KeyE')) return;
  sound.unlock();
  if (nearBeacon && !game.beaconLit) {
    if (game.shardsTaken >= QUEST.shards && game.landmarksVisited.size >= QUEST.landmarks) {
      game.beaconLit = true;
      game.state = 'celebrating';
      game.celebrateT = 2.6;
      sound.fanfare();
      showBanner('✦ THE BEACON BURNS AGAIN ✦', 'Emberfall is lit from pinewood to dunes');
      burst(BEACON.x, BEACON.y - 170, 60, '#ffb347', 260);
    } else {
      sound.denied();
      showBanner('The brazier is cold',
        `It needs all ${QUEST.shards} shards (${game.shardsTaken}) and ${QUEST.landmarks} landmarks (${game.landmarksVisited.size})`);
    }
  } else if (npc) {
    game.dialogue = { name: npc.name, lines: npc.lines, index: 0, npcId: npc.id };
    sound.talk();
  } else if (game.horse.mounted) {
    game.horse.mounted = false;
    game.horse.x = p.x - p.face * 56;
    game.horse.y = p.y + 26;
    game.horse.speed = 0;
    p.x += p.face * 44;
    sound.mount();
  } else if (nearHorse) {
    game.horse.mounted = true;
    game.horse.called = false;
    p.x = game.horse.x;
    p.y = game.horse.y;
    p.face = game.horse.face;
    sound.mount();
    showBanner('You ride Bramble', 'SHIFT is for boots — a horse is always fast');
  }
}

function updateHorse(dt) {
  const horse = game.horse;
  if (horse.mounted) return;
  const target = horse.called ? game.player : null;
  if (target) {
    const d = dist(horse.x, horse.y, target.x, target.y);
    if (d < 105) {
      horse.called = false;
      horse.speed = 0;
    } else {
      const speed = 470;
      horse.x += ((target.x - horse.x) / d) * speed * dt;
      horse.y += ((target.y - horse.y) / d) * speed * dt;
      horse.face = target.x >= horse.x ? 1 : -1;
      horse.speed = speed;
      horse.phase += dt * 11;
      if (Math.random() < dt * 14) dust(horse.x, horse.y + 6);
    }
  } else {
    horse.speed = 0;
    // Idle grazing drift near wherever he was left.
    horse.x += Math.sin(game.time * 0.24) * 3 * dt;
  }
  resolveCollisions(horse, 30);
}

function updateWolves(dt) {
  const p = game.player;
  for (const wolf of game.wolves) {
    if (wolf.hp <= 0) {
      wolf.respawnT -= dt;
      if (wolf.respawnT <= 0) {
        wolf.hp = wolf.maxHp;
        wolf.x = wolf.denX;
        wolf.y = wolf.denY;
        wolf.fleeing = false;
      }
      continue;
    }
    wolf.biteCd = Math.max(0, wolf.biteCd - dt);
    const d = dist(wolf.x, wolf.y, p.x, p.y);
    if (!wolf.fleeing && d < 350 && game.state === 'playing') wolf.aggro = true;
    if (d > 640) { wolf.aggro = false; wolf.fleeing = false; }

    let tx = null;
    let ty = null;
    let speed = 0;
    if (wolf.fleeing) {
      tx = wolf.x + (wolf.x - p.x);
      ty = wolf.y + (wolf.y - p.y);
      speed = 300;
      if (d > 520) wolf.fleeing = false;
    } else if (wolf.aggro) {
      tx = p.x;
      ty = p.y + 6;
      speed = game.horse.mounted ? 238 : 212;
      if (d < 58 && wolf.biteCd <= 0 && game.state === 'playing') {
        wolf.biteCd = 0.95;
        p.hp -= 9;
        p.hurtT = 0.55;
        sound.hurt();
        burst(p.x, p.y - 40, 10, '#ff6b6b');
        if (p.hp <= 0) respawnPlayer();
      }
    } else {
      wolf.wanderT -= dt;
      if (wolf.wanderT <= 0) {
        wolf.wanderT = 2.5 + Math.random() * 3;
        wolf.tx = wolf.denX + (Math.random() - 0.5) * 420;
        wolf.ty = wolf.denY + (Math.random() - 0.5) * 420;
      }
      tx = wolf.tx;
      ty = wolf.ty;
      speed = dist(wolf.x, wolf.y, tx, ty) > 30 ? 62 : 0;
    }
    wolf.speed = speed;
    if (tx !== null && speed > 0) {
      const dd = dist(wolf.x, wolf.y, tx, ty) || 1;
      wolf.x += ((tx - wolf.x) / dd) * speed * dt;
      wolf.y += ((ty - wolf.y) / dd) * speed * dt;
      if (Math.abs(tx - wolf.x) > 8) wolf.face = tx > wolf.x ? 1 : -1;
      wolf.phase += dt * (speed > 150 ? 13 : 7);
    }
    wolf.x = clamp(wolf.x, 60, WORLD.w - 60);
    wolf.y = clamp(wolf.y, 60, WORLD.h - 60);
  }
}

function respawnPlayer() {
  const p = game.player;
  p.hp = p.maxHp;
  p.x = VILLAGE.x + 30;
  p.y = VILLAGE.y + 90;
  game.horse.mounted = false;
  game.horse.x = 1840;
  game.horse.y = 2470;
  game.cam.x = p.x;
  game.cam.y = p.y;
  showBanner('Mira drags you home', 'You wake in Emberfall Village, shards safe');
  sound.landmark();
}

function updateQuest(dt) {
  const p = game.player;
  const pickupR = game.horse.mounted ? 76 : 58;
  for (const shard of game.shards) {
    if (shard.taken) continue;
    if (dist(p.x, p.y, shard.x, shard.y) < pickupR) {
      shard.taken = true;
      game.shardsTaken++;
      sound.pickup();
      burst(shard.x, shard.y - 30, 30, '#ffb347', 190);
      if (game.shardsTaken >= QUEST.shards) {
        showBanner('◆ All 12 ember shards gathered!', 'Now visit every landmark, then light the beacon');
      } else {
        showBanner(`◆ Ember shard gathered · ${game.shardsTaken}/${QUEST.shards}`,
          `${QUEST.shards - game.shardsTaken} still glow across the Wilds — check the map (M)`);
      }
    }
  }
  for (const lm of LANDMARKS) {
    if (game.landmarksVisited.has(lm.id)) continue;
    if (dist(p.x, p.y, lm.x, lm.y) < 300) {
      game.landmarksVisited.add(lm.id);
      sound.landmark();
      burst(p.x, p.y - 60, 24, lm.color, 160);
      showBanner(`♜ ${lm.name} visited · ${game.landmarksVisited.size}/${QUEST.landmarks}`,
        game.landmarksVisited.size >= QUEST.landmarks
          ? 'Every landmark seen — Frostpeak awaits'
          : 'The compass and map mark the rest');
    }
  }
  void dt;
}

function updateCamera(dt) {
  if (game.freezeCam) return; // screenshot poses hold their framing
  const p = game.player;
  const lookX = p.x + p.aimX * 56;
  const lookY = p.y + p.aimY * 36 - 30;
  const k = 1 - Math.exp(-dt * 4.2);
  game.cam.x += (lookX - game.cam.x) * k;
  game.cam.y += (lookY - game.cam.y) * k;
  game.cam.x = clamp(game.cam.x, game.view.w / 2 - 240, WORLD.w - game.view.w / 2 + 240);
  game.cam.y = clamp(game.cam.y, game.view.h / 2 - 240, WORLD.h - game.view.h / 2 + 240);
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      game.particles.splice(i, 1);
      continue;
    }
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (game.particles.length > 700) game.particles.splice(0, game.particles.length - 700);
}

function dust(x, y) {
  game.particles.push({
    x: x + (Math.random() - 0.5) * 30, y,
    vx: (Math.random() - 0.5) * 40, vy: -14 - Math.random() * 22,
    life: 0.55, maxLife: 0.55, size: 5 + Math.random() * 6,
    color: 'rgba(214,192,150,0.75)', shrink: false, grav: -30,
  });
}

function splash(x, y) {
  game.particles.push({
    x: x + (Math.random() - 0.5) * 26, y: y + 2,
    vx: (Math.random() - 0.5) * 70, vy: -70 - Math.random() * 60,
    life: 0.45, maxLife: 0.45, size: 3.4,
    color: 'rgba(190,230,250,0.95)', shrink: true, grav: 420,
  });
}

function chimneySmoke() {
  const house = HOUSES[Math.floor(Math.random() * HOUSES.length)];
  game.particles.push({
    x: house[0] + house[2] * 0.24 + 10, y: house[1] - house[3] / 2 - 56,
    vx: 12 + Math.random() * 10, vy: -34 - Math.random() * 16,
    life: 2.6, maxLife: 2.6, size: 7 + Math.random() * 6,
    color: 'rgba(240,244,246,0.5)', shrink: false, grav: -14,
  });
}

function draw() {
  drawWorld(g, game);
  if (game.state === 'title') {
    drawTitle(g, game);
    return;
  }
  drawHud(g, game);
  if (game.mapOpen) drawBigMap(g, game);
  if (game.state === 'paused') drawPause(g, game);
  if (game.state === 'won') drawVictory(g, game);
}
