(() => {
  const { world, player, mission, input } = window.__game, cam = window.__game.view.camera, h = 1 / 30;
  window.__ff(6.5);
  for (const u of world.units) u.sleep = true;
  const [px, pz] = mission.land(380, 380);
  player.place(px, pz, 0);
  const p = player.pos;
  const at = (type, ang, r) => { const [x, z] = mission.land(p.x + Math.sin(ang) * r, p.z + Math.cos(ang) * r); const u = world.add(type, 1, x, z, {}); u.sleep = true; return u; };
  const tanks = [[0.05, 210], [-0.1, 260], [0.16, 300]].map(([a, r]) => at('tank', a, r));
  const f = world.add('fighter', 1, p.x - 260, p.z + 420, { alt: 100 }); f.sleep = true; f.pos.y = p.y + 90; f.vel.set(110, 0, 0); f.roll = -0.3; f.yaw = Math.PI / 2;
  mission.def.stages[mission.stage].marks = () => tanks.map((u) => ({ x: u.pos.x, y: u.pos.y + 5, z: u.pos.z, label: 'ARMOUR', unit: u }));
  mission.def.stages[mission.stage].done = () => false;
  player.zoom = window.__zoom || 0;
  const tgt = window.__tgt === 'fighter' ? f : tanks[0];
  for (let t = 0; t < 2.2; t += h) {
    f.pos.addScaledVector(f.vel, h); f.sync();
    const a = window.__tgt === 'fighter' && player.leadT && window.__lead ? player.leadAt : tgt.pos;
    const dx = a.x - cam.position.x, dy = a.y + (a === tgt.pos ? tgt.cy : 0) + (window.__dy || 0) - cam.position.y, dz = a.z - cam.position.z;
    player.aimYaw = Math.atan2(dx, dz) + (window.__dyaw || 0); player.aimPitch = Math.atan2(dy, Math.hypot(dx, dz));
    player.update(h); world.update(h); world.fx.update(h, cam.position); mission.update(h); input.endFrame();
  }
  mission.hud.bannerT = 0; mission.hud.lineT = 0; mission.radio.length = 0;
  return { zoom: player.zoom, zk: +player.zk.toFixed(2), fov: +cam.fov.toFixed(1), lock: player.lock && player.lock.type, leadT: +player.leadT.toFixed(2), mortarT: +player.mortarT.toFixed(2) };
})()
