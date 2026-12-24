// World generation: biomes, scattered decoration and a pre-rendered terrain canvas.
// The terrain is painted once at half scale; each frame blits only the camera's slice.

import { WORLD, LAKE, VILLAGE, ROADS, HOUSES, LANDMARKS } from './config.js';
import { makeRng, range, pick, noise2, clamp, dist } from './random.js';

export function biomeAt(x, y) {
  const lakeD = ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2;
  if (lakeD < 0.82) return 'lake';
  if (lakeD < 1.12) return 'shore';
  if (x > 3850 && y < 1250) return 'snow';
  if (x > 3650 && y > 2450) return 'desert';
  if (x < 1750 && y < 1650) return 'pinewood';
  if (dist(x, y, VILLAGE.x, VILLAGE.y) < 560) return 'village';
  return 'meadow';
}

function nearRoad(x, y, pad) {
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      if (dist(x, y, ax + dx * t, ay + dy * t) < pad) return true;
    }
  }
  return false;
}

function clearOfBuildings(x, y, pad) {
  for (const [hx, hy, hw, hh] of HOUSES) {
    if (Math.abs(x - hx) < hw / 2 + pad && Math.abs(y - hy) < hh / 2 + pad) return false;
  }
  for (const lm of LANDMARKS) if (dist(x, y, lm.x, lm.y) < 235 + pad) return false;
  return true;
}

// Every tree, rock, flower and cactus the renderer draws, sorted by y for painter's order.
export function scatterDecor(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const decor = [];
  const add = (kind, x, y, s) => decor.push({ kind, x, y, s, tone: rng(), sway: rng() * Math.PI * 2 });

  for (let i = 0; i < 2600; i++) {
    const x = range(rng, 60, WORLD.w - 60);
    const y = range(rng, 60, WORLD.h - 60);
    const biome = biomeAt(x, y);
    if (biome === 'lake' || biome === 'shore') continue;
    if (!clearOfBuildings(x, y, 26)) continue;
    const onRoad = nearRoad(x, y, 54);
    const roll = rng();
    if (biome === 'pinewood') {
      if (roll < 0.72 && !onRoad) add('pine', x, y, range(rng, 0.85, 1.5));
      else if (roll < 0.82) add('rock', x, y, range(rng, 0.5, 1.1));
      else if (roll < 0.9) add('fern', x, y, range(rng, 0.7, 1.2));
    } else if (biome === 'snow') {
      if (roll < 0.34 && !onRoad) add('snowpine', x, y, range(rng, 0.8, 1.35));
      else if (roll < 0.5) add('rock', x, y, range(rng, 0.6, 1.4));
      else if (roll < 0.56) add('icecrystal', x, y, range(rng, 0.7, 1.2));
    } else if (biome === 'desert') {
      if (roll < 0.16 && !onRoad) add('cactus', x, y, range(rng, 0.8, 1.4));
      else if (roll < 0.3) add('rock', x, y, range(rng, 0.5, 1.2));
      else if (roll < 0.38) add('drybush', x, y, range(rng, 0.7, 1.2));
    } else if (biome === 'village') {
      if (roll < 0.1 && !onRoad) add('oak', x, y, range(rng, 0.9, 1.3));
      else if (roll < 0.42) add('flower', x, y, range(rng, 0.8, 1.3));
      else if (roll < 0.55) add('tuft', x, y, range(rng, 0.8, 1.3));
    } else {
      if (roll < 0.13 && !onRoad) add(pick(rng, ['oak', 'oak', 'pine']), x, y, range(rng, 0.85, 1.45));
      else if (roll < 0.2) add('rock', x, y, range(rng, 0.45, 1));
      else if (roll < 0.48) add('flower', x, y, range(rng, 0.8, 1.35));
      else if (roll < 0.72) add('tuft', x, y, range(rng, 0.8, 1.4));
    }
  }

  // Reeds and lilies hug the lake shore; a small island holds one shard.
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 0.9, 1.04);
    add('reed', LAKE.x + Math.cos(a) * LAKE.rx * r, LAKE.y + Math.sin(a) * LAKE.ry * r, range(rng, 0.8, 1.3));
  }
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.78;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * r;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * r;
    if (dist(x, y, 3120, 1080) > 150) add('lily', x, y, range(rng, 0.7, 1.25));
  }
  // Signposts where roads leave the village and at each landmark approach.
  for (const [x, y] of [[1660, 2060], [2380, 1990], [3440, 2400], [4020, 760], [900, 2920], [2620, 900]]) {
    add('signpost', x, y, 1);
  }
  decor.sort((a, b) => a.y - b.y);
  return decor;
}

const TERRAIN_SCALE = 0.5;

export function paintTerrain(seed) {
  const rng = makeRng(seed * 104729 + 7);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(WORLD.w * TERRAIN_SCALE);
  canvas.height = Math.ceil(WORLD.h * TERRAIN_SCALE);
  const g = canvas.getContext('2d');
  g.scale(TERRAIN_SCALE, TERRAIN_SCALE);

  // Meadow base with mottled patches so no two fields read the same.
  const base = g.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  base.addColorStop(0, '#5d9c52');
  base.addColorStop(0.45, '#6fae57');
  base.addColorStop(1, '#87b45e');
  g.fillStyle = base;
  g.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.w;
    const y = rng() * WORLD.h;
    const n = noise2(seed, x / 620, y / 620);
    g.fillStyle = n > 0.55 ? 'rgba(46,110,52,0.20)' : 'rgba(190,214,120,0.16)';
    g.beginPath();
    g.ellipse(x, y, range(rng, 90, 320), range(rng, 60, 200), rng() * 3, 0, Math.PI * 2);
    g.fill();
  }

  // Pinewood floor: deep moss in the north-west.
  blob(g, rng, 820, 760, 1150, 900, '#3f7a4a');
  blob(g, rng, 700, 650, 800, 620, 'rgba(35,84,48,0.55)');

  // Desert: warm sand with dune bands in the south-east.
  blob(g, rng, 4600, 3200, 1150, 850, '#e3c07e');
  blob(g, rng, 4750, 3350, 850, 600, '#ecca8d');
  g.strokeStyle = 'rgba(196,152,84,0.5)';
  g.lineWidth = 16;
  for (let i = 0; i < 26; i++) {
    const y = 2580 + i * 52 + rng() * 24;
    g.beginPath();
    g.moveTo(3850 + rng() * 200, y);
    g.bezierCurveTo(4300, y - 46, 4700, y + 46, 5200, y - 20);
    g.stroke();
  }

  // Snowfield and the Frostpeak massif in the north-east.
  blob(g, rng, 4620, 560, 980, 760, '#e8f1f6');
  blob(g, rng, 4750, 430, 700, 520, '#f4fafc');
  paintMountains(g, rng);

  // Village ground: worn earth, crop fields and a market green.
  blob(g, rng, VILLAGE.x, VILLAGE.y, 620, 500, 'rgba(196,168,105,0.5)');
  paintFields(g, rng);

  // River from the pinewood down to the lake, then on to the south fields.
  g.lineCap = 'round';
  g.strokeStyle = '#7fc4d8';
  g.lineWidth = 74;
  riverPath(g);
  g.strokeStyle = '#4f9fc4';
  g.lineWidth = 52;
  riverPath(g);

  // The lake: sandy rim, deep centre, a grassy island for the shard.
  g.fillStyle = '#e6d29a';
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx * 1.06, LAKE.ry * 1.1, 0, 0, Math.PI * 2);
  g.fill();
  const water = g.createRadialGradient(LAKE.x, LAKE.y, 80, LAKE.x, LAKE.y, LAKE.rx);
  water.addColorStop(0, '#2e7fb8');
  water.addColorStop(0.7, '#3f97c9');
  water.addColorStop(1, '#79c2dc');
  g.fillStyle = water;
  g.beginPath();
  g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6fae57';
  g.beginPath();
  g.ellipse(3120, 1080, 150, 96, 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#87c168';
  g.beginPath();
  g.ellipse(3120, 1072, 112, 68, 0.3, 0, Math.PI * 2);
  g.fill();

  // Roads on top of everything: pale dirt with a darker worn centre line.
  for (const road of ROADS) {
    strokeRoad(g, road, 46, '#cbb27f');
    strokeRoad(g, road, 34, '#dec493');
    strokeRoad(g, road, 5, 'rgba(150,118,70,0.55)');
  }
  // Village plaza.
  g.fillStyle = '#e2cb96';
  g.beginPath();
  g.ellipse(VILLAGE.x + 40, VILLAGE.y, 210, 150, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(150,118,70,0.6)';
  g.lineWidth = 6;
  g.stroke();

  // World edge: a soft dark rim so the map feels bounded by wilds, not a wall.
  const rim = g.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.42, WORLD.w / 2, WORLD.h / 2, WORLD.w * 0.62);
  rim.addColorStop(0, 'rgba(20,40,26,0)');
  rim.addColorStop(1, 'rgba(20,40,26,0.42)');
  g.fillStyle = rim;
  g.fillRect(0, 0, WORLD.w, WORLD.h);

  return { canvas, scale: TERRAIN_SCALE };
}

function blob(g, rng, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 0.82 + noise2(99, Math.cos(a) * 2 + cx / 500, Math.sin(a) * 2 + cy / 500) * 0.36;
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  void rng;
}

function riverPath(g) {
  g.beginPath();
  g.moveTo(1500, 240);
  g.bezierCurveTo(1900, 620, 2150, 980, 2380, 1420);
  g.bezierCurveTo(2520, 1700, 2720, 1620, 2920, 1480);
  g.stroke();
  g.beginPath();
  g.moveTo(3520, 1780);
  g.bezierCurveTo(3400, 2260, 3050, 2520, 2680, 2820);
  g.bezierCurveTo(2400, 3040, 2050, 3120, 1760, 3300);
  g.stroke();
}

function strokeRoad(g, road, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(road[0][0], road[0][1]);
  for (let i = 1; i < road.length - 1; i++) {
    const mx = (road[i][0] + road[i + 1][0]) / 2;
    const my = (road[i][1] + road[i + 1][1]) / 2;
    g.quadraticCurveTo(road[i][0], road[i][1], mx, my);
  }
  const last = road[road.length - 1];
  g.lineTo(last[0], last[1]);
  g.stroke();
}

function paintFields(g, rng) {
  const fields = [
    [1180, 2620, 420, 260, '#d9b45b'], [1680, 2680, 380, 240, '#9db85c'],
    [1240, 2960, 460, 240, '#c98f4e'], [1960, 2400, 340, 220, '#a8c46a'],
    [3300, 2820, 430, 250, '#e0bc62'], [2980, 2380, 300, 200, '#9db85c'],
  ];
  for (const [x, y, w, h, color] of fields) {
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 0.14);
    g.fillStyle = color;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(120,90,40,0.35)';
    g.lineWidth = 3;
    for (let fx = -w / 2 + 18; fx < w / 2; fx += 26) {
      g.beginPath();
      g.moveTo(fx, -h / 2 + 8);
      g.lineTo(fx, h / 2 - 8);
      g.stroke();
    }
    g.restore();
  }
}

function paintMountains(g, rng) {
  const peaks = [
    [4460, 470, 560, 430], [4920, 380, 480, 380], [4080, 560, 420, 330],
    [4780, 820, 460, 340], [4280, 900, 380, 280], [5050, 720, 420, 320],
  ];
  for (const [x, y, w, h] of peaks) {
    const grad = g.createLinearGradient(x, y - h, x, y + h * 0.4);
    grad.addColorStop(0, '#dfeaf2');
    grad.addColorStop(0.45, '#9db4c6');
    grad.addColorStop(1, '#6d8598');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - w / 2, y + h * 0.42);
    g.lineTo(x - w * 0.18, y - h * 0.32);
    g.lineTo(x, y - h * 0.62);
    g.lineTo(x + w * 0.22, y - h * 0.28);
    g.lineTo(x + w / 2, y + h * 0.42);
    g.closePath();
    g.fill();
    // Snow cap with a jagged lower edge.
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x - w * 0.17, y - h * 0.3);
    g.lineTo(x, y - h * 0.62);
    g.lineTo(x + w * 0.2, y - h * 0.26);
    g.lineTo(x + w * 0.08, y - h * 0.36);
    g.lineTo(x - w * 0.02, y - h * 0.24);
    g.lineTo(x - w * 0.1, y - h * 0.38);
    g.closePath();
    g.fill();
    void rng;
  }
}
