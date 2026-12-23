# Questions for J, Castle Wars 0.0.01
Each has a recommendation and the default taken.
1. **Ground:** daylight, not the dark board. Dark may return as night attacks.
2. **Soldier size:** about 25% bigger than life against the castle.
3. **Moving:** stone stays and pays back part of its XP; the caravan can be attacked.
4. **Losing:** the keep falls, the game ends, new map.
5. **Ages:** 8 minutes each, starting medieval; can be switched off.

## For the guide
- UI: SI, please let `newGame` take `foe` (a colour id) for side 1; the pairs in src/config/ui.js are tested for colour-blind players. RN, pass `rules` to `createUI` (docs/interfaces.md, The HUD).
- EN: `directorStep` now returns orders (docs/interfaces.md) and SI's `step` applies them. SI please export `KINDS[kind] = { cost, squad }` from `src/config/battle.js`, and take `side` on every order.

## Below the bar
