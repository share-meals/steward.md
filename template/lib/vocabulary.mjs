/**
 * The vocabulary as code: each step phrasing in VOCABULARY.md, the
 * Cypress command it translates to, and whether it changes the screen.
 *
 * Kept in step with VOCABULARY.md by hand. Deriving these from the
 * Markdown table would make the documentation executable, and a typo
 * there would then quietly widen the vocabulary instead of failing.
 *
 * `call.args` lists what fills each argument, in order: a capture
 * group's number for text, `{ num }` for a capture group read as a
 * number, or `{ lit }` for a fixed value.
 *
 * `visual: true` marks a step that changes what's on screen. In a
 * tutorial those steps need a See: line, because the See: lines are
 * the video's audio description (WCAG 1.2.3 and 1.2.5). Checks don't
 * change the screen and need none.
 *
 * `by: 'app'` marks a command your app writes for itself, in its own
 * Cypress support file, because only your app knows how to do it: how
 * to sign in, or what "closes the post" means. Every other command is in
 * cypress/steps.js. An app that uses none of the `by: 'app'` steps
 * needs none of those commands.
 */
export const VOCABULARY = [
  // Signing in and moving around
  { re: /^Sign in as `([^`]+)`\.$/, visual: true, by: 'app', call: { name: 'signInAs', args: [1] } },
  { re: /^Sign out\.$/, visual: true, by: 'app', call: { name: 'signOut', args: [] } },
  { re: /^Go to `([^`]+)`\.$/, visual: true, call: { name: 'goTo', args: [1] } },

  // Tapping and typing
  { re: /^Tap `([^`]+)`\.$/, visual: true, call: { name: 'tap', args: [1] } },
  { re: /^Tap the first `([^`]+)` row\.$/, visual: true, call: { name: 'tapFirstRow', args: [1] } },
  { re: /^Type `([^`]*)` into `([^`]+)`\.$/, visual: true, call: { name: 'fill', args: [2, 1] } },
  { re: /^Clear `([^`]+)`\.$/, visual: true, call: { name: 'clearField', args: [1] } },
  { re: /^Choose `([^`]+)` in `([^`]+)`\.$/, visual: true, call: { name: 'choose', args: [2, 1] } },
  { re: /^Turn on `([^`]+)`\.$/, visual: true, call: { name: 'setSwitch', args: [1, { lit: true }] } },
  { re: /^Turn off `([^`]+)`\.$/, visual: true, call: { name: 'setSwitch', args: [1, { lit: false }] } },

  // Waiting and scrolling
  { re: /^Wait for `([^`]+)`\.$/, visual: true, call: { name: 'settle', args: [1] } },
  { re: /^Wait up to `(\d+)` seconds for `([^`]+)`\.$/, visual: true, call: { name: 'settleWithin', args: [2, { num: 1 }] } },
  { re: /^Scroll to the end of `([^`]+)`\.$/, visual: true, call: { name: 'scrollToEnd', args: [1] } },
  { re: /^Scroll to the first `([^`]+)` row\.$/, visual: true, call: { name: 'revealFirstRow', args: [1] } },
  { re: /^Scroll to the `([^`]+)` row this run created\.$/, visual: true, by: 'app', call: { name: 'revealCreatedRow', args: [1] } },
  { re: /^Scroll to `([^`]+)`\.$/, visual: true, call: { name: 'reveal', args: [1] } },

  // Checks
  { re: /^`([^`]+)` shows `([^`]+)`\.$/, call: { name: 'expectText', args: [1, 2] } },
  { re: /^`([^`]+)` is set to `([^`]+)`\.$/, call: { name: 'expectSelected', args: [1, 2] } },
  { re: /^`([^`]+)` is visible\.$/, call: { name: 'expectVisible', args: [1] } },
  { re: /^`([^`]+)` does not exist\.$/, call: { name: 'expectAbsent', args: [1] } },
  { re: /^`([^`]+)` is disabled\.$/, call: { name: 'expectDisabled', args: [1, { lit: true }] } },
  { re: /^`([^`]+)` is enabled\.$/, call: { name: 'expectDisabled', args: [1, { lit: false }] } },
  { re: /^`([^`]+)` holds `(\d+)` characters\.$/, call: { name: 'expectLength', args: [1, { num: 2 }] } },
  { re: /^The URL includes `([^`]+)`\.$/, call: { name: 'expectPath', args: [1] } },
  { re: /^Check accessibility as `([^`]+)`\.$/, call: { name: 'checkA11yPage', args: [1] } },

  // Accounts and email
  { re: /^Confirm the email for `([^`]+)`\.$/, by: 'app', call: { name: 'confirmEmail', args: [1] } },
  { re: /^Nothing is left of `([^`]+)`\.$/, by: 'app', call: { name: 'expectAccountGone', args: [1] } },
  { re: /^`([^`]+)` has agreed to `([^`]+)`\.$/, by: 'app', call: { name: 'expectAgreed', args: [1, 2, { lit: true }] } },
  { re: /^`([^`]+)` has not agreed to `([^`]+)`\.$/, by: 'app', call: { name: 'expectAgreed', args: [1, 2, { lit: false }] } },

  // Someone else acts: Share Meals' own steps
  { re: /^`([^`]+)` closes the swipe share `([^`]+)`\.$/, by: 'app', call: { name: 'otherClosesShare', args: [1, 2] } },
  { re: /^`([^`]+)` closes the post `([^`]+)`\.$/, by: 'app', call: { name: 'otherClosesPost', args: [1, 2] } },
  { re: /^`([^`]+)` reports the post `([^`]+)`\.$/, by: 'app', call: { name: 'otherReportsPost', args: [1, 2] } },
  { re: /^`([^`]+)` posts `([^`]+)` in `([^`]+)`\.$/, by: 'app', call: { name: 'otherPostsAMeal', args: [1, 2, 3] } },
  { re: /^`([^`]+)` limits posting in `([^`]+)` to its admins\.$/, by: 'app', call: { name: 'otherLimitsPosting', args: [1, 2] } },

  // Push notifications
  { re: /^Pushes are recorded from here\.$/, by: 'app', call: { name: 'watchPushes', args: [] } },
  { re: /^One push says `([^`]+)`\.$/, by: 'app', call: { name: 'expectPushes', args: [{ lit: 1 }, 1] } },
  { re: /^One push sets the badge to `(\d+)`\.$/, by: 'app', call: { name: 'expectBadgePush', args: [{ num: 1 }] } },
  { re: /^`(\d+)` pushes say `([^`]+)`\.$/, by: 'app', call: { name: 'expectPushes', args: [{ num: 1 }, 2] } },
  { re: /^No push is sent\.$/, by: 'app', call: { name: 'expectNoPushes', args: [] } },

  // Network and server
  { re: /^`((?:GET|POST|PUT|PATCH|DELETE) \/[^`\s]*)` stops answering\.$/, call: { name: 'stopAnswering', args: [1] } },
  { re: /^`((?:GET|POST|PUT|PATCH|DELETE) \/[^`\s]*)` answers again\.$/, call: { name: 'answerAgain', args: [1] } },
  { re: /^The server stops\.$/, visual: true, by: 'app', call: { name: 'serverStops', args: [] } },
  { re: /^The server starts again\.$/, visual: true, by: 'app', call: { name: 'serverStarts', args: [] } },

  // Browser permissions
  { re: /^Location has not been asked for yet\.$/, call: { name: 'locationNotAsked', args: [] } },
  {
    re: /^When the browser asks, allow location at `(-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)`\.$/,
    call: { name: 'allowLocation', args: [{ num: 1 }, { num: 2 }] },
  },
];

/** The phone-only steps: allowed with `**Runs on:** phone`, run by a phone driver. */
export const PHONE_ONLY = [
  /^The app is closed\.$/,
  /^Notifications are turned on\.$/,
  /^The app goes to the background\.$/,
  /^The phone opens the link `([^`]+)`\.$/,
  /^A new-post notification for `([^`]+)` is tapped\.$/,
  /^`([^`]+)` clears the system bars\.$/,
];

/** The vocabulary entry a step's text matches, or null. */
export function matchStep(text) {
  for (const entry of VOCABULARY) {
    const m = entry.re.exec(text);
    if (m) return { entry, match: m, args: argsFor(entry, m) };
  }
  return null;
}

/** The argument values a matched step passes to its command. */
export function argsFor(entry, m) {
  return entry.call.args.map((a) => {
    if (typeof a === 'number') return m[a];
    if ('num' in a) return Number(m[a.num]);
    return a.lit;
  });
}
