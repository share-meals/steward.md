#!/usr/bin/env node
/**
 * The voice stage: speaks each cue of a tutorial and measures the clip.
 *
 * Writes, for each journey, into its working folder:
 *
 *   audio/<cue>.m4a   one clip per cue: the title, each Do:, each See:
 *   narration.json    each cue's clip length in milliseconds
 *   cues.json         each cue's step, role, and words, for the captions
 *
 * The recording reads narration.json to know how long to hold each
 * step, so this runs first.
 *
 * Clips are cached on their words and on everything that changes the
 * voice, so editing one See: line re-speaks one clip.
 *
 * `adapters.voice.pronounce` in steward.yaml says how to speak words
 * the voice gets wrong. Only the speech changes: the captions and the
 * transcript keep the words as written. Kokoro, for one, reads a dash
 * between numbers as "to", so the sample app has it say "5-7-5" as
 * "five seven five".
 *
 * Usage: node voice.mjs 02 03     journeys whose names start with these
 *        node voice.mjs --all     every tutorial
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createVoice } from './lib/kokoro.mjs';
import { journeyCues } from './lib/narration.mjs';
import { durationMs, main, pickTutorials, places, rel, setup } from './lib/run.mjs';

const USAGE = 'Usage: node voice.mjs <journey>… | --all';

await main(async () => {
  const config = setup();
  const journeys = pickTutorials(config, process.argv.slice(2), USAGE);
  const options = typeof config.adapters.voice === 'object' ? config.adapters.voice ?? {} : {};
  const voice = createVoice(options, config.root);
  const pronounce = Object.entries(options.pronounce ?? {});
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const speakable = (text) => pronounce.reduce(
    (t, [written, said]) => t.replace(new RegExp(`(?<![\\w-])${escape(written)}(?![\\w-])`, 'g'), said),
    text,
  );
  const identity = JSON.stringify({ provider: voice.name, ...voice.config });
  const clipKey = (text) => createHash('sha256').update(`${text}\u0000${identity}`).digest('hex');

  for (const journey of journeys) {
    const at = places(config, journey);
    const cues = journeyCues(journey);
    await mkdir(at.audio, { recursive: true });

    const cacheFile = path.join(at.audio, 'clip-hashes.json');
    const previous = existsSync(cacheFile)
      ? JSON.parse(await readFile(cacheFile, 'utf8'))
      : {};

    // Clips for cues that no longer exist would be picked up by the
    // render and played over the wrong step.
    const wanted = new Set([...cues.map((c) => `${c.id}.m4a`), 'clip-hashes.json']);
    for (const entry of await readdir(at.audio)) {
      if (!wanted.has(entry)) await unlink(path.join(at.audio, entry));
    }

    console.log(`Voicing ${journey.name} with ${voice.name} (${voice.config.voice})…`);
    const narration = {};
    const cueText = {};
    const hashes = {};
    let spoken = 0;
    for (const cue of cues) {
      const clip = path.join(at.audio, `${cue.id}.m4a`);
      const said = speakable(cue.text);
      const key = clipKey(said);
      hashes[cue.id] = key;
      const hit = previous[cue.id] === key && existsSync(clip);
      if (!hit) {
        await voice.synthesize(said, clip);
        spoken += 1;
      }
      const ms = await durationMs(clip);
      narration[cue.id] = ms;
      cueText[cue.id] = { step: cue.step, role: cue.role, text: cue.text };
      console.log(`  ${hit ? '·' : '♪'} ${cue.id.padStart(7)}  ${(ms / 1000).toFixed(1)}s  ${cue.text.slice(0, 56)}`);
    }
    await writeFile(cacheFile, JSON.stringify(hashes, null, 2));
    await writeFile(at.narration, JSON.stringify(narration, null, 2));
    await writeFile(at.cues, JSON.stringify(cueText, null, 2));

    const total = Object.values(narration).reduce((a, b) => a + b, 0);
    console.log(
      `${cues.length} clips, ${(total / 1000).toFixed(1)}s of narration: ` +
        `${spoken} spoken, ${cues.length - spoken} reused. In ${rel(at.work)}\n`,
    );
  }
});
