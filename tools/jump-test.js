// Walker jumps: how high and far a tap, a sprinting tap and a held burn carry it, and what a hard
// landing does to a tank it comes down beside.  shot.mjs --q "...&m=first-light" --eval "$(cat jump-test.js)"
(() => {
  const g = __game, p = g.player, w = g.world, I = g.input, out = [];
  p.invulnerable = true;
  for (const u of w.units) u.sleep = true;
  const T = g.mission.site('town'), x0 = T.x + 34, z0 = T.z - 150, h = 1 / 60;
  const run = (name, { sprint = false, hold = 0.1, fwd = true, tank = null }) => {
    p.place(x0, z0, 0); p.energy = 100; I.keys.clear();
    for (let i = 0; i < 30; i++) { p.update(h); I.endFrame(); }
    if (fwd) I.keys.add('KeyW'); if (sprint) I.keys.add('ShiftLeft');
    for (let i = 0; i < 90; i++) { p.update(h); I.endFrame(); }       // get up to speed
    const sx = p.pos.x, sz = p.pos.z, g0 = p.pos.y; let top = 0, t = 0, air = 0, tk = null;
    if (tank !== null) { tk = w.add('tank', 1, p.pos.x, p.pos.z + tank, {}); tk.sleep = true; }
    I.keys.add('Space');
    for (let i = 0; i < 600; i++) {
      if (t >= hold) I.keys.delete('Space');
      p.update(h); I.endFrame(); t += h;
      top = Math.max(top, p.pos.y - g0);
      if (!p.grounded) air = t; else if (t > 0.3) break;
    }
    out.push(`${name}: height ${top.toFixed(1)} m, distance ${Math.hypot(p.pos.x - sx, p.pos.z - sz).toFixed(0)} m, air time ${air.toFixed(2)} s, energy left ${p.energy.toFixed(0)}` + (tk ? `, tank ${Math.hypot(tk.pos.x - p.pos.x, tk.pos.z - p.pos.z).toFixed(0)} m away: hp ${Math.round(tk.hp)}/${tk.maxHp}${tk.alive ? '' : ' destroyed'}, shock radius ${(p.stompR || 0).toFixed(0)} m` : ''));
    if (tk && tk.alive) w.destroy(tk);
    I.keys.clear();
  };
  run('tap, standing', { fwd: false });
  run('tap, walking', {});
  run('tap, sprinting', { sprint: true });
  run('held 1.0 s, walking', { hold: 1.0 });
  run('held 2.0 s, sprinting', { sprint: true, hold: 2.0 });
  run('tap onto a tank 22 m ahead', { tank: 22 });
  run('held 1.2 s onto a tank 45 m ahead', { hold: 1.2, tank: 45 });
  return out.join('\n');
})()
