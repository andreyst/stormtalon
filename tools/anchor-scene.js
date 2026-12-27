// Run in the page: stands the Talon on an arm of the Anchor's crown for a picture.
(() => {
  const { world, player, input, mission } = window.__game, cam = window.__game.view.camera, h = 1 / 60;
  const S = world.anchorSolid, A = world.anchor;
  for (const u of world.units) u.sleep = true;
  mission.radio.length = 0; mission.hud.bannerT = 0; mission.hud.lineT = 0;
  const arm = S.tubes[12], i = arm.a + Math.floor((arm.b - arm.a - 1) * (window.__u ?? 0.3)), x = S.s[i * 4], z = S.s[i * 4 + 2];
  player.alive = true; player.invulnerable = true; player.mode = 'walk'; player.m = 0; player.grounded = false;
  player.pos.set(x, S.top(x, z, Infinity, 2) + 5.25, z); player.vel.set(0, 0, 0);
  player.yaw = player.aimYaw = Math.atan2(A.x - x, A.z - z) + (window.__turn ?? 2.4); player.aimPitch = window.__pitch ?? -0.25; player.gait.ready = false;
  for (let k = 0; k < 120; k++) { player.update(h); world.update(h); world.fx.update(h, cam.position); input.endFrame(); }
  return { grounded: player.grounded, feetAboveGround: Math.round(player.pos.y - 5.25 - world.surfaceAt(player.pos.x, player.pos.z)) };
})()
