// Run in the page (shot.mjs --eval "$(cat lead-test.js)"): fires the guns at a fighter crossing at a
// steady speed, first with the crosshair held on the lead circle, then with it held on the fighter itself.
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera, h = 1 / 60, out = [];
  for (const u of world.units) u.sleep = true;
  const [cx, cz] = mission.land(380, 380);
  let hits = 0; world.onHit = () => { hits++; };
  for (const [mode, dist, onLead] of [['walk', 450, true], ['walk', 450, false], ['walk', 800, true], ['jet', 500, true], ['jet', 500, false], ['walkmove', 450, true]]) {
    const jet = mode === 'jet';
    player.alive = true; player.hp = 1000; player.energy = 100;
    if (jet) { player.mode = 'jet'; player.m = 1; player.pos.set(cx, 400, cz - 1500); player.vel.set(0, 0, 130); player.aimYaw = 0; player.aimPitch = 0; }
    else { player.mode = 'walk'; player.m = 0; player.place(cx, cz, 0); }
    const t = world.add('fighter', 1, player.pos.x - 500, player.pos.z + dist, { alt: 150 });
    t.sleep = true; t.invulnerable = false; t.hp = t.maxHp = 1e6; t.pos.y = player.pos.y + (jet ? 0 : 120); t.vel.set(118, 0, jet ? 130 : 0);
    hits = 0; let shots = 0, locked = 0, n = 0;
    const fire = world.shots.fire.bind(world.shots); world.shots.fire = (...a) => { if (a[2] === player) shots++; return fire(...a); };
    for (let time = 0; time < 6; time += h) {
      t.pos.addScaledVector(t.vel, h); t.sync();
      if (mode === 'walkmove') input.keys.add('KeyA');
      const aimAt = onLead && player.leadT ? player.leadAt : t.pos;
      const dx = aimAt.x - cam.position.x, dy = aimAt.y - cam.position.y, dz = aimAt.z - cam.position.z;
      player.aimYaw = Math.atan2(dx, dz); player.aimPitch = Math.atan2(dy, Math.hypot(dx, dz));
      if (time > 1) { input.buttons |= 1; n++; if (player.lock === t) locked++; }
      player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame();
    }
    input.buttons &= ~1; input.keys.delete('KeyA'); world.shots.fire = fire;
    out.push({ mode, dist, aim: onLead ? 'lead circle' : 'target', shots, hits, lockHeld: Math.round(100 * locked / n) + '%' });
    world.destroy(t, null);
  }
  return out;
})()
