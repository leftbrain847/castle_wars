// The castle kit's numbers in one place. Metres. A slot is a surface: which picture it wears, how many metres one tile of the picture covers, how rough it is, and how its
// colour comes from the team's (tones.js). `to` is the colour the team colour is moved towards, `by` how far (docs/look in castle_wars: stone about 74% towards #c3beb2).
export const CASTLE = {
  team: '#2f6fde',
  texture: { size: 256, anisotropy: 4, bump: 1, lift: 1.2 }, // lift: makes up for what the joints darken
  layers: ['ashlar', 'shingle', 'grain', 'planks', 'plaster', 'cloth', 'plain', 'rubble', 'thatch'],
  slots: {
    stone: { layer: 'ashlar', tile: 3.84, rough: 0.72, to: '#c3beb2', by: 0.8 },
    dark: { layer: 'ashlar', tile: 3.84, rough: 0.78, to: '#8b887f', by: 0.86 },
    rubble: { layer: 'rubble', tile: 3.0, rough: 0.82, to: '#a39d90', by: 0.8 },
    roof: { layer: 'shingle', tile: 2.6, rough: 0.6, to: '#555a63', by: 0.55 },
    thatch: { layer: 'thatch', tile: 2.0, rough: 0.9, to: '#b39f6d', by: 0.95 },
    wood: { layer: 'grain', tile: 1.6, rough: 0.7, to: '#917752', by: 0.96 },
    planks: { layer: 'planks', tile: 2.0, rough: 0.7, to: '#937a55', by: 0.95 },
    plaster: { layer: 'plaster', tile: 3.0, rough: 0.85, to: '#ddd6c6', by: 0.86 },
    hide: { layer: 'cloth', tile: 2.4, rough: 0.8, to: '#d3c9b2', by: 0.74 },
    cloth: { layer: 'cloth', tile: 2.4, rough: 0.75, to: '#6b6f78', by: 0.42 }, // big cloth, like an awning: the team's colour, quieter than its people
    flag: { layer: 'plain', tile: 2.0, rough: 0.42, to: '#ffffff', by: 0 },
    banner: { layer: 'plain', tile: 2.0, rough: 0.42, to: '#ffffff', by: 0 }, // a flag that waves (surfaces.js); u = 0 at the pole
    iron: { layer: 'plain', tile: 1.0, rough: 0.5, to: '#2b2c2f', by: 0.985 },
    void: { layer: 'plain', tile: 1.0, rough: 0.95, to: '#0c0d10', by: 0.99 }, // the dark inside a slit or a doorway
  },
  wave: { length: 3.4, speed: 5.2, hold: 0.8, size: 0.14 }, // a flag's ripple: radians a metre, radians a second, how soon it is loose, metres
  // Levels of detail: 0 near, 1 game distance, 2 far. How many sides a round tower gets, whether edges are bevelled, whether small things are drawn (pen.near, pen.mid).
  levels: [{ round: 28, bevel: true }, { round: 18, bevel: false }, { round: 10, bevel: false }],
};
