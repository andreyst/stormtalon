// A town-defence mission with a stand-in for the player: every `window.__every` seconds (default 8),
// from `window.__from` seconds on (default 25), the attacker nearest the town is destroyed, as a pilot
// who is doing the job would manage. Prints the town's state every 30 s for `window.__secs` (default 300).
//   shot.mjs --q "quality=low&auto=1&lite&m=losing" --eval "$(cat standin-test.js)"
(() => {
  const g = __game, w = g.world, m = g.mission, o = [], every = window.__every || 8, from = window.__from ?? 25, secs = window.__secs || 300;
  g.player.invulnerable = true;
  const hall = w.units.find((u) => u.type === 'ally_hq'), c = (f) => w.count(f);
  let next = from, killed = 0;
  for (let t = 0; t < secs && m.state === 'play'; t += 1) {
    __ff(1);
    if (t >= next) {
      next += every;
      const foe = w.units.filter((u) => u.alive && u.team === 1 && (u.def.ai === 'ground' || u.def.ai === 'gunship' || u.def.ai === 'bomber') && !u.site).sort((a, b) => Math.hypot(a.pos.x - hall.pos.x, a.pos.z - hall.pos.z) - Math.hypot(b.pos.x - hall.pos.x, b.pos.z - hall.pos.z))[0];
      if (foe && Math.hypot(foe.pos.x - hall.pos.x, foe.pos.z - hall.pos.z) < 1500) { w.destroy(foe, g.player); killed++; }
    }
    if (t % 30 === 29) o.push(`${String(t + 1).padStart(3)} s stage ${m.stage} hall ${Math.round(hall.hp)} homes ${m.homes()}/${m.vars.homes} attackers ${c((u) => u.team === 1 && (u.def.ai === 'ground' || u.def.ai === 'gunship' || u.def.ai === 'bomber') && !u.site)} defenders ${c((u) => u.team !== 1 && u.def.ai === 'ground')} flak ${c((u) => u.type === 'flak' && u.tag === 'town')} killed ${killed}`);
  }
  o.push(`end: ${m.state} ${m.reason} at ${Math.round(m.time)} s, stage ${m.stage}`);
  return o.join('\n');
})()
