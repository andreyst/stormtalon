// Run in the page (shot.mjs --eval "$(cat mortar-test.js)"): fires the walker's mortar at several
// elevations and compares where the bomb lands with where the sight said it would.
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera, h = 1 / 60, out = [];
  for (const u of world.units) u.sleep = true;
  const [cx, cz] = mission.land(380, 380);
  const blast = world.blast.bind(world); let hit = null;
  world.blast = (x, y, z, r, dmg, team, owner, direct) => { if (owner === player && r > 20) hit = { x, y, z }; return blast(x, y, z, r, dmg, team, owner, direct); };
  const step = () => { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); };
  for (const pitch of [-0.35, -0.15, -0.06, -0.02, 0.3]) {
    player.mode = 'walk'; player.m = 0; player.place(cx, cz, 0); player.hammer = 24; player.heavyT = 0; player.aimPitch = pitch;
    for (let t = 0; t < 1; t += h) step();
    const sight = player.mortarAt.clone(), T = player.mortarT, far = player.mortarFar, from = player.pos.clone();
    input.buttons |= 4; step(); input.buttons &= ~4;
    hit = null; let t = 0;
    for (; t < 10 && !hit; t += h) step();
    out.push({ pitch, range: Math.round(Math.hypot(sight.x - from.x, sight.z - from.z)), far, sightSaid: +T.toFixed(2), flew: +t.toFixed(2), missBy: hit ? +Math.hypot(hit.x - sight.x, hit.y - sight.y, hit.z - sight.z).toFixed(1) : null });
  }
  return out;
})()
