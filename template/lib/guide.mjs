/**
 * The step-by-step guide: which steps it has, what each says, and the
 * moment in the video its picture is taken from.
 *
 * Pure, so the rules can be tested without a video; guide.mjs runs
 * them against a render.
 *
 * ## The words
 *
 * Every step that speaks is in the guide, its Do:, See:, and Why: lines
 * kept apart, cleaned as the captions and transcript are. A step that
 * only checks something says nothing and is left out.
 *
 * ## The picture
 *
 * One moment doesn't suit every step:
 *
 * - **A tap** gets two: its Do: line beside the moment the cursor has
 *   arrived on the control and hasn't clicked yet (worked out from the
 *   Do: cue's start and its clip's length, plus the recording's pause,
 *   glide, and part of the pulse), then its See: line beside the screen
 *   the tap led to, at the end of the See: line's hold. One picture
 *   can't do both: the Share Meals app's guides took only the first,
 *   so a tutorial ending on a tap never showed where it ended.
 * - **Anything else:** at the end of its See: line's hold, the last
 *   moment the step's own screen is up and the most settled it gets.
 *   Earlier catches a page still loading or a field half typed.
 * - **A Do: line with no See:** just before the next cue.
 *
 * A picture showing the same screen as the last one kept is dropped,
 * and the steps after it join that screen.
 */
import { plainNarration } from './narration.mjs';
import { CURSOR_TRAVEL_MS } from './pacing.mjs';

/** How long before a tap's See: line its picture is taken, as a fallback. */
export const TAP_LEAD_MS = 250;
/** Into the pulse before a click: the cursor has settled. */
export const ARRIVED_MS = 150;
/** After a See: line starts, when nothing marks where its screen ends. */
export const SETTLE_MS = 600;
/** Kept clear of the very end, where a decoder may have no frame. */
const END_MARGIN_MS = 100;
/**
 * Two frames show the same screen when fewer than this share of their
 * pixels differ by more than 32 grey levels. Measured on the sample's
 * videos: a screen left alone changes about 0.002%, the cursor moving
 * to the next control 0.11 to 0.17%, a short line typed 0.4% or more.
 * Compared at the video's own size: shrunk, a typed line disappears.
 */
export const SAME_SCREEN = 0.0003;
const CHANGED = 32;

export const isTap = (step) => /^Tap\s/.test(step.text ?? '');

/**
 * The guide's steps in order, each with the moment for its picture.
 *
 * @param journey   a parsed journey
 * @param timing    timing.json
 * @param durationMs the finished video's length
 * @param narration  narration.json: each cue's clip length
 * @param pauseMs    `recording.pauseAfterClipMs`
 */
export function guidePlan(journey, timing, durationMs, narration, pauseMs) {
  const at = new Map(timing.cues.map((c) => [c.cue, c.ms]));
  const starts = timing.cues.map((c) => c.ms).sort((a, b) => a - b);
  const clamp = (ms) => Math.max(0, Math.min(ms, durationMs - END_MARGIN_MS));
  const plan = [];
  /** The end of a See: line's hold: the step's screen at its most settled. */
  const endOfHold = (n, seeAt) => {
    const next = starts.find((ms) => ms > seeAt) ?? Infinity;
    const seeClip = narration[`${n}-see`] ?? 0;
    const end = Math.min(next, seeClip > 0 ? seeAt + seeClip + pauseMs : Infinity);
    return end === Infinity ? seeAt + SETTLE_MS : Math.max(seeAt, end - TAP_LEAD_MS);
  };
  const entry = (n, words, frameMs) => ({
    n, do: null, see: null, why: null, ...words, frameMs: frameMs == null ? null : clamp(frameMs),
  });

  for (const step of journey.steps) {
    const doText = step.do ? plainNarration(step.do) : null;
    const see = step.see ? plainNarration(step.see) : null;
    const why = step.why ? plainNarration(step.why) : null;
    if (!doText && !see) continue;
    const doAt = at.get(`${step.n}-do`);
    const seeAt = at.get(`${step.n}-see`);
    const doClip = narration[`${step.n}-do`] ?? 0;

    if (isTap(step) && doText) {
      let arrived = doAt != null && doClip > 0
        ? doAt + doClip + pauseMs + CURSOR_TRAVEL_MS + ARRIVED_MS
        : null;
      if (seeAt != null) arrived = Math.min(arrived ?? Infinity, seeAt - TAP_LEAD_MS);
      // A retake: see dropRepeats.
      plan.push({ ...entry(step.n, { do: doText }, arrived), retake: true });
      if (see) plan.push(entry(step.n, { see, why }, seeAt == null ? null : endOfHold(step.n, seeAt)));
      continue;
    }
    let frameMs = null;
    if (seeAt != null) frameMs = endOfHold(step.n, seeAt);
    else if (doAt != null) frameMs = (starts.find((ms) => ms > doAt) ?? durationMs) - TAP_LEAD_MS;
    plan.push(entry(step.n, { do: doText, see, why }, frameMs));
  }
  return plan;
}

/**
 * Merges pictures that would show the same screen twice.
 *
 * - **A tap's Do: picture** (`retake`) shows the screen the step before
 *   it ended on, with the cursor now on the control. So it takes that
 *   step's picture's place: the same screen, now also showing where to
 *   tap, and the tap's Do: line joins that step. This goes by the
 *   journey, not the pixels: the cursor is too small to tell apart
 *   reliably from a line of typing.
 * - **Any other picture** is dropped when `same` says it shows the
 *   screen of the last one kept, and its step joins that one. Compared
 *   with the last *kept*, not the one before, so a screen that changes
 *   a little at each step still earns a new picture once it has moved
 *   far enough from the one shown.
 *
 * @param same  (i, j) => whether plan[i] and plan[j]'s frames show the same screen
 */
export function dropRepeats(plan, same) {
  const out = plan.map(({ retake, ...step }) => step);
  let kept = null;
  let looks = null;
  plan.forEach((step, i) => {
    if (step.frameMs === null) return;
    if (step.retake && kept !== null && plan[i - 1]?.frameMs != null) {
      out[kept].frameMs = step.frameMs;
      out[i].frameMs = null;
      looks = i;
      return;
    }
    if (looks !== null && same(looks, i)) {
      out[i].frameMs = null;
      return;
    }
    kept = i;
    looks = i;
  });
  return out;
}

/** The share of two greyscale frames' pixels that differ by more than 32 levels. */
export function changedShare(a, b) {
  if (a.length !== b.length || !a.length) return 1;
  let changed = 0;
  for (let i = 0; i < a.length; i += 1) if (Math.abs(a[i] - b[i]) > CHANGED) changed += 1;
  return changed / a.length;
}
