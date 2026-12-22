/**
 * Manual journeys: what a run records, and when one is due again.
 *
 * A manual journey (`**Automated:** no`) is run by a person, with
 * manual.mjs. Its latest result is one small JSON file, named after the
 * journey, in `paths.manualRuns`. The file is committed: that's how
 * everyone else, and CI, knows whether the run still counts.
 *
 * A result holds a fingerprint of each file the journey's `**Covers:**`
 * line names, and one of the journey itself. The check compares them
 * with the files as they are now. It compares contents rather than
 * commits, so it works the same before a commit, after a rebase or a
 * squash, and with no git at all.
 *
 * It only knows about the files it's told about. A change anywhere
 * else, or in a browser or a screen reader, isn't seen, which is why a
 * pass also runs out after `manual.dueAfterDays`.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;

const hash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** A file's fingerprint. Line endings don't count, since git can change them. */
const fingerprintFile = (file) =>
  hash(readFileSync(file, 'latin1').replaceAll('\r\n', '\n'));

/**
 * The journey's own fingerprint: the parts the person running it reads
 * and compares. Rewrapping a line doesn't change it, and neither does
 * editing **Covers**, which is compared file by file.
 */
export const fingerprintJourney = (journey) => hash(JSON.stringify([
  journey.proves,
  journey.value('Preconditions'),
  journey.startsAs,
  journey.startsAt,
  journey.steps.map((s) => [s.text, s.do, s.see]),
]));

function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules')
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? filesIn(full) : entry.isFile() ? [full] : [];
    });
}

/**
 * The files a journey covers now, each with its fingerprint, and any
 * path that leads nowhere. A folder covers every file inside it.
 */
export function readCovers(config, journey) {
  const files = {};
  const missing = [];
  for (const covered of journey.covers) {
    const full = config.resolve(covered);
    const found = !existsSync(full) ? [] : statSync(full).isDirectory() ? filesIn(full) : [full];
    if (!found.length) missing.push(covered);
    for (const file of found) {
      files[path.relative(config.root, file).split(path.sep).join('/')] = fingerprintFile(file);
    }
  }
  return { files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))), missing };
}

/* ---------------- results ---------------- */

export const resultPath = (config, journey) =>
  path.join(config.resolve(config.paths.manualRuns), `${journey.name}.json`);

/** The journey's latest result, or null. Throws if the file can't be read as one. */
export function readResult(config, journey) {
  const file = resultPath(config, journey);
  if (!existsSync(file)) return null;
  const result = JSON.parse(readFileSync(file, 'utf8'));
  const whole = result && ['pass', 'problem'].includes(result.result)
    && !Number.isNaN(Date.parse(result.at)) && result.covers && typeof result.covers === 'object';
  if (!whole) throw new Error('it isn\'t a result manual.mjs wrote');
  return result;
}

export function writeResult(config, journey, result) {
  const file = resultPath(config, journey);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  return file;
}

/** Results whose journey is gone, renamed, or no longer manual. */
export function strayResults(config, journeys) {
  const dir = config.resolve(config.paths.manualRuns);
  if (!existsSync(dir)) return [];
  const manual = new Set(journeys.filter((j) => !j.automated).map((j) => `${j.name}.json`));
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json') && !manual.has(f))
    .map((f) => path.join(dir, f));
}

/* ---------------- due or not ---------------- */

/** The date, where the person reading it is, as 2027-01-31. */
export const day = (iso) => new Date(iso).toLocaleDateString('sv-SE');

/**
 * Why a journey needs running again: a list of reasons, empty when its
 * last pass still counts. `onlyFiles` says every reason is a changed
 * file, the one kind a person can look at and judge not to matter.
 */
export function whyDue(config, journey, result, now = Date.now()) {
  if (!result) return { reasons: ['it has never been run'], changed: [], onlyFiles: false };
  if (result.result === 'problem') {
    const where = result.step ? ` at step ${result.step}` : '';
    return {
      reasons: [`its last run, on ${day(result.at)}, found a problem${where}: ${result.note}`],
      changed: [],
      onlyFiles: false,
    };
  }

  const reasons = [];
  if (result.journeyFingerprint !== fingerprintJourney(journey)) {
    reasons.push(`the journey has changed since it passed on ${day(result.at)}`);
  }
  const limit = config.manual.dueAfterDays;
  const age = Math.floor((now - Date.parse(result.at)) / DAY_MS);
  if (limit !== 'never' && age > limit) {
    reasons.push(`it last passed ${age} days ago, and a pass lasts ${limit}`);
  }
  const others = reasons.length;

  const { files } = readCovers(config, journey);
  const changed = [...new Set([...Object.keys(result.covers), ...Object.keys(files)])]
    .filter((file) => result.covers[file] !== files[file])
    // A file taken off the **Covers** line isn't a change to the app.
    .filter((file) => file in files || !existsSync(config.resolve(file)))
    .sort();
  if (changed.length) {
    const cleared = result.notAffected?.at(-1);
    const since = cleared
      ? `it was marked not affected on ${day(cleared.at)}`
      : `it passed on ${day(result.at)}`;
    reasons.push(`${list(changed)} changed since ${since}`);
  }
  return { reasons, changed, onlyFiles: changed.length > 0 && others === 0 };
}

/** `a`, `a and b`, or `a, b, and 4 more files`. */
function list(files) {
  if (files.length <= 2) return files.join(' and ');
  if (files.length === 3) return `${files[0]}, ${files[1]}, and ${files[2]}`;
  return `${files[0]}, ${files[1]}, and ${files.length - 2} more files`;
}

/** The app's version, from the file `app.version` names or as written there. */
export function appVersion(config) {
  const from = config.app.version;
  if (typeof from !== 'string') return from == null ? null : String(from);
  if (!from.endsWith('.json')) return from;
  const file = config.resolve(from);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, 'utf8')).version ?? null;
}
