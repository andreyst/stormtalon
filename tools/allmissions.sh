#!/bin/sh
# Runs every mission headless, fast-forwarding through each stage, and prints errors.
cd "$(dirname "$0")"
for m in first-light long-guns foundry ash-market losing the-cut wardens crown; do
  echo "== $m"
  systemd-run --user --scope -q -p MemoryMax=1700M -p MemorySwapMax=0 node shot.mjs - --q "quality=low&auto=1&lite&m=$m" --size 640x360 --wait 0.2 --timeout 240 \
    --eval "(()=>{const o=[];const g=__game;g.player.invulnerable=true;for(let i=0;i<6&&g.mission.state==='play';i++){o.push(__ff(${1:-90}));if(g.mission.state==='play'&&g.mission.def.stages[g.mission.stage+1])g.mission.next();else break;}return o.map(r=>r.stage+':'+r.state+' u'+r.units+' L'+r.losses.join('/')+(r.reason?' '+r.reason:'')).join(' | ');})()" 2>&1 | grep -v "GPU stall" | tail -6
done
