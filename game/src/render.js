// Rendering: terrain blit, painter-sorted entities, characters, horse, wolves,
// landmark buildings, particles and the day/night light. Pure Canvas 2D, no assets.

import { WORLD, LAKE, HOUSES, LANDMARKS } from './config.js';
import { clamp, dist } from './random.js';

export function darknessAt(dayT) {
  // dayT 0 = dawn, 0.5 = noon, 1 = next dawn. Night is darkest near 0.92.
  const sun = Math.sin(dayT * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
  return clamp(1 - sun * 1.35, 0, 0.62);
}

export function drawWorld(g, game) {
  const { cam, view } = game;
  const left = cam.x - view.w / 2;
  const top = cam.y - view.h / 2;

  // Beyond the map edge: deep wilds colour, then the pre-painted terrain slice.
  g.fillStyle = '#2c4a33';
  g.fillRect(0, 0, view.w, view.h);
  const t = game.terrain;
  g.drawImage(
    t.canvas,
    Math.max(0, left) * t.scale, Math.max(0, top) * t.scale,
    Math.min(view.w, WORLD.w - Math.max(0, left)) * t.scale,
    Math.min(view.h, WORLD.h - Math.max(0, top)) * t.scale,
    Math.max(0, -left), Math.max(0, -top),
    Math.min(view.w, WORLD.w - Math.max(0, left)),
    Math.min(view.h, WORLD.h - Math.max(0, top)),
  );

  g.save();
  g.translate(-left, -top);
  drawWaterSparkle(g, game);
  drawCloudShadows(g, game);
  drawShardGlows(g, game);
  drawGroundDecor(g, game, left, top);
  drawFencesAndLamps(g, game);
  drawEntities(g, game, left, top);
  drawParticles(g, game);
  g.restore();

  drawLighting(g, game);
  drawVignette(g, game);
}

function inView(x, y, left, top, view, pad = 160) {
  return x > left - pad && x < left + view.w + pad && y > top - pad && y < top + view.h + pad;
}

function drawWaterSparkle(g, game) {
  const t = game.time;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + Math.sin(t * 0.12 + i) * 0.05;
    const r = 0.25 + ((i * 37) % 60) / 100;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * r;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * r + Math.sin(t * 1.4 + i * 1.7) * 4;
    const len = 26 + (i % 5) * 9;
    g.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2 + i * 2.3));
    g.beginPath();
    g.moveTo(x - len / 2, y);
    g.quadraticCurveTo(x, y - 5, x + len / 2, y);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function drawCloudShadows(g, game) {
  g.fillStyle = 'rgba(24,44,34,0.13)';
  for (let i = 0; i < 7; i++) {
    const x = ((i * 977 + game.time * 14) % (WORLD.w + 900)) - 450;
    const y = 420 + ((i * 613) % 3000);
    g.beginPath();
    g.ellipse(x, y, 340, 130, 0.2, 0, Math.PI * 2);
    g.ellipse(x + 220, y + 40, 240, 100, 0.2, 0, Math.PI * 2);
    g.fill();
  }
}

function drawShardGlows(g, game) {
  for (const shard of game.shards) {
    if (shard.taken) continue;
    const bob = Math.sin(game.time * 2.4 + shard.x * 0.01) * 7;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 3.2 + shard.y * 0.01);
    const glow = g.createRadialGradient(shard.x, shard.y - 26 + bob, 4, shard.x, shard.y - 26 + bob, 86);
    glow.addColorStop(0, 'rgba(255,170,60,0.75)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(shard.x, shard.y - 26 + bob, 86, 0, Math.PI * 2);
    g.fill();
    // A faint pillar of light so a shard reads from across a field.
    g.fillStyle = `rgba(255,180,80,${0.1 + pulse * 0.08})`;
    g.fillRect(shard.x - 7, shard.y - 210 + bob, 14, 190);
    // The crystal itself: a faceted ember diamond.
    g.save();
    g.translate(shard.x, shard.y - 28 + bob);
    g.rotate(Math.sin(game.time * 1.6 + shard.x) * 0.16);
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(0, -30); g.lineTo(17, -4); g.lineTo(0, 34); g.lineTo(-17, -4);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(0, -30); g.lineTo(17, -4); g.lineTo(0, 6); g.lineTo(-17, -4);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff3d6';
    g.beginPath();
    g.moveTo(0, -22); g.lineTo(7, -6); g.lineTo(0, 2); g.lineTo(-7, -6);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = `rgba(255,190,90,${0.45 + pulse * 0.4})`;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(shard.x, shard.y + 8, 34 + pulse * 8, 12 + pulse * 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

const GROUND_KINDS = new Set(['flower', 'tuft', 'fern', 'lily', 'reed', 'drybush']);

function drawGroundDecor(g, game, left, top) {
  for (const d of game.decor) {
    if (!GROUND_KINDS.has(d.kind)) continue;
    if (!inView(d.x, d.y, left, top, game.view, 60)) continue;
    drawDecor(g, game, d);
  }
}

function drawEntities(g, game, left, top) {
  const drawables = [];
  for (const d of game.decor) {
    if (GROUND_KINDS.has(d.kind)) continue;
    if (inView(d.x, d.y, left, top, game.view, 200)) drawables.push({ y: d.y, fn: () => drawDecor(g, game, d) });
  }
  for (const house of HOUSES) {
    if (inView(house[0], house[1], left, top, game.view, 260)) {
      drawables.push({ y: house[1] + house[3] / 2, fn: () => drawHouse(g, game, house) });
    }
  }
  drawables.push({ y: 2440, fn: () => drawStable(g, game) });
  drawables.push({ y: 2260, fn: () => drawWellAndStalls(g, game) });
  for (const lm of LANDMARKS) {
    if (lm.id === 'village') continue;
    if (inView(lm.x, lm.y, left, top, game.view, 420)) {
      drawables.push({ y: lm.y + 60, fn: () => drawLandmark(g, game, lm) });
    }
  }
  for (const npc of game.npcs) {
    drawables.push({
      y: npc.y,
      fn: () => {
        drawPerson(g, npc.x, npc.y, npc.coat, npc.hat, game.time * 1.4 + npc.x, false, 1, game);
        drawNameTag(g, npc.name, npc.x, npc.y - 74);
      },
    });
  }
  for (const wolf of game.wolves) {
    if (wolf.hp > 0) drawables.push({ y: wolf.y, fn: () => drawWolf(g, game, wolf) });
  }
  if (!game.horse.mounted) {
    drawables.push({ y: game.horse.y, fn: () => drawHorse(g, game, game.horse, false) });
  }
  drawables.push({ y: game.player.y + (game.horse.mounted ? 6 : 0), fn: () => drawPlayer(g, game) });

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.fn();
}

function shadow(g, x, y, rx, ry, alpha = 0.22) {
  g.fillStyle = `rgba(18,32,22,${alpha})`;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function drawDecor(g, game, d) {
  const s = d.s;
  const sway = Math.sin(game.time * 1.3 + d.sway) * 2.2;
  switch (d.kind) {
    case 'pine': case 'snowpine': {
      shadow(g, d.x + 10 * s, d.y + 6, 42 * s, 13 * s);
      g.fillStyle = '#6b4a2f';
      g.fillRect(d.x - 5 * s, d.y - 26 * s, 10 * s, 30 * s);
      const tiers = d.kind === 'snowpine'
        ? ['#3d6b57', '#477a63', '#548a70'] : ['#2e6b3e', '#357a47', '#3f8a52'];
      for (let i = 0; i < 3; i++) {
        const w = (86 - i * 20) * s;
        const baseY = d.y - (18 + i * 34) * s;
        g.fillStyle = tiers[i];
        g.beginPath();
        g.moveTo(d.x - w / 2 + sway * i * 0.4, baseY);
        g.lineTo(d.x + sway * (i + 1) * 0.5, baseY - 62 * s);
        g.lineTo(d.x + w / 2 + sway * i * 0.4, baseY);
        g.closePath();
        g.fill();
        if (d.kind === 'snowpine') {
          g.fillStyle = 'rgba(255,255,255,0.85)';
          g.beginPath();
          g.moveTo(d.x - w * 0.2, baseY - 34 * s);
          g.lineTo(d.x, baseY - 62 * s);
          g.lineTo(d.x + w * 0.2, baseY - 34 * s);
          g.lineTo(d.x, baseY - 26 * s);
          g.closePath();
          g.fill();
        }
      }
      break;
    }
    case 'oak': {
      shadow(g, d.x + 12 * s, d.y + 6, 52 * s, 15 * s);
      g.strokeStyle = '#6b4a2f';
      g.lineWidth = 11 * s;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(d.x, d.y);
      g.quadraticCurveTo(d.x + 4 * s, d.y - 34 * s, d.x + sway, d.y - 58 * s);
      g.stroke();
      const greens = ['#3f7d3a', '#4c8f42', '#5da34e', '#6fb45a'];
      const blobs = [[0, -88, 46], [-36, -66, 34], [36, -68, 36], [-14, -108, 32], [20, -104, 30]];
      blobs.forEach(([bx, by, r], i) => {
        g.fillStyle = greens[(i + Math.floor(d.tone * 3)) % greens.length];
        g.beginPath();
        g.arc(d.x + bx * s + sway, d.y + by * s, r * s, 0, Math.PI * 2);
        g.fill();
      });
      g.fillStyle = 'rgba(255,240,170,0.18)';
      g.beginPath();
      g.arc(d.x - 16 * s + sway, d.y - 104 * s, 12 * s, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'cactus': {
      shadow(g, d.x + 8, d.y + 4, 30 * s, 9 * s);
      g.fillStyle = '#4a8a5c';
      roundRect(g, d.x - 11 * s, d.y - 78 * s, 22 * s, 80 * s, 11 * s);
      g.fill();
      roundRect(g, d.x - 34 * s, d.y - 56 * s, 14 * s, 34 * s, 7 * s);
      g.fill();
      roundRect(g, d.x + 20 * s, d.y - 66 * s, 14 * s, 40 * s, 7 * s);
      g.fill();
      g.fillStyle = '#ff8fa3';
      g.beginPath();
      g.arc(d.x, d.y - 82 * s, 7 * s, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'rock': {
      shadow(g, d.x + 6, d.y + 4, 34 * s, 10 * s);
      g.fillStyle = d.tone > 0.5 ? '#8b95a1' : '#7a8593';
      g.beginPath();
      g.moveTo(d.x - 32 * s, d.y);
      g.lineTo(d.x - 18 * s, d.y - 30 * s);
      g.lineTo(d.x + 6 * s, d.y - 40 * s);
      g.lineTo(d.x + 30 * s, d.y - 16 * s);
      g.lineTo(d.x + 34 * s, d.y);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath();
      g.moveTo(d.x - 18 * s, d.y - 30 * s);
      g.lineTo(d.x + 6 * s, d.y - 40 * s);
      g.lineTo(d.x + 12 * s, d.y - 18 * s);
      g.lineTo(d.x - 8 * s, d.y - 14 * s);
      g.closePath();
      g.fill();
      break;
    }
    case 'icecrystal': {
      g.fillStyle = 'rgba(170,225,255,0.9)';
      for (const [ox, h] of [[-14, 44], [0, 66], [15, 38]]) {
        g.beginPath();
        g.moveTo(d.x + (ox - 9) * s, d.y);
        g.lineTo(d.x + ox * s, d.y - h * s);
        g.lineTo(d.x + (ox + 9) * s, d.y);
        g.closePath();
        g.fill();
      }
      break;
    }
    case 'flower': {
      const colors = ['#ff8fa3', '#ffd166', '#ffffff', '#c3a6ff', '#ff6b6b'];
      g.strokeStyle = '#3f7d3a';
      g.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const ox = (i - 2) * 9 * s;
        const oy = ((i * 7) % 9 - 4) * s;
        g.beginPath();
        g.moveTo(d.x + ox, d.y + oy);
        g.lineTo(d.x + ox + sway * 0.6, d.y + oy - 13 * s);
        g.stroke();
        g.fillStyle = colors[(i + Math.floor(d.tone * 5)) % colors.length];
        g.beginPath();
        g.arc(d.x + ox + sway * 0.6, d.y + oy - 15 * s, 4.6 * s, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'tuft': case 'fern': case 'drybush': {
      g.strokeStyle = d.kind === 'drybush' ? '#b39b5e' : d.kind === 'fern' ? '#2e6b3e' : '#4c8f42';
      g.lineWidth = 3;
      g.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        g.beginPath();
        g.moveTo(d.x, d.y);
        g.quadraticCurveTo(d.x + i * 6 * s, d.y - 16 * s, d.x + i * 10 * s + sway, d.y - (24 - Math.abs(i) * 3) * s);
        g.stroke();
      }
      break;
    }
    case 'reed': {
      g.strokeStyle = '#5d8a4a';
      g.lineWidth = 3.4;
      g.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(d.x + i * 7 * s, d.y);
        g.quadraticCurveTo(d.x + i * 9 * s + sway, d.y - 30 * s, d.x + i * 11 * s + sway * 1.6, d.y - 52 * s);
        g.stroke();
      }
      g.fillStyle = '#8a6238';
      roundRect(g, d.x - 4 * s + sway * 1.6, d.y - 66 * s, 8 * s, 20 * s, 4 * s);
      g.fill();
      break;
    }
    case 'lily': {
      g.fillStyle = '#3f8a5c';
      g.beginPath();
      g.ellipse(d.x, d.y, 20 * s, 12 * s, d.tone * 3, 0.4, Math.PI * 2 - 0.4);
      g.fill();
      if (d.tone > 0.6) {
        g.fillStyle = '#ffb7c9';
        g.beginPath();
        g.arc(d.x + 6 * s, d.y - 4 * s, 6 * s, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'signpost': {
      shadow(g, d.x + 6, d.y + 3, 20, 6);
      g.fillStyle = '#7a5a36';
      g.fillRect(d.x - 4, d.y - 62, 8, 64);
      g.fillStyle = '#a87e4c';
      g.save();
      g.translate(d.x, d.y - 54);
      g.rotate(-0.06);
      g.fillRect(-6, -9, 58, 17);
      g.beginPath();
      g.moveTo(52, -9); g.lineTo(68, 0); g.lineTo(52, 8);
      g.closePath();
      g.fill();
      g.restore();
      g.save();
      g.translate(d.x, d.y - 32);
      g.rotate(0.05);
      g.fillRect(-52, -8, 52, 15);
      g.beginPath();
      g.moveTo(-52, -8); g.lineTo(-66, 0); g.lineTo(-52, 7);
      g.closePath();
      g.fill();
      g.restore();
      break;
    }
    default:
      break;
  }
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawHouse(g, game, [x, y, w, h, roof, wall]) {
  shadow(g, x + 16, y + h / 2 + 8, w * 0.58, 20, 0.26);
  // Walls with timber framing.
  g.fillStyle = wall;
  g.fillRect(x - w / 2, y - h / 2 + 26, w, h - 26);
  g.strokeStyle = 'rgba(122,90,54,0.75)';
  g.lineWidth = 5;
  g.strokeRect(x - w / 2, y - h / 2 + 26, w, h - 26);
  g.beginPath();
  g.moveTo(x - w / 2, y + 6);
  g.lineTo(x + w / 2, y + 6);
  g.moveTo(x - w / 4, y - h / 2 + 26);
  g.lineTo(x - w / 4, y + h / 2);
  g.moveTo(x + w / 4, y - h / 2 + 26);
  g.lineTo(x + w / 4, y + h / 2);
  g.stroke();
  // Roof: two slabs meeting at a ridge, with an overhang.
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(x - w / 2 - 18, y - h / 2 + 34);
  g.lineTo(x, y - h / 2 - 44);
  g.lineTo(x + w / 2 + 18, y - h / 2 + 34);
  g.lineTo(x + w / 2 + 6, y - h / 2 + 46);
  g.lineTo(x, y - h / 2 - 30);
  g.lineTo(x - w / 2 - 6, y - h / 2 + 46);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.22)';
  g.lineWidth = 3;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    g.beginPath();
    g.moveTo(x - (w / 2 + 14) * (1 - t), y - h / 2 + 38 - 66 * t);
    g.lineTo(x + (w / 2 + 14) * (1 - t), y - h / 2 + 38 - 66 * t);
    g.stroke();
  }
  // Chimney.
  g.fillStyle = '#9a8a7a';
  g.fillRect(x + w * 0.24, y - h / 2 - 52, 20, 42);
  // Door and warm windows.
  g.fillStyle = '#6b4a2f';
  roundRect(g, x - 15, y + h / 2 - 52, 30, 52, 12);
  g.fill();
  g.fillStyle = '#ffd166';
  g.beginPath();
  g.arc(x + 8, y + h / 2 - 26, 3.4, 0, Math.PI * 2);
  g.fill();
  const dark = darknessAt(game.dayT);
  for (const wx of [x - w / 2 + 24, x + w / 2 - 48]) {
    g.fillStyle = dark > 0.12 ? '#ffca6a' : '#bfe3f2';
    g.fillRect(wx, y - 6, 24, 28);
    g.strokeStyle = '#7a5a36';
    g.lineWidth = 3.4;
    g.strokeRect(wx, y - 6, 24, 28);
    g.beginPath();
    g.moveTo(wx + 12, y - 6);
    g.lineTo(wx + 12, y + 22);
    g.stroke();
  }
  // Flower box under the eaves.
  g.fillStyle = '#ff8fa3';
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(x - w / 2 + 22 + i * (w - 44) / 5, y - h / 2 + 52, 5, 0, Math.PI * 2);
    g.fill();
  }
}

function drawStable(g, game) {
  const x = 1840;
  const y = 2380;
  shadow(g, x + 14, y + 62, 120, 20, 0.26);
  g.fillStyle = '#a87e4c';
  g.fillRect(x - 105, y - 40, 210, 96);
  g.strokeStyle = '#7a5a36';
  g.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(x - 105 + i * 42, y - 40);
    g.lineTo(x - 105 + i * 42, y + 56);
    g.stroke();
  }
  g.fillStyle = '#8a4b2f';
  g.beginPath();
  g.moveTo(x - 128, y - 34);
  g.lineTo(x, y - 104);
  g.lineTo(x + 128, y - 34);
  g.lineTo(x + 112, y - 20);
  g.lineTo(x, y - 84);
  g.lineTo(x - 112, y - 20);
  g.closePath();
  g.fill();
  g.fillStyle = '#4a3220';
  g.fillRect(x - 52, y - 18, 104, 74);
  g.fillStyle = '#e8d28a';
  g.beginPath();
  g.ellipse(x + 72, y + 42, 30, 16, 0, 0, Math.PI * 2);
  g.fill();
  drawNameTag(g, 'Stable', x, y - 118);
  void game;
}

function drawWellAndStalls(g, game) {
  const x = 1520;
  const y = 2180;
  shadow(g, x + 8, y + 26, 52, 13, 0.26);
  g.fillStyle = '#8b95a1';
  g.beginPath();
  g.ellipse(x, y + 8, 46, 26, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3f7fa8';
  g.beginPath();
  g.ellipse(x, y + 4, 34, 17, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#7a5a36';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(x - 42, y + 8);
  g.lineTo(x - 42, y - 64);
  g.moveTo(x + 42, y + 8);
  g.lineTo(x + 42, y - 64);
  g.stroke();
  g.fillStyle = '#b84a39';
  g.beginPath();
  g.moveTo(x - 58, y - 58);
  g.lineTo(x, y - 96);
  g.lineTo(x + 58, y - 58);
  g.closePath();
  g.fill();
  // Two market stalls with striped awnings.
  for (const [sx, sy, c1] of [[1340, 2160, '#c94f6d'], [1690, 2110, '#4a6fa5']]) {
    shadow(g, sx + 8, sy + 44, 74, 14, 0.24);
    g.fillStyle = '#a87e4c';
    g.fillRect(sx - 62, sy, 124, 42);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fff6e0' : c1;
      g.fillRect(sx - 70 + i * 24, sy - 44, 24, 46);
    }
    g.fillStyle = '#ff9a2e';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(sx - 42 + i * 21, sy + 14, 8, 0, Math.PI * 2);
      g.fill();
    }
  }
  void game;
}

function drawFencesAndLamps(g, game) {
  const dark = darknessAt(game.dayT);
  // Paddock fence by the stable and a garden fence in the village.
  fenceRun(g, 1720, 2500, 1980, 2500);
  fenceRun(g, 1980, 2500, 1980, 2320);
  fenceRun(g, 1120, 2340, 1340, 2340);
  fenceRun(g, 3300, 2700, 3560, 2700);
  const lamps = [[1400, 2060], [1660, 2220], [1300, 2300], [1840, 2080], [1520, 2320], [3480, 2460], [760, 3080], [2520, 980]];
  for (const [x, y] of lamps) {
    g.strokeStyle = '#3d3d46';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x, y - 58);
    g.stroke();
    const lit = dark > 0.08;
    if (lit) {
      const glow = g.createRadialGradient(x, y - 64, 4, x, y - 64, 92);
      glow.addColorStop(0, 'rgba(255,200,100,0.55)');
      glow.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y - 64, 92, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = lit ? '#ffd98a' : '#cfd8dc';
    roundRect(g, x - 9, y - 76, 18, 24, 5);
    g.fill();
    g.strokeStyle = '#3d3d46';
    g.lineWidth = 3;
    g.stroke();
  }
}

function fenceRun(g, ax, ay, bx, by) {
  const len = dist(ax, ay, bx, by);
  const posts = Math.max(2, Math.round(len / 52));
  g.strokeStyle = '#8a6238';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (const lift of [16, 34]) {
    g.beginPath();
    g.moveTo(ax, ay - lift);
    g.lineTo(bx, by - lift);
    g.stroke();
  }
  g.fillStyle = '#7a5a36';
  for (let i = 0; i <= posts; i++) {
    const x = ax + (bx - ax) * (i / posts);
    const y = ay + (by - ay) * (i / posts);
    g.fillRect(x - 4, y - 46, 8, 48);
  }
}

function drawLandmark(g, game, lm) {
  const { x, y } = lm;
  if (lm.id === 'lighthouse') {
    shadow(g, x + 20, y + 66, 86, 18, 0.28);
    for (let i = 0; i < 5; i++) {
      const wBottom = 92 - i * 11;
      const wTop = 92 - (i + 1) * 11;
      const yBottom = y + 62 - i * 52;
      g.fillStyle = i % 2 ? '#f6efe2' : '#c94f4f';
      g.beginPath();
      g.moveTo(x - wBottom / 2, yBottom);
      g.lineTo(x - wTop / 2, yBottom - 52);
      g.lineTo(x + wTop / 2, yBottom - 52);
      g.lineTo(x + wBottom / 2, yBottom);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#3d3d46';
    g.fillRect(x - 38, y - 214, 76, 16);
    const dark = darknessAt(game.dayT);
    const lampOn = dark > 0.05 || game.beaconLit;
    if (lampOn) {
      const angle = game.time * 0.5;
      const grad = g.createLinearGradient(x, y - 238, x + Math.cos(angle) * 520, y - 238 + Math.sin(angle) * 160);
      grad.addColorStop(0, 'rgba(255,230,160,0.5)');
      grad.addColorStop(1, 'rgba(255,230,160,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(x, y - 238);
      g.lineTo(x + Math.cos(angle - 0.13) * 540, y - 238 + Math.sin(angle - 0.13) * 540);
      g.lineTo(x + Math.cos(angle + 0.13) * 540, y - 238 + Math.sin(angle + 0.13) * 540);
      g.closePath();
      g.fill();
    }
    g.fillStyle = lampOn ? '#ffe9a8' : '#bfe3f2';
    g.fillRect(x - 24, y - 258, 48, 44);
    g.strokeStyle = '#3d3d46';
    g.lineWidth = 4;
    g.strokeRect(x - 24, y - 258, 48, 44);
    g.fillStyle = '#3d3d46';
    g.beginPath();
    g.moveTo(x - 34, y - 258);
    g.lineTo(x, y - 296);
    g.lineTo(x + 34, y - 258);
    g.closePath();
    g.fill();
    g.fillStyle = '#6b4a2f';
    roundRect(g, x - 14, y + 10, 28, 52, 12);
    g.fill();
  } else if (lm.id === 'ruins') {
    shadow(g, x + 16, y + 54, 190, 24, 0.24);
    g.fillStyle = '#cfc4ae';
    g.beginPath();
    g.ellipse(x, y + 34, 210, 62, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(120,105,80,0.6)';
    g.lineWidth = 4;
    g.stroke();
    const pillars = [[-150, 190], [-92, 250], [92, 228], [150, 150], [-30, 120], [40, 96]];
    for (const [ox, h] of pillars) {
      const px = x + ox;
      g.fillStyle = '#ddd2ba';
      g.fillRect(px - 17, y + 30 - h, 34, h);
      g.fillStyle = '#c9bb9c';
      g.fillRect(px - 22, y + 22 - h, 44, 14);
      g.fillRect(px - 22, y + 16, 44, 14);
      g.strokeStyle = 'rgba(120,105,80,0.55)';
      g.lineWidth = 3;
      for (let fy = y + 30 - h + 26; fy < y + 16; fy += 30) {
        g.beginPath();
        g.moveTo(px - 17, fy);
        g.lineTo(px + 17, fy);
        g.stroke();
      }
      g.fillStyle = 'rgba(90,140,80,0.65)';
      g.beginPath();
      g.ellipse(px - 10, y + 24, 20, 8, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Broken architrave across the two tall pillars.
    g.save();
    g.translate(x, y - 222);
    g.rotate(0.045);
    g.fillStyle = '#ddd2ba';
    g.fillRect(-150, -16, 300, 30);
    g.restore();
    // Altar with a dormant ember.
    g.fillStyle = '#b8a888';
    g.fillRect(x - 44, y - 18, 88, 48);
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.6);
    const glow = g.createRadialGradient(x, y - 34, 3, x, y - 34, 62);
    glow.addColorStop(0, `rgba(255,170,80,${0.5 + pulse * 0.3})`);
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y - 34, 62, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(x, y - 58);
    g.lineTo(x + 12, y - 32);
    g.lineTo(x, y - 14);
    g.lineTo(x - 12, y - 32);
    g.closePath();
    g.fill();
  } else if (lm.id === 'windmill') {
    shadow(g, x + 18, y + 74, 96, 18, 0.28);
    g.fillStyle = '#f2dfc2';
    g.beginPath();
    g.moveTo(x - 66, y + 70);
    g.lineTo(x - 40, y - 150);
    g.lineTo(x + 40, y - 150);
    g.lineTo(x + 66, y + 70);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(122,90,54,0.6)';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#8a4b2f';
    g.beginPath();
    g.moveTo(x - 52, y - 146);
    g.lineTo(x, y - 206);
    g.lineTo(x + 52, y - 146);
    g.closePath();
    g.fill();
    g.fillStyle = '#6b4a2f';
    roundRect(g, x - 16, y + 14, 32, 56, 13);
    g.fill();
    g.fillStyle = darknessAt(game.dayT) > 0.12 ? '#ffca6a' : '#bfe3f2';
    g.fillRect(x - 13, y - 96, 26, 30);
    g.strokeStyle = '#7a5a36';
    g.strokeRect(x - 13, y - 96, 26, 30);
    // Four lattice sails turning slowly in the hill wind.
    const hubY = y - 168;
    g.save();
    g.translate(x, hubY);
    g.rotate(game.time * 0.42);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * Math.PI) / 2);
      g.strokeStyle = '#7a5a36';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -152);
      g.stroke();
      g.fillStyle = 'rgba(255,248,228,0.92)';
      g.beginPath();
      g.moveTo(4, -34);
      g.lineTo(46, -44);
      g.lineTo(46, -146);
      g.lineTo(4, -140);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(122,90,54,0.7)';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#5d4028';
    g.beginPath();
    g.arc(0, 0, 14, 0, Math.PI * 2);
    g.fill();
    g.restore();
  } else if (lm.id === 'beacon') {
    shadow(g, x + 18, y + 78, 110, 20, 0.3);
    // Stone tower on the summit.
    g.fillStyle = '#8b95a1';
    g.beginPath();
    g.moveTo(x - 62, y + 74);
    g.lineTo(x - 44, y - 120);
    g.lineTo(x + 44, y - 120);
    g.lineTo(x + 62, y + 74);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(60,72,86,0.65)';
    g.lineWidth = 4;
    for (let row = 0; row < 6; row++) {
      const ry = y + 44 - row * 30;
      const half = 58 - row * 3;
      g.beginPath();
      g.moveTo(x - half, ry);
      g.lineTo(x + half, ry);
      g.stroke();
    }
    g.fillStyle = '#6d7a89';
    g.fillRect(x - 58, y - 140, 116, 22);
    g.fillStyle = '#4a3220';
    roundRect(g, x - 15, y + 18, 30, 56, 12);
    g.fill();
    // The brazier: cold embers, or a roaring flame with a sky beam once lit.
    g.fillStyle = '#3d3d46';
    g.beginPath();
    g.moveTo(x - 42, y - 140);
    g.lineTo(x + 42, y - 140);
    g.lineTo(x + 26, y - 112);
    g.lineTo(x - 26, y - 112);
    g.closePath();
    g.fill();
    if (game.beaconLit) {
      const flicker = Math.sin(game.time * 11) * 6 + Math.sin(game.time * 23) * 3;
      const beam = g.createLinearGradient(x, y - 160, x, y - 900);
      beam.addColorStop(0, 'rgba(255,190,90,0.55)');
      beam.addColorStop(1, 'rgba(255,160,60,0)');
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x - 26, y - 150);
      g.lineTo(x - 90, y - 900);
      g.lineTo(x + 90, y - 900);
      g.lineTo(x + 26, y - 150);
      g.closePath();
      g.fill();
      const glow = g.createRadialGradient(x, y - 170, 8, x, y - 170, 300);
      glow.addColorStop(0, 'rgba(255,190,90,0.65)');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y - 170, 300, 0, Math.PI * 2);
      g.fill();
      for (const [w, h, color] of [[64, 120, '#ff7a26'], [44, 92, '#ffa63e'], [24, 60, '#ffd98a']]) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(x - w / 2, y - 138);
        g.quadraticCurveTo(x - w / 2, y - 138 - h * 0.6, x + flicker, y - 138 - h);
        g.quadraticCurveTo(x + w / 2, y - 138 - h * 0.6, x + w / 2, y - 138);
        g.closePath();
        g.fill();
      }
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 2);
      g.fillStyle = `rgba(255,140,60,${0.35 + pulse * 0.35})`;
      g.beginPath();
      g.ellipse(x, y - 142, 30, 9, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Prayer flags strung from the tower.
    const flagColors = ['#c94f6d', '#ffd166', '#4a6fa5', '#5da34e', '#c3a6ff'];
    for (const side of [-1, 1]) {
      g.strokeStyle = 'rgba(60,50,40,0.7)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(x + side * 40, y - 128);
      g.quadraticCurveTo(x + side * 130, y - 78, x + side * 210, y - 96);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const t = (i + 0.5) / 6;
        const fx = x + side * (40 + 170 * t);
        const fy = y - 128 + 52 * Math.sin(t * Math.PI) - 10 * t;
        g.fillStyle = flagColors[i % flagColors.length];
        g.beginPath();
        g.moveTo(fx - 9, fy);
        g.lineTo(fx + 9, fy);
        g.lineTo(fx, fy + 20);
        g.closePath();
        g.fill();
      }
    }
  }
  // Name plate so a landmark is unmistakable in a screenshot.
  drawNameTag(g, lm.name, x, y + 104, lm.color);
}

export function drawNameTag(g, text, x, y, accent = '#ffd166') {
  g.font = '700 19px Georgia, serif';
  const w = g.measureText(text).width + 26;
  g.fillStyle = 'rgba(20,30,24,0.78)';
  roundRect(g, x - w / 2, y - 16, w, 32, 16);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#fff6e0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 1);
}

// ---- Creatures -----------------------------------------------------------

export function drawPerson(g, x, y, coat, hat, phase, moving, face, game) {
  const bob = moving ? Math.abs(Math.sin(phase)) * 4 : Math.sin(phase * 0.6) * 1.4;
  const swing = moving ? Math.sin(phase) * 13 : 0;
  shadow(g, x + 4, y + 4, 22, 8, 0.3);
  g.save();
  g.translate(x, y - bob);
  g.scale(face, 1);
  // Legs and boots.
  g.strokeStyle = '#4a3b2c';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-5, -22);
  g.lineTo(-5 + swing, -2);
  g.moveTo(6, -22);
  g.lineTo(6 - swing, -2);
  g.stroke();
  // Coat with a belt and a swinging hem.
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-16, -20);
  g.quadraticCurveTo(-19, -52, -11, -62);
  g.lineTo(12, -62);
  g.quadraticCurveTo(19, -50, 16, -20);
  g.quadraticCurveTo(0, -13, -16, -20);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(-15, -36, 31, 7);
  g.fillStyle = '#ffd166';
  g.fillRect(1, -36, 7, 7);
  // Arms.
  g.strokeStyle = coat;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-12, -56);
  g.lineTo(-19 - swing * 0.7, -32);
  g.moveTo(13, -56);
  g.lineTo(20 + swing * 0.7, -32);
  g.stroke();
  g.fillStyle = '#f0c297';
  g.beginPath();
  g.arc(-19 - swing * 0.7, -30, 5, 0, Math.PI * 2);
  g.arc(20 + swing * 0.7, -30, 5, 0, Math.PI * 2);
  g.fill();
  // Head, hair and hat.
  g.fillStyle = '#f0c297';
  g.beginPath();
  g.arc(1, -74, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hat;
  g.beginPath();
  g.ellipse(1, -84, 19, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(1, -85, 12, Math.PI, 0);
  g.fill();
  g.fillStyle = '#33302e';
  g.beginPath();
  g.arc(6, -73, 2, 0, Math.PI * 2);
  g.fill();
  g.restore();
  void game;
}

function drawPlayer(g, game) {
  const p = game.player;
  if (game.horse.mounted) {
    drawHorse(g, game, game.horse, true);
    // Rider sits above the saddle, legs gripping the horse's flanks.
    const bob = Math.abs(Math.sin(game.horse.phase)) * 5;
    g.save();
    g.translate(p.x, p.y - 52 - bob);
    g.scale(p.face, 1);
    g.strokeStyle = '#4a3b2c';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-4, -14);
    g.lineTo(-14, 16);
    g.moveTo(8, -14);
    g.lineTo(16, 14);
    g.stroke();
    g.fillStyle = '#2e7d6b';
    g.beginPath();
    g.moveTo(-15, -12);
    g.quadraticCurveTo(-18, -44, -10, -54);
    g.lineTo(12, -54);
    g.quadraticCurveTo(18, -42, 15, -12);
    g.quadraticCurveTo(0, -6, -15, -12);
    g.closePath();
    g.fill();
    g.strokeStyle = '#2e7d6b';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(12, -48);
    g.lineTo(30, -28);
    g.moveTo(-12, -48);
    g.lineTo(-20, -26);
    g.stroke();
    drawHeadAndScarf(g, game);
    g.restore();
  } else {
    drawPerson(g, p.x, p.y, '#2e7d6b', '#d9a441', p.phase, p.moving, p.face, game);
    // Scarf tails and the ember lantern in the leading hand.
    const bob = p.moving ? Math.abs(Math.sin(p.phase)) * 4 : 0;
    g.save();
    g.translate(p.x, p.y - bob);
    g.scale(p.face, 1);
    g.strokeStyle = '#c94f6d';
    g.lineWidth = 7;
    g.lineCap = 'round';
    const flutter = Math.sin(game.time * 6) * 4;
    g.beginPath();
    g.moveTo(-8, -62);
    g.quadraticCurveTo(-26, -56 + flutter, -34, -42 + flutter);
    g.stroke();
    const handX = 20 + (p.moving ? Math.sin(p.phase) * 9 : 0);
    drawLantern(g, handX + 6, -22, game);
    g.restore();
  }
  // Hurt flash ring.
  if (p.hurtT > 0) {
    g.strokeStyle = `rgba(255,70,60,${clamp(p.hurtT * 2, 0, 0.85)})`;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, p.y - 34, 40, 0, Math.PI * 2);
    g.stroke();
  }
  // Lantern swing arc.
  if (p.swingT > 0) {
    const t = 1 - p.swingT / 0.28;
    const base = Math.atan2(p.aimY, p.aimX);
    g.strokeStyle = `rgba(255,205,110,${0.85 * (1 - t)})`;
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(p.x, p.y - 30, 74, base - 1.1 + t * 1.6, base - 0.2 + t * 1.6);
    g.stroke();
  }
  // Click-to-move destination marker.
  if (game.moveTarget) {
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 6);
    g.strokeStyle = `rgba(255,230,150,${0.55 + pulse * 0.4})`;
    g.lineWidth = 3.4;
    g.beginPath();
    g.ellipse(game.moveTarget.x, game.moveTarget.y, 20 + pulse * 7, 9 + pulse * 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
}

function drawHeadAndScarf(g, game) {
  g.fillStyle = '#f0c297';
  g.beginPath();
  g.arc(1, -66, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d9a441';
  g.beginPath();
  g.ellipse(1, -76, 19, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(1, -77, 12, Math.PI, 0);
  g.fill();
  g.fillStyle = '#33302e';
  g.beginPath();
  g.arc(6, -65, 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#c94f6d';
  g.lineWidth = 7;
  g.lineCap = 'round';
  const flutter = Math.sin(game.time * 7) * 5;
  g.beginPath();
  g.moveTo(-8, -54);
  g.quadraticCurveTo(-30, -50 + flutter, -42, -36 + flutter);
  g.stroke();
}

function drawLantern(g, x, y, game) {
  const dark = darknessAt(game.dayT);
  if (dark > 0.05) {
    const glow = g.createRadialGradient(x, y, 3, x, y, 130);
    glow.addColorStop(0, 'rgba(255,200,100,0.5)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, 130, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#3d3d46';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x - 8, y - 16);
  g.lineTo(x + 8, y - 16);
  g.stroke();
  g.fillStyle = '#ffd98a';
  roundRect(g, x - 8, y - 16, 16, 22, 4);
  g.fill();
  g.strokeRect(x - 8, y - 16, 16, 22);
  g.fillStyle = '#ff9a2e';
  g.beginPath();
  g.ellipse(x, y - 4, 4, 7, 0, 0, Math.PI * 2);
  g.fill();
}

export function drawHorse(g, game, horse, ridden) {
  const moving = horse.speed > 12;
  const bob = moving ? Math.abs(Math.sin(horse.phase)) * 4 : Math.sin(game.time * 1.6) * 1.2;
  shadow(g, horse.x + 8, horse.y + 8, 62, 15, 0.3);
  g.save();
  g.translate(horse.x, horse.y - bob);
  g.scale(horse.face, 1);
  // Tail.
  g.strokeStyle = '#4a3220';
  g.lineWidth = 10;
  g.lineCap = 'round';
  const tailSway = Math.sin(game.time * 3.2) * 7 + (moving ? 12 : 0);
  g.beginPath();
  g.moveTo(-52, -52);
  g.quadraticCurveTo(-72 - tailSway, -34, -66 - tailSway, -4);
  g.stroke();
  // Legs: diagonal pairs in a trot.
  g.strokeStyle = '#7a4b2a';
  g.lineWidth = 10;
  const legSwing = moving ? Math.sin(horse.phase) * 20 : 0;
  const legs = [
    [-38, legSwing], [-30, -legSwing], [34, -legSwing], [42, legSwing],
  ];
  for (const [lx, swing] of legs) {
    g.beginPath();
    g.moveTo(lx, -34);
    g.lineTo(lx + swing * 0.55, -16);
    g.lineTo(lx + swing, 2);
    g.stroke();
  }
  g.fillStyle = '#3d3d46';
  for (const [lx, swing] of legs) g.fillRect(lx + swing - 6, 0, 13, 6);
  // Body.
  const bodyGrad = g.createLinearGradient(0, -78, 0, -24);
  bodyGrad.addColorStop(0, '#a06638');
  bodyGrad.addColorStop(1, '#7a4b2a');
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.ellipse(0, -52, 58, 27, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,225,180,0.35)';
  g.beginPath();
  g.ellipse(-8, -64, 38, 13, -0.08, 0, Math.PI * 2);
  g.fill();
  // Neck and head, held proud.
  g.fillStyle = '#96602f';
  g.beginPath();
  g.moveTo(34, -66);
  g.quadraticCurveTo(58, -92, 74, -96);
  g.lineTo(92, -78);
  g.quadraticCurveTo(76, -62, 58, -50);
  g.quadraticCurveTo(42, -44, 34, -66);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(84, -84, 24, 13, 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#7a4b2a';
  g.beginPath();
  g.moveTo(62, -100);
  g.lineTo(70, -118);
  g.lineTo(78, -100);
  g.closePath();
  g.fill();
  g.fillStyle = '#2b2118';
  g.beginPath();
  g.arc(80, -90, 3.2, 0, Math.PI * 2);
  g.arc(100, -72, 3, 0, Math.PI * 2);
  g.fill();
  // Mane.
  g.strokeStyle = '#4a3220';
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(66, -104);
  g.quadraticCurveTo(44, -84, 36, -58);
  g.stroke();
  // Saddle blanket and saddle.
  g.fillStyle = '#c94f6d';
  roundRect(g, -26, -74, 52, 30, 7);
  g.fill();
  g.fillStyle = '#ffd166';
  g.fillRect(-26, -52, 52, 5);
  g.fillStyle = '#6b4a2f';
  roundRect(g, -18, -84, 38, 16, 7);
  g.fill();
  // Bridle.
  g.strokeStyle = '#4a3220';
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(66, -96);
  g.lineTo(94, -70);
  g.stroke();
  g.restore();
  if (!ridden) drawNameTag(g, 'Bramble · E to ride', horse.x, horse.y - 138, '#8be0a4');
}

function drawWolf(g, game, wolf) {
  const moving = wolf.speed > 10;
  const bob = moving ? Math.abs(Math.sin(wolf.phase)) * 3 : 0;
  shadow(g, wolf.x + 5, wolf.y + 5, 40, 10, 0.3);
  g.save();
  g.translate(wolf.x, wolf.y - bob);
  g.scale(wolf.face, 1);
  const grey = wolf.fleeing ? '#9aa3ad' : '#6d7681';
  g.strokeStyle = grey;
  g.lineWidth = 8;
  g.lineCap = 'round';
  const legSwing = moving ? Math.sin(wolf.phase) * 15 : 0;
  for (const [lx, swing] of [[-24, legSwing], [-16, -legSwing], [22, -legSwing], [30, legSwing]]) {
    g.beginPath();
    g.moveTo(lx, -22);
    g.lineTo(lx + swing, 0);
    g.stroke();
  }
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-36, -40);
  g.quadraticCurveTo(-56, -44, -60, -26 + Math.sin(game.time * 4 + wolf.x) * 4);
  g.stroke();
  g.fillStyle = grey;
  g.beginPath();
  g.ellipse(0, -36, 42, 19, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.ellipse(-4, -44, 28, 9, 0, 0, Math.PI * 2);
  g.fill();
  // Head with ears, snout and amber eyes.
  g.fillStyle = grey;
  g.beginPath();
  g.ellipse(42, -46, 19, 14, 0.25, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(30, -58); g.lineTo(36, -74); g.lineTo(44, -58);
  g.moveTo(44, -58); g.lineTo(52, -72); g.lineTo(58, -56);
  g.closePath();
  g.fill();
  g.fillStyle = '#565e68';
  g.beginPath();
  g.ellipse(58, -40, 12, 7, 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#22252a';
  g.beginPath();
  g.arc(68, -42, 3.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = wolf.fleeing ? '#ffd166' : '#ff5a4e';
  g.beginPath();
  g.arc(46, -50, 3, 0, Math.PI * 2);
  g.fill();
  if (!wolf.fleeing && wolf.aggro) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(56, -34); g.lineTo(60, -26); g.lineTo(63, -34);
    g.closePath();
    g.fill();
  }
  g.restore();
  if (wolf.hp < wolf.maxHp) {
    g.fillStyle = 'rgba(20,30,24,0.7)';
    roundRect(g, wolf.x - 26, wolf.y - 92, 52, 9, 4);
    g.fill();
    g.fillStyle = '#ff6b6b';
    roundRect(g, wolf.x - 24, wolf.y - 90, 48 * (wolf.hp / wolf.maxHp), 5, 3);
    g.fill();
  }
}

function drawParticles(g, game) {
  for (const p of game.particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    g.globalAlpha = t;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x, p.y, p.size * (p.shrink ? t : 1), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

function drawLighting(g, game) {
  const dark = darknessAt(game.dayT);
  if (dark > 0.01) {
    g.fillStyle = `rgba(16,26,58,${dark})`;
    g.fillRect(0, 0, game.view.w, game.view.h);
  }
  // Golden-hour wash near dawn and dusk.
  const sun = Math.sin(game.dayT * Math.PI * 2 - Math.PI / 2);
  const golden = clamp(1 - Math.abs(sun) * 2.4, 0, 1) * (sun > -0.25 ? 1 : 0);
  if (golden > 0.02) {
    g.fillStyle = `rgba(255,150,70,${golden * 0.14})`;
    g.fillRect(0, 0, game.view.w, game.view.h);
  }
  if (game.player.hurtT > 0) {
    g.fillStyle = `rgba(200,30,30,${clamp(game.player.hurtT * 0.5, 0, 0.28)})`;
    g.fillRect(0, 0, game.view.w, game.view.h);
  }
}

function drawVignette(g, game) {
  const { w, h } = game.view;
  const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  grad.addColorStop(0, 'rgba(10,18,14,0)');
  grad.addColorStop(1, 'rgba(10,18,14,0.34)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}
