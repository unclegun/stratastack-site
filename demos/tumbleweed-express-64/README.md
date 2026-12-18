# Tumbleweed Express 64

A standalone first-person demake of the original Unity game. This iteration replaces the generic train with the original engine, freight, and caboose FBX models and textures, adds original speeder and dirigible models, and restores the wood-and-brass battle panel, car icons, weapon icons, logo, reticles, terrain texture, and cannon sound.

## Run and verify

From the site repository root:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/demos/tumbleweed-express-64/`. Use HTTP, not `file://`, because modules, models, and textures are loaded as local web resources. Deployment remains a plain static directory; no server-side runtime or CDN is required.

From this directory, `npm test` runs simulation, gameplay-rule, and model-loading tests; `npm run check` checks JavaScript syntax. Neither command requires installation because the renderer dependency is bundled. To rebuild the vendor bundle, run `npm install` and `npm run build:vendor`.

## Play

The locomotive faces forward. The player turret and elevated camera sit at the rear edge of the caboose roof, opening up the view along the train.

- Drag or use WASD/arrow keys to aim; hold Space or FIRE to shoot.
- Keys 1–4 select cannon, flame, TNT, or Tesla. Each has different range, damage, heat, and firing cadence; TNT deals splash damage.
- Select a train car, then press R or ASSIGN ENGINEER to transfer the engineer. Repairs happen automatically and cannot revive a destroyed car.
- The freight marshal operates its cannon automatically. Looters steal cargo from the freight car.
- B toggles boost. Five kills earn a repair combo; Q activates it.
- Destroy both generators at the blockade and deliver at least 101 of 200 supplies. Engine destruction ends the run.
- C looks ahead; Escape pauses/resumes. Sound is opt-in.

## Source and assets

`src/game.js` contains the simulation, input, HUD, and original software-renderer fallback. `src/world.js` loads and renders FBX models using Three.js. `src/rules.js` isolates the original armor, repair, cargo, and crew rules.

`assets/sources.json` maps every shipped asset to its original Unity path. FBX files are unchanged; image derivatives are resized to web-appropriate resolutions, and TGA textures are converted to PNG. Regenerate assets on macOS with:

```sh
python3 tools/sync-original-assets.py /path/to/tumbleweed-express
```

Original art remains attributed to its original project; this update does not assign it a new license. Three.js 0.187.0 is bundled locally under its MIT license (`THREE-LICENSE.txt`); bundled dependency notices are retained in `vendor.js`.

## Scope and validation

This is one replayable Cactus Plains mission, not a full campaign port. Weapons are available from the start; earnings are a run score, not a persistent shop balance. Track scenery, generator props, and the visible weapon overlay are simplified. The software fallback uses simplified geometry when WebGL is unavailable.

Automated tests cover original model/texture resolution, scene updates without a GPU, delivery thresholds, armor, healing, crew transfers, pause guards, weapon heat, restart, and blockade failure/recovery. Desktop Chrome rendering was inspected with the original models loaded. Full touch-device playtesting and campaign-level balance are still follow-up work.
