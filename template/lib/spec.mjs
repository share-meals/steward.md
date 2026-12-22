/**
 * Reads and writes the Cypress spec generated from a journey.
 *
 * A spec carries each step twice: as a `// N.` comment quoting the
 * journey, and as the `cy.` call the step's phrasing translates to. The
 * check reads both, so a spec edited by hand can't keep the journey's
 * words while doing something else.
 */
import { matchStep } from './vocabulary.mjs';

export const GENERATED = 'GENERATED from';

/* ---------------- writing ---------------- */

/** A JavaScript literal for a value: strings single-quoted. */
export function lit(value) {
  if (typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
  }
  if (Array.isArray(value)) return `[${value.map(lit).join(', ')}]`;
  return String(value);
}

const call = (name, args) => `cy.${name}(${args.map(lit).join(', ')});`;

/**
 * The spec for a journey, as text. Every step must already match the
 * vocabulary: run the check first.
 */
export function writeSpec(journey, journeyPath) {
  const out = [];
  out.push(
    '/**',
    ` * ${GENERATED} ${journeyPath}`,
    ' *',
    ' * The journey is authoritative. Change it there and generate this',
    ' * again; the journey check fails if this file drifts from it.',
    ' */',
    '',
    `describe(${lit(`${journey.number} — ${journey.title}`)}, () => {`,
    `  it(${lit(journey.proves ?? 'runs')}, () => {`,
  );
  const body = [];
  if (journey.needs) body.push(call('needs', [journey.needs]));
  if (journey.startsAs) body.push(call('startAs', [journey.startsAs, journey.startsAt ?? '/']));
  if (journey.isTutorial) body.push(call('beginJourney', [journey.titleCard]));
  if (body.length) out.push(...body.map((l) => `    ${l}`), '');

  for (const step of journey.steps) {
    const matched = matchStep(step.text);
    if (!matched) throw new Error(`step ${step.n} matches no phrasing in VOCABULARY.md`);
    out.push(`    // ${step.n}. ${step.raw}`);
    out.push(`    ${call('step', [step.n])}`);
    out.push(`    ${call(matched.entry.call.name, matched.args)}`);
    if (step.hasShot) {
      const name = String(step.n).padStart(2, '0');
      out.push(step.blackout.length
        ? `    cy.shot(${lit(name)}, { blackout: ${lit(step.blackout)} });`
        : `    ${call('shot', [name])}`);
    }
    out.push('');
  }
  if (journey.isTutorial) out.push(`    ${call('endJourney', [])}`);
  else if (out.at(-1) === '') out.pop();
  out.push('  });', '});', '');
  return out.join('\n');
}

/* ---------------- reading ---------------- */

/** The spec with its `//` line comments blanked out, strings left alone. */
export function stripLineComments(src) {
  let out = '';
  let quote = null;
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quote) {
      out += c;
      if (c === '\\') { out += src[i + 1] ?? ''; i += 1; } else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; out += c; continue; }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    out += c;
  }
  return out;
}

/** The `// N. text` step comments, in order, with where each starts. */
export function stepComments(src) {
  return [...src.matchAll(/^[ \t]*\/\/[ \t]*(\d+)\.[ \t]*(.*)$/gm)]
    .map((m) => ({ n: Number(m[1]), text: m[2].trim(), at: m.index }));
}

/**
 * The literal arguments of the first `cy.<name>(…)` in `src`.
 *
 * Returns null when there's no such call, and `{ args, literal: false }`
 * when an argument isn't a plain literal the check can compare.
 */
export function readCall(src, name) {
  const start = new RegExp(`\\bcy\\.${name}\\(`).exec(src);
  if (!start) return null;
  let i = start.index + start[0].length;
  const args = [];
  const skip = () => { while (/\s/.test(src[i] ?? '')) i += 1; };
  for (;;) {
    skip();
    if (src[i] === ')') return { args, literal: true };
    const value = readLiteral();
    if (value === undefined) return { args, literal: false };
    args.push(value.v);
    skip();
    if (src[i] === ',') { i += 1; continue; }
    if (src[i] === ')') return { args, literal: true };
    return { args, literal: false };
  }

  function readLiteral() {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') {
      let v = '';
      for (i += 1; i < src.length && src[i] !== c; i += 1) {
        if (c === '`' && src[i] === '$' && src[i + 1] === '{') return undefined;
        if (src[i] === '\\') {
          i += 1;
          v += { n: '\n', t: '\t' }[src[i]] ?? src[i];
        } else v += src[i];
      }
      i += 1;
      return { v };
    }
    const word = /^(-?\d+(?:\.\d+)?|true|false|null)\b/.exec(src.slice(i));
    if (word) {
      i += word[0].length;
      return { v: JSON.parse(word[0]) };
    }
    if (c === '{' || c === '[') {
      // An options object: skip it whole. Only the leading arguments
      // are ever compared.
      let depth = 0;
      for (; i < src.length; i += 1) {
        if (src[i] === '{' || src[i] === '[') depth += 1;
        if (src[i] === '}' || src[i] === ']') depth -= 1;
        if (depth === 0) { i += 1; return { v: undefined }; }
      }
    }
    return undefined;
  }
}
