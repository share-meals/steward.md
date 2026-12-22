#!/usr/bin/env node
/**
 * The record stage: runs a tutorial's spec as a recording.
 *
 * The same spec as the test, run with `STEWARD_RECORD=1`: a black
 * leader, the title card, a visible cursor, typing at a readable pace,
 * and every step held for as long as its narration takes to speak.
 * Writes, into the journey's working folder:
 *
 *   recording.mp4   what Cypress recorded, runner and all
 *   timing.json     when each cue was spoken, from the title card
 *
 * It checks first for what would otherwise fail a minute in: the voice
 * stage's narration, the spec, the app answering, and a title card
 * whose text can be read.
 *
 * Records in Chrome, as the tests run. The Share Meals app recorded in
 * Electron, which Cypress 16 deprecates as a test browser; the sample's
 * tutorials came out the same in both. Set `adapters.driver.recordBrowser`
 * to record in another Chromium browser.
 *
 * Usage: node record.mjs 02 03     journeys whose names start with these
 *        node record.mjs --all     every tutorial
 */
import { existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { need } from './lib/config.mjs';
import { contrastRatio, parseHex } from './lib/cover.mjs';
import { main, pickTutorials, places, rel, setup, StopError } from './lib/run.mjs';

const USAGE = 'Usage: node record.mjs <journey>… | --all';

await main(async () => {
  const config = setup();
  need(config, 'app.url');
  const journeys = pickTutorials(config, process.argv.slice(2), USAGE);
  const driver = typeof config.adapters.driver === 'object' ? config.adapters.driver ?? {} : {};
  const browser = driver.recordBrowser ?? 'chrome';

  const problems = [];
  const card = config.titleCard;
  const bg = parseHex(card.background);
  if (!bg || !parseHex(card.text)) {
    problems.push('`titleCard.background` and `titleCard.text` are colours like "#1e3a8a".');
  } else {
    if (Math.max(...bg) <= 40) {
      problems.push(
        `\`titleCard.background\` is ${card.background}, too close to black: the render ` +
          'finds the start of the video by the black before the card.',
      );
    }
    const ratio = contrastRatio(card.background, card.text);
    if (ratio < 4.5) {
      problems.push(
        `The title card's text is ${ratio.toFixed(1)}:1 against its background. ` +
          'WCAG asks for at least 4.5:1.',
      );
    }
  }
  for (const journey of journeys) {
    const at = places(config, journey);
    const spec = path.join(config.resolve(config.paths.specs), `${journey.name}.cy.js`);
    if (!existsSync(spec)) problems.push(`No spec for ${journey.name}. Generate it with translate.mjs.`);
    if (!existsSync(at.narration)) {
      problems.push(`No narration for ${journey.name}. Run voice.mjs first: each step is held for its clip.`);
    } else if (statSync(at.narration).mtimeMs < statSync(journey.file).mtimeMs) {
      problems.push(`${journey.name}.md has changed since it was voiced. Run voice.mjs again.`);
    }
  }
  try {
    await fetch(config.app.url, { method: 'HEAD', signal: AbortSignal.timeout(3000) });
  } catch {
    problems.push(`Nothing answers at ${config.app.url}. Start the app first.`);
  }
  if (problems.length) {
    throw new StopError(`Can't record yet:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }

  for (const journey of journeys) {
    const at = places(config, journey);
    const spec = path.join(config.resolve(config.paths.specs), `${journey.name}.cy.js`);
    const started = Date.now();
    console.log(`Recording ${journey.name} in ${browser}. Each step waits for its narration, so this takes a while…`);
    const result = spawnSync('npx', ['cypress', 'run', '--browser', browser, '--spec', spec], {
      cwd: config.root,
      stdio: 'inherit',
      env: { ...process.env, STEWARD_RECORD: '1' },
    });
    const fresh = (file) => existsSync(file) && statSync(file).mtimeMs >= started;
    if (result.status !== 0) {
      throw new StopError(`The recording of ${journey.name} failed, so its video and timing can't be trusted.`);
    }
    if (!fresh(at.recording) || !fresh(at.timing)) {
      throw new StopError(`The run passed, but left no recording or timing for ${journey.name} in ${rel(at.work)}.`);
    }
    console.log(`Recorded ${journey.name}: ${rel(at.recording)}, ${rel(at.timing)}\n`);
  }
});
