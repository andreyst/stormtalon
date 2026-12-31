// First Light with nobody flying: how the open battle goes by itself. Prints ally v foe at each place
// every `window.__step` s (default 30) and when each thing happened, until the mission ends or
// `window.__secs` (default 720). `window.__kill = { yard: 120 }` destroys a Sparrow building at that time.
// `window.__brief = 1` prints only the summary line.
//   shot.mjs - --q "quality=low&auto=1&lite&m=first-light" --timeout 300 --eval "$(cat front-test.js)"
(() => {
  const g = __game, w = g.world, m = g.mission, v = m.vars, B = m.battle, o = [], ev = [];
  const step = window.__step || 30, secs = window.__secs || 720, kill = window.__kill || {};
  g.player.invulnerable = true;
  const on = B.on; B.on = (e, p) => { if (e !== 'held') ev.push(`${Math.round(m.time)} ${p.short || p.name} ${e}`); on && on(e, p); };
  const n = (tag) => m.alive(tag);
  let homes = m.homes(), first = null;
  for (let t = 0; t < secs && m.state === 'play'; t++) {
    __ff(1);
    for (const k in kill) if (t === kill[k] && v[k].alive) { w.destroy(v[k], g.player); ev.push(`${t} ${k} destroyed by test`); }
    if (first === null && m.homes() < homes) { first = t + 1; ev.push(`${first} first home lost`); }
    if (t % step === step - 1) o.push(`${String(t + 1).padStart(3)} s  ${B.posts.map((p) => `${p.short || p.name}${p.side === 0 ? '' : '*'} ${p.ally}v${p.foe}`).join('  ')}  | homes ${m.homes()}/${v.homes} hall ${Math.round(v.hall.hp)} | wave ${n('wave')} guard ${n('guard')} picket ${n('picket')} assault ${n('assault')} hq ${Math.round(v.hq.hp)}`);
  }
  const at = (re) => { const e = ev.find((x) => re.test(x)); return e ? e.split(' ')[0] : '-'; };
  if (!window.__brief) o.push('events: ' + ev.join('; ')); else o.length = 0;
  o.push(`shore lost ${at(/(East|North) lost/)} | both shores lost ${(ev.filter((x) => /(East|North) lost/.test(x))[1] || '-').split(' ')[0]} | in the streets ${at(/Haven attack/)} | first home ${first ?? '-'} | homes ${m.homes()}/${v.homes} | gunships ${w.count((u) => u.type === 'gunship')} tanks ${w.count((u) => u.tag === 'wave' && u.type === 'tank')} v ${w.count((u) => u.team === 0 && u.def.ai === 'ground')}`);
  o.push(`end: ${m.state} ${m.reason || ''} at ${Math.round(m.time)} s; sent ${B.sent} lost ${B.lostU}`);
  return o.join('\n');
})()
