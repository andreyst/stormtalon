// Asks the Sound generator in Codex for the clips listed in sounds.mjs and saves each as
// tools/cache/sounds/raw/<id>.wav. Clips already there are skipped.
//   node tools/sound-gen.mjs [--only id,id] [--redo id,id] [--batch 6] [--model gpt-6.3-astra]
// Needs the `codex` CLI logged in, with its Sound plugin. Each clip is one generation on that account.
// The generator hands back a short-lived download link for each clip; they are fetched here as they
// arrive and never printed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from './sounds.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), raw = path.join(here, 'cache', 'sounds', 'raw');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const only = opt('only') && opt('only').split(','), redo = (opt('redo') || '').split(',').filter(Boolean);
fs.mkdirSync(raw, { recursive: true });
const want = SOUNDS.filter((s) => (!only || only.includes(s.id)) && (redo.includes(s.id) || !fs.existsSync(path.join(raw, s.id + '.wav'))));
if (!want.length) { console.log('nothing to generate'); process.exit(0); }

const call = (s) => {
  const a = { seconds: s.seconds, caption: { description: s.text } };
  if (s.genres) a.caption.genres = s.genres;
  if (s.instruments) a.caption.instruments = s.instruments;
  if (s.sections) a.sections = s.sections;
  return a;
};

async function batch(items) {
  const prompt = [
    'Use the Sound tool generate_audio once for each numbered item below, in order, one at a time.',
    'Pass the JSON arguments exactly as written: do not reword the captions, do not add, drop or change any field.',
    'If a call comes back pending, check it with get_audio_result as directed until it is complete, then go on to the next item.',
    'Do not save, download, play or review anything, do not run shell commands and do not use any other tool. If a call is blocked or fails, go on to the next item; never retry.',
    'When all are done, answer with one line per item: its number, then ok or failed.',
    '',
    ...items.map((s, i) => `${i + 1}. ${JSON.stringify(call(s))}`),
  ].join('\n');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sound-gen-'));
  const child = spawn('codex', ['exec', '-m', opt('model', 'gpt-6.3-astra'), '-s', 'read-only', '--skip-git-repo-check', '--ephemeral', '--json', '-C', dir, prompt], { stdio: ['ignore', 'pipe', 'pipe'] });
  const byTask = new Map(), done = new Set(), jobs = []; let next = 0;
  const save = async (s, content) => {
    for (const c of content || []) {
      if (c.type !== 'resource_link' || !c._meta || !c._meta['openai/downloadUrl']) continue;
      const ext = c.name.endsWith('.wav') ? '.wav' : c.name.endsWith('.dat') ? '.dat' : null; if (!ext) continue;
      const r = await fetch(c._meta['openai/downloadUrl']);
      if (!r.ok) { console.log(`  ${s.id}${ext}: download failed (${r.status})`); continue; }
      const buf = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(path.join(raw, s.id + ext), buf);
      if (ext === '.wav') { done.add(s.id); console.log(`  ${s.id}.wav  ${buf.length} bytes`); }
    }
  };
  const rl = readline.createInterface({ input: child.stdout });
  rl.on('line', (line) => {
    let e; try { e = JSON.parse(line); } catch { return; }
    const it = e.item; if (!it || it.type !== 'mcp_tool_call' || it.status === 'in_progress') return;
    if (it.tool === 'sound.generate_audio') {
      const d = it.arguments && it.arguments.caption && it.arguments.caption.description;
      const s = items.find((x) => x.text === d && !x.asked) || items.find((x) => !x.asked) ; if (!s) return;
      s.asked = true; next++;
      if (it.error) { console.log(`  ${s.id}: ${it.error.message || 'failed'}`); return; }
      const content = (it.result && it.result.content) || [], text = content.filter((c) => c.type === 'text').map((c) => c.text).join(' ');
      const m = /(?:ag|audiogen)_[a-f0-9]{32}/.exec(text + ' ' + JSON.stringify(it.result && it.result.structured_content || '')); if (m) byTask.set(m[0], s);
      if (s.text !== d) console.log(`  ${s.id}: the caption was reworded`);
      jobs.push(save(s, content));
    } else if (it.tool === 'sound.get_audio_result' && it.result) {
      const s = byTask.get(it.arguments && it.arguments.task_id); if (s && !done.has(s.id)) jobs.push(save(s, it.result.content));
    }
  });
  let err = ''; child.stderr.on('data', (d) => { err += d; });
  const limit = setTimeout(() => child.kill(), (240 + items.reduce((a, s) => a + 60 + s.seconds * 6, 0)) * 1000);
  const code = await new Promise((r) => child.on('close', r)); clearTimeout(limit);
  await Promise.all(jobs); fs.rmSync(dir, { recursive: true, force: true });
  for (const s of items) if (!done.has(s.id)) console.log(`  ${s.id}: not made${s.asked ? '' : ' (never asked for)'}`);
  if (code) console.log(`  codex exited with ${code}: ${err.split('\n').filter((l) => /error|denied|limit/i.test(l)).slice(-3).join(' | ')}`);
}

const size = Number(opt('batch', 6));
for (let i = 0; i < want.length; i += size) { const items = want.slice(i, i + size); console.log(`asking for ${items.map((s) => s.id).join(', ')}`); await batch(items); }
