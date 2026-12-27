(() => {
  const { world, player, mission, input } = window.__game, cam = window.__game.view.camera;
  window.__ff(6.5);
  const [px, pz] = mission.land(380, 380);
  for (const u of world.units) u.sleep = true;
  const sams = [[0, 0], [90, 30], [-80, 60]].map(([x, z]) => { const [lx, lz] = mission.land(px + x, pz + z); return world.add(x ? 'flak' : 'sam', 1, lx, lz, {}); });
  const s2 = world.add('sam', 1, ...mission.land(px + 40, pz - 90), {});
  const all = [...sams, s2];
  mission.def.stages[mission.stage].marks = () => all.filter((u) => u.alive).map((u) => ({ x: u.pos.x, y: u.pos.y + 5, z: u.pos.z, label: 'GUN', unit: u }));
  mission.def.stages[mission.stage].done = () => false;
  player.mode = 'jet'; player.m = 1; player.pos.set(px - 1100, 300, pz - 200); player.vel.set(130, 0, 0); player.aimYaw = Math.PI / 2 + 0.15; player.aimPitch = -0.12;
  const h = 1 / 30; let r, t = 0;
  for (; t < 30; t += h) {
    player.update(h); world.update(h); world.fx.update(h, cam.position); mission.update(h); input.endFrame(); player.hp = 1000;
    const ms = world.shots.missiles.filter((m) => m.target === player);
    if (ms.length && ms.some((m) => Math.hypot(m.x - player.pos.x, m.z - player.pos.z) < (window.__md || 450)) && player.hits.length) break;
  }
  mission.hud.bannerT = 0; mission.hud.lineT = 0; mission.radio.length = 0;
  return { t: +t.toFixed(1), missiles: world.shots.missiles.filter((m) => m.target === player).length, hits: player.hits.map((q) => q.by.type), marks: mission.marks.length };
})()
