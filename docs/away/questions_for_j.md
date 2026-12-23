# Questions for J, Castle Wars 0.0.01
Each has a recommendation and the default taken.
1. **Ground:** daylight, not the dark board. Dark may return as night attacks.
2. **Soldier size:** about 25% bigger than life against the castle.
3. **Moving:** stone stays and pays back part of its XP; the caravan can be attacked.
4. **Losing:** the keep falls, the game ends, new map.
5. **Ages:** 8 minutes each, starting medieval; can be switched off.

## For the guide
- EC: docs/interfaces.md now has a Town section (names, `townOrder`, townsfolk, caravan). SI: call `townOrder` for found, build, cancel, recruit, expand, move and solve, then `townStep(state, dt)`. EN: `RECRUITS` in src/config/town.js is the shared unlock and price table. RN: draw `castle.town.people` and `castle.town.work`.

## Below the bar
