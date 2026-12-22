#!/usr/bin/env node
/**
 * The render stage: turns a recording into the finished tutorial.
 *
 * Writes, into the output folder:
 *
 *   <journey>.mp4   the app's screen alone, from the title card on, with
 *                   each clip of narration laid where its cue was spoken
 *   <journey>.vtt   captions, timed to the narration
 *   <journey>.txt   the transcript
 *
 * and, in the working folder, render.json: where the app was found, and
 * how far behind timing.json the title card came down.
 *
 * It refuses, rather than writing something wrong, when:
 *
 * - there's no black leader to find the app by
 * - the app's area isn't the shape of `app.viewport`, or is too small
 *   to stay sharp
 * - the picture and timing.json disagree by over a second about when
 *   the title card came down, which means they don't belong together
 * - two clips would overlap, which means the recording wasn't held for
 *   its narration
 * - the finished video doesn't open on the title card, or the card
 *   flashes (WCAG 2.3.2)
 *
 * Usage: node render.mjs 02 03     journeys whose names start with these
 *        node render.mjs --all     every tutorial
 */
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  describeOverlaps,
  findNarrationOverlaps,
  journeyTranscript,
  vttHeader,
} from './lib/narration.mjs';
import {
  aspectLooksRight,
  cardFlashes,
  coverProfile,
  opensOnCover,
  probe,
} from './lib/probe.mjs';
import { TAIL_MS } from './lib/pacing.mjs';
import { need } from './lib/config.mjs';
import { durationMs, exec, main, pickTutorials, places, rel, setup, StopError } from './lib/run.mjs';

const USAGE = 'Usage: node render.mjs <journey>… | --all';

/** Characters per caption line, two lines per caption. */
const CAPTION_WIDTH = 34;
/** No caption is shown for less than this, so it can be read. */
const MIN_CUE_MS = 1000;
/**
 * The app must be recorded at this many pixels per CSS pixel or more.
 * Below it, the runner window was too small and Cypress shrank the app.
 */
const MIN_SCALE = 1.8;
/** The finished video's size, in multiples of the app's width. */
const DELIVERY_SCALE = 1.5;
/**
 * How far the picture and timing.json may disagree about when the title
 * card came down. The card is a poor clock: in the sample's recordings
 * it came down 90 to 260 ms after timing.json says, while the taps after
 * it landed within 10 to 80 ms of theirs. The Share Meals app moved
 * every clip by the card's difference; here that put the guide's tap
 * pictures after the tap, so the difference is only checked, never
 * applied.
 */
const CARD_AGREEMENT_MS = 1000;

/** Breaks words into lines of up to CAPTION_WIDTH characters. */
function wrap(words) {
  const lines = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= CAPTION_WIDTH) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/**
 * Splits words into `k` runs of about the same length, preferring to
 * break after a comma, semicolon, or colon, or before a quotation.
 */
function splitEvenly(words, k) {
  const n = words.length;
  const ends = [0];
  for (const w of words) ends.push(ends[ends.length - 1] + w.length + 1);
  const target = ends[n] / k;
  const length = (i, j) => ends[j] - ends[i] - 1;
  const pause = (j) => (j < n && (/[,;:]$/.test(words[j - 1]) || /^["“]/.test(words[j]))
    ? -0.25 * target * target
    : 0);
  // best[c][j]: the cheapest way to put the first j words in c runs.
  const best = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity));
  const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
  best[0][0] = 0;
  for (let c = 1; c <= k; c += 1) {
    for (let j = c; j <= n; j += 1) {
      for (let i = c - 1; i < j; i += 1) {
        const cost = best[c - 1][i] + (length(i, j) - target) ** 2 + pause(j);
        if (cost < best[c][j]) {
          best[c][j] = cost;
          from[c][j] = i;
        }
      }
    }
  }
  const runs = [];
  for (let c = k, j = n; c > 0; c -= 1) {
    const i = from[c][j];
    runs.unshift(words.slice(i, j));
    j = i;
  }
  return runs;
}

/** A caption's lines: two of about the same length when it needs two. */
function captionLines(words) {
  const greedy = wrap(words);
  if (greedy.length !== 2) return greedy;
  const even = splitEvenly(words, 2).map((run) => run.join(' '));
  return even.every((line) => line.length <= CAPTION_WIDTH) ? even : greedy;
}

/**
 * Splits narration into captions of up to two lines, sentence by
 * sentence. A sentence too long for one caption is split into as few
 * as will hold it, of about the same length, so no caption is left
 * with a word or two.
 */
function captionParts(text) {
  const sentences = text.match(/[^.!?]+[.!?]*["”']?\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const parts = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    for (let k = Math.ceil(wrap(words).length / 2); k <= words.length; k += 1) {
      const runs = splitEvenly(words, k);
      if (runs.every((run) => wrap(run).length <= 2)) {
        parts.push(...runs.map((run) => captionLines(run).join('\n')));
        break;
      }
    }
  }
  return parts;
}

const timestamp = (ms) => {
  const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  return `${pad(ms / 3600000)}:${pad((ms / 60000) % 60)}:${pad((ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
};

async function render(config, journey) {
  const at = places(config, journey);
  for (const [what, file] of [
    ['recording (run record.mjs)', at.recording],
    ['timing (run record.mjs)', at.timing],
    ['narration (run voice.mjs)', at.narration],
  ]) {
    if (!existsSync(file)) throw new StopError(`Can't render ${journey.name}: no ${what} at ${rel(file)}.`);
  }
  const timing = JSON.parse(readFileSync(at.timing, 'utf8'));
  const durations = JSON.parse(readFileSync(at.narration, 'utf8'));
  const cues = JSON.parse(readFileSync(at.cues, 'utf8'));

  // ---- find the app in the picture ----
  const { stdout } = await exec('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0', at.recording,
  ]);
  const [videoW, videoH] = stdout.trim().split(',').map(Number);
  const found = await probe(at.recording, videoW, videoH);
  if (!found) {
    throw new StopError(
      `No black leader in ${rel(at.recording)}. Was it made by record.mjs? ` +
        'Without the leader there is no finding the app, or the title card.',
    );
  }
  const { originSec, cardEndSec, crop } = found;
  const { width: vw, height: vh } = config.app.viewport;
  if (!aspectLooksRight(crop, vw, vh)) {
    throw new StopError(
      `The app's area in the recording is ${crop.w}x${crop.h}, which isn't the shape of ` +
        `the ${vw}x${vh} viewport. Rendering it would include part of Cypress's runner.`,
    );
  }
  if (crop.w < vw * MIN_SCALE) {
    throw new StopError(
      `The app was recorded ${crop.w} pixels wide, ${(crop.w / vw).toFixed(2)} times its ` +
        `${vw}px viewport, under the ${MIN_SCALE} the video needs to stay sharp. The ` +
        'runner window was too small, or the screen has a device pixel ratio of 1.',
    );
  }
  console.log(`${journey.name}: the app is ${crop.w}x${crop.h} at (${crop.x}, ${crop.y}); the card starts at ${originSec.toFixed(1)}s.`);

  // ---- do the picture and the timing belong together? ----
  const titleEnd = timing.cues.filter((c) => c.cue === 'title-end').map((c) => c.ms).pop() ?? null;
  let cardLagMs = null;
  if (cardEndSec !== null && titleEnd !== null) {
    cardLagMs = Math.round((cardEndSec - originSec) * 1000 - titleEnd);
    if (Math.abs(cardLagMs) > CARD_AGREEMENT_MS) {
      throw new StopError(
        `timing.json says the title card came down at ${titleEnd} ms, and the picture ` +
          `says ${titleEnd + cardLagMs} ms. They're too far apart to belong to the same ` +
          'recording. Record it again.',
      );
    }
  }

  // ---- place the clips ----
  const placed = [];
  for (const { cue, ms } of timing.cues) {
    const clip = path.join(at.audio, `${cue}.m4a`);
    if (cue === 'title-end' || !existsSync(clip)) continue;
    placed.push({ cue, clip, atMs: ms, durMs: durations[cue] ?? 0 });
  }
  if (!placed.length) throw new StopError(`No narration lines up with ${rel(at.timing)}.`);
  const overlaps = findNarrationOverlaps(placed);
  if (overlaps.length) {
    throw new StopError(
      `The narration would overlap in ${overlaps.length} place(s):\n${describeOverlaps(placed, overlaps)}\n` +
        'Each step should be held for its clip. Was this a test run rather than a recording?',
    );
  }

  // ---- captions and transcript ----
  mkdirSync(at.output, { recursive: true });
  const vtt = vttHeader();
  let cueNo = 0;
  placed.forEach((p, i) => {
    const text = cues[p.cue]?.text;
    if (!text) return;
    const parts = captionParts(text);
    const total = parts.reduce((n, s) => n + s.length, 0) || 1;
    const hardEnd = Math.min(p.atMs + p.durMs, placed[i + 1]?.atMs ?? Infinity);
    const timed = [];
    let cursor = p.atMs;
    parts.forEach((part, k) => {
      if (cursor >= hardEnd) return;
      const share = Math.round((part.length / total) * p.durMs);
      const wanted = k === parts.length - 1 ? hardEnd : cursor + share;
      const end = Math.min(Math.max(wanted, cursor + 1), hardEnd);
      timed.push({ part, start: cursor, end });
      cursor = end;
    });
    // A caption too short to read borrows time from the one before.
    for (let k = timed.length - 1; k > 0; k -= 1) {
      const need = MIN_CUE_MS - (timed[k].end - timed[k].start);
      if (need <= 0) continue;
      const prev = timed[k - 1];
      const take = Math.min(need, Math.max(0, prev.end - prev.start - MIN_CUE_MS));
      prev.end -= take;
      timed[k].start -= take;
    }
    for (const c of timed) {
      cueNo += 1;
      vtt.push(String(cueNo), `${timestamp(c.start)} --> ${timestamp(c.end)}`, c.part, '');
    }
  });
  await writeFile(at.captions, vtt.join('\n'));
  await writeFile(at.transcript, `${journeyTranscript(journey)}\n`);

  // ---- the video ----
  const outW = Math.round((vw * DELIVERY_SCALE) / 2) * 2;
  const delays = placed.map((p, i) => `[${i + 1}:a]adelay=${p.atMs}|${p.atMs}[a${i}]`).join(';');
  const audio = placed.length === 1
    ? `${delays};[a0]anull[aout]`
    : `${delays};${placed.map((_, i) => `[a${i}]`).join('')}amix=inputs=${placed.length}:normalize=0:dropout_transition=0[aout]`;
  const last = placed[placed.length - 1];
  const lengthSec = (last.atMs + last.durMs + TAIL_MS) / 1000;
  console.log(`  Laying ${placed.length} clips over ${lengthSec.toFixed(1)}s of video…`);
  await exec('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-ss', String(originSec), '-i', at.recording,
    ...placed.flatMap((p) => ['-i', p.clip]),
    '-t', lengthSec.toFixed(3),
    '-filter_complex',
    `[0:v]crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=${outW}:-2:flags=lanczos[v];${audio}`,
    '-map', '[v]', '-map', '[aout]',
    '-r', '30',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '48k', '-ac', '1',
    '-movflags', '+faststart',
    at.video,
  ]);

  // ---- does it open on the card, and hold still? ----
  const profile = coverProfile(config.titleCard.background);
  if (profile.usable) {
    const opening = await opensOnCover(at.video, profile);
    const flashes = opening.ok ? await cardFlashes(at.video, profile) : null;
    const fault = !opening.ok
      ? `doesn't open on the title card: its first frames average rgb(${opening.rgb?.join(', ')}). ` +
        'The recorder can drop a card that holds still; record it again.'
      : !flashes.ok
        ? `opens on a title card that flashes ${flashes.perSecond} times a second, over WCAG's 3. ` +
          "The card's tick should change its hue, not its brightness (lib/cover.mjs)."
        : null;
    if (fault) {
      for (const f of [at.video, at.captions, at.transcript]) rmSync(f, { force: true });
      throw new StopError(`${journey.name}.mp4 ${fault}\nRemoved its video, captions, and transcript.`);
    }
    console.log(`  Opens on the title card, which holds its brightness (${flashes.frames} frames).`);
  } else {
    console.log(
      `  Skipped the title card checks: ${config.titleCard.background} has no colour strong ` +
        'enough to recognise the card by.',
    );
  }

  await writeFile(at.render, `${JSON.stringify({ originSec, crop, cardLagMs }, null, 2)}\n`);
  const seconds = (await durationMs(at.video)) / 1000;
  console.log(`  Wrote ${rel(at.video)} (${seconds.toFixed(1)}s), ${rel(at.captions)} (${cueNo} captions), ${rel(at.transcript)}\n`);
}

await main(async () => {
  const config = setup();
  need(config, 'app.viewport');
  for (const journey of pickTutorials(config, process.argv.slice(2), USAGE)) {
    await render(config, journey);
  }
});
