// Run in the page (shot.mjs --eval "$(cat anchor-test.js)"): checks that the Anchor is solid.
// Lands the jet on top of the trunk, walks the walker out along an arm and off its end, flies the jet
// into the trunk and into an arm, fires the guns at the trunk, and sends a fighter straight at it.
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera, h = 1 / 60, out = {};
  const S = world.anchorSolid, A = world.anchor;
  for (const u of world.units) u.sleep = true;
  player.invulnerable = false;
  const step = () => { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); };
  const reset = (mode, x, y, z, vx, vy, vz, yaw = 0) => { player.alive = true; player.hp = 1000; player.shield = 320; player.shieldT = 99; player.energy = 100; player.mode = mode; player.m = mode === 'jet' ? 1 : 0; player.grounded = false; player.pos.set(x, y, z); player.vel.set(vx, vy, vz); player.yaw = player.aimYaw = yaw; player.aimPitch = 0; player.gait.ready = false; };
  const hp = () => Math.round(player.hp + player.shield);
  const topY = S.top(A.x, A.z, Infinity);
  out.shape = { spheres: S.s.length / 4, tubes: S.tubes.length, trunkTop: Math.round(topY), crownTop: Math.round(S.box.y1), widest: Math.round(Math.max(...S.bands)) };

  // 1. Jet comes down onto the top of the trunk.
  // Dives from above the crown at the dome on top of the trunk, air brake out; it may come down on an arm instead.
  reset('jet', A.x, S.box.y1 + 120, A.z - 230, 0, -40, 60); input.keys.add('Space');
  let t = 0; for (; t < 14 && !(player.mode === 'walk' && player.grounded && player.pos.y - 5.25 - world.surfaceAt(player.pos.x, player.pos.z) > 100); t += h) { if (player.mode !== 'jet') { input.keys.delete('Space'); step(); continue; } player.aimYaw = Math.atan2(A.x - player.pos.x, A.z - player.pos.z); player.aimPitch = -Math.atan2(player.pos.y - (topY + 1), Math.hypot(A.x - player.pos.x, A.z - player.pos.z)); step(); }
  input.keys.delete('Space');
  for (let k = 0; k < 240; k++) step();
  out.landOnTop = { landed: player.mode === 'walk' && player.grounded && player.pos.y - 5.25 - world.surfaceAt(player.pos.x, player.pos.z) > 100, fromTrunkAxis: Math.round(Math.hypot(player.pos.x - A.x, player.pos.z - A.z)) + ' m', feetAboveTrunkTop: Math.round(player.pos.y - 5.25 - topY) + ' m', feetAboveGround: Math.round(player.pos.y - 5.25 - world.surfaceAt(player.pos.x, player.pos.z)), gapUnderFeet: +(player.pos.y - 5.25 - player.surface(player.pos.x, player.pos.z)).toFixed(2), hpLeft: hp() };

  // 2. Walker set down part of the way along the first arm of the crown (tube 12: after 5 strands and 7 roots),
  // walks down it toward the trunk (it is too steep to walk up), then turns and walks off its side.
  const arm = S.tubes[12], at = (u) => arm.a + Math.floor((arm.b - arm.a - 1) * u), ax = S.s[(arm.b - 1) * 4], az = S.s[(arm.b - 1) * 4 + 2];
  const i0 = at(0.42), sx = S.s[i0 * 4], sz = S.s[i0 * 4 + 2];
  reset('walk', sx, S.top(sx, sz, Infinity, 2) + 5.25, sz, 0, 0, 0); for (let k = 0; k < 90; k++) step();
  const stood = player.grounded, start = { x: player.pos.x, z: player.pos.z };
  let maxGap = 0, walked = 0, fellAt = null;
  input.keys.add('KeyW');
  for (t = 0; t < 30; t += h) {
    // Steer for a point a little further along the arm than the part of it that is nearest; after 25 m, turn off it.
    let ni = arm.a, nd = 1e9; for (let i = arm.a; i < arm.b; i++) { const d = Math.hypot(S.s[i * 4] - player.pos.x, S.s[i * 4 + 2] - player.pos.z); if (d < nd) { nd = d; ni = i; } }
    const ti = Math.max(arm.a, ni - 5), along = Math.atan2(S.s[ti * 4] - player.pos.x, S.s[ti * 4 + 2] - player.pos.z);
    if (player.grounded && fellAt === null) player.aimYaw = walked < 25 ? along : along + 1.57;
    step();
    const onArm = player.grounded && player.pos.y - 5.25 > world.surfaceAt(player.pos.x, player.pos.z) + 30;
    if (onArm && fellAt === null) { walked = Math.hypot(player.pos.x - start.x, player.pos.z - start.z); if (walked < 25) maxGap = Math.max(maxGap, Math.abs(player.pos.y - 5.25 - player.surface(player.pos.x, player.pos.z))); }
    if (!player.grounded && fellAt === null && walked > 5) fellAt = Math.round(walked);
    if (fellAt !== null && player.grounded) break;
  }
  input.keys.delete('KeyW');
  out.walkArm = { stoodOnArm: stood, walkedAlongIt: Math.round(Math.min(walked, 25)) + ' m', worstGapUnderFeet: +maxGap.toFixed(2) + ' m', steppedOffSideAt: fellAt + ' m', thenLandedOn: !player.grounded ? 'still falling' : Math.abs(player.pos.y - 5.25 - world.surfaceAt(player.pos.x, player.pos.z)) < 3 ? 'the ground' : 'a lower part of the Anchor', hpLeft: hp() };

  // 3. Jet flies level into the trunk half way up, and into an arm.
  const inside = () => S.inside(player.pos.x, player.pos.y, player.pos.z);
  const ram = (x, y, z, vx, vz) => { reset('jet', x, y, z, vx, 0, vz, Math.atan2(vx, vz)); const hp0 = hp(); let wasInside = false, passed = false; const side0 = Math.sign((x - A.x) * vx + (z - A.z) * vz); for (let t = 0; t < 6; t += h) { step(); if (inside()) wasInside = true; } const d = (player.pos.x - x) * vx + (player.pos.z - z) * vz; return { everInside: wasInside, hpLost: hp0 - hp(), mode: player.mode }; };
  const mid = S.tubes[0], mi = mid.a + Math.floor((mid.b - mid.a) / 2), mx = S.s[mi * 4], my = S.s[mi * 4 + 1], mz = S.s[mi * 4 + 2];
  out.ramTrunk = ram(mx, my, mz - 400, 0, 120);
  const ai = arm.a + Math.floor((arm.b - arm.a) * 0.35), bx = S.s[ai * 4], by = S.s[ai * 4 + 1], bz = S.s[ai * 4 + 2];
  // approach the arm from the side, at right angles to it
  const adx = ax - A.x, adz = az - A.z, al = Math.hypot(adx, adz), nx = -adz / al, nz = adx / al;
  out.ramArm = ram(bx - nx * 300, by, bz - nz * 300, nx * 120, nz * 120);

  // 4. Guns fired at the trunk from the ground: does any shot get past it?
  const gy = world.surfaceAt(A.x, A.z - 330);
  reset('walk', A.x, gy + 5.25, A.z - 330, 0, 0, 0); for (let k = 0; k < 60; k++) step();
  player.aimYaw = 0; player.aimPitch = 0.12; input.buttons |= 1;
  let fired = 0, past = 0, n0 = world.shots.n;
  for (t = 0; t < 3; t += h) { player.aimYaw = 0; player.aimPitch = 0.12; step(); const sh = world.shots; fired = Math.max(fired, sh.n); for (let i = 0; i < sh.n; i++) if (sh.p[i * 3 + 2] > A.z + 60 && Math.abs(sh.p[i * 3] - A.x) < 30) past++; }
  input.buttons &= ~1;
  // The same again aimed to one side of the trunk, to show the count works when nothing is in the way.
  let pastClear = 0; input.buttons |= 1;
  for (t = 0; t < 3; t += h) { player.aimYaw = 0.6; player.aimPitch = 0.12; step(); const sh = world.shots; for (let i = 0; i < sh.n; i++) if (sh.p[i * 3 + 2] > A.z + 60) pastClear++; }
  input.buttons &= ~1;
  out.shots = { shotsInFlightSeen: fired, seenPastTheTrunk: past, seenPastWhenAimedBesideIt: pastClear };

  // 5. A fighter sent straight at the trunk, with its target on the far side.
  const fy = my;
  reset('jet', A.x, fy, A.z + 900, 0, 0, 0); player.invulnerable = true;
  const f = world.add('fighter', 1, A.x, A.z - 900, { y: fy, yaw: 0 }); f.sleep = false;
  let closest = 1e9, fInside = false;
  for (t = 0; t < 25 && f.alive; t += h) {
    player.pos.set(A.x, fy, A.z + 900); player.vel.set(0, 0, 0);
    f.update(h); f.target = player;
    const d = Math.hypot(f.pos.x - A.x, f.pos.z - A.z) - S.reach(f.pos.y);
    closest = Math.min(closest, d); if (S.inside(f.pos.x, f.pos.y, f.pos.z)) fInside = true;
  }
  out.fighter = { everInsideAnchor: fInside, closestToItsEdge: Math.round(closest) + ' m', endedPastIt: f.pos.z > A.z };
  return out;
})()
