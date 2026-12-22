/**
 * Reads `steward.yaml` from the project's root and fills in defaults.
 *
 * Unknown keys are refused rather than ignored: a misspelt setting
 * that silently does nothing is worse than one that stops the run.
 * docs/configuration.md describes every setting.
 *
 * `yaml` is resolved from the project, not from this file, so the
 * template works whether it's copied into the project or, like the
 * sample app, used from beside it.
 */
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const KNOWN = {
  app: ['url', 'viewport', 'version', 'steps', 'ready'],
  titleCard: ['background', 'text', 'font', 'logo'],
  adapters: ['driver', 'recorder', 'voice', 'setup', 'publisher'],
  audiences: null,
  paths: ['journeys', 'scenarios', 'specs', 'manualRuns', 'work', 'output'],
  recording: ['typingDelayMs', 'pauseAfterClipMs', 'longestClipMs', 'reset'],
  manual: ['reset', 'dueAfterDays'],
  publishing: ['keep', 'targets'],
};

/**
 * The options of the adapters the template has built in. They're
 * checked like any other setting, so a misspelt `pronunce` stops the
 * run instead of doing nothing.
 */
const ADAPTER_OPTIONS = {
  driver: ['recordBrowser'],
  voice: ['voice', 'speed', 'dtype', 'modelCache', 'pronounce'],
};

const DEFAULTS = {
  app: { url: null, viewport: null, version: './package.json', steps: null, ready: 'body' },
  titleCard: {
    background: '#1e3a8a',
    text: '#ffffff',
    font: 'system-ui, sans-serif',
    logo: null,
  },
  adapters: {},
  audiences: null,
  paths: {
    journeys: './journeys',
    scenarios: './journeys/data',
    specs: './cypress/e2e',
    manualRuns: './journeys/manual-runs',
    work: './.steward/work',
    output: './.steward/output',
  },
  recording: {
    typingDelayMs: 80,
    pauseAfterClipMs: 450,
    longestClipMs: 35000,
    reset: 'each',
  },
  manual: { reset: null, dueAfterDays: 90 },
  publishing: { keep: 3, targets: null },
};

export class ConfigError extends Error {}

export function loadConfig(root = process.cwd()) {
  const file = path.join(root, 'steward.yaml');
  let raw = {};
  if (existsSync(file)) {
    const require = createRequire(path.join(root, 'package.json'));
    const YAML = require('yaml');
    raw = YAML.parse(readFileSync(file, 'utf8')) ?? {};
  }

  const problems = [];
  for (const [section, value] of Object.entries(raw)) {
    if (!(section in KNOWN)) {
      problems.push(`unknown setting \`${section}\``);
      continue;
    }
    const keys = KNOWN[section];
    if (!keys || value === null || typeof value !== 'object') continue;
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) problems.push(`unknown setting \`${section}.${key}\``);
    }
  }

  for (const [adapter, keys] of Object.entries(ADAPTER_OPTIONS)) {
    const value = raw.adapters?.[adapter];
    if (value === null || value === undefined) continue;
    if (typeof value !== 'object' || Array.isArray(value)) {
      problems.push(
        `\`adapters.${adapter}\` holds options, such as \`${keys[0]}\`: the template has its ${adapter} built in`,
      );
      continue;
    }
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) problems.push(`unknown setting \`adapters.${adapter}.${key}\``);
    }
  }
  const pronounce = raw.adapters?.voice?.pronounce;
  if (pronounce !== undefined && pronounce !== null
    && (typeof pronounce !== 'object' || Array.isArray(pronounce)
      || Object.values(pronounce).some((said) => typeof said !== 'string'))) {
    problems.push('`adapters.voice.pronounce` maps each written word to how it\'s said, like `"5-7-5": five seven five`');
  }

  const config = {};
  for (const [section, defaults] of Object.entries(DEFAULTS)) {
    const given = raw[section];
    config[section] = defaults && typeof defaults === 'object' && given && typeof given === 'object'
      ? { ...defaults, ...given }
      : given ?? defaults;
  }

  const viewport = config.app.viewport;
  if (viewport && !(Number.isInteger(viewport.width) && Number.isInteger(viewport.height))) {
    problems.push('`app.viewport` needs a whole-number width and height');
  }
  if (!['each', 'group', 'never'].includes(config.recording.reset)) {
    problems.push('`recording.reset` is `each`, `group`, or `never`');
  }
  const { reset, dueAfterDays } = config.manual;
  if (reset !== null && (typeof reset !== 'string' || !reset.trim())) {
    problems.push('`manual.reset` is a command, such as `npm run reset-data`');
  }
  if (dueAfterDays !== 'never' && !(Number.isInteger(dueAfterDays) && dueAfterDays > 0)) {
    problems.push('`manual.dueAfterDays` is a whole number of days, or `never`');
  }

  if (problems.length) {
    throw new ConfigError(`steward.yaml: ${problems.join('; ')}.`);
  }

  config.root = root;
  config.resolve = (p) => path.resolve(root, p);
  return config;
}

/** Stops with a plain message when a setting this command needs is missing. */
export function need(config, ...keys) {
  const missing = keys.filter((key) => {
    const value = key.split('.').reduce((o, k) => o?.[k], config);
    return value === null || value === undefined;
  });
  if (missing.length) {
    throw new ConfigError(
      `steward.yaml: this needs ${missing.map((k) => `\`${k}\``).join(' and ')}.`,
    );
  }
}
