/**
 * Reads a recording: where the app is in the picture, when the title
 * card starts and ends, and whether a finished video opens on the card
 * without flashing.
 *
 * ## Finding the app
 *
 * Cypress records its whole runner, command log and all, so the app is
 * a rectangle somewhere inside the video. The black leader marks it:
 * for 2.5 s the app's area is solid black, and nothing else in the
 * runner is. The first run of frames with a large black rectangle is
 * the leader; its box is the crop, and the frame after it is the title
 * card's first, which is where the tutorial starts.
 */
import { spawn } from 'node:child_process';
import { parseHex } from './cover.mjs';

const FPS = 10;
const PROBE_W = 240;
/** Grey levels at or below this count as black. */
const BLACK = 16;
/** How far into the recording the leader can be. */
const WINDOW_SEC = 40;

function ffmpegRaw(args) {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args]);
    const chunks = [];
    ff.stdout.on('data', (c) => chunks.push(c));
    ff.stderr.on('data', () => {});
    ff.on('error', reject);
    ff.on('close', () => resolve(Buffer.concat(chunks)));
  });
}

function longestRun(values) {
  let start = 0;
  let bestStart = 0;
  let bestLen = 1;
  for (let i = 1; i <= values.length; i += 1) {
    if (i === values.length || values[i] !== values[i - 1] + 1) {
      if (i - start > bestLen) {
        bestLen = i - start;
        bestStart = start;
      }
      start = i;
    }
  }
  return [values[bestStart], values[bestStart + bestLen - 1]];
}

/** The largest solid-black rectangle in a grey frame, or null. */
function blackBox(frame, w, h) {
  const cols = [];
  for (let x = 0; x < w; x += 1) {
    let best = 0;
    let cur = 0;
    for (let y = 0; y < h; y += 1) {
      if (frame[y * w + x] <= BLACK) {
        cur += 1;
        if (cur > best) best = cur;
      } else cur = 0;
    }
    if (best > h * 0.5) cols.push(x);
  }
  if (cols.length < 4) return null;
  const [x0, x1] = longestRun(cols);
  if (x1 - x0 < 4) return null;
  const rows = [];
  for (let y = 0; y < h; y += 1) {
    let n = 0;
    for (let x = x0; x <= x1; x += 1) if (frame[y * w + x] <= BLACK) n += 1;
    if (n > (x1 - x0 + 1) * 0.9) rows.push(y);
  }
  if (rows.length < h * 0.3) return null;
  const [y0, y1] = longestRun(rows);
  const box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  return box.w < 8 || box.h < 8 ? null : box;
}

/**
 * Pushes each edge of a box found at low resolution outwards while the
 * full-resolution frame is still black there, so the crop doesn't leave
 * a sliver of the app's edge behind.
 */
function refineEdges(frame, w, h, box) {
  const rowBlack = (y, x0, x1) => {
    let n = 0;
    for (let x = x0; x <= x1; x += 1) if (frame[y * w + x] <= BLACK) n += 1;
    return n > (x1 - x0 + 1) * 0.9;
  };
  const colBlack = (x, y0, y1) => {
    let n = 0;
    for (let y = y0; y <= y1; y += 1) if (frame[y * w + x] <= BLACK) n += 1;
    return n > (y1 - y0 + 1) * 0.9;
  };
  let { x, y } = box;
  let x1 = box.x + box.w - 1;
  let y1 = box.y + box.h - 1;
  const limit = Math.ceil((w / PROBE_W) * 3);
  for (let n = 0; n < limit && y - 1 >= 0 && rowBlack(y - 1, x, x1); n += 1) y -= 1;
  for (let n = 0; n < limit && y1 + 1 < h && rowBlack(y1 + 1, x, x1); n += 1) y1 += 1;
  for (let n = 0; n < limit && x - 1 >= 0 && colBlack(x - 1, y, y1); n += 1) x -= 1;
  for (let n = 0; n < limit && x1 + 1 < w && colBlack(x1 + 1, y, y1); n += 1) x1 += 1;
  return { x, y, w: x1 - x + 1, h: y1 - y + 1 };
}

function panelDiff(a, b, w, box) {
  let sum = 0;
  let n = 0;
  for (let y = box.y; y < box.y + box.h; y += 2) {
    for (let x = box.x; x < box.x + box.w; x += 2) {
      sum += Math.abs(a[y * w + x] - b[y * w + x]);
      n += 1;
    }
  }
  return n === 0 ? 0 : sum / n;
}

/** How different the app's area must get for the card to have gone. */
const CARD_GONE_DIFF = 12;

function findCardEnd(raw, frameSize, count, box, originIdx) {
  if (originIdx >= count) return null;
  const first = raw.subarray(originIdx * frameSize, (originIdx + 1) * frameSize);
  for (let i = originIdx + 1; i < count; i += 1) {
    const frame = raw.subarray(i * frameSize, (i + 1) * frameSize);
    if (panelDiff(first, frame, PROBE_W, box) > CARD_GONE_DIFF) return i / FPS;
  }
  return null;
}

/**
 * Finds the leader. Returns the crop in the video's pixels, when the
 * title card starts (`originSec`) and ends (`cardEndSec`, or null), or
 * null if there's no leader.
 */
export async function probe(video, videoW, videoH) {
  const probeH = Math.round(((videoH / videoW) * PROBE_W) / 2) * 2;
  const raw = await ffmpegRaw([
    '-t', String(WINDOW_SEC), '-i', video,
    '-vf', `fps=${FPS},scale=${PROBE_W}:${probeH},format=gray`,
    '-f', 'rawvideo', '-pix_fmt', 'gray', '-',
  ]);
  const frameSize = PROBE_W * probeH;
  const count = Math.floor(raw.length / frameSize);
  const hits = [];
  for (let i = 0; i < count; i += 1) {
    const box = blackBox(raw.subarray(i * frameSize, (i + 1) * frameSize), PROBE_W, probeH);
    if (box) hits.push({ i, box });
  }
  if (!hits.length) return null;
  let end = 0;
  while (end + 1 < hits.length && hits[end + 1].i === hits[end].i + 1) end += 1;
  const run = hits.slice(0, end + 1);
  const pick = (k) => {
    const v = run.map((r) => r.box[k]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  };
  const lowBox = { x: pick('x'), y: pick('y'), w: pick('w'), h: pick('h') };
  const scale = videoW / PROBE_W;
  let crop = {
    x: Math.round(lowBox.x * scale),
    y: Math.round(lowBox.y * scale),
    w: Math.round(lowBox.w * scale),
    h: Math.round(lowBox.h * scale),
  };
  const midSec = (run[0].i + run[run.length - 1].i) / 2 / FPS;
  const full = await ffmpegRaw([
    '-ss', String(midSec), '-i', video, '-frames:v', '1',
    '-vf', 'format=gray', '-f', 'rawvideo', '-pix_fmt', 'gray', '-',
  ]);
  if (full.length === videoW * videoH) crop = refineEdges(full, videoW, videoH, crop);
  crop.w -= crop.w % 2;
  crop.h -= crop.h % 2;
  const originIdx = run[run.length - 1].i + 1;
  return {
    originSec: originIdx / FPS,
    cardEndSec: findCardEnd(raw, frameSize, count, lowBox, originIdx),
    crop,
  };
}

export function aspectLooksRight(crop, viewportW, viewportH, tolerance = 0.08) {
  const want = viewportW / viewportH;
  return Math.abs(crop.w / crop.h - want) / want <= tolerance;
}

/* ---------------- does the video open on the card? ---------------- */

/** How far into a finished video to look for the card. */
export const CARD_SAMPLE_SEC = 0.4;

/**
 * The card is recognised by its strongest colour channel's lead over
 * the other two. A card colour with less lead than this can't be told
 * from an app screen that way, and the checks are skipped.
 */
const MIN_COVER_GAP = 24;
/** The share of that lead a card frame keeps after video encoding. */
const COVER_GAP_KEPT = 0.35;
const CHANNELS = ['red', 'green', 'blue'];

export function coverProfile(hex) {
  const rgb = parseHex(hex);
  const lead = rgb.indexOf(Math.max(...rgb));
  const gaps = rgb.map((v) => rgb[lead] - v);
  const narrowest = Math.min(...gaps.filter((_, i) => i !== lead));
  return { hex, rgb, lead, gaps, usable: narrowest >= MIN_COVER_GAP };
}

function coverVerdict(rgb, profile) {
  const kept = [0, 1, 2]
    .filter((i) => i !== profile.lead)
    .map((i) => (rgb[profile.lead] - rgb[i]) / profile.gaps[i]);
  const worst = Math.min(...kept);
  return { ok: worst >= COVER_GAP_KEPT, rgb, worst, channel: CHANNELS[profile.lead] };
}

export async function opensOnCover(video, profile, atSec = CARD_SAMPLE_SEC) {
  const buf = await ffmpegRaw([
    '-ss', String(atSec), '-i', video, '-frames:v', '1',
    '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
  ]);
  if (buf.length < 3) return { ok: false, rgb: null, worst: 0, channel: CHANNELS[profile.lead] };
  return coverVerdict([buf[0], buf[1], buf[2]], profile);
}

/* ---------------- does the card flash? ---------------- */

const FLASH_FPS = 30;
const FLASH_SCAN_SEC = 10;
const LUMA_W = 64;
const LUMA_H = 128;
/** A swing in average brightness smaller than this isn't a flash. */
const FLASH_FLOOR = 0.5;
/** WCAG 2.3.2: no more than three flashes in any one second. */
export const MAX_FLASHES_PER_SEC = 3;

/** Counts flashes: each pair of opposing brightness changes is one. */
export function countFlashes(series, fps, floor = FLASH_FLOOR) {
  if (!series.length) return { perSecond: 0, swing: 0 };
  const at = [];
  let ref = series[0];
  let dir = 0;
  for (let i = 1; i < series.length; i += 1) {
    const v = series[i];
    if (dir === 0) {
      if (Math.abs(v - ref) >= floor) {
        dir = Math.sign(v - ref);
        at.push(i);
        ref = v;
      }
    } else if ((v - ref) * dir > 0) {
      ref = v;
    } else if ((ref - v) * dir >= floor) {
      dir = -dir;
      at.push(i);
      ref = v;
    }
  }
  let perSecond = 0;
  for (let k = 0; k < at.length; k += 1) {
    let n = 0;
    while (k + n < at.length && at[k + n] < at[k] + fps) n += 1;
    perSecond = Math.max(perSecond, Math.floor(n / 2));
  }
  return { perSecond, swing: Math.max(...series) - Math.min(...series) };
}

async function openingFrames(video, vf, pixFmt, frameBytes) {
  const buf = await ffmpegRaw([
    '-t', String(FLASH_SCAN_SEC), '-i', video,
    '-vf', `fps=${FLASH_FPS},${vf}`, '-f', 'rawvideo', '-pix_fmt', pixFmt, '-',
  ]);
  const frames = [];
  for (let o = 0; o + frameBytes <= buf.length; o += frameBytes) frames.push(buf.subarray(o, o + frameBytes));
  return frames;
}

/** Measures the card's frames for flashing. */
export async function cardFlashes(video, profile) {
  const [colours, lumas] = await Promise.all([
    openingFrames(video, 'scale=1:1', 'rgb24', 3),
    openingFrames(video, `extractplanes=y,scale=${LUMA_W}:${LUMA_H}:flags=area`, 'gray', LUMA_W * LUMA_H),
  ]);
  const isCard = (i) => i < colours.length && coverVerdict([...colours[i]], profile).ok;
  let start = 0;
  while (start < lumas.length && !isCard(start)) start += 1;
  let end = start;
  while (end < lumas.length && isCard(end)) end += 1;
  const series = lumas.slice(start, end).map((f) => f.reduce((s, v) => s + v, 0) / f.length);
  const found = countFlashes(series, FLASH_FPS);
  return { ok: found.perSecond <= MAX_FLASHES_PER_SEC, frames: series.length, ...found };
}
