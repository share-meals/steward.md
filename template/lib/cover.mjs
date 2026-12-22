/**
 * The black leader and the title card, drawn over the app as CSS.
 *
 * They're painted onto the page itself, as a `::before` covering
 * everything, rather than shown as a page of their own: there's then
 * no navigation between the card and the app for the video to catch
 * half-drawn.
 *
 * ## Why the card ticks
 *
 * Video recorders drop frames when nothing on screen changes. Measured
 * in the Share Meals app, 21% of title cards were lost from their
 * recordings that way. So the card's colour alternates every 200 ms
 * with a near-identical partner, which keeps the recorder writing
 * frames. The partner differs in hue, not brightness, so the card never
 * flashes (WCAG 2.3.2 allows no more than 3 flashes a second, however
 * faint), and the render checks that it doesn't.
 */

export function parseHex(hex) {
  const h = String(hex).trim().replace(/^#/, '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

const toHex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

const linear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function relativeLuminance([r, g, b]) {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(a, b) {
  const [la, lb] = [parseHex(a), parseHex(b)].map(relativeLuminance).sort((x, y) => y - x);
  return (la + 0.05) / (lb + 0.05);
}

/** Brightness as video encoders store it: BT.709, and BT.601, which many still use. */
const luma709 = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const luma601 = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * A colour within 2 levels of each channel of `hex` whose brightness
 * is as close to the original as possible: first as a video encoder
 * stores it, under either standard, then as WCAG measures it.
 *
 * The encoder's figure comes first because it's what the flash check
 * measures. Matching only WCAG's let #1e3a8a pick a partner half a
 * brightness level away in the encoded video, which counts as
 * flashing 5 times a second.
 */
export function tickPartner(hex) {
  const base = parseHex(hex);
  const l0 = relativeLuminance(base);
  let best = null;
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dg = -2; dg <= 2; dg += 1) {
      for (let db = -2; db <= 2; db += 1) {
        if (!dr && !dg && !db) continue;
        const rgb = [base[0] + dr, base[1] + dg, base[2] + db];
        if (rgb.some((v) => v < 0 || v > 255)) continue;
        const encoded = Math.max(
          Math.abs(luma709(rgb) - luma709(base)),
          Math.abs(luma601(rgb) - luma601(base)),
        );
        const score = encoded + Math.abs(relativeLuminance(rgb) - l0) / Math.max(l0, 1e-6);
        if (!best || score < best.score) best = { rgb, score };
      }
    }
  }
  return toHex(best.rgb);
}

const cssString = (text) => text
  .replace(/\\/g, '\\\\')
  .replace(/'/g, "\\'")
  .replace(/\r?\n/g, '\\A ');

const TICK = 'steward-cover-tick';

/**
 * CSS that covers the page in `background`, with `title` centred on it
 * in the card's own text colour and font. With no title it's a plain
 * cover: the black leader, or a card-coloured screen while a page loads.
 */
export function coverCss({ background, text = '#ffffff', font = 'system-ui, sans-serif' }, title = '') {
  return `html::before{content:'${cssString(title)}';`
    + 'position:fixed;inset:0;z-index:2147483646;display:flex;'
    + 'align-items:center;justify-content:center;text-align:center;'
    + `padding:2rem;background:${background};color:${text};`
    + `animation:${TICK} 200ms steps(1,end) infinite;`
    + `font-weight:700;font-size:2rem;line-height:1.2;font-family:${font}}`
    + `@keyframes ${TICK}{0%{background-color:${background}}`
    + `50%{background-color:${tickPartner(background)}}`
    + `100%{background-color:${background}}}`;
}
