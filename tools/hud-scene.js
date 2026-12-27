(() => {
  const { world, player, mission } = window.__game;
  window.__ff(6.5);
  const [px, pz] = mission.land(window.__px ?? 380, window.__pz ?? 380);
  player.place(px, pz, window.__yaw ?? 0);
  const p = player.pos, yaw = player.aimYaw;
  const at = (type, team, ang, r) => { const [x, z] = mission.land(p.x + Math.sin(yaw + ang) * r, p.z + Math.cos(yaw + ang) * r); return world.add(type, team, x, z, {}); };
  const front = [[0.22, 170], [-0.3, 230], [0.05, 300], [-0.12, 260], [0.38, 330], [-0.45, 190]].map(([a, r]) => at('tank', 1, a, r));
  const back = [[1.9, 170], [-2.5, 200], [3.0, 160]].map(([a, r]) => at('tank', 1, a, r));
  const gun = at('flak', 1, 2.4, 420), friend = at('tank', 0, 0.6, 120);
  const mk = (u, label) => ({ x: u.pos.x, y: u.pos.y + 5, z: u.pos.z, label, unit: u });
  mission.def.stages[mission.stage].marks = () => [...front.filter((u) => u.alive).map((u) => mk(u, 'ARMOUR')), mk(gun, 'GUN'), mk(friend, 'PROTECT')];
  mission.def.stages[mission.stage].done = () => false;
  let r, n = 0; window.__ff(window.__sec || 4);
  for (let i = 0; i < 300; i++) { r = window.__ff(0.1); if (player.hits.some((q) => q.t > 2.3)) n++; if (n >= (window.__n || 1)) break; }
  player.hp = Math.max(player.hp, 600); mission.hud.bannerT = 0; mission.hud.lineT = 0; mission.radio.length = 0;
  return { r, hits: player.hits.map((q) => q.by.type + ':' + q.t.toFixed(1)), marks: mission.marks.length, shield: Math.round(player.shield), hot: world.units.filter((u) => u.alive && world.time - (u.firedAt ?? -9) < 2.5).length };
})()
