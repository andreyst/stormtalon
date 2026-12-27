// Works out which models each mission uses, by running every mission headless through all its
// stages, and writes public/assets/models/missions.json (the game loads only those).
//   node tools/mission-models.mjs [secondsPerStage]      (re-run after changing a mission)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), sec = Number(process.argv[2]) || 90;
const ids = ['first-light', 'long-guns', 'foundry', 'ash-market', 'losing', 'the-cut', 'wardens', 'crown'];
// A mission lost with nobody at the controls is carried on regardless, so every stage gets to spawn its units.
const js = `(()=>{const g=__game,m=g.mission;g.player.invulnerable=true;const o=[];for(let i=0;i<10;i++){const r=__ff(${sec});o.push(r.stage+':'+r.state);if(m.state==='lost')m.state='play';if(m.state==='play'&&m.def.stages[m.stage+1])m.next();else break;}return {run:o.join(' '),used:[...__models.used].sort()};})()`;
const out = {};
for (const id of ids) {
  const txt = execFileSync('systemd-run', ['--user', '--scope', '-q', '-p', 'MemoryMax=1700M', '-p', 'MemorySwapMax=0', 'node', 'shot.mjs', '-', '--q', `quality=low&auto=1&lite&allmodels&m=${id}`, '--size', '640x360', '--wait', '0.2', '--timeout', '240', '--eval', js], { cwd: here, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const line = txt.split('\n').find((l) => l.startsWith('eval: '));
  if (!line) { console.error(id, 'gave no result:\n' + txt); process.exit(1); }
  const r = JSON.parse(line.slice(6));
  out[id] = r.used.filter((n) => n !== 'talon');
  console.log(id.padEnd(12), r.run, '|', out[id].length, 'models');
}
fs.writeFileSync(path.join(here, '../public/assets/models/missions.json'), JSON.stringify(out, null, 1));
