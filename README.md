# Castle Wars

A phone-first castle defense game with toy-soldier armies: pick a color, choose your ground, grow a yurt into a great castle, and hold it.

Plan and look: [docs/spec.md](docs/spec.md), [docs/interfaces.md](docs/interfaces.md), [docs/look](docs/look/README.md).

## Run
```
npm ci
npm run build        # dist/castle_wars.html: the whole game in one file; open it on a phone or in a browser
```

## Test
```
npm test
node scripts/play_through.mjs --page dist/castle_wars.html    # plays the start headlessly and takes pictures (needs Playwright)
node scripts/look.mjs world --q view=game --out look.jpg      # one picture of the drawing code
```

## Deployed
- Live: (link)
- Day snapshot: `YYYY-MM-DD - Project` (frozen; never edited)
- Living version: `live/Project.html` (updated by every later change)

## Ship a sprint day
Set `project` in `sprint.config.json`, then freeze the day's page:
```
node scripts/snapshot.mjs <page.html>            # private
node scripts/snapshot.mjs <page.html> --public   # opts in to the public sprint site
```
Commit `snapshots/` and merge the PR to `main` the same day, before midnight ET: the index's nightly refresh reads only `main`, so a snapshot left in an open PR is a lost day. Then prove it landed from an index_engine checkout: `python tools/check_day.py OWNER/REPO --project "Project" --public` must say `OK`. Public pages still have to pass the refresh's UAT and secret scan.

After the day, changes refresh the living version instead (never a new snapshot):
```
node scripts/snapshot.mjs <page.html> --live    # live/<Project>.html; the homepage tile opens it
```
