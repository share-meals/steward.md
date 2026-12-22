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
 *   WARN   a See: line that points rather than describes
 *
 * Usage: node check.mjs            every journey
 *        node check.mjs 02 03      journeys whose names start with these
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig, ConfigError } from './lib/config.mjs';
import { parseJourney, journeyFiles } from './lib/journey.mjs';
import { matchStep, PHONE_ONLY } from './lib/vocabulary.mjs';
import { GENERATED, stepComments, stripLineComments, readCall } from './lib/spec.mjs';

const started = performance.now();
const errors = [];
const warnings = [];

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

const wanted = process.argv.slice(2);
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
    if (!j.isTutorial) return;
    if ((visual || s.hasShot) && !s.see) {
      error(`step ${s.n} ${s.hasShot ? 'takes a screenshot' : 'changes the screen'}, so a tutorial needs a See: line describing it`);
    }
    if (s.see && (s.see.split(/\s+/).length < 4 || GESTURES.test(s.see))) {
      warnings.push(`${where}: step ${s.n}'s See: line should describe the screen, not point at it:\n      ${s.see}`);
    }
  });

  // ---- tutorials ----
  if (j.isTutorial) {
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

for (const w of warnings) console.log(`WARN  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
const ms = Math.round(performance.now() - started);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
console.log(
  `\nChecked ${count(files.length, 'journey')} in ${ms} ms: ${count(errors.length, 'error')}, ${count(warnings.length, 'warning')}.`,
);
process.exit(errors.length ? 1 : 0);
