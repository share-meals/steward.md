#!/usr/bin/env node
/**
 * Builds tutorials from start to finish: checks the journeys, then
 * voices, records, renders, and makes the guide for each one. Stops at
 * the first stage that fails, as each needs the one before.
 *
 * The app must be running, with its development routes on: recording
 * resets its data, as the tests do.
 *
 * Usage: node build.mjs 02 03     journeys whose names start with these
 *        node build.mjs --all     every tutorial
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
if (!args.length) {
  console.error('Usage: node build.mjs <journey>… | --all');
  process.exit(2);
}

const started = Date.now();
for (const [stage, stageArgs] of [
  ['check', []],
  ['voice', args],
  ['record', args],
  ['render', args],
  ['guide', args],
]) {
  console.log(`\n── ${stage} ──`);
  const run = spawnSync(process.execPath, [path.join(here, `${stage}.mjs`), ...stageArgs], { stdio: 'inherit' });
  if (run.status !== 0) {
    console.error(`\nStopped at ${stage}.`);
    process.exit(run.status ?? 1);
  }
}
console.log(`\nBuilt in ${Math.round((Date.now() - started) / 1000)}s.`);
