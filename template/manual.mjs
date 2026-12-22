#!/usr/bin/env node
/**
 * Walks a person through a manual journey, and records the result.
 *
 * It shows one step at a time: what to do, then what should happen. A
 * pass means the person looked at every step and it was right. The
 * result goes in `paths.manualRuns`, to commit with the code it tested.
 *
 * It prints plain lines and reads typed ones. It never redraws the
 * screen or takes single keypresses, because the person running it may
 * be using a screen reader, sometimes as the very thing being tested.
 *
 * Usage: node manual.mjs                    list them, and choose one
 *        node manual.mjs 08                 run journey 08
 *        node manual.mjs 08 --not-affected "Only the footer changed"
 *
 * The last one keeps a pass that a changed file made due, when a person
 * has looked at the change and it can't affect the journey. It's
 * recorded with its reason, apart from the pass, and it doesn't make
 * the pass last any longer.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { need } from './lib/config.mjs';
import { journeyFiles, parseJourney } from './lib/journey.mjs';
import {
  appVersion, day, fingerprintJourney, readCovers, readResult, resultPath, whyDue, writeResult,
} from './lib/manual.mjs';
import { main, rel, setup, StopError } from './lib/run.mjs';

const say = (line = '') => console.log(line);

/** Wraps text under a label, so Do and See line up. */
function labelled(label, text) {
  const width = Math.min(78, process.stdout.columns || 78) - 8;
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const line = lines.at(-1);
    if (line && line.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  say(lines.map((line, i) => `  ${(i ? '' : label).padEnd(5)} ${line}`).join('\n'));
}

const plain = (text) => text.replaceAll('`', '');

/* ---------------- asking ---------------- */

/** Thrown when the person quits, or closes the terminal: nothing is recorded. */
class Quit extends Error {}

function asker() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let waiting = null;
  let closed = false;
  rl.on('close', () => {
    closed = true;
    waiting?.reject(new Quit());
  });
  return {
    ask: (question) => new Promise((resolve, reject) => {
      if (closed) return reject(new Quit());
      waiting = { reject };
      return rl.question(question, (answer) => {
        waiting = null;
        resolve(answer.trim());
      });
    }),
    close: () => rl.close(),
  };
}

function openInBrowser(url) {
  const [command, ...args] = process.platform === 'darwin' ? ['open', url]
    : process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', url]
      : ['xdg-open', url];
  // The address is on screen too, so there's nothing to do if this fails.
  spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

/* ---------------- before the first step ---------------- */

async function appAnswers(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(5000) });
  } catch {
    throw new StopError(`Nothing answers at ${url}. Start your app first.`);
  }
}

function resetData(config) {
  if (!config.manual.reset) return;
  const run = spawnSync(config.manual.reset, {
    shell: true, cwd: config.root, encoding: 'utf8', timeout: 120000,
  });
  if (run.status !== 0) {
    throw new StopError(
      `\`manual.reset\` failed, so the app may not match what the journey describes. Nothing was recorded.\n${
        (run.stderr || run.stdout || run.error?.message || '').trim()}`,
    );
  }
  say('The app\'s data is back to its starting point.');
}

/** Header lines that set data up before an automated run, which nothing does here. */
const SET_UP_BY_HAND = [
  'Starts unverified', 'Fresh account', 'Signed up beforehand', 'Fixture', 'Needs',
  'Owes hold', 'Owes only', 'Owes nothing', 'Reports only',
];

/** Everything the person does, in order: getting to the first screen, then each step. */
function walkOf(config, journey) {
  const walk = [];
  const home = config.app.url;
  if (journey.startsAs) {
    walk.push({ heading: 'Before step 1', do: `Sign in as ${journey.startsAs}.`, url: home });
  }
  if (journey.startsAt) {
    walk.push({
      heading: 'Before step 1', do: 'Open the page the journey starts on.', url: new URL(journey.startsAt, home).href,
    });
  }
  for (const s of journey.steps) {
    const goTo = /^Go to `([^`]+)`\.$/.exec(s.text);
    walk.push({
      heading: `Step ${s.n} of ${journey.steps.length}`,
      n: s.n,
      do: s.do || plain(s.text),
      see: s.see || null,
      url: goTo ? new URL(goTo[1], home).href : null,
    });
  }
  return walk;
}

/* ---------------- one run ---------------- */

async function walkThrough(walk, ask) {
  let i = 0;
  while (i < walk.length) {
    const step = walk[i];
    say(`\n${step.heading}`);
    labelled('Do', step.do);
    if (step.url) labelled('', step.url);
    if (step.see) labelled('See', step.see);
    const keys = [
      step.see ? 'Enter: that\'s what happened' : 'Enter: done',
      'p: something\'s wrong',
      ...(step.url ? ['o: open the page'] : []),
      ...(i ? ['b: back'] : []),
      'q: quit',
    ];
    say(`\n  ${keys.join('   ')}`);

    for (;;) {
      const answer = (await ask('  > ')).toLowerCase();
      if (answer === '') { i += 1; break; }
      if (answer === 'q') throw new Quit();
      if (answer === 'b' && i) { i -= 1; break; }
      if (answer === 'o' && step.url) { openInBrowser(step.url); continue; }
      if (answer === 'p') {
        const note = await ask('  What went wrong? (Enter to go back) ');
        if (!note) break;
        return { result: 'problem', step: step.n ?? null, stepText: step.do, note };
      }
      say(`  Type one of these, then Enter. ${keys.join('   ')}`);
    }
  }
  return { result: 'pass' };
}

function computer() {
  if (process.platform === 'darwin') {
    try {
      return `macOS ${execFileSync('sw_vers', ['-productVersion'], { encoding: 'utf8' }).trim()}`;
    } catch { /* fall through to what Node knows */ }
  }
  return `${os.type()} ${os.release()}`;
}

async function run(config, journey, ask) {
  need(config, 'app.url');
  const { files, missing } = readCovers(config, journey);
  if (!journey.covers.length || missing.length || journey.problems.length) {
    throw new StopError(`${journey.name} needs fixing before it's run. The journey check says what's wrong.`);
  }

  say(`\n${journey.number} — ${journey.title}`);
  if (journey.proves) labelled('Tests', plain(journey.proves));
  const first = [
    journey.value('Preconditions'),
    ...SET_UP_BY_HAND.filter((label) => journey.value(label)).map((label) => `${label}: ${journey.value(label)}`),
  ].filter(Boolean);
  for (const [i, line] of first.entries()) labelled(i ? '' : 'Needs', plain(line));
  await appAnswers(config.app.url);
  say(`\n  Enter: start${config.manual.reset ? ', which resets the app\'s data' : ''}   q: quit`);
  if ((await ask('  > ')).toLowerCase() === 'q') throw new Quit();
  resetData(config);

  const outcome = await walkThrough(walkOf(config, journey), ask);
  say(outcome.result === 'pass' ? '\nEvery step passed.' : '\nProblem noted.');
  const testedWith = await ask('What did you test with, such as Safari 27 and VoiceOver? (Enter to skip) ');
  const tester = await ask('Your name, if you want it in the file? (Enter to skip) ');

  const file = writeResult(config, journey, {
    journey: journey.name,
    ...outcome,
    at: new Date().toISOString(),
    ...(tester && { tester }),
    ...(testedWith && { testedWith }),
    computer: computer(),
    appVersion: appVersion(config),
    journeyFingerprint: fingerprintJourney(journey),
    // As they were when the run began: a file changed since then wasn't tested.
    covers: files,
  });
  say(`\nSaved to ${rel(file)}. Commit it, so everyone knows.`);
  const { files: now } = readCovers(config, journey);
  const changed = Object.keys(files).filter((f) => files[f] !== now[f]);
  if (outcome.result === 'pass' && changed.length) {
    say(`${changed.join(' and ')} changed while you were testing, so this journey is already due again.`);
  }
}

/* ---------------- choosing ---------------- */

function resultOf(config, journey) {
  try {
    return readResult(config, journey);
  } catch (err) {
    throw new StopError(`${rel(resultPath(config, journey))} can't be read: ${err.message}. Delete it, then run the journey again.`);
  }
}

function status(config, journey) {
  const result = resultOf(config, journey);
  const { reasons } = whyDue(config, journey, result);
  return reasons.length ? `due: ${reasons.join('; ')}` : `passed on ${day(result.at)}`;
}

async function choose(config, journeys, ask) {
  const rows = journeys
    .map((journey) => ({ journey, status: status(config, journey) }))
    .sort((a, b) => b.status.startsWith('due') - a.status.startsWith('due'));
  say('Manual journeys\n');
  for (const { journey, status: s } of rows) say(`  ${journey.number}  ${journey.title}\n      ${s}`);
  say(`\n  Type a number, or Enter for ${rows[0].journey.number}. q: quit`);
  for (;;) {
    const answer = (await ask('  > ')).toLowerCase();
    if (answer === 'q') throw new Quit();
    const picked = answer === '' ? rows[0] : rows.find(({ journey }) => Number(journey.number) === Number(answer));
    if (picked) return picked.journey;
    say(`  There's no manual journey ${answer}.`);
  }
}

/** Keeps a pass after a person has looked at what changed. */
function markNotAffected(config, journey, reason) {
  const result = resultOf(config, journey);
  const { reasons, changed, onlyFiles } = whyDue(config, journey, result);
  if (!reasons.length) {
    say(`${journey.name} isn't due: it passed on ${day(result.at)}, and nothing it covers has changed.`);
    return;
  }
  if (!onlyFiles) {
    throw new StopError(`${journey.name} needs a person to run it: ${reasons.join('; ')}.`);
  }
  const file = writeResult(config, journey, {
    ...result,
    covers: readCovers(config, journey).files,
    notAffected: [...(result.notAffected ?? []), { at: new Date().toISOString(), reason, files: changed }],
  });
  say(`Marked not affected by the change to ${changed.join(', ')}. Its pass is still from ${day(result.at)}.`);
  say(`Saved to ${rel(file)}. Commit it, so everyone knows.`);
}

const USAGE = 'Usage: manual.mjs [journey] [--not-affected "why the change doesn\'t matter"]';

await main(async () => {
  const args = process.argv.slice(2);
  const flag = args.indexOf('--not-affected');
  const reason = flag === -1 ? null : (args[flag + 1] ?? '').trim();
  const wanted = args.filter((a, i) => flag === -1 || (i !== flag && i !== flag + 1));
  if (wanted.length > 1 || wanted.some((a) => a.startsWith('-'))) throw new StopError(USAGE);
  if (reason !== null && (!reason || reason.startsWith('--') || !wanted.length)) {
    throw new StopError(`Say which journey, and why the change doesn't matter.\n${USAGE}`);
  }

  const config = setup();
  const all = journeyFiles(config.resolve(config.paths.journeys)).map(parseJourney);
  const manual = all.filter((j) => !j.automated);
  let journey = null;
  if (wanted.length) {
    const matches = all.filter((j) => j.name.startsWith(wanted[0]));
    if (matches.length !== 1) {
      throw new StopError(matches.length
        ? `${wanted[0]} matches ${matches.map((j) => j.name).join(' and ')}. Say which.`
        : `No journey matches ${wanted[0]}.`);
    }
    [journey] = matches;
    if (journey.automated) throw new StopError(`${journey.name} is automated: it runs with your other specs.`);
  } else if (!manual.length) {
    say(`No journey in ${rel(config.resolve(config.paths.journeys)) || path.sep} is marked **Automated:** no.`);
    return;
  }

  if (reason !== null) {
    markNotAffected(config, journey, reason);
    return;
  }
  if (!process.stdin.isTTY) throw new StopError('A manual journey needs a person at a terminal.');
  const { ask, close } = asker();
  try {
    await run(config, journey ?? await choose(config, manual, ask), ask);
  } catch (err) {
    if (!(err instanceof Quit)) throw err;
    say('\nNothing was recorded.');
  } finally {
    close();
  }
});
