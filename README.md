# Emberfall Wilds

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open world quest in the browser: one hand-placed map of pinewood,
meadow, mirror lake, sunbaked dunes and the snowy Frostpeak, crossed on foot
or on horseback. The beacon on Frostpeak went dark when its twelve ember
shards scattered — gather them all, visit the five landmarks, and light it
again.

![Riding the east road](screenshots/1-explore.jpg)

## The quest

1. **Gather 12 ember shards** scattered across every biome — village meadow,
   deep pinewood, lighthouse shore, lake island, windmill field, dunes and the
   frostpeak trail. They glow orange and throw a pillar of light.
2. **Visit 5 landmarks**: Emberfall Village, Sunspire Lighthouse, the
   Whispering Ruins, Windmill Hill and the Frostpeak Beacon.
3. **Light the beacon** with `E` at the brazier once both are done.

The HUD quest tracker, compass and minimap always show what is next; press
`M` for the full map with roads, region names, shard and landmark markers.

## Controls

| Input | Action |
| --- | --- |
| `WASD` / arrows | Move |
| Mouse hold / click | Walk or ride toward the cursor (aim follows the mouse) |
| `SHIFT` | Sprint (drains stamina) |
| `SPACE` / `F` / right-click | Lantern swing — drives off wolves |
| `E` | Talk to villagers · mount/dismount Bramble · light the beacon |
| `H` | Whistle — Bramble trots to you |
| `M` | Full-screen map |
| `N` | Sound on/off |
| `ESC` / `P` | Pause |

## The world

- Five biomes with their own ground, plants and footing: wading the lake and
  trudging snow or sand slow your boots; a horse barely notices.
- A village of timber houses, market stalls, a well, lamps and a stable;
  a striped lighthouse with a sweeping beam, broken ruins, a turning windmill
  and a prayer-flagged summit beacon.
- Three villagers with route advice (Mira also heals you), eight wolf dens —
  wolves chase, bite, and flee a swung lantern.
- A full day/night cycle with golden hours, lit windows, street lamps and
  drifting ember motes; all sound is synthesised WebAudio, no audio files.
- Deterministic worlds via `?seed=`; screenshot poses via
  `?shot=start|explore|map|beacon&seed=1`.

## Run it

Static files, no build step, no network requests:

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — world layout: landmarks, shards, roads, villagers
- `game/src/world.js` — biomes, scattered decoration, pre-painted terrain
- `game/src/render.js` — terrain, buildings, creatures, day/night light
- `game/src/hud.js` — quest tracker, compass, minimap, map, screens
- `game/src/main.js` — state, movement, riding, wolves, quest logic
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js` — input,
  synthesised sound, seeded randomness
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — make.fun library

MIT licensed — see `LICENSE`.
