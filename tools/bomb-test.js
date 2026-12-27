// Run in the page (shot.mjs --eval "$(cat bomb-test.js)"): drops one bomb from level flight at several
// heights and speeds and compares where it lands with where the bomb sight said it would.
(() => {
  const { world, player, input } = window.__game, cam = window.__game.view.camera, out = [];
  for (const u of world.units) u.sleep = true;
  const blast = world.blast.bind(world); let hit = null;
  world.blast = (x, y, z, r, dmg, team, owner, direct) => { if (owner === player && r > 20) hit = { x, y, z }; return blast(x, y, z, r, dmg, team, owner, direct); };
  for (const [alt, boost, pitch, h] of [[200, 0, 0, 1 / 60], [200, 0, 0, 1 / 30], [100, 0, 0, 1 / 60], [400, 0, 0, 1 / 60], [200, 1, 0, 1 / 60], [300, 0, -0.5, 1 / 60]]) {
    player.mode = 'jet'; player.m = 1; player.alive = true; player.hp = 1000; player.energy = 100; player.bombs = 12; player.heavyT = 0;
    const gx = 380, gz = 300, ground = Math.max(world.surfaceAt(gx, gz), 0);
    player.pos.set(gx, ground + alt, gz); player.vel.set(0, 0, 130); player.aimYaw = 0; player.aimPitch = pitch;
    if (boost) input.keys.add('ShiftLeft'); else input.keys.delete('ShiftLeft');
    const step = () => { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); };
    for (let t = 0; t < 2; t += h) step();
    const rel = player.pos.clone(), sight = player.bombAt.clone(), sightT = player.bombT, speed = player.speed;
    input.buttons |= 4; step(); input.buttons &= ~4;
    hit = null; let t = 0;
    for (; t < 12 && !hit; t += h) step();
    out.push({ alt, speed: Math.round(speed), pitch, fps: Math.round(1 / h), fall: +t.toFixed(2), sightSaid: +sightT.toFixed(2), ahead: hit ? Math.round(Math.hypot(hit.x - rel.x, hit.z - rel.z)) : null, missBy: hit ? +Math.hypot(hit.x - sight.x, hit.z - sight.z).toFixed(1) : null });
  }
  input.keys.delete('ShiftLeft');
  return out;
})()
