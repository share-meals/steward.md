/**
 * What a tutorial says, and when: the cues the voice stage speaks, the
 * transcript published beside the video, and the checks the render
 * stage runs on where the clips land.
 */

/**
 * Narration as plain prose: Markdown links, code, bold, and italics
 * reduced to their words, so the voice doesn't read out asterisks and
 * the captions don't show them.
 *
 * Underscore emphasis only counts at word boundaries, as in Markdown,
 * so `default_center` keeps its underscore.
 */
export function plainNarration(text) {
  return String(text ?? '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!\*)\*([^*\s][^*]*)\*(?!\*)/g, '$1')
    .replace(/(?<![\w])_([^_\s][^_]*)_(?![\w])/g, '$1');
}

/**
 * Everything a tutorial speaks, in the order it's spoken: the title
 * card, then each step's Do: line before its action and its See: line
 * (with its Why:) after it.
 *
 * A cue's id names its audio clip, its entry in timing.json, and its
 * captions, so nothing downstream needs to know which roles exist.
 */
export function journeyCues(journey) {
  const cues = [];
  if (journey.titleCard) {
    cues.push({ id: 'title', step: 0, role: 'title', text: plainNarration(journey.titleCard) });
  }
  for (const s of journey.steps) {
    if (s.do) cues.push({ id: `${s.n}-do`, step: s.n, role: 'do', text: plainNarration(s.do) });
    const after = [s.see, s.why].filter(Boolean).join(' ');
    if (after) cues.push({ id: `${s.n}-see`, step: s.n, role: 'see', text: plainNarration(after) });
  }
  return cues;
}

/**
 * The tutorial as prose, published beside the video for anyone who'd
 * rather read it (WCAG 1.2.3's media alternative).
 *
 * It's the narration and nothing else. The journey file itself isn't a
 * transcript: it holds test IDs, seed accounts, and setup no viewer
 * needs.
 */
export function journeyTranscript(journey) {
  const blocks = [];
  if (journey.titleCard) blocks.push(plainNarration(journey.titleCard));
  for (const s of journey.steps) {
    const parts = [s.do, s.see, s.why].filter(Boolean);
    if (parts.length) blocks.push(plainNarration(parts.join(' ')));
  }
  return blocks.join('\n\n');
}

/** Clips that would still be speaking when the next one starts. */
export function findNarrationOverlaps(placed) {
  const overlaps = [];
  for (let i = 0; i < placed.length - 1; i += 1) {
    const clip = placed[i];
    const next = placed[i + 1];
    const endsAt = clip.atMs + clip.durMs;
    if (endsAt > next.atMs) {
      overlaps.push({ cue: clip.cue, next: next.cue, overlapMs: endsAt - next.atMs });
    }
  }
  return overlaps;
}

export function describeOverlaps(placed, overlaps) {
  const byCue = new Map(placed.map((p) => [p.cue, p]));
  return overlaps
    .map(({ cue, next, overlapMs }) => {
      const clip = byCue.get(cue);
      return `  ${cue} runs to ${clip.atMs + clip.durMs} ms, but ${next} starts at ` +
        `${byCue.get(next).atMs} ms (${overlapMs} ms over)`;
    })
    .join('\n');
}

/**
 * How captions look, carried inside the .vtt file. White on black at
 * 75% opacity measures at least 7:1 over any picture, which is WCAG's
 * enhanced contrast. A player that lets viewers choose their own
 * caption style still overrides it, as it should.
 */
export const CUE_STYLE = {
  fontSize: '75%',
  background: 'rgba(0, 0, 0, 0.75)',
  color: '#fff',
};

export function vttHeader(style = CUE_STYLE) {
  return [
    'WEBVTT',
    '',
    'STYLE',
    '::cue {',
    `  font-size: ${style.fontSize};`,
    `  background-color: ${style.background};`,
    `  color: ${style.color};`,
    '}',
    '',
  ];
}
