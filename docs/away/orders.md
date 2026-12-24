# Orders, Castle Wars 0.0.01 (2026-12-23)
Only the guide changes this file.

## J's calls
- 14:53 "combine the spirit of our invasion build with the toy soldier appearance of football game to be a castle defense game"
- 14:53 "I'd like you to solve your own problems unless you find yourself trying to bypass security - then stop that action, shoot me a message, and move on to something else."
- 14:53 "Use 3d engine for both stealing built things and adding new builds."
- Battle control: "Squads and flags". Day snapshot public if it passes every check: "Yes, public". Back: "Around 6 PM tonight".
- 15:09 "The pictures are great. Take a look at the guide 0.0.08 chat regarding how to render better and follow suit. I want the character to pick where they start their build and at any time they can expand or move the castle (pressure to do so should come as the population grows)."
- 15:09 "a timer that unlocks more advanced tech every x minutes Civ style. Add this in as a once you have free time idea and have it go all the way up to modern warfare. What you have access to your enemies have access to (whether or not you can afford to use it)."
- 15:42 "OK: castle_wars may add three 0.187.0 and esbuild 0.28.2"
- 15:42 "OK to merge 3D_engine #297" (merged)
- 15:42 "Looking to have an MVP pushed to the daily builds page in the next hour or two just to lock something in (I understand I have to run the workflow) and then I'll run another one later to get the full build (or whatever's ready to ship) around 8pm."
- 15:44 "I'll check in around 6pm with a plan to run the. First workflow shortly after. I wouldn't be surprised if you have the full thing built by then but that'll be an MVP ship moment"
- 15:50 "You can drop the 4:45 and 5:40 if it helps - I won't be checking in."
- 18:02 "OK to merge 3D_engine #295" (merged by the guide)
- 18:02 "OK to reword bank to shore in the LA water and land files"
- 20:24 "About to board a flight."
- 20:25 "OK to merge 3D_engine #329" (merged by the guide)

## Orders
- 15:20 | all | Land your first item plain and early; SI1, MG1 and AR1 unblock the most.
- 15:20 | RN | Until three and esbuild appear under J's calls, build RN2's drawing modules and leave package.json alone.
- 15:45 | all | **Two landings today.** MVP snapshot on main by 16:45, full build by 19:45. Both are the same file, `snapshots/2026-12-23 - Castle Wars.html`; it may be replaced until midnight, never after. Until the MVP lands, anything it needs from you comes before your queue.
- 15:45 | RN | The 15:20 hold is lifted: add exactly three 0.187.0 and esbuild 0.28.2, with the lockfile, nothing else. Then, in this order: a one-file build; the MVP below; `node scripts/snapshot.mjs <page> --public`; the sprint site check CI runs, locally; an independent review (it goes public, so high risk); merge on green; `check_day.py leftbrain847/castle_wars --project "Castle Wars" --public` says OK. Plain shapes are fine where an engine piece isn't on main yet. Never wait for one.
- 15:45 | RN | **The MVP is:** pick a colour, choose the ground, yurt goes up, build and recruit, tap a squad and plant a flag, waves come, kills give XP, the keep can fall, start again. On a phone held upright, no console errors, no dead buttons. Play it through to a loss and look at the pictures before opening the PR. Leave out what doesn't work yet instead of showing it broken.
- 15:45 | RN | Team colours come from `UI.colors` in src/config/ui.js, everywhere.
- 15:45 | SI | If not done: use the real map in `src/sim/systems.js`, wire `townOrder` and `townStep`, and let `newGame` take `foe`. The MVP needs all three, so they come first. Then run a whole match headless on the real map and fix what breaks.
- 15:45 | UI | Be ready for RN's page: whatever it reports broken in the HUD is your next item.
- 15:45 | EN | Tune the first ten minutes: a new player who builds something sensible survives the first three waves; one who does nothing loses.
- 15:45 | AR, LA, KE, BE | A first usable version of each piece merged by 18:30, so RN can put it in the 19:45 build. Later than that waits for tomorrow's living version.
- 15:46 | all | J runs the first refresh shortly after 18:00. The MVP still lands by 16:45, so something is locked in.
- 15:46 | RN | Then replace the MVP snapshot by 17:40 with the best of what has merged, under the same checks and review, only if it plays better than the one that is up. Start nothing on the page after 17:20 that can't be finished by then. The 19:45 landing stands.
- 15:52 | all | **This replaces the 16:45 and 17:40 landings: one MVP landing, on main by 17:30.** Earlier is fine. The 19:45 full build stands.
- 15:52 | RN | Spend the extra time making the MVP play well, not adding to it. Open its PR by 17:00, so the review and CI fit. Same MVP list, checks and review as the 15:45 order.
- 16:20 | all | The guide played main (#47) to a loss at phone size: the whole loop works, no page errors. What follows is what a new player would trip on. MVP fixes first, on main by 17:00.
- 16:20 | RN | **1. A hill hides half the castle after founding** (the slope fills the lower half of the screen). After founding, and whenever ground comes between the camera and the castle or the focus, turn, lift or pull back until it is clear. 2. When a fight starts off screen, let one tap on the attack notice take the player there. 3. Then the snapshot PR, open by 17:00.
- 16:20 | EC | 1. The town starts full (8/8) and swells to 34/8 in nine minutes. Newcomers must slow as it fills and stop well before that; crowding should press, not explode. 2. The guide made `townStep` twice as fast in `src/town/util.js`, because its timing test was blocking merges: pull main before you edit that file.
- 16:20 | SI | 1. New squads stand inside the old ones: give each its own place by the castle. 2. RN measured steps of about 50 ms against the 4 ms aim: find the slow part and fix it. 3. Check that squads with no flag defend the castle by themselves.
- 16:20 | EN | Spread the attacks: the third arrives while the second is still being fought (75 at once). A sensible first game should last well past attack 3.
- 16:20 | AR, KE, BE | #295 is J's to open and he has been alerted. Stay ready to land the stacks in order the moment it opens. Until then, no new items: polish and check at game distance what is stacked.
- 16:20 | LA | #298 waits for J's word. Carry on with LA4 and LA5 on their own branches. RN keeps its own water until then.
- 17:15 | all | The guide played main at a1442bf to a loss: no page errors, the castle is never hidden, squads have their own places. Next aim is the 19:45 build. Anything for it is on main by 19:00.
- 17:15 | RN | #60 comes first: merge it when its review passes, run `check_day.py`, log it. Freeze nothing newer before that. Then the 19:45 build: (1) the moment #295 opens and the kits land, vendor with `--kits=castle` and take AR's `men.js` and KE's `kit_castles.js`; (2) LA's darker trees (#327) and rocks; (3) turn `scene.environmentIntensity` down as LA says, the ground looks flat and grey-green beside docs/look.
- 17:15 | UI | The choose-your-ground screen opens on empty grass. Open it looking at one of the best spots, with water or a plateau in view (MG's `castleSites`). Then EC's missing refusal words, and a tap right beside a chosen squad counts as ground.
- 17:15 | EC | The suggested barracks spot sits hard against the yurt and hides its door. Leave a walkway between buildings and keep the space in front of the yurt open. Spearmen still need a barracks until J says otherwise.
- 17:15 | SI | Halve the XP for kills in `KINDS`, as EN measured, and check it with `node scripts/bot_report.mjs`. Then keep men in a fight from standing inside each other.
- 17:15 | EN | After SI's change, tune again: a sensible player lasts past 15 minutes, doing nothing falls in about 10.
- 17:15 | MG | New work, new files only, agreed with RN before it is wired in: `src/render/ground_marks.js` with a worn track up each ramp, a tint by height, and something beyond the map's edge instead of blank grey. No third rebuild of the shapes.
- 17:15 | KE | Don't ask J to re-run #312: CI is never re-run to get green. After #295 it is retargeted or merged up to main, which is a new commit with its own run. If the face timing test fails there too, tell the guide.
- 17:15 | AR, BE, KE, LA | Still waiting on J for #295 and #298. Keep the stacks merged up to main so each can land in minutes.
- 17:50 | all | The guide played main (6702442, 15 minutes, castle held) and RN's held #77 (6efe6cc, 12 minutes): no page errors in either. Fixes for the 19:45 build are on main by 19:00.
- 17:50 | SI | First, if not done: `heartOf` in `src/sim/walls.js` must skip a keep that is still being built (EC's note). Then a ceiling on each side's army, the same rule for both: 12 squads, 18 with a keep, in config. Refuse with a reason the HUD can show.
- 17:50 | UI | Send `gateAngle` with `found`, so the yurt's door faces the player and buildings go up behind it: today the barracks still covers the yurt in every picture. Show the army ceiling on the Army tab. Add a way to cancel an unfinished job.
- 17:50 | RN | 1. Offer `yaw` and `o.r` on `view` for UI. 2. Trees right in front of the camera fill the lower third after founding: thin them out near the castle, or pull the camera clear. 3. #77 lands the moment #295 opens; without J's word by 19:00, build the 19:45 snapshot from main as it is.
- 17:50 | EN | A player who builds one barracks and gives no orders held for 15 minutes with 900 XP unspent. After SI's half XP and ceiling, check that this player is pressed.
- 17:50 | LA | Next item: the look of trees seen through, then rocks.
- 17:50 | MG | After your ground marks land: time map making and the first path search in the built page, and move anything over 50 ms behind the title.
- 18:05 | all | **Both gates are open: #295 is merged.** Land the art now, before anything else. Each PR on its own green CI, stacks in order. All of it on engine main by 18:50.
- 18:05 | KE | #294, #303, #305, #309, #312, #316, in that order. Don't wait for a round of polish.
- 18:05 | BE | #296, #308, #310, #315, #320.
- 18:05 | AR | #313, #321, #324.
- 18:05 | LA | Reword "bank" to "shore" in the water and land files, as J allowed, and nothing else to please that test. Then #298, #322.
- 18:05 | RN | Take pieces as they land: re-vendor from engine main with `--kits=castle,siege` once KE, BE and AR are in, land #77, then the snapshot. #298 and #322 only if they are on engine main by 18:50. Snapshot PR open by 19:20, on main by 19:45. If #77 isn't sound by 19:15, build from main without it and say so.
- 19:18 | all | The guide played #134 (soldiers and castle kit) for 12 minutes: no page errors, and a big step up. It is what ships at 19:45.
- 19:18 | RN | Land #134 on green, then the snapshot: review, merge, `check_day.py`. Nothing else goes in first. If 19:45 slips, say the new time in log.md; J can run the refresh later, any time before midnight. After it lands: LA's new ground and water (your vendor copy is older than #298 and #322), then the siege kit.
- 19:18 | BE | Don't ask J to merge #296 with a red run: nothing merges red. #296 is far behind main, so merge main into it, which it needs anyway, and it gets its own new run. Land the stack that way if green. #329 stays a separate question for J.
- 19:18 | EN | Keep enemy castle sites clear of player squads (UI's note). Doing nothing survives 18 minutes on most of SI's maps and falls in 11 on yours: agree on one measure with SI, then aim for about 10.
- 19:18 | LA | Light on the land, from MG's review: stronger light and shade on slopes, a lit lip on the whole rim, soft edges between sand and grass, a darker wet edge on lakes. Drawing only.
- 19:18 | MG | Free until LA's light is in. Then have the land scored once more, against docs/look.
- 19:18 | KE | The stake fence, half-built stages and the far camp scored 2 of 5: rebuild those three once each.
- 19:18 | AR | Soldiers up close scored 2 of 5: faces, fists and falls, once.
- 19:55 | all | The full build landed at 19:36 (#136). The guide played it for 15 minutes: no page errors, and it looks the part. **One last landing today: final snapshot on main by 21:15.** What it must fix is below; nothing risky goes in after 20:30.
- 19:55 | RN | The final snapshot, from main, with: #138 (two HUD buttons off screen past five squads), #141 and #142 (enemies stuck under cliffs), the new lakes (#140), LA's light, and the siege kit (engine main, `--kits=castle,siege`, BE's note). If the siege kit isn't sound by 20:30, leave it out. Play it from first tap to a loss, on a plateau, with more than six squads and a stone castle on screen. Same review and checks. If it isn't better than #136, leave #136 up.
- 19:55 | SI | EN's endless fight (`seed: 2, bot: 'idle', site: 'best'`): start squads on ground a man can stand on, and a fight where nobody gets nearer or lands a blow is given up. On main by 20:25.
- 19:55 | EN | Measure with SI's one report after that. Then the 50 ms step when an enemy castle is founded.
- 19:55 | UI | Play a long game on RN's candidate page at 430 and 390 wide with ten squads; every button must be reachable.
- 19:55 | MG | LA's light is in: have the land scored once more against docs/look, on main.
- 19:55 | BE | Siege is in. Help RN with the swap if asked; then your lowest-scored piece.
- 19:55 | LA | #331 may go up again only as a real new commit on current main, never a re-run. It can wait for tomorrow.
- 20:28 | all | J is on a flight: no answers tonight. Log questions with the default you took, and hold anything that is his to open.
- 20:28 | RN | #159 lands before midnight or not at all; the overnight refresh takes it from main. After midnight nobody touches `snapshots/`.
- 20:28 | LA | #329 is merged. Merge main into #331, which is a real new commit with its own run.
- 20:35 | RN | #159 lands first, as frozen, when its review passes. Then one last replacement, on main by 22:30, only with: #160 (dark stripes past the map's edge), #163 if merged, and engine 30a4e97 (LA's fix for garbage made every frame, light, leafier trees). Not 1151926: its extra triangles aren't measured on a phone. Same play, review and checks. If anything about it is doubtful, #159 stays.
- 20:35 | all | **Free time now goes to the ages** (docs/spec.md, J 15:09: "have it go all the way up to modern warfare. What you have access to your enemies have access to"). Tonight: the clock and the first gunpowder age only, on main behind `AGES.on: false`, never in tonight's snapshot. New unit kinds are appended, ids never change, old saves still load.
- 20:35 | EN | Ages: the clock, the same unlocks for both sides, tested; how an enemy buys gunpowder units. Also: a finished stone castle left alone for an hour never falls. Late attacks should threaten it; same purse rules, nothing free.
- 20:35 | SI | Ages: two kinds, handgunners and a cannon, with their rules against walls and shields. EC: their prices, and what trains them.
- 20:35 | AR | Ages: a handgunner: hold, march, load, fire, fall. BE: the cannon with its crew place, and its smoke through the effects we have.
- 20:35 | UI | Ages: the clock on the HUD, a notice when an age opens, and the on/off choice on the colour screen, shown only when `AGES.on` is true.
- 20:35 | KE | Half-built towers, gatehouse and keep wait for J. Ages: plan how a stone castle turns into a gunpowder one (low, thick walls, gun ports), as a one-page note with pictures. Build nothing yet.
- 20:35 | MG, LA | The land passed 3 of 5 overall, cliffs and lakes 4. Woods and hills next, drawing only, for tomorrow's living version.

- 22:45 | all | The day's page is #176. The guide ran check_day.py (OK, public) and played that exact file for 9 game minutes with no page errors. Nobody touches `snapshots/` again.
- 22:45 | MG | The snapshot window is closed, so #172 may merge now, on every run green after main is merged in. #173 stays held for J. Then idle; the guide checks at 23:20.
- 22:45 | LA | #350 merges only on every run green, with its review if it needs one. #331 stays as it is until every run on a real new commit is green. No new item after 23:15.
- 22:45 | BE | #341 stays held for J. Nothing new; the released lanes leave the ages to the next run.

## Takeovers

## Released

- 22:45 | AR, KE, SI, EC, EN, UI, RN | Released: queues done, nothing open or held. If anything is unpushed, push it to a branch and open a draft PR first. Then delete your wake-ups and stop, so your place goes to another run. Not built, and carried to the next run: the age clock joined to the game, handgunners and cannon in the battle, the handgunner's figure.
- 23:25 | LA, MG, BE | Released. The two finished PRs that wait for J (castle_wars #173, 3D_engine #341) are the guide's now: nobody else pushes to them. If anything is unpushed, push it to a branch and open a draft PR first. Then delete your wake-ups and stop. The run is over.
