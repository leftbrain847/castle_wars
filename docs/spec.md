# Castle Wars: what we are building
J's words, 2026-12-23, are in docs/away/orders.md. This is the plan they add up to. All numbers live in `src/config/`.

## The loop
1. Pick a colour. A large random map is made from a seed.
2. **Choose where to start.** Pan the map; each spot shows its ground: height, water, room to grow, forest, ways in. Plant the yurt.
3. Townsfolk build what you choose. Attacks come every few minutes: small, then large.
4. Kills give XP. Spend it inside the walls or on the battlefield.
5. Enemy castles appear on the map. Take one for a jackpot.
6. If the keep falls, the game ends and a new map starts. The game saves on the device.

## Ground matters
- High ground: more range and sight, slower climbs for attackers. Water next to the castle: a moat, fewer fires, no thirst.
- **The best spots are small.** A plateau is strong but fills up, which is what makes expanding or moving a real decision.

## Expand or move, at any time (J)
- **Population pressure:** people need homes, and homes need flat ground inside the walls. As the town fills, crowding rises: slower building, more town problems, no new recruits when full. The game shows it plainly and suggests the two ways out.
- **Expand:** draw the next wall ring outward. The old ring stays as an inner wall.
- **Move:** pick a new site. Portable things (tents, yurt, stores, siege engines) pack onto carts. Stone stays behind and pays back part of its XP. The caravan walks there and can be attacked on the way. Allowed at any time except while enemies are inside the walls.

## The castle's stages
Yurt and tents, stake fence, palisade and wooden watchtowers, stone wall and gatehouse, keep, moat with crocs, great castle.

## Battle: squads and flags
Tap a squad, plant a flag, it marches and fights by itself. Squads hold formation, pick targets, fall back when broken. Infantry, archers, trebuchets first; then cavalry; then elephants.

## Townsfolk and problems
They roam, carry, build and repair. Problems (fire, thirst, sickness, theft, a feud, a festival) want a little XP. Never during a large attack, never more than one at a time.

## Fair enemies
Every enemy has its own XP purse and the same unlock list as the player at that moment. It fields only what it can pay for. No free units, no hidden bonuses; difficulty changes the purse.

## Free-time idea: the ages (J)
A clock opens a new age every few minutes, Civ style, for everyone at once: medieval, high medieval, early gunpowder, muskets, industrial, First World War, Second World War, modern. What you can use, your enemies can use, whether or not either can afford it. Build it as data first (`src/config/ages.js`); art only after the medieval game is good. Default 8 minutes an age, with a setting to turn it off.
