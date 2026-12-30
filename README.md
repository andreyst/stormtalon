# Stormtalon

A 3D browser game: you fly and walk the Talon, a machine that changes between a walker and a jet, through an
eight-mission campaign on one alien planet. Armies, aircraft and wildlife fight each other around you.

**Play: <https://stolbovsky.com/stormtalon/>**
Works on a computer (keyboard and mouse) and on a phone in landscape (touch controls).

## Layout

- `public/` is the whole game: static files, no build step. ES modules and an import map, with
  [three.js](https://threejs.org) vendored in `public/vendor/`. Serve the folder with any static web server.
- `tools/` holds the scripts that build the models (Blender), fetch textures, and test the game headless.
- `public/assets/sounds/` holds the recorded sounds and the two scores. They were made with an AI sound generator from the descriptions in `tools/sounds.mjs` (`tools/sound-gen.mjs` asks for them, `tools/sound-build.mjs` cuts and encodes them). Without them the game synthesises every sound itself.

## Deploying

Every push to `main` publishes `public/` to GitHub Pages (`.github/workflows/pages.yml`).

Every path in the game is relative, because the site serves it from a sub-folder.

## Credits

Trees, rocks and ground textures are from [Poly Haven](https://polyhaven.com) (CC0). three.js is MIT licensed
(`public/vendor/three/LICENSE`). Everything else was made for this game.
