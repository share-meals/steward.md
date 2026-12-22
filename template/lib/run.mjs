/**
 * What the four recording stages share: which journeys a command means,
 * where each journey's files go, and a way to stop with a plain message.
 */
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { loadConfig, ConfigError } from './config.mjs';
import { parseJourney, journeyFiles } from './journey.mjs';

export const exec = promisify(execFile);

export class StopError extends Error {}

/** Runs a stage, printing a StopError or ConfigError as a message, not a stack. */
export async function main(fn) {
  try {
    await fn();
  } catch (err) {
    if (!(err instanceof StopError || err instanceof ConfigError)) throw err;
    console.error(`\n${err.message}`);
    process.exit(1);
  }
}

/**
 * The tutorials a command names: journeys whose file names start with
 * the given words (`02`, `02-writing-a-haiku`), or every tutorial with
 * `--all`.
 */
export function pickTutorials(config, args, usage) {
  const all = args.includes('--all');
  const wanted = args.filter((a) => !a.startsWith('--'));
  if (!all && !wanted.length) throw new StopError(usage);
  const files = journeyFiles(config.resolve(config.paths.journeys))
    .filter((f) => all || wanted.some((w) => path.basename(f).startsWith(w)));
  const journeys = files.map(parseJourney);
  for (const w of wanted) {
    if (!journeys.some((j) => j.name.startsWith(w))) throw new StopError(`No journey matches ${w}.`);
  }
  const notTutorials = journeys.filter((j) => !j.isTutorial);
  if (!all && notTutorials.length) {
    throw new StopError(
      `${notTutorials.map((j) => j.name).join(', ')} ${notTutorials.length === 1 ? 'is' : 'are'} ` +
        'not marked `**Renders as tutorial:** yes`, so there is nothing to record.',
    );
  }
  return journeys.filter((j) => j.isTutorial);
}

/** Where a journey's working files go, and where finished tutorials go. */
export function places(config, journey) {
  const work = path.join(config.resolve(config.paths.work), journey.name);
  const output = config.resolve(config.paths.output);
  return {
    work,
    audio: path.join(work, 'audio'),
    narration: path.join(work, 'narration.json'),
    cues: path.join(work, 'cues.json'),
    timing: path.join(work, 'timing.json'),
    render: path.join(work, 'render.json'),
    recording: path.join(work, 'recording.mp4'),
    guidePreview: path.join(work, 'guide-preview.html'),
    output,
    video: path.join(output, `${journey.name}.mp4`),
    captions: path.join(output, `${journey.name}.vtt`),
    transcript: path.join(output, `${journey.name}.txt`),
    guide: path.join(output, `${journey.name}.guide.json`),
    guidePictures: path.join(output, `${journey.name}.guide`),
  };
}

export async function durationMs(file) {
  const { stdout } = await exec('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ]);
  return Math.round(Number.parseFloat(stdout.trim()) * 1000);
}

export function setup() {
  return loadConfig();
}

export const rel = (p) => path.relative(process.cwd(), p);
