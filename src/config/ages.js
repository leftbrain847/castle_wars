// The ages: data only. A clock opens them one by one, for every side at once.
// The first age's numbers ARE the battle's own (KINDS in battle.js); never copy them here.
import { KINDS } from './battle.js';

export const AGES_ON = true;      // false: stay in the first age forever
export const AGE_MINUTES = 8;     // minutes each age lasts before the next opens

// The longest any unit can shoot, in game metres (the map is a few hundred across).
export const REACH_MAX = { siege: 130, other: 60 };

// How the value-for-money score (worth) weighs things. Bigger scale = counts for less.
export const WORTH = {
  reachScale: 30,   // this many metres of reach doubles attack power
  splashScale: 3,   // this many metres of blast doubles attack power
  armourScale: 10,  // this much armour doubles staying power
};

// The unit each role copies its body numbers from.
const ROLE_KIND = { line: 'sword', ranged: 'archer', siege: 'trebuchet', mobile: 'cavalry', heavy: 'elephant' };

// A first-age unit, read from KINDS. Only the name, role, crew and blast are added here.
function medieval(id, name, role, crew, splash = 0) {
  const k = KINDS[id];
  return {
    id, name, role,
    cost: k.cost, squad: k.squad, hp: k.hp, armour: k.armour, damage: k.dmg,
    reach: k.range?.max ?? k.reach, rate: 1 / k.period, speed: k.speed, run: k.run,
    splash, crew, radius: k.radius, sight: k.sight, spacing: k.spacing, xp: k.xp,
    limits: k.range ? { minRange: k.range.min } : {},
  };
}

// A later unit, one per line. In order:
//   cost: XP for one squad      squad: figures or machines in it
//   hp: health of each          armour: toughness of each
//   damage: per hit, each       reach: metres it can strike
//   rate: attacks a second      speed: walking metres a second
//   splash: blast metres (0 = one target)   crew: people working each one
//   limits: minRange = cannot shoot closer than this; stationary = must stand still to strike
// The rest comes from the first-age unit of the same role: run (top speed, kept in the same
// proportion to walking), radius (body size), spacing (gap in formation), sight (metres seen,
// never less than reach except for siege) and xp (reward per figure, rising with its price).
function unit(id, name, role, cost, squad, hp, armour, damage, reach, rate, speed, splash, crew, limits = {}) {
  const k = KINDS[ROLE_KIND[role]];
  return {
    id, name, role, cost, squad, hp, armour, damage, reach, rate, speed,
    run: (speed * k.run) / k.speed,
    splash, crew, radius: k.radius,
    sight: role === 'siege' ? k.sight : Math.max(k.sight, reach),
    spacing: k.spacing,
    xp: Math.round((k.xp * (cost / squad)) / (k.cost / k.squad)),
    limits,
  };
}

function building(id, name, cost, about) {
  return { id, name, about, cost };
}

// walls.strength: health multiplier for walls built in this age.
// walls.oldStoneDamage: once this age is open, plain medieval stone takes this many times more siege damage.
function walls(strength, oldStoneDamage) {
  return { strength, oldStoneDamage };
}

export const AGES = [
  {
    id: 'medieval',
    name: 'Medieval',
    about: 'Spears, bows and stone-throwers guard the first walls.',
    units: [
      medieval('spear', 'Spearmen', 'line', 1),
      medieval('sword', 'Swordsmen', 'line', 1),
      medieval('archer', 'Archers', 'ranged', 1),
      medieval('trebuchet', 'Trebuchet', 'siege', 4, 4),
      medieval('cavalry', 'Riders', 'mobile', 1),
      medieval('elephant', 'War Elephants', 'heavy', 3, 2),
    ],
    buildings: [], // the first age's buildings belong to the town's own list
    walls: walls(1.0, 1.0),
  },
  {
    id: 'high_medieval',
    name: 'High Medieval',
    about: 'Plate armour, crossbows and taller engines arrive.',
    units: [
      unit('man_at_arms', 'Men-at-Arms', 'line', 50, 10, 80, 4, 22, 2.2, 0.9, 1.6, 0, 1),
      unit('crossbowman', 'Crossbowmen', 'ranged', 50, 8, 48, 1, 14, 60, 0.33, 1.6, 0, 1, { minRange: 6 }),
      unit('great_trebuchet', 'Great Trebuchet', 'siege', 120, 1, 300, 4, 175, 130, 0.11, 0.7, 4.5, 6, { minRange: 35, stationary: true }),
      unit('knight', 'Knights', 'mobile', 100, 6, 160, 6, 20, 2.6, 0.7, 3.0, 0, 1),
      unit('armoured_elephant', 'Armoured Elephants', 'heavy', 265, 1, 750, 9, 54, 4.0, 0.4, 1.8, 2, 4),
    ],
    buildings: [
      building('armoury', 'Armoury', 70, 'Hammers out plate for the soldiers.'),
      building('machicolation', 'Overhanging Battlements', 90, 'Ledges for dropping things on visitors.'),
    ],
    walls: walls(1.3, 1.0),
  },
  {
    id: 'early_gunpowder',
    name: 'Early Gunpowder',
    about: 'The first guns go bang, and old stone walls start to crack.',
    units: [
      unit('pike_block', 'Pikemen', 'line', 55, 10, 90, 4, 40, 4.0, 0.8, 1.5, 0, 1),
      unit('arquebusier', 'Arquebusiers', 'ranged', 55, 8, 56, 1, 23, 60, 0.33, 1.6, 0, 1, { minRange: 6 }),
      unit('bombard', 'Bombard', 'siege', 132, 1, 360, 4, 364, 130, 0.09, 0.6, 4, 6, { minRange: 35, stationary: true }),
      unit('pistol_rider', 'Pistol Riders', 'mobile', 110, 6, 160, 4, 47, 12, 0.5, 3.2, 0, 1),
      unit('war_wagon', 'War Wagons', 'heavy', 290, 1, 900, 10, 51, 24, 0.5, 1.4, 1, 8),
    ],
    buildings: [
      building('powder_mill', 'Powder Mill', 90, 'Mixes the black powder, carefully.'),
      building('angled_bastion', 'Angled Bastion', 120, 'A slanted wall corner that shrugs off cannon balls.'),
    ],
    walls: walls(1.4, 1.5),
  },
  {
    id: 'muskets',
    name: 'Muskets',
    about: 'Bright coats march in lines behind muskets and field guns.',
    units: [
      unit('bayonet_company', 'Bayonet Company', 'line', 60, 10, 100, 2, 71, 14, 0.7, 1.7, 0, 1),
      unit('skirmisher', 'Skirmishers', 'ranged', 60, 8, 62, 1, 29, 60, 0.45, 1.9, 0, 1, { minRange: 6 }),
      unit('field_cannon', 'Field Cannons', 'siege', 144, 2, 240, 3, 226, 130, 0.14, 1.4, 2.5, 5, { minRange: 20, stationary: true }),
      unit('hussar', 'Hussars', 'mobile', 120, 6, 190, 3, 57, 2.6, 0.9, 3.6, 0, 1),
      unit('gun_elephant', 'Gun Elephant', 'heavy', 320, 1, 1000, 9, 83, 30, 0.4, 1.9, 2, 4),
    ],
    buildings: [
      building('drill_yard', 'Drill Yard', 100, 'Where soldiers learn to stand in a straight line.'),
      building('earth_rampart', 'Earth Rampart', 130, 'A thick bank of soil that swallows shot.'),
    ],
    walls: walls(1.6, 1.8),
  },
  {
    id: 'industrial',
    name: 'Industrial',
    about: 'Steam, rifles and iron change how battles are fought.',
    units: [
      unit('rifle_company', 'Rifle Company', 'line', 66, 10, 105, 2, 88, 26, 0.8, 1.8, 0, 1),
      unit('sharpshooter', 'Sharpshooters', 'ranged', 66, 8, 70, 1, 40, 60, 0.55, 1.9, 0, 1, { minRange: 6 }),
      unit('howitzer', 'Howitzers', 'siege', 158, 2, 280, 3, 272, 130, 0.13, 1.3, 5, 6, { minRange: 35, stationary: true }),
      unit('lancer', 'Lancers', 'mobile', 132, 6, 220, 4, 87, 3.0, 0.9, 3.6, 0, 1),
      unit('steam_tractor', 'Armoured Steam Tractor', 'heavy', 350, 1, 1400, 14, 56, 30, 0.8, 1.3, 1, 5),
    ],
    buildings: [
      building('foundry', 'Foundry', 120, 'Casts iron for guns and engines.'),
      building('iron_gate', 'Iron Gate', 110, 'A gate that rams bounce off.'),
    ],
    walls: walls(1.8, 2.2),
  },
  {
    id: 'first_world_war',
    name: 'First World War',
    about: 'Trenches, machine guns and the first lumbering tanks appear.',
    units: [
      unit('trench_company', 'Trench Company', 'line', 72, 10, 125, 3, 102, 32, 0.9, 1.7, 0, 1),
      unit('machine_gun_team', 'Machine Gun Teams', 'ranged', 72, 6, 110, 2, 21, 60, 2.0, 1.2, 0, 3, { minRange: 6, stationary: true }),
      unit('heavy_howitzer', 'Heavy Howitzers', 'siege', 174, 2, 330, 4, 363, 130, 0.13, 1.0, 6, 8, { minRange: 40, stationary: true }),
      unit('armoured_car', 'Armoured Cars', 'mobile', 144, 2, 650, 8, 115, 36, 1.5, 3.8, 0, 3),
      unit('landship', 'Landship', 'heavy', 385, 1, 1900, 18, 51, 40, 0.6, 1.2, 3, 8),
    ],
    buildings: [
      building('trench_line', 'Trench Line', 90, 'Muddy ditches that keep heads down.'),
      building('concrete_pillbox', 'Concrete Pillbox', 150, 'A squat little fort with a slit to shoot from.'),
    ],
    walls: walls(2.2, 2.6),
  },
  {
    id: 'second_world_war',
    name: 'Second World War',
    about: 'Engines rule: half-tracks, mobile guns and heavy tanks roll out.',
    units: [
      unit('rifle_section', 'Rifle Section', 'line', 80, 10, 140, 4, 113, 38, 1.2, 1.9, 0, 1),
      unit('support_gun_team', 'Support Gun Teams', 'ranged', 80, 6, 135, 3, 25, 60, 2.5, 1.5, 0, 3, { minRange: 6, stationary: true }),
      unit('self_propelled_gun', 'Self-Propelled Guns', 'siege', 192, 2, 420, 8, 346, 130, 0.16, 2.0, 6, 4, { minRange: 30, stationary: true }),
      unit('half_track', 'Half-Tracks', 'mobile', 158, 2, 850, 9, 112, 40, 2.0, 3.8, 0, 8),
      unit('heavy_tank', 'Heavy Tank', 'heavy', 425, 1, 2500, 26, 65, 50, 0.4, 2.2, 4, 5),
    ],
    buildings: [
      building('motor_pool', 'Motor Pool', 150, 'A garage for everything with an engine.'),
      building('bunker', 'Bunker', 170, 'A buried strongroom with thick concrete.'),
    ],
    walls: walls(2.6, 3.0),
  },
  {
    id: 'modern',
    name: 'Modern',
    about: 'Today\'s army: swift carriers, rocket batteries and battle tanks.',
    units: [
      unit('infantry_section', 'Infantry Section', 'line', 88, 10, 160, 6, 100, 45, 1.8, 2.0, 0, 1),
      unit('marksman_team', 'Marksman Teams', 'ranged', 88, 8, 120, 3, 62, 60, 1.2, 2.0, 0, 1, { minRange: 6 }),
      unit('rocket_battery', 'Rocket Battery', 'siege', 210, 2, 420, 6, 489, 130, 0.18, 2.2, 9, 3, { minRange: 45, stationary: true }),
      unit('armoured_carrier', 'Armoured Carriers', 'mobile', 174, 2, 1100, 12, 128, 48, 2.0, 4.5, 0, 9),
      unit('battle_tank', 'Battle Tank', 'heavy', 470, 1, 3200, 34, 62, 60, 0.4, 3.0, 5, 4),
    ],
    buildings: [
      building('radar_hut', 'Radar Hut', 160, 'A spinning dish that sees trouble coming.'),
      building('blast_wall', 'Blast Wall', 180, 'Reinforced slabs made to soak up explosions.'),
    ],
    walls: walls(3.0, 3.5),
  },
];
