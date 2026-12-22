#!/usr/bin/env node
/**
 * The journey check: holds every journey to VOCABULARY.md and to the
 * Cypress spec generated from it.
 *
 * It needs no app, browser, or network, so it runs in a second and
 * belongs in a pre-push hook and in CI.
 *
 *   ERROR  a header label or a Do/See/Why label is missing its bold
 *   ERROR  a step matches no phrasing in VOCABULARY.md
 *   ERROR  steps aren't numbered 1, 2, 3… in order
 *   ERROR  **Starts at** without **Starts as**
 *   ERROR  a phone-only step in a journey that doesn't run on a phone
 *   ERROR  a tutorial has no **Title card** or no **Keywords**, or its
 *          keywords aren't lower case and distinct
 *   ERROR  a tutorial that opens cold doesn't start with `Go to`
 *   ERROR  in a tutorial, a step that changes the screen, or takes a
 *          screenshot, has no See: line
 *   ERROR  a Do: line on a check, or a Why: line with no See: before it
 *   ERROR  the spec is missing, its `// N.` comments don't match the
 *          steps, or a step's code doesn't make the call its phrasing
 *          translates to
 *   ERROR  a manual journey (**Automated:** no) that is also a tutorial,
 *          takes a screenshot, still has a spec, or changes the screen
 *          with no See: line to compare it to
 *   ERROR  a manual journey with no **Covers** line, or one naming a
 *          file that isn't there
 *   WARN   a See: line that points rather than describes
 *   WARN   a manual result whose journey is gone
 *   DUE    a manual journey a person needs to run again. It doesn't stop
 *          everyday work; with --release, it's an error.
 *
 * Usage: node check.mjs            every journey
 *        node check.mjs 02 03      journeys whose names start with these
 *        node check.mjs --release  the same, and no manual journey is due
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig, ConfigError } from './lib/config.mjs';
import { parseJourney, journeyFiles } from './lib/journey.mjs';
import { readCovers, readResult, resultPath, strayResults, whyDue } from './lib/manual.mjs';
import { matchStep, PHONE_ONLY } from './lib/vocabulary.mjs';
import { GENERATED, stepComments, stripLineComments, readCall } from './lib/spec.mjs';

const started = performance.now();
const errors = [];
const warnings = [];
const due = [];
let manual = 0;

let config;
try {
  config = loadConfig();
} catch (err) {
  if (!(err instanceof ConfigError)) throw err;
  console.error(`ERROR ${err.message}`);
  process.exit(1);
}

const journeysDir = config.resolve(config.paths.journeys);
const specsDir = config.resolve(config.paths.specs);
const rel = (p) => path.relative(process.cwd(), p);

const args = process.argv.slice(2);
const release = args.includes('--release');
const unknown = args.filter((a) => a.startsWith('--') && a !== '--release');
if (unknown.length) {
  console.error(`ERROR unknown option ${unknown.join(', ')}. The only one is --release.`);
  process.exit(1);
}
const wanted = args.filter((a) => !a.startsWith('--'));
const files = journeyFiles(journeysDir)
  .filter((f) => !wanted.length || wanted.some((w) => path.basename(f).startsWith(w)));

if (!files.length) {
  console.error(`ERROR no journeys in ${rel(journeysDir)}${wanted.length ? ` matching ${wanted.join(', ')}` : ''}.`);
  process.exit(1);
}

/** See: lines that point at the screen instead of describing it. */
const GESTURES = /\b(tap here|click here|this one|like this|as shown|you're all set|all done|and that's it)\b/i;

for (const file of files) {
  const j = parseJourney(file);
  const where = rel(file);
  const error = (msg) => errors.push(`${where}: ${msg}`);

  j.problems.forEach(error);

  if (!j.steps.length) error('no numbered steps under `## Steps`');
  j.steps.forEach((s, i) => {
    if (s.n !== i + 1) error(`step ${s.n} should be numbered ${i + 1}`);
  });

  if (j.startsAt && !j.startsAs) error('**Starts at** needs **Starts as**: it says where that session opens');

  const matched = j.steps.map((s) => {
    const phone = PHONE_ONLY.some((re) => re.test(s.text));
    if (phone) {
      if (j.runsOn !== 'phone') error(`step ${s.n} only runs on a phone; add \`- **Runs on:** phone\``);
      return { phone: true };
    }
    const m = matchStep(s.text);
    if (!m) error(`step ${s.n} matches no phrasing in VOCABULARY.md:\n      ${s.text}`);
    for (const marker of s.markers) {
      if (marker !== 'shot' && !marker.startsWith('blackout:')) {
        error(`step ${s.n}: unknown marker \`[${marker}]\``);
      }
    }
    return m;
  });

  // ---- narration ----
  j.steps.forEach((s, i) => {
    const m = matched[i];
    const visual = !!m?.entry?.visual;
    if (s.do && m && !m.phone && !visual) {
      error(`step ${s.n} is a check, so it has nothing to do: move its Do: line to the step before`);
    }
    if (s.why && (!s.see || s.order.indexOf('why') < s.order.indexOf('see'))) {
      error(`step ${s.n}: a Why: line comes after a See: line, so the listener hears what it is first`);
    }
    if (!j.automated && visual && !s.see) {
      error(`step ${s.n} changes the screen, so a manual journey needs a See: line: it's what the person compares the screen to`);
    }
    if (!j.isTutorial || !j.automated) return;
    if ((visual || s.hasShot) && !s.see) {
      error(`step ${s.n} ${s.hasShot ? 'takes a screenshot' : 'changes the screen'}, so a tutorial needs a See: line describing it`);
    }
    if (s.see && (s.see.split(/\s+/).length < 4 || GESTURES.test(s.see))) {
      warnings.push(`${where}: step ${s.n}'s See: line should describe the screen, not point at it:\n      ${s.see}`);
    }
  });

  // ---- manual journeys ----
  if (j.automated && j.covers.length) {
    error('**Covers** is for manual journeys: an automated one runs every time, so nothing goes out of date');
  }
  if (!j.automated) {
    manual += 1;
    if (j.isTutorial) error('a manual journey can\'t be a tutorial: the recording is the automated run');
    const shots = j.steps.filter((s) => s.markers.length).map((s) => s.n);
    if (shots.length) error(`step ${shots.join(', ')}: a manual journey takes no screenshots, so it has no markers`);
    const spec = path.join(specsDir, `${j.name}.cy.js`);
    if (existsSync(spec)) error(`it's marked **Automated:** no, and still has a spec at ${rel(spec)}. Delete one or the other.`);

    if (!j.value('Covers')) {
      error('a manual journey needs a **Covers** line: the files that, when they change, mean it should be run again');
    }
    const { missing } = readCovers(config, j);
    if (missing.length) error(`**Covers** names ${missing.map((m) => `\`${m}\``).join(' and ')}, which isn't there`);
    try {
      const { reasons } = whyDue(config, j, readResult(config, j));
      if (reasons.length) due.push(`${where}: ${reasons.join('; ')}`);
    } catch (err) {
      errors.push(`${rel(resultPath(config, j))}: can't be read: ${err.message}. Run the journey again to replace it.`);
    }
  }

  // ---- tutorials ----
  if (j.isTutorial && j.automated) {
    if (!j.titleCard) error('a tutorial needs a **Title card**');
    if (!j.keywords.length) error('a tutorial needs **Keywords**');
    const lower = j.keywords.filter((k) => k !== k.toLowerCase());
    if (lower.length) error(`keywords are lower case: ${lower.join(', ')}`);
    const repeats = j.keywords.filter((k, i) => j.keywords.indexOf(k) !== i);
    if (repeats.length) error(`keywords repeat: ${[...new Set(repeats)].join(', ')}`);
    if (!j.startsAs && j.steps[0] && !/^Go to `/.test(j.steps[0].text)) {
      error('a tutorial that opens cold starts with a `Go to` step, so the video has a screen to open on');
    }
  }

  // ---- the spec ----
  if (!j.automated || j.runsOn === 'phone') continue;
  const specPath = path.join(specsDir, `${j.name}.cy.js`);
  if (!existsSync(specPath)) {
    error(`no spec at ${rel(specPath)}. Generate it from the journey.`);
    continue;
  }
  const spec = readFileSync(specPath, 'utf8');
  const specWhere = rel(specPath);
  if (!spec.includes(GENERATED)) {
    errors.push(`${specWhere}: doesn't say it's generated, so it may have been written by hand. Generate it from the journey.`);
  }

  const code = stripLineComments(spec);
  const header = code.slice(0, stepComments(spec)[0]?.at ?? code.length);
  const expectCall = (src, name, want, what) => {
    const got = readCall(src, name);
    if (!got) return `never calls \`cy.${name}\` for ${what}`;
    if (!got.literal) return `\`cy.${name}\` for ${what} needs plain literal arguments the check can compare`;
    const differs = want.some((w, k) => got.args[k] !== w);
    return differs
      ? `\`cy.${name}(${got.args.map((a) => JSON.stringify(a)).join(', ')})\` doesn't match ${what}, which wants ${want.map((w) => JSON.stringify(w)).join(', ')}`
      : null;
  };
  const drift = (msg) => errors.push(`${specWhere}: has drifted from the journey: ${msg}`);

  if (j.startsAs) {
    const m = expectCall(header, 'startAs', [j.startsAs, j.startsAt ?? '/'], '**Starts as** and **Starts at**');
    if (m) drift(m);
  }
  if (j.needs) {
    const m = expectCall(header, 'needs', [j.needs], '**Needs**');
    if (m) drift(m);
  }
  if (j.isTutorial) {
    const m = expectCall(header, 'beginJourney', [j.titleCard], 'the **Title card**');
    if (m) drift(m);
    if (!readCall(code, 'endJourney')) drift('a tutorial\'s spec ends with `cy.endJourney()`');
  }

  const comments = stepComments(spec);
  if (comments.length !== j.steps.length) {
    drift(`it has ${comments.length} step comments, and the journey has ${j.steps.length} steps`);
    continue;
  }
  comments.forEach((c, i) => {
    const s = j.steps[i];
    if (c.n !== s.n || c.text !== s.raw) {
      drift(`step ${s.n} reads\n      ${c.text}\n      and the journey says\n      ${s.raw}`);
      return;
    }
    const m = matched[i];
    if (!m || m.phone) return;
    const segment = stripLineComments(spec.slice(c.at, comments[i + 1]?.at ?? spec.length));
    const problem = expectCall(segment, m.entry.call.name, m.args, `step ${s.n}`);
    if (problem) drift(problem);
    if (s.hasShot && !readCall(segment, 'shot')) drift(`step ${s.n} has \`[shot]\` and never calls \`cy.shot\``);
  });
}

if (!wanted.length) {
  for (const file of strayResults(config, files.map(parseJourney))) {
    warnings.push(`${rel(file)}: no manual journey has this name, so it can be deleted`);
  }
}

for (const w of warnings) console.log(`WARN  ${w}`);
for (const d of due) console.log(`DUE   ${d}`);
for (const e of errors) console.log(`ERROR ${e}`);
const ms = Math.round(performance.now() - started);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
console.log(
  `\nChecked ${count(files.length, 'journey')} in ${ms} ms: ${count(errors.length, 'error')}, ${count(warnings.length, 'warning')}.`,
);
if (manual) {
  console.log(`${count(files.length - manual, 'journey')} automated, ${manual} manual, ${due.length} due to be run by a person.`);
}
if (release && due.length) console.log('A release needs every manual journey to have a pass that still counts.');
process.exit(errors.length || (release && due.length) ? 1 : 0);
