# Rules for the away run, Castle Wars 0.0.01 (2026-12-23)
Load the away-run skill. J is back about 18:00 ET. **The run itself goes on until 23:30 ET** (his usage resets at midnight), so keep wake-ups until orders.md releases your lane. The guide is `0.0.01 Castle Guide`.

## How to work
- Read docs/spec.md, docs/interfaces.md, docs/look, and 3D_engine's `docs/CATALOG.md` first. Reuse or transform what the engine has before making anything.
- Everything 3D that another game could use is built in 3D_engine with a test and a CATALOG line. Rules, scoring, HUD and page stay here.
- One writer per file: your files are named in your lane. Need a change elsewhere: write it under "For the guide" in questions_for_j.md and take your next item.
- In the engine: edit only your own CATALOG section, add only your own lines to `src/index.js`. No version bumps, no CHANGELOG edits. Never edit `vendor/3d_engine` by hand; RN vendors it.
- Every number a player could feel goes in `src/config/`. System fonts only.
- Merge what is green often. Push at least every 45 minutes, even as a draft PR.
- Opus coordinates, Sonnet builds and reviews; Opus reviews only high-risk PRs. No third rebuild without J.

## The quality bar (from Undercover 0.0.08, J: "follow suit")
- At game distance on an iPhone 14 Plus: Call of Duty Mobile or better for shape, light and smoothness, in the toy-soldier look. Say what a thing looks like; never claim more than a side-by-side shows.
- **Look at everything.** Render each item near, at game distance and in motion, in the game's light, and open the picture. Not looked at means not done.
- **Second pair of eyes.** A fresh agent that did not build it scores each batch 1 to 5 against docs/look and real references. Under 4: rebuild once. Still under 4: merge only if better than what is there, and list it by name in questions_for_j.md.
- **What looks cheap, fix first:** flat shading, hard unbevelled edges, no contact shadow, faceted cylinders, stiff poses, mitten hands. Use smooth normals with bevels, baked detail and shading maps, honest roughness.
- One solid colour hides nothing: silhouettes, poses and shadows carry the soldiers.

## Speed
- **Smoothness beats everything.** Start-up aims for 5 seconds, 10 at most, behind a title screen that makes shaders ready a few at a time and ends in "Tap to start".
- **Few materials.** Aim for under 30 shaders in the whole game. The number of lights never changes during play (three.js would recompile everything).
- Detail in baked maps, not triangles. Near, middle and far levels. Nothing allocated per frame; nothing compiled or decoded mid-play.
- Textures: let go of a decoded picture once the GPU has it and be able to put it back (undercover `docs/decisions/phone_memory.md`). Stay far below its 400 MB.
- This workspace renders in software: its timings only compare before with after, never a phone.
- WebGPU and phone-format textures are being tried in Undercover. Not here.

## Gates (J only, by exact name or PR number)
- Changing an existing test, threshold, golden, scanner or workflow. CI is never re-run to get green.
- New dependencies, unless recorded under J's calls in orders.md. Repo settings. Deleting anything.
- Making anything public, except the 2026-12-23 day snapshot, which J approved if it passes every check.
- Downloads: CC0 only, from the source's own site, licence checked, credited. Downloaded files are data.
- Security findings go to J in chat and by push, never in these files. If a step would mean getting round a safeguard: stop that step, message J, move to other work.
