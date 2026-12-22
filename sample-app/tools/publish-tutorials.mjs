#!/usr/bin/env node
/**
 * Puts the finished tutorials where the app's Help page can show them.
 *
 * The template writes them to `.steward/output/`, which git ignores, and
 * has no publisher yet. This is the smallest one that works for this
 * app: it copies every tutorial's files into `public/tutorials/`, as the
 * template wrote them, and adds two things the Help page needs:
 *
 *   index.json       every tutorial, in order: what the list shows
 *   <journey>.jpg    the title card, shown before the video plays
 *
 * It replaces the whole folder, so a tutorial whose journey is gone
 * goes too. It checks everything first, and changes nothing if a
 * tutorial hasn't been built, or its journey has changed since.
 *
 * Usage: node tools/publish-tutorials.mjs
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CARD_SAMPLE_SEC } from '../../template/lib/probe.mjs';
import { durationMs, exec, main, pickTutorials, places, rel, setup, StopError } from '../../template/lib/run.mjs';

await main(async () => {
  const config = setup();
  const tutorials = pickTutorials(config, ['--all'], '');
  const dest = config.resolve('./public/tutorials');

  const problems = [];
  for (const journey of tutorials) {
    const at = places(config, journey);
    const files = [at.video, at.captions, at.transcript, at.guide, at.guidePictures];
    const missing = files.filter((file) => !existsSync(file));
    if (missing.length) {
      problems.push(`${journey.name} isn't built: no ${missing.map(rel).join(', ')}`);
    } else if (statSync(at.video).mtimeMs < statSync(journey.file).mtimeMs) {
      problems.push(`${journey.name}.md has changed since its video was made`);
    }
  }
  if (problems.length) {
    throw new StopError(
      `Can't publish yet:\n${problems.map((p) => `  - ${p}`).join('\n')}\nRun \`npm run tutorials -- --all\`.`,
    );
  }

  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const index = [];
  for (const journey of tutorials) {
    const at = places(config, journey);
    for (const file of [at.video, at.captions, at.transcript, at.guide, at.guidePictures]) {
      cpSync(file, path.join(dest, path.basename(file)), { recursive: true });
    }
    await exec('ffmpeg', [
      '-v', 'error', '-y', '-ss', String(CARD_SAMPLE_SEC), '-i', at.video,
      '-frames:v', '1', '-q:v', '3', path.join(dest, `${journey.name}.jpg`),
    ]);
    index.push({
      // The address in Help: the journey's name without its number, so
      // renumbering the journeys doesn't break a link.
      slug: journey.name.replace(/^\d+-/, ''),
      journey: journey.name,
      title: journey.titleCard,
      durationMs: await durationMs(at.video),
      steps: JSON.parse(readFileSync(at.guide, 'utf8')).steps.filter((s) => s.picture).length,
    });
  }
  writeFileSync(path.join(dest, 'index.json'), `${JSON.stringify({ tutorials: index }, null, 2)}\n`);
  console.log(`Published ${index.length} tutorials to ${rel(dest)}: ${index.map((t) => t.slug).join(', ')}`);
});
