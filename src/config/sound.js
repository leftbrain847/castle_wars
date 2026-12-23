// Every sound, made in code: no files. Toy soldiers clack, stones thud, the horn warns.
// A layer: wave ('noise' or an oscillator), f: [from, to] Hz, s: seconds, g: loudness, at: delay, pass: [filter, Hz, Q], rise: seconds to full.
const horn = (f, at, s, g = 0.2) => [
  { wave: 'sawtooth', f: [f * 0.985, f], s, g, at, rise: 0.05, pass: ['lowpass', f * 4.5, 0.8] },
  { wave: 'triangle', f: [f * 0.985, f], s, g: g * 0.9, at, rise: 0.05 },
];
const note = (f, at, s = 0.34, g = 0.13) => ({ wave: 'triangle', f: [f, f], s, g, at, rise: 0.008 });
const clack = (f, at, g = 0.16) => [{ wave: 'triangle', f: [f, f * 0.55], s: 0.045, g, at }, { wave: 'noise', f: [1, 1], s: 0.022, g: g * 0.8, at, pass: ['bandpass', f * 2.1, 1.6] }];

export const SOUND = {
  key: 'castle_wars_sound', volume: 0.75, voices: 18,
  far: { full: 0.6, none: 2.6 }, // in screens from what you are looking at: full loudness inside the first, silent past the second
  quiet: 0.04,                   // anything softer than this is not played
  // boost: evens the short knocks out against the long horn, by measured peak.
  // near: heard only when it happens near where you look. gap: least seconds between two of the same.
  sounds: {
    clash: { boost: 3.4, near: true, gap: 0.07, vary: 0.22, layers: clack(1150, 0, 0.15) },
    arrow_loose: { boost: 5, near: true, gap: 0.09, vary: 0.15, layers: [{ wave: 'noise', f: [1, 1], s: 0.13, g: 0.1, pass: ['bandpass', 1500, 2.2], rise: 0.02 }] },
    arrow_hit: { boost: 2.8, near: true, gap: 0.07, vary: 0.2, layers: [{ wave: 'triangle', f: [340, 150], s: 0.06, g: 0.17 }] },
    wall_hit: { boost: 2.6, near: true, gap: 0.12, vary: 0.12, layers: [{ wave: 'sine', f: [130, 46], s: 0.26, g: 0.42 }, { wave: 'noise', f: [1, 1], s: 0.2, g: 0.2, pass: ['lowpass', 620, 0.7] }] },
    building_hit: { boost: 2.6, near: true, gap: 0.14, vary: 0.15, layers: [{ wave: 'triangle', f: [210, 90], s: 0.14, g: 0.25 }, { wave: 'noise', f: [1, 1], s: 0.1, g: 0.14, pass: ['lowpass', 1200, 0.7] }] },
    keep_hit: { boost: 2.8, gap: 0.5, vary: 0.05, layers: [{ wave: 'sine', f: [110, 42], s: 0.36, g: 0.42 }, { wave: 'noise', f: [1, 1], s: 0.24, g: 0.18, pass: ['lowpass', 480, 0.7] }] },
    breach: { boost: 1.5, gap: 1, layers: [{ wave: 'noise', f: [1, 1], s: 1.1, g: 0.42, pass: ['lowpass', 420, 0.8] }, { wave: 'sine', f: [92, 34], s: 0.8, g: 0.45 }, ...clack(420, 0.2, 0.2), ...clack(360, 0.36, 0.17), ...clack(300, 0.55, 0.14)] },
    building_down: { boost: 1.4, gap: 0.6, layers: [{ wave: 'noise', f: [1, 1], s: 0.7, g: 0.3, pass: ['lowpass', 700, 0.8] }, ...clack(520, 0.1, 0.2), ...clack(430, 0.24, 0.16), ...clack(380, 0.4, 0.12)] },
    death: { boost: 1.6, near: true, gap: 0.1, vary: 0.2, layers: [...clack(780, 0, 0.13), ...clack(620, 0.07, 0.1), ...clack(540, 0.15, 0.07)] },
    broken: { gap: 1.5, layers: [note(392, 0, 0.2), note(311, 0.15, 0.34)] },
    rallied: { gap: 1.5, layers: [note(392, 0, 0.18), note(523, 0.13, 0.34)] },
    attack_coming: { gap: 4, layers: [...horn(196, 0, 0.42), ...horn(261.6, 0.44, 0.95)] },
    attack_over: { gap: 4, layers: [note(392, 0), note(494, 0.13), note(587, 0.26), note(784, 0.4, 0.7)] },
    age_opened: { gap: 4, layers: [note(294, 0, 0.9), note(440, 0.1, 0.9), note(587, 0.2, 0.9), note(740, 0.32, 1.2)] },
    founded: { gap: 1, layers: [...clack(300, 0, 0.26), note(262, 0.12, 0.5), note(392, 0.22, 0.5), note(523, 0.34, 0.9)] },
    built: { gap: 0.4, layers: [...clack(700, 0, 0.2), note(523, 0.08, 0.2), note(659, 0.2, 0.4)] },
    expanded: { gap: 1, layers: [note(392, 0, 0.3), note(523, 0.14, 0.6)] },
    moved: { gap: 1, layers: [note(392, 0, 0.3), note(523, 0.14, 0.3), note(659, 0.28, 0.7)] },
    enemy_castle: { gap: 4, layers: horn(164.8, 0, 1.1) },
    castle_fallen: { gap: 4, layers: [...horn(196, 0, 0.26), ...horn(293.7, 0.28, 0.9)] },
    recruited: { gap: 0.3, layers: [0, 0.09, 0.18, 0.34].map((at) => ({ wave: 'triangle', f: [190, 120], s: 0.09, g: 0.24, at })) },
    lost: { gap: 9, layers: [...horn(220, 0, 0.6), ...horn(196, 0.6, 0.6), ...horn(146.8, 1.2, 1.7)] },
    won: { gap: 9, layers: [...horn(196, 0, 0.26), ...horn(261.6, 0.28, 0.26), ...horn(329.6, 0.56, 0.26), ...horn(392, 0.84, 1.4)] },
    tap: { boost: 3, gap: 0.03, layers: clack(1500, 0, 0.07) },
    flag: { boost: 2.6, gap: 0.05, layers: [...clack(520, 0, 0.2), { wave: 'noise', f: [1, 1], s: 0.16, g: 0.06, at: 0.05, pass: ['bandpass', 900, 1.2], rise: 0.04 }] },
    build: { gap: 0.05, layers: [...clack(640, 0, 0.22), ...clack(700, 0.15, 0.2), ...clack(620, 0.3, 0.22)] },
    no: { boost: 1.2, gap: 0.4, layers: [note(220, 0, 0.12, 0.12), note(196, 0.12, 0.2, 0.12)] },
    trouble: { gap: 3, layers: [note(659, 0, 0.22), note(554, 0.16, 0.22), note(659, 0.32, 0.4)] },
  },
  orders: { flag: 'flag', build: 'build', expand: 'build', move: 'build', solve: 'build' }, // the sound of giving an order
};
