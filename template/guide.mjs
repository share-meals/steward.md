#!/usr/bin/env node
/**
 * The guide stage: a step-by-step guide, with pictures taken from the
 * finished video.
 *
 * Writes, into the output folder:
 *
 *   <journey>.guide.json   each step's Do:, See:, and Why: words and its picture
 *   <journey>.guide/       the pictures
 *
 * and a page to look it over before publishing, in the working folder:
 *
 *   guide-preview.html
 *
 * Usage: node guide.mjs 02 03     journeys whose names start with these
 *        node guide.mjs --all     every tutorial
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SAME_SCREEN, changedShare, dropRepeats, guidePlan } from './lib/guide.mjs';
import { durationMs, exec, main, pickTutorials, places, rel, setup, StopError } from './lib/run.mjs';

const USAGE = 'Usage: node guide.mjs <journey>… | --all';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

async function guide(config, journey) {
  const at = places(config, journey);
  for (const [what, file] of [
    ['timing (run record.mjs)', at.timing],
    ['video (run render.mjs)', at.video],
  ]) {
    if (!existsSync(file)) throw new StopError(`Can't build the guide for ${journey.name}: no ${what} at ${rel(file)}.`);
  }
  const timing = JSON.parse(readFileSync(at.timing, 'utf8'));
  const narration = JSON.parse(readFileSync(at.narration, 'utf8'));
  const length = await durationMs(at.video);

  const grey = async (ms) => {
    const { stdout } = await exec('ffmpeg', [
      '-v', 'error', '-ss', (ms / 1000).toFixed(3), '-i', at.video, '-frames:v', '1',
      '-vf', 'format=gray', '-f', 'rawvideo', '-',
    ], { encoding: 'buffer', maxBuffer: 1 << 26 });
    return new Uint8Array(stdout);
  };

  const planned = guidePlan(journey, timing, length, narration, config.recording.pauseAfterClipMs);
  const frames = await Promise.all(planned.map((s) => (s.frameMs === null ? null : grey(s.frameMs))));
  const plan = dropRepeats(planned, (a, b) => Boolean(
    frames[a] && frames[b] && changedShare(frames[a], frames[b]) < SAME_SCREEN,
  ));

  rmSync(at.guidePictures, { recursive: true, force: true });
  mkdirSync(at.guidePictures, { recursive: true });
  const steps = [];
  for (const [i, s] of plan.entries()) {
    let picture = null;
    if (s.frameMs !== null) {
      picture = `${journey.name}.guide/${journey.name}-${i}.jpg`;
      await exec('ffmpeg', [
        '-v', 'error', '-y', '-ss', (s.frameMs / 1000).toFixed(3), '-i', at.video,
        '-frames:v', '1', '-q:v', '3', path.join(at.output, picture),
      ]);
    }
    steps.push({ step: s.n, do: s.do, see: s.see, why: s.why, picture, at: s.frameMs });
  }
  writeFileSync(at.guide, `${JSON.stringify({ journey: journey.name, title: journey.titleCard, steps }, null, 2)}\n`);

  // One numbered step per screen: a step with a picture starts one, and
  // the steps after it without one join it.
  const screens = [];
  for (const s of steps) {
    if (s.picture || !screens.length) screens.push({ picture: s.picture, lines: [] });
    screens.at(-1).lines.push(s);
  }
  const fromWork = path.relative(at.work, at.output).split(path.sep).join('/');
  writeFileSync(
    at.guidePreview,
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(journey.titleCard)}: guide preview</title>`
      + '<style>body{font:16px/1.5 system-ui;max-width:52rem;margin:2rem auto;padding:0 1rem}'
      + 'section{display:grid;grid-template-columns:2rem 1fr 12rem;gap:1rem;border-top:1px solid #ccc;padding:1rem 0}'
      + 'section p{margin:0 0 .5rem}img{width:100%;border:1px solid #ccc;border-radius:.5rem}'
      + '.num{font-weight:700;font-size:1.25rem}.why{color:#555;font-style:italic}.n{color:#555;font-size:.85rem}</style>'
      + `<h1>${esc(journey.titleCard)}</h1>`
      + "<p>Check that each picture shows nothing its step's words leave out.</p>"
      + screens.map((screen, k) => `<section><div class="num">${k + 1}</div><div>${
        screen.lines.map((s) => `<p class="n">Journey step ${s.step}${s.at === null ? '' : `, at ${(s.at / 1000).toFixed(1)}s`}</p>`
          + (s.do ? `<p><strong>${esc(s.do)}</strong></p>` : '')
          + (s.see ? `<p>${esc(s.see)}</p>` : '')
          + (s.why ? `<p class="why">${esc(s.why)}</p>` : '')).join('')
      }</div>${screen.picture ? `<img src="${esc(`${fromWork}/${screen.picture}`)}" alt="">` : '<div></div>'}</section>`).join('')
      + '</html>\n',
  );

  const pictures = steps.filter((s) => s.picture).length;
  console.log(
    `${journey.name}: ${screens.length} numbered steps, ${pictures} pictures. `
      + `Look it over: ${rel(at.guidePreview)}`,
  );
}

await main(async () => {
  const config = setup();
  for (const journey of pickTutorials(config, process.argv.slice(2), USAGE)) {
    await guide(config, journey);
  }
});
