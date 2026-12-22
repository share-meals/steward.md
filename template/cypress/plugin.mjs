/**
 * The Node side of steps.js, for your Cypress config:
 *
 *   import { defineConfig } from 'cypress';
 *   import { loadConfig } from './steward/lib/config.mjs';
 *   import { stewardE2E } from './steward/cypress/plugin.mjs';
 *
 *   export default defineConfig({
 *     e2e: { ...stewardE2E(loadConfig()), supportFile: 'cypress/support/e2e.js' },
 *   });
 *
 * It sets the address, screen size, and specs from steward.yaml, and
 * the tasks steps.js calls. Pass your own `setupNodeEvents` as the
 * second argument, and it runs after these.
 *
 * With `STEWARD_RECORD=1` (record.mjs sets it), the run is a
 * recording: a video, a window big enough to draw the app at full size,
 * and the narration's timing written to timing.json.
 *
 * Packages are resolved from your project, not from this file, so the
 * template works wherever it sits.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { need } from '../lib/config.mjs';

/**
 * The browser window while recording. Cypress draws the app inside its
 * own runner, beside the command log, and shrinks it to fit the window,
 * so the window has to hold the app's screen at full size.
 */
const WINDOW = { width: 1400, height: 1100 };

/** Twice the screen's pixels, so the video stays sharp when it's cropped to the app. */
const DEVICE_SCALE = 2;

export function stewardE2E(steward, { setupNodeEvents } = {}) {
  need(steward, 'app.url', 'app.viewport');
  const record = process.env.STEWARD_RECORD === '1';
  return {
    baseUrl: steward.app.url,
    viewportWidth: steward.app.viewport.width,
    viewportHeight: steward.app.viewport.height,
    specPattern: `${steward.paths.specs.replace(/^\.\//, '')}/**/*.cy.js`,
    video: record,
    videoCompression: false,
    // Clicks scroll their target to the middle, not the top, so the
    // picture doesn't jump.
    scrollBehavior: record ? 'center' : 'top',
    expose: {
      steward: {
        record,
        typingDelayMs: steward.recording.typingDelayMs,
        pauseAfterClipMs: steward.recording.pauseAfterClipMs,
        longestClipMs: steward.recording.longestClipMs,
        titleCard: steward.titleCard,
        ready: steward.app.ready ?? 'body',
      },
    },
    setupNodeEvents(on, config) {
      on('task', stewardTasks(steward));
      if (record) {
        on('before:browser:launch', (browser, launchOptions) => {
          if (browser.family === 'chromium' && browser.name !== 'electron') {
            launchOptions.args.push(
              `--window-size=${WINDOW.width},${WINDOW.height}`,
              `--force-device-scale-factor=${DEVICE_SCALE}`,
            );
          }
          if (browser.name === 'electron') {
            launchOptions.preferences.width = WINDOW.width;
            launchOptions.preferences.height = WINDOW.height;
          }
          return launchOptions;
        });
        on('after:spec', (spec, results) => {
          // Kept with the journey's other working files, where the
          // render looks for it.
          if (!results?.video || !existsSync(results.video)) return;
          const name = path.basename(spec.relative).replace(/\.cy\.[jt]s$/, '');
          const dir = path.join(steward.resolve(steward.paths.work), name);
          mkdirSync(dir, { recursive: true });
          copyFileSync(results.video, path.join(dir, 'recording.mp4'));
        });
      }
      return setupNodeEvents?.(on, config) ?? config;
    },
  };
}

export function stewardTasks(steward) {
  const require = createRequire(path.join(steward.root, 'package.json'));
  const work = (name) => path.join(steward.resolve(steward.paths.work), name);
  let axeSource = null;
  let timings = [];

  return {
    'steward:axeSource'() {
      axeSource ??= readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
      return axeSource;
    },
    /** Saves an accessibility result as `<work>/a11y/<label>.json`. */
    'steward:saveA11y'({ label, results }) {
      const dir = work('a11y');
      mkdirSync(dir, { recursive: true });
      const { violations, passes, incomplete, url, timestamp } = results;
      writeFileSync(
        path.join(dir, `${label}.json`),
        JSON.stringify({ url, timestamp, violations, passes: passes.length, incomplete }, null, 2),
      );
      return null;
    },
    'steward:readNarration'(name) {
      const file = path.join(work(name), 'narration.json');
      if (!existsSync(file)) {
        throw new Error(`No narration for ${name}. Run voice.mjs first: each step is held for its clip.`);
      }
      // A journey starts here, so nothing from one that failed carries over.
      timings = [];
      return JSON.parse(readFileSync(file, 'utf8'));
    },
    'steward:recordTiming'(entry) {
      timings.push(entry);
      return null;
    },
    'steward:flushTiming'(name) {
      mkdirSync(work(name), { recursive: true });
      writeFileSync(
        path.join(work(name), 'timing.json'),
        JSON.stringify({ journey: name, cues: timings }, null, 2),
      );
      timings = [];
      return null;
    },
  };
}
