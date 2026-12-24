# How a stone castle becomes a gunpowder one
Plan only, lane KE, 2026-12-23. The pictures are throwaway sketches drawn with the castle kit's own pen. Nothing here is built.

| Today | 1. The gun wall (Early Gunpowder) | 2. Angled bastions (same age, bought one by one) |
|---|---|---|
| ![today](1_today.jpg) | ![gun wall](2_gun_wall.jpg) | ![bastions](3_bastions.jpg) |

**The idea in one line:** tall and thin becomes low and thick. High walls are easy to hit and fall outwards; low sloped ones take the shot and leave room for guns on top. (General knowledge, not looked up for this note.)

## What the player sees
| Piece | Becomes |
|---|---|
| Wall, 7.2 m high, 1.7 m thick | 4.4 m high with a sloped face, a thick rounded parapet, a gun in every gap and a plank gun floor behind |
| Round tower, 11 m and a cone roof | A squat drum, about 5 m, guns on the roof and three gun ports low down |
| Gatehouse | The same gate between two drums. The drawbridge stays |
| Keep | Stays the tallest thing on the map, but loses its roofs and gets a gun deck |
| Tower on a corner | For the price of an Angled Bastion, an arrowhead with a flag, so guns cover the foot of the walls on both sides |

Blue roofs go and grey spreads out, so a gunpowder castle reads as a different thing from across the map. Houses, market and the rest do not change in this age.

## How the change happens
- **Paid for, never automatic.** When the age opens, "Gun wall" appears as the next wall after stone, for both sides. The `ages.js` rule that old stone takes 1.5 times siege damage is the push to buy it.
- **In place.** Same ring, same corners, same gate. The old wall stands until the new one is 35% up, which `castleView` already does.
- **No house moves.** Houses may stand 1.2 m from the wall line, so all the extra thickness goes outwards, up to the moat's edge 2 m out.
- **Bastions stand in the moat** (![above](4_from_above.jpg)). In the sketch the tips nearly touch the far bank: pull them in by about a metre.

## What it needs
| Lane | Work |
|---|---|
| KE | `gun_wall` as a fourth kind in `walls.js` (wall, corner, gate); `drum` and `bastion` in `towers.js`; a keep without roofs. Three levels, damage and build steps as now. `userData.guns` beside `posts`, so crews and smoke know where to stand |
| EC | `gun_wall` added at the end of `WALL_ORDER`; Angled Bastion as a building that takes a tower's place |
| SI | Which wall guns fire, and what a lower wall means for ladders and height bonus. Guns can start as looks only |
| LA | Nothing, if the bastions' feet go down into the water |
| BE | The wall gun, a smaller sibling of the field cannon |

**Cost to draw:** no new shader and no new texture expected. Counted without people and houses, full near detail: today's castle 67,370 triangles, the gun wall sketch 30,834, the bastion sketch 23,902. The sketches have no damage, no moving gate parts and rough edges, so the built one will land somewhere between.

## Questions for J (default in bold)
1. Gun wall bought like any wall, or does stone change by itself when the age opens? **Bought.**
2. Bastions one by one, or all at once with the wall? **One by one: each is a choice.**
3. Should the keep lose its roofs? **Yes. It is the clearest sign that the age has changed.**

## Risks
- The great castle has no gunpowder form here. Default: it keeps its spires, as the old palace inside the new walls.
- Half-built towers scored 2.5 of 5 for their flat stone tops. Drums have flat tops when finished too, so guns, parapet and crew have to carry the difference.
- Later ages (Earth Rampart, pillboxes, bunkers) are not planned here.
