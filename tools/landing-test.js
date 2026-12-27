// Run in the page (shot.mjs --eval "$(cat landing-test.js)"): lands the jet at several speeds and descent
// angles, and drops the walker from several heights. Reports damage, how far and how long it runs on
// after touching down, and the largest change in speed and height between two frames (smoothness).
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera, h = 1 / 60, out = [];
  for (const u of world.units) u.sleep = true;
  // The flattest long strip of dry land, to land along +Z.
  let cx = 0, cz = 0, best = 1e9;
  for (let x = -2600; x <= 2600; x += 200) for (let z = -2600; z <= 1600; z += 200) {
    let lo = 1e9, hi = -1e9;
    for (let dz = -400; dz <= 1100; dz += 50) { const g = world.surfaceAt(x, z + dz); lo = Math.min(lo, g); hi = Math.max(hi, g); }
    if (lo > 3 && hi - lo < best && !world.units.some((u) => Math.abs(u.pos.x - x) < 500 && u.pos.z > z - 900 && u.pos.z < z + 1500)) { best = hi - lo; cx = x; cz = z; }
  }
  const step = () => { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); };
  const settle = (label, hp0) => {
    // From touchdown: run on until it has stopped.
    let dmg = null, t = 0, x0 = null, z0 = null, maxDv = 0, maxDy = 0, lastV = null, lastY = null, v0 = 0, tStop = 0, touched = false;
    for (; t < 14; t += h) {
      step();
      const v = Math.hypot(player.vel.x, player.vel.z);
      if (!touched && player.mode === 'walk' && player.grounded) { touched = true; x0 = player.pos.x; z0 = player.pos.z; v0 = v; tStop = 0; lastV = v; lastY = player.pos.y; }
      if (touched) { tStop += h; if (dmg === null && tStop > 0.3) dmg = Math.round(hp0 - player.hp - player.shield); maxDv = Math.max(maxDv, Math.abs(v - lastV) / h); maxDy = Math.max(maxDy, Math.abs(player.pos.y - lastY)); lastV = v; lastY = player.pos.y; if (v < 0.5) break; }
    }
    out.push({ label, damage: dmg ?? Math.round(hp0 - player.hp - player.shield), touchdownSpeed: Math.round(v0), ranOn: touched ? Math.round(Math.hypot(player.pos.x - x0, player.pos.z - z0)) + ' m' : 'never landed', in: +tStop.toFixed(1) + ' s', hardestBraking: Math.round(maxDv) + ' m/s2', biggestJumpInHeight: +maxDy.toFixed(2) + ' m' });
  };
  for (const [name, keys, pitch] of [['air brake, shallow', ['Space'], -0.2], ['cruise, shallow', [], -0.12], ['cruise, steep', [], -0.6], ['boost, shallow', ['ShiftLeft'], -0.12], ['boost, nose-dive', ['ShiftLeft'], -1.1]]) {
    player.alive = true; player.hp = 1000; player.shield = 320; player.energy = 100; player.shieldT = 99;
    player.mode = 'jet'; player.m = 1; player.pos.set(cx, world.surfaceAt(cx, cz) + 150, cz - 350); player.vel.set(0, 0, 120); player.aimYaw = 0; player.aimPitch = 0;
    const hp0 = player.hp + player.shield;
    for (const k of keys) input.keys.add(k);
    for (let t = 0; t < 2.5; t += h) { player.pos.y = Math.max(player.pos.y, world.surfaceAt(player.pos.x, player.pos.z) + 60); step(); }
    player.aimPitch = pitch;
    for (let t = 0; t < 30 && player.mode === 'jet'; t += h) step();
    for (const k of keys) input.keys.delete(k);
    settle('jet: ' + name, hp0);
  }
  for (const drop of [60, 150, 400]) {
    player.alive = true; player.hp = 1000; player.shield = 320; player.shieldT = 99; player.energy = 100;
    player.mode = 'walk'; player.m = 0; player.place(cx, cz + 200, 0); player.pos.y += drop; player.grounded = false; player.vel.set(0, 0, 0);
    settle('walker dropped from ' + drop + ' m', player.hp + player.shield);
  }
  return out;
})()
