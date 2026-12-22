/**
 * The recording's fixed pacing, shared by the browser side
 * (cypress/steps.js) and the guide stage, which works out from these
 * when the cursor is resting on a control.
 *
 * The pause after each clip, the longest clip, and the typing speed are
 * settings (`recording.*` in steward.yaml). These aren't, because the
 * render depends on them: changing one is changing the pipeline.
 */

/** Black before the title card. The render finds the app's area of the video by it. */
export const LEADER_MS = 2500;

/** The shortest the title card stays up, however short its spoken title. */
export const TITLE_CARD_MS = 2200;

/** The cursor's glide to a control. */
export const CURSOR_TRAVEL_MS = 650;

/** The pulse on a control before it's clicked. */
export const CLICK_SETTLE_MS = 350;

/** Held after the last clip, so the video doesn't stop mid-word. */
export const TAIL_MS = 1000;
