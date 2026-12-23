# The look (J, 2026-12-23: "The pictures are great")
`1_landscape.jpg`, `2_castle.jpg`, `3_battle.jpg` are the target. Match or beat them on a phone.
- **People, animals, flags, crocs, elephants:** one solid team colour, plastic: roughness 0.42, metalness 0.02 (football_game `src/game/toy.ts`). Blue `#2f6fde` v red `#d8432f` by default.
- **Buildings:** muted tone of the team colour: stone about 74% towards `#c3beb2`, roofs and wood muted too. Bright colour is for living things and flags.
- **Ground:** daylight, quiet and matte (olive, sand, pale rock), so the armies pop. Water looks like water.
- **Trees:** solid far away, see-through near units and where the player is looking.
- **Units:** drawn about 25% bigger than life against the castle, so they read on a phone (guide's default, J may change it).
- `mock/` is the throwaway code behind the pictures. Borrow shapes, poses and colours from it. It is too heavy to ship: 13,000 triangles a soldier, no levels of detail.
