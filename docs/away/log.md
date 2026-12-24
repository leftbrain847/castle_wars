# Log, Castle Wars 0.0.01 (2026-12-23)
One line per merge: time (ET) | lane | repo and PR | what.
15:20 | UI | castle_wars #4 | the HUD's calls and fields in docs/interfaces.md
15:23 | SI | castle_wars #6 | sim core: state, step, save, load, orders from every side
15:28 | SI | castle_wars (match runner) | headless fights, sieges and balance tables
15:27 | EN | castle_wars #3 | enemies give orders like the player: interface
15:29 | EN | castle_wars #13 | EN1 and EN3: waves bought from a purse, same unlocks as the player
15:30 | EN | castle_wars #15 | EN5: eight ages, data and clock only, not wired in
15:25 | MG | castle_wars #9 | paths over ground and round walls, one arrow field per flag
15:27 | MG | castle_wars #10 | fallen walls let attackers in, shut gates don't
15:34 | MG | castle_wars #18 | the real random map, always playable; docs/map.md
15:30 | RN | castle_wars #14 | Camera, touch, smooth motion between sim steps
15:38 | RN | castle_wars #23 | Land, castles, soldiers, shots, dust and light drawn plainly
15:41 | RN | castle_wars #24 | The game runs: title, colour, choose your ground, play (from source)
15:33 | SI | castle_wars #19 | src/sim/game.js: the real game with town and enemies connected
15:38 | SI | castle_wars #22 | SI2 and SI3: squads, fighting, arrows, walls, morale
15:52 | RN | castle_wars #30 | the real map's woods and water; better view for choosing ground
15:35 | BE | 3D_engine #301 | the rig for beasts and machines: one material, a draw per kind
15:42 | BE | 3D_engine #306 | BE5 battle effects: dust, smoke, chips, splashes, arrows, stones
15:43 | BE | 3D_engine #307, #314 | wood grain; timber in the castle's browns
15:52 | RN | castle_wars #36 | townsfolk and caravan carts on screen
15:56 | RN | castle_wars #40 | one-file build with three 0.187.0 and esbuild 0.28.2
15:54 | MG | castle_wars #37 | MG4: where enemy castles can stand
15:58 | MG | castle_wars #42 | MG2: siteReport, live on the choose-your-ground screen
16:04 | MG | castle_wars #44 | MG5: 500 maps tested, and a sheet of map pictures
16:11 | EN | castle_wars #48 | EN4: five bots play the player's side; scripts/bot_report.mjs prints dull and impossible starts
16:19 | EN | castle_wars #54 | first attack at 75 s from the nearer edge, a richer enemy purse, stopped squads sent in again
16:08 | RN | castle_wars #47 | the whole loop: build, fight, lose, start again; build list fixed
15:22 | LA | 3D_engine #291 | land lab: a sample map and camera views to judge ground, water and trees
15:34 | LA | 3D_engine #300 | LA1 and LA3 first versions: terrain, and trees that turn see-through near units
15:49 | LA | 3D_engine #311 | LA5: dig moats, level sites, wear paths while the game runs
15:51 | LA | 3D_engine #304 | LA3 round two: rounder crowns, shadows on slopes, a clean fade
16:00 | LA | 3D_engine #318 | LA4: rocks, reeds, grass tufts
16:36 | EN | castle_wars #65 | EN2: enemy castles go up, grow, raid, and pay a jackpot when they fall
16:31 | MG | castle_wars #56 | better-looking ground: gully ramps, rock faces that can't be climbed, hills, ragged woods
15:44 | SI | castle_wars #27, #32 | the real map and path finder in the game
16:36 | SI | castle_wars #53 | SI4, first half: trebuchets, charges, elephants, rams
16:47 | SI | castle_wars #63 | every squad its own place; idle squads guard the castle
17:03 | EN | castle_wars (gentle start) | softer first four attacks, steeper later; a beginner bot; rich enemies hire better soldiers
17:03 | EN | castle_wars #76 | softer first four attacks, steeper later; a beginner bot; rich enemies hire better soldiers
15:43 | AR | 3D_engine #302 | army renderer: hundreds of men, few draws
16:38 | AR | 3D_engine #323 | army drive: the sim's units, blows on the beat
16:51 | AR | 3D_engine #326 | men standing about vary what they do
16:50 | MG | castle_wars #62 | woods in real groups, slightly taller hills
16:58 | MG | castle_wars (paths) | re-planning after a wall falls takes about half the time
16:55 | LA | 3D_engine #327 | trees and rocks round two after a fresh review
17:05 | KE | status | KE1 to KE5 built, scored, defects fixed; everything left is behind the 3D_engine #295 gate. On wake-ups, ready to land.
17:10 | EN | castle_wars #80 | a count of soldiers really attacking, for the HUD
16:23 | RN | castle_wars #55 | engine ground and woods; each map built once
16:42 | RN | castle_wars #61 | a hill never hides the castle; tap the attack notice to go there
16:53 | RN | castle_wars #66 | engine battle effects
16:56 | RN | castle_wars #70 | licence text in the page; a save that can't be played is dropped
17:10 | LA | 3D_engine #328 | no floating contact shadows at cliff edges
15:20 | UI | castle_wars #4 | the HUD's calls and fields
15:24 | UI | castle_wars #8 | UI1: colour pick and choose-your-ground
15:28 | UI | castle_wars #12 | UI2: tap a squad, plant a flag
15:33 | UI | castle_wars #17 | UI3: build sheet, XP, next attack
15:37 | UI | castle_wars #21 | UI4: crowding, expand, move
15:42 | UI | castle_wars #25 | UI5a: town problems, minimap, pause, last screen
15:46 | UI | castle_wars #31 | UI5b: sound made in code
15:56 | UI | castle_wars #39 | HUD: first reviewer's findings fixed
16:06 | UI | castle_wars #45 | HUD works with the real town; no dead buttons
16:37 | UI | castle_wars #51 | ground words set from real maps
17:04 | UI | castle_wars #72 | expand and move use what the town knows
17:14 | UI | castle_wars #81 | HUD: second reviewer's findings fixed
17:20 | EN | castle_wars #86 | less waiting between the first attacks, measured with SI's halved kill XP
17:24 | AR | status | AR1 to AR5 built. #313, #321, #324 green on today's main, waiting only for 3D_engine #295
15:56 | BE | 3D_engine #317 | a battle sim's units played on the siege kinds
17:01 | BE | 3D_engine #319 | battle effects, second round: arrows, boulders, debris, fire, smoke
15:30 | EC | castle_wars #5, #33, #38 | the town: names and prices, expand and move, then building, townsfolk, crowding, recruits and problems (by 15:55)
16:46 | EC | castle_wars #58 | newcomers slow and stop as homes fill; a small income from homes; only people near the fighting take shelter
17:12 | EC | castle_wars #71 | townsfolk keep out of the water; an inner moat counts as a moat
17:26 | EC | castle_wars #87 | walkways, a clear yurt door, and a town step twice as fast
17:38 | EC | castle_wars #96 | moving a big town keeps everyone housed; small jobs get hands first
17:27 | SI | castle_wars #85 | SI4, second half: garrisons, moat, crocs, ladders, fairer match-ups
17:42 | SI | castle_wars #95 | half the XP for kills; men in a fight keep room between them
17:50 | EN | castle_wars #105 | an attack whose last men are running counts as over; balance checked after SI's half XP
16:55 | MG | castle_wars #67 | paths re-plan about twice as fast when a wall falls
17:41 | MG | castle_wars #93 | ground marks: worn tracks up ramps, tint by height, land past the map's edge
18:02 | EN | castle_wars #110 | guards at home no longer use up an attack's places; an onlooker bot
18:08 | MG | castle_wars #111 | the map is made once; its slow work happens behind the title
18:29 | EN | castle_wars #121 | XP to spare buys better soldiers and castles; the ground is looked over at founding, not in play
18:12 | AR | 3D_engine #313 | spearmen, swordsmen, archers
18:18 | AR | 3D_engine #321 | cavalry
18:25 | AR | 3D_engine #324 | townsfolk, captain, banner carrier
18:26 | LA | 3D_engine #298 | LA2: lakes, rivers and moats of any shape
18:27 | LA | 3D_engine #322 | LA1 round two: layered cliffs, calm ground, a third of the triangles
18:22 | SI | castle_wars #116 | the yurt stays the heart until the keep is done; an army ceiling for enemies
18:39 | SI | castle_wars #122 | squads get where they are sent: no freezing on cliffs or behind walls
18:33 | KE | 3D_engine #294, #303, #305, #309, #312, #316 | the whole castle kit is on engine main: walls, towers, gatehouse, keep, twelve buildings, castle view, carts and caravan. RN can vendor with `--kits=castle`.
18:47 | LA | 3D_engine #330 | see-through trees keep their shape, in one layer
19:37 | EN | castle_wars #142 | attackers climb the ramp before they attack; enemy castles keep clear of the player's squads
17:17 | RN | castle_wars #84 | warmer light, rocks and reeds, darker trees
17:27 | RN | castle_wars #90 | rings on the ground show what you are choosing
17:30 | RN | castle_wars #92 | rubble where castles fell
17:39 | RN | castle_wars #97 | no stutter at the first dust puff
17:48 | RN | castle_wars #100 | tracks up the ramps, land past the map's edge, a door that faces you
18:18 | RN | castle_wars #117 | the start shows the whole wall ring, trees out of the way
18:39 | RN | castle_wars #125 | finished moats are drawn: a dug ditch, water, a bridge that lifts
19:16 | RN | castle_wars #134 | real soldiers, lancers, townsfolk and castles from the engine (replaces #77, closed). Machines, elephants and crocodiles stay plain until the siege kit is on engine main
17:25 | UI | castle_wars #88 | open on strong ground; words for every refusal
17:57 | UI | castle_wars #106 | stop an unfinished job and get XP back
18:00 | UI | castle_wars #107 | army ceiling line on the Army tab
18:26 | UI | castle_wars #118 | the ceiling reads the town's count; the build ring fits the screen
19:01 | UI | castle_wars #130 | the army marches with the carts
19:28 | UI | castle_wars #138 | a long row of squads no longer widens the HUD
17:49 | EC | castle_wars #101 | no thirst beside a lake; the first town problem waits until after the first attack
18:03 | EC | castle_wars #108, #120 | an army as big as the town can feed, shown on the Army tab
18:13 | EC | castle_wars #113 | people want more room in a grander castle
19:09 | EC | castle_wars #133 | every gate can take a gatehouse, so the great castle is always in reach
19:36 | RN | castle_wars #136 | **Day landed: yes.** Full-build snapshot, public, reviewed (pass with nits), `check_day.py` OK. Siege kit not in it
19:38 | RN | castle_wars #140 | lakes with soft shores and foam (in main, not in the snapshot)
18:53 | SI | castle_wars #128 | stone keeps stand up to swords
19:44 | SI | castle_wars #141 | attackers come round by the ramp instead of standing under the cliff
19:40 | LA | 3D_engine #332 | light and shade on the land, lit rims, soft sand, damp waterline
20:06 | SI | castle_wars #153 | first soldiers on firm ground; no more fights that never end
19:43 | BE | 3D_engine #296, #308, #310, #315, #320 | BE1 to BE4: trebuchet, elephant, croc, ram, ladder, ballista, with their second round
19:49 | AR | 3D_engine #333 | soldiers up close: real faces, hands and falls (soldiers, riders and officers baked again)
19:53 | RN | castle_wars #151 | the siege kit: trebuchets, elephants, rams and crocodiles with moving parts
20:05 | KE | 3D_engine #335, #336 | stake fence and gate rebuilt; scaffolding on everything going up; the camp from far away. **RN: vendor at ac833e1 or later** for the final snapshot; no change needed in the game's code.
20:02 | LA | 3D_engine #337 | land: no garbage per frame
20:09 | LA | 3D_engine #334 | leafier tree crowns
20:15 | RN | castle_wars #157 | soldiers with faces, sharpened stakes and a real gate, a camp that reads from far away
20:29 | EN | castle_wars (no hitch) | balance on target by SI's one report; castle sites searched at founding, not at minute 5
20:26 | MG | castle_wars #160 | no more dark stripes from the map's edge to the horizon
20:45 | KE | castle_wars docs/ages/gunpowder_castle.md | plan and sketches: stone castle to gunpowder castle. Nothing built. Three questions for J inside, with defaults.
20:40 | RN | castle_wars #159 | **final snapshot of the day**, public, reviewed (pass with nits), `check_day.py` OK. Built from 7a41f8f, so without #160 and #163
20:51 | RN | castle_wars #171 | leafier trees, and machines that keep full detail (engine bed661c, main only: not in the day's page)
21:17 | RN | castle_wars #176 | **last snapshot of the day**, public, reviewed (pass with nits), `check_day.py` OK. From 5a0d238: #159 plus #160, #163 and engine 30a4e97
21:55 | RN | castle_wars #180 | ready for the ages: the choice reaches the new game, a kind without a figure gets a stand-in
22:44 | MG | castle_wars #172 | land past the edge: shading in 5 ms, was 110
22:36 | LA | 3D_engine #331 | rocks: warm grey, drier tops
22:41 | LA | 3D_engine #350 | hills with a crest and a foot, fuller near trees
