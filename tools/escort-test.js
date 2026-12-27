// Run in the page on an escort mission (shot.mjs --q "...&m=long-guns" --eval "window.__stage=1;window.__killEvery=0;$(cat escort-test.js)").
// Jumps to stage __stage, parks the Talon out of the way (invulnerable, doing nothing) and reports, every
// 20 s, how many escorted ships are alive, their hull, how many hunters are alive and what they are aiming at.
// __near = 1 flies the Talon beside the first ship (still doing nothing). __killEvery = N removes one hunter every N seconds from 20 s after they appear, standing in for a player
// who is shooting them down. 0 = nobody helps.
(() => {
  const { world, player, mission } = window.__game, out = [];
  player.invulnerable = true;
  while (mission.stage < (window.__stage ?? 1)) mission.next();
  const tag = world.byTag('evac').length ? 'evac' : 'hale';
  const ships = world.byTag(tag), max = ships.reduce((a, u) => a + u.maxHp, 0);
  player.pos.set(player.pos.x, player.pos.y, player.pos.z);   // stays on the carrier deck
  let seen = -1, nextKill = 1e9;
  for (let t = 20; t <= 480 && mission.state === 'play' && mission.stage === (window.__stage ?? 1); t += 20) {
    for (let s = 0; s < 20; s++) {
      // __near: the Talon flies beside the first ship, so the hunters have it to choose as well.
      const lead = ships.find((u) => u.alive);
      if (window.__near && lead) { player.mode = 'jet'; player.m = 1; player.grounded = false; player.pos.set(lead.pos.x + 160, lead.pos.y + 30, lead.pos.z); player.vel.set(lead.vel.x * 12, 0, lead.vel.z * 12); player.aimYaw = lead.yaw; player.aimPitch = 0; }
      window.__ff(1);
      const h = world.byTag('hunters');
      if (h.length && seen < 0) { seen = mission.stageT; nextKill = seen + 20; }
      if (window.__killEvery && mission.stageT >= nextKill && h.length) { world.damage(h[0], 1e6, null); nextKill += window.__killEvery; }
    }
    const h = world.byTag('hunters'), aim = {};
    for (const u of h) { const k = !u.target ? 'none' : u.target.isPlayer ? 'talon' : u.target.tag || u.target.type; aim[k] = (aim[k] || 0) + 1; }
    const alive = ships.filter((u) => u.alive);
    out.push(`${t}s ships ${alive.length}/${ships.length} hull ${Math.round(alive.reduce((a, u) => a + u.hp, 0) / max * 100)}% hunters ${h.length} aim ${JSON.stringify(aim)}`);
  }
  out.push(`end: state ${mission.state} stage ${mission.stage} ${mission.reason} t=${Math.round(mission.stageT)}`);
  return out;
})()
