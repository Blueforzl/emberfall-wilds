// Emberfall Wilds — world layout: one big hand-placed map, crossed on foot or on horseback.
// Coordinates are world units; the camera shows roughly 1280x800 of them at a time.

export const WORLD = { w: 5200, h: 3800 };
export const VILLAGE = { x: 1480, y: 2140, name: 'Emberfall Village' };
export const LAKE = { x: 3350, y: 1420, rx: 720, ry: 430 };
export const BEACON = { x: 4460, y: 640 };

export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', short: 'Village', x: 1480, y: 2140, icon: '⌂', color: '#ffd166' },
  { id: 'lighthouse', name: 'Sunspire Lighthouse', short: 'Lighthouse', x: 640, y: 3220, icon: '♜', color: '#ff8fa3' },
  { id: 'ruins', name: 'Whispering Ruins', short: 'Ruins', x: 2520, y: 820, icon: '♟', color: '#c3a6ff' },
  { id: 'windmill', name: 'Windmill Hill', short: 'Windmill', x: 3560, y: 2560, icon: '✦', color: '#8be0a4' },
  { id: 'beacon', name: 'Frostpeak Beacon', short: 'Beacon', x: BEACON.x, y: BEACON.y, icon: '♞', color: '#7fd4ff' },
];

// Twelve ember shards, spread so the quest route crosses every biome.
export const SHARDS = [
  { x: 1720, y: 1960, place: 'village meadow' },
  { x: 980, y: 1560, place: 'pinewood edge' },
  { x: 760, y: 720, place: 'deep pinewood' },
  { x: 640, y: 2980, place: 'lighthouse shore' },
  { x: 1560, y: 3100, place: 'south fields' },
  { x: 2340, y: 2010, place: 'the east road' },
  { x: 2520, y: 640, place: 'ruins altar' },
  { x: 3120, y: 1080, place: 'lake island' },
  { x: 3920, y: 1680, place: 'east shore' },
  { x: 3560, y: 2820, place: 'windmill field' },
  { x: 4380, y: 3160, place: 'sunbaked dunes' },
  { x: 4200, y: 980, place: 'frostpeak trail' },
];

// Roads stitch the landmarks into one readable route across the whole map.
export const ROADS = [
  // Village north to the ruins, then east along the foothills to Frostpeak.
  [[1480, 2140], [1760, 1760], [2050, 1380], [2320, 1040], [2520, 860], [2980, 780], [3520, 720], [4020, 700], [4460, 660]],
  // Village east past the river ford and lake shore to Windmill Hill, then into the desert.
  [[1480, 2140], [1960, 2200], [2400, 2060], [2780, 1960], [3180, 2140], [3560, 2520], [3980, 2820], [4380, 3140]],
  // Village south-west to the lighthouse.
  [[1480, 2140], [1280, 2480], [1040, 2780], [820, 3020], [660, 3200]],
  // Village south through the fields, joining the desert road.
  [[1480, 2220], [1520, 2680], [1580, 3080], [2100, 3180], [2900, 3100], [3560, 2900]],
  // Lake dock spur.
  [[2780, 1960], [2920, 1720], [2980, 1500]],
];

// Village houses: [x, y, w, h, roof colour, wall colour]
export const HOUSES = [
  [1280, 1960, 150, 110, '#b84a39', '#f2dfc2'],
  [1520, 1920, 170, 120, '#8a4b2f', '#f6e7c8'],
  [1760, 2000, 140, 105, '#c96f3b', '#eed9b8'],
  [1220, 2240, 140, 105, '#7d5ba6', '#f2dfc2'],
  [1700, 2300, 160, 115, '#b84a39', '#f6e7c8'],
  [1400, 2380, 130, 100, '#4f7d5a', '#eed9b8'],
  [1120, 2100, 120, 95, '#c96f3b', '#f6e7c8'],
  [1900, 2160, 125, 95, '#8a4b2f', '#f2dfc2'],
];

export const NPCS = [
  {
    id: 'mira', name: 'Mira the Keeper', x: 1560, y: 2080, coat: '#c94f6d', hat: '#7a2e43',
    lines: [
      'Mira: The beacon on Frostpeak went dark when its twelve ember shards scattered.',
      'Mira: Gather every shard, visit the five landmarks, then light the beacon. Press M for your map.',
      'Mira: Take Bramble the horse from the stable — press E beside him. Wolves fear a swung lantern: SPACE.',
    ],
  },
  {
    id: 'tobin', name: 'Tobin the Miller', x: 3480, y: 2660, coat: '#4f7d5a', hat: '#d9b45b',
    lines: [
      'Tobin: Shards glow orange, even at noon. One fell in my wheat, another out in the dunes.',
      'Tobin: The lake island shard? Wade the shallows from the dock. Slow going, mind.',
    ],
  },
  {
    id: 'sella', name: 'Sella the Cartographer', x: 2420, y: 940, coat: '#4a6fa5', hat: '#2e4460',
    lines: [
      'Sella: I inked every road on your map. The foothill road is the kindest way to Frostpeak.',
      'Sella: Snow slows your boots off-road. A horse does not care. Ride, friend.',
    ],
  },
];

export const WOLF_DENS = [
  [900, 900], [1150, 1250], [2250, 720], [3050, 620],
  [4150, 2950], [4650, 3350], [2050, 3250], [3950, 1150],
];

export const QUEST = { shards: SHARDS.length, landmarks: LANDMARKS.length };
