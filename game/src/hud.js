// Heads-up display: quest tracker, health and stamina, compass, minimap,
// the full-screen map, dialogue, and the title / pause / victory screens.
// Everything is drawn big enough to read when a screenshot is shrunk.

import { WORLD, LAKE, ROADS, LANDMARKS, QUEST } from './config.js';
import { clamp } from './random.js';
import { roundRect } from './render.js';

const INK = '#fff6e0';
const PANEL = 'rgba(18,30,24,0.82)';
const GOLD = '#ffd166';

export function drawHud(g, game) {
  drawQuestPanel(g, game);
  drawObjectiveBanner(g, game);
  drawCompass(g, game);
  drawMinimap(g, game);
  drawControlsHint(g, game);
  if (game.prompt) drawPrompt(g, game);
  if (game.dialogue) drawDialogue(g, game);
  if (game.banner && game.banner.t > 0) drawBanner(g, game);
}

function panel(g, x, y, w, h, accent = GOLD) {
  g.fillStyle = PANEL;
  roundRect(g, x, y, w, h, 16);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 2.4;
  g.stroke();
}

function drawQuestPanel(g, game) {
  const p = game.player;
  panel(g, 18, 18, 352, 150);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = INK;
  g.font = '700 25px Georgia, serif';
  g.fillText('EMBERFALL WILDS', 38, 46);
  // Health hearts bar.
  g.font = '700 20px Georgia, serif';
  g.fillStyle = '#ff8fa3';
  g.fillText('♥', 38, 82);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(g, 66, 72, 170, 18, 9);
  g.fill();
  g.fillStyle = p.hp > 30 ? '#e84a5f' : '#ff2e4d';
  roundRect(g, 66, 72, 170 * clamp(p.hp / p.maxHp, 0, 1), 18, 9);
  g.fill();
  g.fillStyle = INK;
  g.font = '700 18px Georgia, serif';
  g.fillText(`${Math.ceil(p.hp)}`, 246, 82);
  // Stamina bar.
  g.fillStyle = '#8be0a4';
  g.font = '700 20px Georgia, serif';
  g.fillText('⚡', 38, 112);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(g, 66, 102, 170, 14, 7);
  g.fill();
  g.fillStyle = '#57b96e';
  roundRect(g, 66, 102, 170 * clamp(p.stamina / 100, 0, 1), 14, 7);
  g.fill();
  g.fillStyle = INK;
  g.font = '700 16px Georgia, serif';
  g.fillText(game.horse.mounted ? 'RIDING' : 'ON FOOT', 246, 110);
  // Quest counters.
  g.font = '700 22px Georgia, serif';
  g.fillStyle = '#ffb347';
  g.fillText(`◆ ${game.shardsTaken}/${QUEST.shards} shards`, 38, 144);
  g.fillStyle = '#7fd4ff';
  g.fillText(`♜ ${game.landmarksVisited.size}/${QUEST.landmarks} landmarks`, 192, 144);
}

function drawObjectiveBanner(g, game) {
  const text = game.objective();
  g.font = '700 23px Georgia, serif';
  const w = Math.min(g.measureText(text).width + 88, game.view.w - 690);
  const x = Math.max(382, (game.view.w - w) / 2);
  panel(g, x, 18, w, 56, '#ffb347');
  g.fillStyle = '#ffb347';
  g.font = '700 28px Georgia, serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('✦', x + 20, 47);
  g.fillStyle = INK;
  g.font = '700 23px Georgia, serif';
  g.fillText(text, x + 54, 47);
}

function drawCompass(g, game) {
  const cx = game.view.w / 2;
  const y = 96;
  g.fillStyle = 'rgba(18,30,24,0.66)';
  roundRect(g, cx - 190, y - 17, 380, 34, 17);
  g.fill();
  g.strokeStyle = 'rgba(255,209,102,0.7)';
  g.lineWidth = 2;
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Fixed north-up world: the strip shows bearings to every landmark.
  const marks = [
    ['W', -Math.PI / 2], ['NW', -Math.PI / 4], ['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2],
  ];
  g.font = '700 18px Georgia, serif';
  for (const [label, bearing] of marks) {
    g.fillStyle = label === 'N' ? GOLD : 'rgba(255,246,224,0.75)';
    g.fillText(label, cx + bearing * 105, y + 1);
  }
  for (const lm of LANDMARKS) {
    const dx = lm.x - game.player.x;
    const dy = lm.y - game.player.y;
    if (Math.hypot(dx, dy) < 240) continue;
    let bearing = Math.atan2(dx, -dy);
    bearing = clamp(bearing, -1.65, 1.65);
    g.fillStyle = game.landmarksVisited.has(lm.id) ? 'rgba(139,224,164,0.95)' : lm.color;
    g.font = '700 19px Georgia, serif';
    g.fillText(game.landmarksVisited.has(lm.id) ? '✓' : lm.icon, cx + bearing * 105, y + 1);
  }
}

function drawControlsHint(g, game) {
  const text = 'WASD move · SHIFT sprint · SPACE lantern swing · E talk / ride / light · M map · N sound · ESC pause';
  g.font = '600 17px Georgia, serif';
  const w = g.measureText(text).width + 40;
  g.fillStyle = 'rgba(18,30,24,0.66)';
  roundRect(g, 18, game.view.h - 46, w, 32, 16);
  g.fill();
  g.fillStyle = 'rgba(255,246,224,0.92)';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(text, 38, game.view.h - 29);
}

function drawPrompt(g, game) {
  g.font = '700 24px Georgia, serif';
  const w = g.measureText(game.prompt).width + 56;
  const x = (game.view.w - w) / 2;
  const y = game.view.h - 118;
  panel(g, x, y, w, 52, '#8be0a4');
  g.fillStyle = INK;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(game.prompt, game.view.w / 2, y + 27);
}

function drawDialogue(g, game) {
  const d = game.dialogue;
  const w = Math.min(880, game.view.w - 120);
  const x = (game.view.w - w) / 2;
  const y = game.view.h - 196;
  panel(g, x, y, w, 118, '#7fd4ff');
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#7fd4ff';
  g.font = '700 21px Georgia, serif';
  g.fillText(d.name.toUpperCase(), x + 30, y + 30);
  g.fillStyle = INK;
  g.font = '600 24px Georgia, serif';
  wrapText(g, d.lines[d.index], x + 30, y + 68, w - 60, 30, 2);
  g.fillStyle = 'rgba(255,246,224,0.7)';
  g.font = '600 16px Georgia, serif';
  g.textAlign = 'right';
  g.fillText(d.index < d.lines.length - 1 ? 'E ▸' : 'E ✕', x + w - 24, y + 96);
}

function drawBanner(g, game) {
  const alpha = clamp(game.banner.t, 0, 1);
  g.globalAlpha = alpha;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 37px Georgia, serif';
  g.fillStyle = 'rgba(18,30,24,0.72)';
  const w = g.measureText(game.banner.text).width + 72;
  roundRect(g, (game.view.w - w) / 2, 128, w, 62, 18);
  g.fill();
  g.strokeStyle = GOLD;
  g.lineWidth = 2.6;
  g.stroke();
  g.fillStyle = GOLD;
  g.fillText(game.banner.text, game.view.w / 2, 160);
  if (game.banner.sub) {
    g.font = '600 21px Georgia, serif';
    g.fillStyle = INK;
    g.fillText(game.banner.sub, game.view.w / 2, 212);
  }
  g.globalAlpha = 1;
}

function wrapText(g, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxWidth && line) {
      g.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) g.fillText(line, x, y + lines * lineHeight);
}

// ---- Maps ----------------------------------------------------------------

export function drawMinimap(g, game) {
  const w = 252;
  const h = 186;
  const x = game.view.w - w - 18;
  const y = 18;
  panel(g, x - 8, y - 8, w + 16, h + 42);
  drawMap(g, game, x, y, w, h, false);
  g.fillStyle = INK;
  g.font = '700 17px Georgia, serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('MAP · press M', x + 2, y + h + 18);
  g.fillStyle = GOLD;
  g.textAlign = 'right';
  g.fillText('N ↑', x + w - 2, y + h + 18);
}

export function drawBigMap(g, game) {
  g.fillStyle = 'rgba(10,18,14,0.78)';
  g.fillRect(0, 0, game.view.w, game.view.h);
  const w = Math.min(game.view.w - 110, (game.view.h - 168) * (WORLD.w / WORLD.h), 1080);
  const h = w * (WORLD.h / WORLD.w);
  const x = (game.view.w - w) / 2;
  const y = (game.view.h - h) / 2 + 22;
  panel(g, x - 18, y - 74, w + 36, h + 108);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = GOLD;
  g.font = '700 36px Georgia, serif';
  g.fillText('EMBERFALL WILDS', x, y - 42);
  g.fillStyle = INK;
  g.font = '600 20px Georgia, serif';
  g.textAlign = 'right';
  g.fillText(`◆ ${game.shardsTaken}/${QUEST.shards} shards   ♜ ${game.landmarksVisited.size}/${QUEST.landmarks} landmarks   ·   M / ESC close`, x + w, y - 42);
  drawMap(g, game, x, y, w, h, true);
}

function drawMap(g, game, x, y, w, h, labelled) {
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  g.save();
  roundRect(g, x, y, w, h, 10);
  g.clip();
  // Biome washes matching the real terrain.
  g.fillStyle = '#6fae57';
  g.fillRect(x, y, w, h);
  blobOnMap(g, sx(820), sy(760), w * 0.22, h * 0.24, '#3f7a4a');
  blobOnMap(g, sx(4600), sy(3200), w * 0.22, h * 0.23, '#e3c07e');
  blobOnMap(g, sx(4620), sy(560), w * 0.19, h * 0.2, '#e8f1f6');
  blobOnMap(g, sx(1480), sy(2140), w * 0.12, h * 0.13, 'rgba(196,168,105,0.65)');
  // River and lake.
  g.strokeStyle = '#4f9fc4';
  g.lineWidth = labelled ? 9 : 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(sx(1500), sy(240));
  g.bezierCurveTo(sx(1900), sy(620), sx(2150), sy(980), sx(2380), sy(1420));
  g.bezierCurveTo(sx(2520), sy(1700), sx(2720), sy(1620), sx(2920), sy(1480));
  g.stroke();
  g.fillStyle = '#3f97c9';
  g.beginPath();
  g.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD.w) * w, (LAKE.ry / WORLD.h) * h, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6fae57';
  g.beginPath();
  g.ellipse(sx(3120), sy(1080), w * 0.028, h * 0.026, 0, 0, Math.PI * 2);
  g.fill();
  // The quest route: every road, drawn as a clear pale ribbon.
  for (const road of ROADS) {
    g.strokeStyle = '#e8d9ae';
    g.lineWidth = labelled ? 7 : 3.4;
    g.lineJoin = 'round';
    g.beginPath();
    road.forEach(([rx, ry], i) => (i === 0 ? g.moveTo(sx(rx), sy(ry)) : g.lineTo(sx(rx), sy(ry))));
    g.stroke();
    g.strokeStyle = 'rgba(150,118,70,0.8)';
    g.lineWidth = labelled ? 2 : 1.2;
    g.setLineDash(labelled ? [7, 6] : [4, 4]);
    g.stroke();
    g.setLineDash([]);
  }
  // Region names on the big map.
  if (labelled) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 700 21px Georgia, serif';
    g.fillStyle = 'rgba(24,48,32,0.75)';
    g.fillText('Pinewood', sx(760), sy(520));
    g.fillText('Mirror Lake', sx(3350), sy(1420));
    g.fillText('Sunbaked Dunes', sx(4520), sy(3380));
    g.fillText('Frostpeak', sx(4620), sy(300));
    g.fillText('South Fields', sx(1900), sy(2980));
  }
  // Remaining shards as glowing diamonds.
  for (const shard of game.shards) {
    if (shard.taken) continue;
    const px = sx(shard.x);
    const py = sy(shard.y);
    const r = labelled ? 9 : 5;
    g.fillStyle = 'rgba(255,150,50,0.35)';
    g.beginPath();
    g.arc(px, py, r * 1.9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(px, py - r);
    g.lineTo(px + r * 0.66, py);
    g.lineTo(px, py + r);
    g.lineTo(px - r * 0.66, py);
    g.closePath();
    g.fill();
    g.strokeStyle = '#fff3d6';
    g.lineWidth = 1.6;
    g.stroke();
  }
  // Landmarks with icons, names and visited ticks.
  for (const lm of LANDMARKS) {
    const px = sx(lm.x);
    const py = sy(lm.y);
    const visited = game.landmarksVisited.has(lm.id);
    const r = labelled ? 17 : 10;
    g.fillStyle = 'rgba(18,30,24,0.88)';
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = visited ? '#8be0a4' : lm.color;
    g.lineWidth = labelled ? 3 : 2;
    g.stroke();
    g.fillStyle = visited ? '#8be0a4' : lm.color;
    g.font = `700 ${labelled ? 19 : 12}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(visited ? '✓' : lm.icon, px, py + 1);
    if (labelled) {
      g.font = '700 20px Georgia, serif';
      const label = lm.name;
      const tw = g.measureText(label).width + 18;
      const lx = clamp(px, x + tw / 2 + 4, x + w - tw / 2 - 4);
      g.fillStyle = 'rgba(18,30,24,0.82)';
      roundRect(g, lx - tw / 2, py + r + 5, tw, 28, 14);
      g.fill();
      g.fillStyle = INK;
      g.fillText(label, lx, py + r + 20);
    }
  }
  // Horse marker when left behind.
  if (!game.horse.mounted) {
    g.fillStyle = '#c98f5e';
    g.font = `700 ${labelled ? 20 : 13}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♞', sx(game.horse.x), sy(game.horse.y));
  }
  // Player arrow, big and unmistakable.
  const px = sx(game.player.x);
  const py = sy(game.player.y);
  const angle = Math.atan2(game.player.aimY, game.player.aimX);
  g.save();
  g.translate(px, py);
  g.rotate(angle);
  const s = labelled ? 1.5 : 1;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#c94f6d';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(16 * s, 0);
  g.lineTo(-11 * s, -10 * s);
  g.lineTo(-5 * s, 0);
  g.lineTo(-11 * s, 10 * s);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  g.restore();
  g.strokeStyle = 'rgba(255,209,102,0.85)';
  g.lineWidth = 2.4;
  roundRect(g, x, y, w, h, 10);
  g.stroke();
}

function blobOnMap(g, cx, cy, rx, ry, color) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0.2, 0, Math.PI * 2);
  g.fill();
}

// ---- Screens -------------------------------------------------------------

export function drawTitle(g, game) {
  const { w, h } = game.view;
  const grad = g.createLinearGradient(0, 0, w * 0.72, 0);
  grad.addColorStop(0, 'rgba(12,24,18,0.88)');
  grad.addColorStop(0.62, 'rgba(12,24,18,0.62)');
  grad.addColorStop(1, 'rgba(12,24,18,0.05)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  const x = Math.max(56, w * 0.055);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffb347';
  g.font = '700 24px Georgia, serif';
  g.fillText('✦  AN OPEN WORLD QUEST  ✦', x, h * 0.16);
  g.fillStyle = INK;
  g.font = '700 92px Georgia, serif';
  g.fillText('EMBERFALL', x - 4, h * 0.16 + 74);
  g.fillStyle = GOLD;
  g.fillText('WILDS', x - 4, h * 0.16 + 162);
  g.fillStyle = 'rgba(255,246,224,0.94)';
  g.font = '600 25px Georgia, serif';
  wrapText(g, 'Cross pinewood, lake, dunes and snow — on foot or on horseback. Gather the twelve ember shards, visit five landmarks, and light the Frostpeak Beacon.', x, h * 0.16 + 228, 560, 34, 4);

  // Quest checklist.
  const qy = h * 0.16 + 352;
  g.font = '700 24px Georgia, serif';
  const rows = [
    ['◆', '#ffb347', `Gather ${QUEST.shards} ember shards`],
    ['♜', '#7fd4ff', `Visit ${QUEST.landmarks} landmarks`],
    ['♞', '#8be0a4', 'Ride Bramble · light the beacon'],
  ];
  rows.forEach(([icon, color, text], i) => {
    g.fillStyle = color;
    g.fillText(icon, x + 2, qy + i * 38);
    g.fillStyle = INK;
    g.fillText(text, x + 40, qy + i * 38);
  });

  // Start button.
  const bw = 348;
  const bh = 68;
  const bx = x;
  const by = Math.min(h - 150, qy + 138);
  game.startButton = { x: bx, y: by, w: bw, h: bh };
  const hover = game.mouse.x >= bx && game.mouse.x <= bx + bw && game.mouse.y >= by && game.mouse.y <= by + bh;
  g.fillStyle = hover ? '#ffb347' : '#e8833a';
  roundRect(g, bx, by, bw, bh, 18);
  g.fill();
  g.strokeStyle = '#ffe9a8';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#2b1a08';
  g.font = '700 27px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('▶  BEGIN THE QUEST', bx + bw / 2, by + bh / 2 + 1);
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,246,224,0.85)';
  g.font = '600 19px Georgia, serif';
  g.fillText('WASD move · SHIFT sprint · SPACE swing · E talk/ride · M map', x, by + bh + 36);
}

export function drawPause(g, game) {
  g.fillStyle = 'rgba(10,18,14,0.66)';
  g.fillRect(0, 0, game.view.w, game.view.h);
  const w = 520;
  const h = 380;
  const x = (game.view.w - w) / 2;
  const y = (game.view.h - h) / 2;
  panel(g, x, y, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = GOLD;
  g.font = '700 48px Georgia, serif';
  g.fillText('PAUSED', game.view.w / 2, y + 66);
  g.fillStyle = INK;
  g.font = '600 23px Georgia, serif';
  const lines = [
    'WASD / arrows — move        click — walk there',
    'SHIFT — sprint (stamina)    SPACE — lantern swing',
    'E — talk · mount horse · light beacon',
    'M — map        N — sound on/off',
    '',
    `◆ ${game.shardsTaken}/${QUEST.shards} shards    ♜ ${game.landmarksVisited.size}/${QUEST.landmarks} landmarks`,
    '',
    'ESC / P — resume',
  ];
  lines.forEach((line, i) => g.fillText(line, game.view.w / 2, y + 132 + i * 34));
}

export function drawVictory(g, game) {
  const { w, h } = game.view;
  g.fillStyle = 'rgba(12,20,30,0.45)';
  g.fillRect(0, 0, w, h);
  const pw = 560;
  const ph = 430;
  const x = (w - pw) / 2;
  const y = (h - ph) / 2;
  panel(g, x, y, pw, ph, '#ffb347');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffb347';
  g.font = '700 30px Georgia, serif';
  g.fillText('✦  THE BEACON BURNS AGAIN  ✦', w / 2, y + 58);
  g.fillStyle = INK;
  g.font = '700 64px Georgia, serif';
  g.fillText('QUEST COMPLETE', w / 2, y + 122);
  const minutes = Math.floor(game.elapsed / 60);
  const seconds = Math.floor(game.elapsed % 60);
  const rows = [
    ['◆ Ember shards', `${game.shardsTaken} / ${QUEST.shards}`],
    ['♜ Landmarks visited', `${game.landmarksVisited.size} / ${QUEST.landmarks}`],
    ['⏱ Journey time', `${minutes}:${String(seconds).padStart(2, '0')}`],
    ['♥ Health remaining', `${Math.ceil(game.player.hp)} / ${game.player.maxHp}`],
    ['★ Keeper rank', game.rank()],
  ];
  g.font = '600 26px Georgia, serif';
  rows.forEach(([label, value], i) => {
    g.textAlign = 'left';
    g.fillStyle = 'rgba(255,246,224,0.85)';
    g.fillText(label, x + 70, y + 196 + i * 42);
    g.textAlign = 'right';
    g.fillStyle = GOLD;
    g.font = '700 26px Georgia, serif';
    g.fillText(value, x + pw - 70, y + 196 + i * 42);
    g.font = '600 26px Georgia, serif';
  });
  g.textAlign = 'center';
  g.fillStyle = INK;
  g.font = '700 24px Georgia, serif';
  g.fillText('Press R to ride again · M to admire the map', w / 2, y + ph - 36);
}
