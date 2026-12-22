#!/usr/bin/env node
// Reels Studio MIT: Helper CLI to render any StoryDeck world (desk-journal | swiss-poster | glass-deck)
// with custom mascot cast, optional avatar, SFX cue plan & optional MP4 export. Zero runtime npm deps.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildStoryDeckSfxCues,
  STORY_DECK_CAST,
  STORY_DECK_WORLDS,
} from '../../../engine/core/story-deck-engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const BIN_PATH = path.join(REPO_ROOT, 'bin', 'reels-studio.mjs');

export function buildDeckSfxPlan(worldId = 'desk-journal', data = {}, fps = 30) {
  const world = STORY_DECK_WORLDS[worldId] ? worldId : 'desk-journal';
  const cues = buildStoryDeckSfxCues(world, data, fps);
  return {
    schema: 'reels-studio.story-deck-sfx.v1',
    world,
    fps,
    count: cues.length,
    unique_sfx: [...new Set(cues.map((c) => c.sfx))].sort(),
    cues,
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (!tok.startsWith('--')) continue;
    const key = tok.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i += 1; }
  }
  return out;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const world = String(flags.world || 'desk-journal').trim();
  if (!STORY_DECK_WORLDS[world]) {
    process.stderr.write(`Unknown --world "${world}" (valid: ${Object.keys(STORY_DECK_WORLDS).join(', ')})\n`);
    process.exit(2);
  }
  const cast = flags.cast ? String(flags.cast).trim() : '';
  if (cast && !STORY_DECK_CAST.some((c) => c.id === cast)) {
    process.stderr.write(`Unknown --cast "${cast}" (valid: ${STORY_DECK_CAST.map((c) => c.id).join(', ')})\n`);
    process.exit(2);
  }
  const outMp4 = flags.out ? path.resolve(String(flags.out)) : '';
  const outDir = flags['out-dir'] ? path.resolve(String(flags['out-dir'])) : (outMp4 ? path.dirname(outMp4) : '');
  const fps = Math.max(15, Math.min(60, Number.parseInt(String(flags.fps || '30'), 10) || 30));
  if (!outDir) {
    process.stderr.write('Usage: node render-deck.mjs --world desk-journal|swiss-poster|glass-deck --out-dir <dir> [--cast cat|fox|owl|kiko|none] [--avatar <file>] [--data <json>] [--out <file.mp4>] [--fps 30] [--dry-run]\n');
    process.exit(2);
  }

  let data = {};
  const dataPath = flags.data ? path.resolve(String(flags.data)) : '';
  if (dataPath) {
    if (!fs.existsSync(dataPath) || fs.lstatSync(dataPath).isSymbolicLink()) {
      process.stderr.write(`Invalid --data file: ${dataPath}\n`);
      process.exit(2);
    }
    data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  }

  const plan = buildDeckSfxPlan(world, data, fps);
  if (flags['dry-run']) {
    process.stdout.write(`${JSON.stringify({ ok: true, dry_run: true, world, cast: cast || STORY_DECK_WORLDS[world].defaultCast, out_dir: outDir, sfx_plan: plan }, null, 2)}\n`);
    return;
  }

  const cliArgs = [BIN_PATH, 'template', 'render', world, '--out-dir', outDir, '--fps', String(fps), '--json'];
  if (dataPath) cliArgs.push('--data', dataPath);
  if (cast) cliArgs.push('--cast', cast);
  if (flags.accent) cliArgs.push('--accent', String(flags.accent));
  if (flags.avatar) cliArgs.push('--avatar', path.resolve(String(flags.avatar)));
  if (flags['fonts-dir']) cliArgs.push('--fonts-dir', path.resolve(String(flags['fonts-dir'])));
  if (outMp4) cliArgs.push('--render', '--out', outMp4);

  const raw = execFileSync(process.execPath, cliArgs, { encoding: 'utf8', cwd: REPO_ROOT });
  process.stdout.write(`${JSON.stringify({ ok: true, render: JSON.parse(raw), sfx_plan: { count: plan.count, unique_sfx: plan.unique_sfx } }, null, 2)}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    process.stderr.write(`${err?.message || err}\n`);
    process.exit(1);
  });
}
