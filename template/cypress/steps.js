/**
 * The Cypress commands the vocabulary translates to.
 *
 * Import this from your Cypress support file, beside your app's own
 * commands: the steps VOCABULARY.md marks as your app's (signing in,
 * starting signed in, building data), which only your app knows how
 * to do.
 *
 * Every element is found by its `data-testid`, never by its text or
 * its CSS, so a journey survives a reworded button or a new theme.
 *
 * ## Two modes
 *
 * In a test run, every command does its job as fast as it can, and
 * `beginJourney`, `step`, and `endJourney` only label Cypress's log.
 *
 * When recording (record.mjs sets it), the same spec becomes the
 * tutorial's footage:
 *
 * - `beginJourney` paints a black leader over the app, then the title
 *   card, and holds the card while its title is spoken.
 * - `step` speaks the step's Do: line, if it has one, before its action;
 *   then, once the action is done, the next `step` (or `endJourney`)
 *   speaks its See: line and holds the screen for it.
 * - Taps and typing move a visible cursor to the control first, and
 *   typing slows to a readable pace.
 * - Each spoken moment's offset from the title card goes to
 *   timing.json, which the render uses to lay the audio over the video.
 *
 * The clip lengths come from narration.json, written by voice.mjs, so
 * the picture always waits for the voice.
 */
import { coverCss } from '../lib/cover.mjs';
import {
  CLICK_SETTLE_MS,
  CURSOR_TRAVEL_MS,
  LEADER_MS,
  TAIL_MS,
  TITLE_CARD_MS,
} from '../lib/pacing.mjs';

const byId = (id) => `[data-testid="${id}"]`;
const quietly = { log: false };

const settings = () => Cypress.expose('steward') ?? {};
const recording = () => Boolean(settings().record);
const journeyName = () => Cypress.spec.name.replace(/\.cy\.[jt]s$/, '');
const typingDelay = () => (recording() ? settings().typingDelayMs ?? 80 : 10);

const state = {
  t0: 0,
  narration: {},
  pendingStep: null,
  /** The title, while the card is still up. */
  openingCard: null,
  /** A step whose Do: line waits for the card to come down. */
  deferredDoStep: null,
};

/** How long to hold for a cue: its clip plus a pause, or nothing. */
function holdFor(cue, floorMs = 0) {
  const clip = state.narration[cue] ?? 0;
  const wanted = clip > 0 ? clip + (settings().pauseAfterClipMs ?? 450) : 0;
  const longest = settings().longestClipMs ?? 35000;
  if (wanted > longest) {
    throw new Error(
      `The narration for ${cue} runs ${(clip / 1000).toFixed(1)}s, over the ` +
        `${longest / 1000}s limit (recording.longestClipMs). Split the step in ` +
        `${journeyName()}.md and voice it again.`,
    );
  }
  return Math.max(wanted, floorMs);
}

function recordTiming(cue) {
  cy.task('steward:recordTiming', { cue, ms: Date.now() - state.t0 }, quietly);
}

/* ---------------- the cursor ---------------- */

const CURSOR_ID = 'steward-cursor';

function ensureCursor(win) {
  const doc = win.document;
  const existing = doc.getElementById(CURSOR_ID);
  if (existing) return existing;
  const style = doc.createElement('style');
  style.textContent = `
    #${CURSOR_ID} {
      position: fixed; top: 0; left: 0; width: 28px; height: 28px;
      margin: -4px 0 0 -4px; pointer-events: none; z-index: 2147483647;
      transition: transform ${CURSOR_TRAVEL_MS}ms cubic-bezier(.4,.1,.2,1);
    }
    #${CURSOR_ID} svg { display: block; filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
    #${CURSOR_ID} .ring {
      position: absolute; top: 50%; left: 50%; width: 12px; height: 12px;
      margin: -6px 0 0 -6px; border-radius: 50%;
      border: 2px solid rgba(56,128,255,.9); background: rgba(56,128,255,.25);
      opacity: 0; transform: scale(.3);
    }
    #${CURSOR_ID}.clicking .ring { animation: steward-ripple 400ms ease-out; }
    @keyframes steward-ripple {
      0% { opacity: 1; transform: scale(.3); }
      100% { opacity: 0; transform: scale(3.4); }
    }`;
  doc.head.appendChild(style);
  const el = doc.createElement('div');
  el.id = CURSOR_ID;
  el.innerHTML = '<span class="ring"></span>'
    + '<svg width="28" height="28" viewBox="0 0 28 28" fill="none">'
    + '<path d="M6 3 L6 21 L10.5 16.8 L13.2 23.2 L16.4 21.8 L13.7 15.6 L20 15.2 Z" '
    + 'fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  el.style.transform = `translate3d(${Math.round(win.innerWidth / 2)}px, ${Math.round(win.innerHeight / 2)}px, 0)`;
  doc.body.appendChild(el);
  return el;
}

/** Glides the cursor to the middle of an element, then pulses it. */
function pointAt($el) {
  if (!recording()) return;
  cy.window(quietly).then((win) => {
    const el = ensureCursor(win);
    const rect = $el[0].getBoundingClientRect();
    el.style.transform = `translate3d(${Math.round(rect.left + rect.width / 2)}px, ${Math.round(rect.top + rect.height / 2)}px, 0)`;
  });
  cy.wait(CURSOR_TRAVEL_MS, quietly);
  cy.window(quietly).then((win) => {
    const el = win.document.getElementById(CURSOR_ID);
    if (!el) return;
    el.classList.remove('clicking');
    void el.offsetWidth;
    el.classList.add('clicking');
  });
  cy.wait(CLICK_SETTLE_MS, quietly);
}

/** Finds a visible element, and in a recording points the cursor at it. */
function target(selector) {
  return cy.get(selector, { timeout: 10000 })
    .filter(':visible')
    .first()
    .should('be.visible')
    .then(($el) => {
      // Scrolled into view first, so the cursor lands where it will click.
      if (recording()) $el[0].scrollIntoView({ block: 'center' });
      pointAt($el);
      return cy.wrap($el, quietly);
    });
}

/** Waits until a page has drawn: `app.ready` in steward.yaml. */
function waitReady() {
  cy.get(settings().ready ?? 'body', { timeout: 20000, log: false }).should('exist');
}

/* ---------------- marking out a journey ---------------- */

Cypress.Commands.add('beginJourney', (title) => {
  state.pendingStep = null;
  state.deferredDoStep = null;
  state.narration = {};
  Cypress.log({ name: 'journey', message: title });
  if (!recording()) return;

  cy.task('steward:readNarration', journeyName(), quietly).then((narration) => {
    Object.assign(state.narration, narration);
  });
  cy.url(quietly).then((url) => {
    // A journey that starts signed in has its page open already; one
    // that starts cold needs a page to paint the leader and card on.
    const opened = url !== 'about:blank';
    if (!opened) cy.visit('/');
    cy.window(quietly).then((win) => {
      const style = win.document.createElement('style');
      style.id = 'steward-card';
      style.textContent = coverCss({ background: '#000000' });
      win.document.documentElement.appendChild(style);
    });
    cy.wait(LEADER_MS, quietly);
    cy.window(quietly).then((win) => {
      state.openingCard = title;
      win.document.getElementById('steward-card').textContent = coverCss(settings().titleCard, title);
      state.t0 = Date.now();
      recordTiming('title');
    });
    cy.wrap(null, quietly).then(() => cy.wait(holdFor('title', TITLE_CARD_MS), quietly));
    if (opened) {
      cy.window(quietly).then((win) => {
        win.document.getElementById('steward-card')?.remove();
        state.openingCard = null;
        recordTiming('title-end');
        ensureCursor(win);
      });
    }
  });
});

function speakDo(n) {
  const hold = holdFor(`${n}-do`);
  if (hold <= 0) return;
  recordTiming(`${n}-do`);
  cy.wait(hold, quietly);
}

/** Speaks the last step's See: line, now that its action is done. */
function closeOutPendingStep() {
  cy.wrap(null, quietly).then(() => {
    const step = state.pendingStep;
    state.pendingStep = null;
    if (step === null || !recording()) return;
    recordTiming(`${step}-see`);
    const hold = holdFor(`${step}-see`);
    if (hold > 0) cy.wait(hold, quietly);
  });
}

Cypress.Commands.add('step', (n) => {
  closeOutPendingStep();
  cy.wrap(null, quietly).then(() => {
    state.pendingStep = n;
    Cypress.log({ name: 'step', message: String(n) });
    if (!recording()) return;
    // A cold start's first step opens the app, which takes the card
    // down; its Do: line is spoken once the app is showing.
    if (state.openingCard !== null) {
      state.deferredDoStep = n;
      return;
    }
    speakDo(n);
  });
});

Cypress.Commands.add('endJourney', () => {
  closeOutPendingStep();
  Cypress.log({ name: 'journey', message: 'end' });
  if (!recording()) return;
  cy.wait(TAIL_MS, quietly);
  cy.task('steward:flushTiming', journeyName(), quietly);
});

Cypress.Commands.add('shot', (name, { blackout = [] } = {}) => {
  // A screenshot pauses the run, which would show in the recording.
  if (recording()) return;
  cy.screenshot(name, {
    capture: 'viewport',
    overwrite: true,
    blackout: blackout.map(byId),
  });
});

/* ---------------- moving around ---------------- */

Cypress.Commands.add('goTo', (path) => {
  const opening = recording() ? state.openingCard : null;
  if (opening === null) {
    cy.visit(path);
    waitReady();
    return;
  }
  // The card stays up while the page loads, so the video goes from the
  // card straight to a finished screen.
  state.openingCard = null;
  cy.visit(path, {
    onBeforeLoad(win) {
      const style = win.document.createElement('style');
      style.id = 'steward-card';
      style.textContent = coverCss(settings().titleCard, opening);
      win.document.documentElement.appendChild(style);
    },
  });
  waitReady();
  cy.window(quietly).then((win) => {
    win.document.getElementById('steward-card')?.remove();
    ensureCursor(win);
    recordTiming('title-end');
    const deferred = state.deferredDoStep;
    state.deferredDoStep = null;
    if (deferred !== null) speakDo(deferred);
  });
});

/* ---------------- tapping and typing ---------------- */

Cypress.Commands.add('tap', (id) => {
  target(byId(id)).click();
});

Cypress.Commands.add('tapFirstRow', (prefix) => {
  target(`[data-testid^="${prefix}"]`).click();
});

Cypress.Commands.add('fill', (id, text) => {
  // Typing nothing is a step that does nothing, and Cypress refuses it.
  if (text === '') return;
  target(byId(id)).type(text, {
    // `{` would otherwise start one of Cypress's key names, like {enter}.
    parseSpecialCharSequences: false,
    delay: typingDelay(),
  });
});

Cypress.Commands.add('clearField', (id) => {
  target(byId(id)).clear();
});

Cypress.Commands.add('choose', (id, option) => {
  target(byId(id)).select(option);
});

Cypress.Commands.add('setSwitch', (id, on) => {
  target(byId(id))[on ? 'check' : 'uncheck']();
});

/* ---------------- waiting and scrolling ---------------- */

Cypress.Commands.add('settle', (id) => {
  cy.get(byId(id)).should('be.visible');
});

Cypress.Commands.add('settleWithin', (id, seconds) => {
  cy.get(byId(id), { timeout: seconds * 1000 }).should('be.visible');
});

Cypress.Commands.add('reveal', (id) => {
  cy.get(byId(id)).scrollIntoView({ duration: recording() ? 400 : 0 }).should('be.visible');
});

Cypress.Commands.add('revealFirstRow', (prefix) => {
  cy.get(`[data-testid^="${prefix}"]`).first()
    .scrollIntoView({ duration: recording() ? 400 : 0 })
    .should('be.visible');
});

Cypress.Commands.add('scrollToEnd', (id) => {
  cy.get(byId(id)).scrollTo('bottom', { duration: recording() ? 600 : 0 });
});

/* ---------------- checks ---------------- */

Cypress.Commands.add('expectText', (id, text) => {
  cy.get(byId(id)).should('contain.text', text);
});

Cypress.Commands.add('expectSelected', (id, option) => {
  cy.get(byId(id)).should(($select) => {
    const chosen = $select[0].selectedOptions[0];
    expect([chosen?.text.trim(), chosen?.value], `${id} is set to`).to.include(option);
  });
});

Cypress.Commands.add('expectVisible', (id) => {
  cy.get(byId(id)).should('be.visible');
});

Cypress.Commands.add('expectAbsent', (id) => {
  cy.get(byId(id)).should('not.exist');
});

Cypress.Commands.add('expectDisabled', (id, disabled) => {
  cy.get(byId(id)).should(disabled ? 'be.disabled' : 'be.enabled');
});

Cypress.Commands.add('expectLength', (id, n) => {
  cy.get(byId(id)).invoke('val').its('length').should('eq', n);
});

Cypress.Commands.add('expectPath', (fragment) => {
  cy.url().should('include', fragment);
});

/**
 * Runs axe-core over the page against WCAG 2.1 A and AA, saves what it
 * found under `label`, and fails on any violation.
 *
 * axe-core's source comes from the `steward:axeSource` task in
 * cypress/plugin.mjs, which reads it from your project.
 */
Cypress.Commands.add('checkA11yPage', (label) => {
  cy.task('steward:axeSource', null, quietly).then((source) => {
    cy.window(quietly).then((win) => {
      if (!win.axe) win.eval(source);
      return cy.wrap(
        win.axe.run(win.document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        }),
        quietly,
      );
    });
  }).then((results) => {
    cy.task('steward:saveA11y', { label, results }, quietly);
    const problems = results.violations.map((v) => (
      `${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `  ${n.target.join(' ')}`).join('\n')}`
    ));
    Cypress.log({ name: 'a11y', message: `${label}: ${problems.length} violations` });
    expect(problems, `accessibility violations on ${label}`).to.deep.equal([]);
  });
});

/* ---------------- network ---------------- */

const splitRoute = (route) => {
  const [method, ...rest] = route.split(' ');
  return [method, rest.join(' ')];
};

Cypress.Commands.add('stopAnswering', (route) => {
  const [method, url] = splitRoute(route);
  cy.intercept(method, `**${url}*`, { forceNetworkError: true });
});

Cypress.Commands.add('answerAgain', (route) => {
  // The newest intercept for a route wins, so this one lets requests
  // through again.
  const [method, url] = splitRoute(route);
  cy.intercept(method, `**${url}*`, (req) => req.continue());
});
