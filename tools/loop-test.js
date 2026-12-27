// Run in the page (shot.mjs --eval "$(cat loop-test.js)"): flies a full loop by holding the nose up,
// and checks that the machine and the camera turn smoothly all the way round (no snap at the top),
// that left and right still match the screen while inverted, that it rolls upright when the stick is
// let go on its back, and that changing shape puts the zoom away.
(() => {
  const { world, player, input } = window.__game, cam = window.__game.view.camera, h = 1 / 60, out = {};
  for (const u of world.units) u.sleep = true;
  player.invulnerable = true;
  const step = () => { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); };
  const start = () => { player.alive = true; player.energy = 100; player.mode = 'walk'; step(); player.mode = 'jet'; player.m = 1; player.grounded = false; player.pos.set(0, 600, -1500); player.vel.set(0, 0, 120); player.yaw = player.aimYaw = 0; player.aimPitch = 0; player.pitch = player.roll = 0; player.zoom = 0; for (let k = 0; k < 30; k++) { player.energy = 100; step(); } };
  // Angle between two orientations.
  const qAngle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)));
  const fly = (sec, dy, dx = 0) => {
    let maxCam = 0, maxBody = 0, swept = 0, lo = 1e9, hi = -1e9, lastP = null; const qc = cam.quaternion.clone(), qb = player.obj.quaternion.clone();
    for (let t = 0; t < sec; t += h) {
      input.dy = dy; input.dx = dx; player.energy = 100; step();
      maxCam = Math.max(maxCam, qAngle(qc, cam.quaternion)); qc.copy(cam.quaternion);
      maxBody = Math.max(maxBody, qAngle(qb, player.obj.quaternion)); qb.copy(player.obj.quaternion);
      const v = player.vel, fp = Math.atan2(v.y, v.z);   // flight-path angle in the plane of the loop (it starts along +Z)
      if (lastP !== null) { let d = fp - lastP; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; swept += d; }
      lastP = fp; lo = Math.min(lo, player.pos.y); hi = Math.max(hi, player.pos.y);
    }
    return { maxCam, maxBody, swept, lo, hi };
  };
  const deg = (r) => Math.round(r * 180 / Math.PI);

  // 1. Hold the nose up for six seconds.
  start();
  let r = fly(6.5, -9.5);
  out.loop = { turnedThrough: deg(r.swept) + ' deg', heightOfLoop: Math.round(r.hi - r.lo) + ' m', biggestCameraTurnInOneFrame: deg(r.maxCam) + ' deg', biggestBodyTurnInOneFrame: deg(r.maxBody) + ' deg' };
  // The same pushing the nose down (an outside loop).
  start(); r = fly(6.5, 9.5);
  out.outsideLoop = { turnedThrough: deg(r.swept) + ' deg', biggestCameraTurnInOneFrame: deg(r.maxCam) + ' deg', biggestBodyTurnInOneFrame: deg(r.maxBody) + ' deg' };

  // 2. Half a loop, then steer right while on its back: does the nose move toward the right of the screen?
  const steer = () => { const e = cam.matrixWorld.elements, rx = e[0], ry = e[1], rz = e[2]; const f0 = [Math.sin(player.aimYaw) * Math.cos(player.aimPitch), Math.sin(player.aimPitch), Math.cos(player.aimYaw) * Math.cos(player.aimPitch)]; input.dx = 40; input.dy = -0.001; step(); const f1 = [Math.sin(player.aimYaw) * Math.cos(player.aimPitch), Math.sin(player.aimPitch), Math.cos(player.aimYaw) * Math.cos(player.aimPitch)]; return (f1[0] - f0[0]) * rx + (f1[1] - f0[1]) * ry + (f1[2] - f0[2]) * rz > 0; };
  start(); const uprightRight = steer();
  start(); fly(2.6, -9.5); const invertedNow = player.inv < 0, invertedRight = steer();
  out.steering = { mouseRightGoesScreenRightUpright: uprightRight, onItsBack: invertedNow, mouseRightGoesScreenRightInverted: invertedRight };

  // 3. Half a loop, let go: it should roll upright by itself, smoothly.
  start(); fly(2.6, -9.5); const wasInverted = player.inv < 0; r = fly(3, 0);
  out.letGo = { wasOnItsBack: wasInverted, uprightAfter3s: player.inv > 0 && Math.cos(player.pitch) > 0 && Math.abs(player.roll) < 0.3, biggestCameraTurnInOneFrame: deg(r.maxCam) + ' deg', biggestBodyTurnInOneFrame: deg(r.maxBody) + ' deg' };

  // 4. Changing shape puts the zoom away, both ways.
  start(); player.zoom = 2; step(); player.toggle(); step(); const z1 = player.zoom; player.zoom = 1; step(); player.toggle(); step();
  out.zoomReset = { afterJetToWalker: z1, afterWalkerToJet: player.zoom, mode: player.mode };

  // 5. Changing to the walker while on its back: it ends the right way up.
  start(); fly(2.6, -9.5); player.toggle(); r = fly(2, 0);
  out.walkerFromInverted = { mode: player.mode, upright: Math.cos(player.pitch) > 0 && Math.abs(player.roll) < 0.4, aimPitch: +player.aimPitch.toFixed(2), biggestCameraTurnInOneFrame: deg(r.maxCam) + ' deg' };
  return out;
})()
