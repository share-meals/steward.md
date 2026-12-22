/**
 * Reads a journey's Markdown into the parts every other script uses:
 * its title, its header lines, and its numbered steps with their
 * narration.
 *
 * The parser is strict about labels and loose about everything else.
 * A label without its bold isn't read as a label, so it's reported in
 * `problems` rather than dropped: otherwise `- Renders as tutorial: yes`
 * would quietly make a tutorial into a plain test.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Every header label VOCABULARY.md defines. */
export const LABELS = [
  'Persona',
  'Proves',
  'Preconditions',
  'Renders as tutorial',
  'Title card',
  'Keywords',
  'Automated',
  'Covers',
  'Runs on',
  'Starts as',
  'Starts at',
  'Starts unverified',
  'Fresh account',
  'Signed up beforehand',
  'Fixture',
  'Needs',
  'Owes hold',
  'Owes only',
  'Owes nothing',
  'Reports only',
  'Why it declares the hold',
  'Why it declares a scenario',
];

const NARRATION = ['Do', 'See', 'Why'];

const unquote = (value) => value?.trim().replace(/^`([^`]*)`$/, '$1') ?? null;
const squash = (lines) => lines.join(' ').replace(/\s+/g, ' ').trim();

export function parseJourney(file) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  const problems = [];
  const header = new Map();

  const title = /^#\s+(\d+)\s+[—–-]\s+(.+?)\s*$/.exec(lines.find((l) => l.startsWith('# ')) ?? '');
  if (!title) problems.push('the first heading should read `# 01 — What the journey does`');

  // ---- header lines, up to the first `## ` heading ----
  let i = lines.findIndex((l) => l.startsWith('# ')) + 1;
  let last = null;
  for (; i < lines.length && !lines[i].startsWith('## '); i += 1) {
    const line = lines[i];
    const bold = /^-\s+\*\*([^*]+?):\*\*\s*(.*)$/.exec(line);
    if (bold) {
      const [, label, value] = bold;
      if (!LABELS.includes(label)) problems.push(`\`${label}\` is not a header line VOCABULARY.md defines`);
      last = { label, lines: [value] };
      header.set(label, last);
      continue;
    }
    const plain = /^-\s+(?:\*\*)?([A-Za-z ]+?)(?:\*\*)?:(?:\*\*)?\s/.exec(line);
    if (plain && LABELS.some((l) => l.toLowerCase() === plain[1].trim().toLowerCase())) {
      problems.push(`\`${plain[1].trim()}\` needs its bold, written \`- **${plain[1].trim()}:** …\``);
      last = null;
      continue;
    }
    if (last && /^\s{2,}\S/.test(line)) {
      last.lines.push(line.trim());
      continue;
    }
    last = null;
  }
  const value = (label) => (header.has(label) ? squash(header.get(label).lines) : null);

  // ---- steps and their narration ----
  const steps = [];
  let current = null;
  let lastLabel = null;
  for (; i < lines.length; i += 1) {
    const raw = lines[i];
    const step = /^(\d+)\.\s+(.*)$/.exec(raw);
    if (step) {
      current = { n: Number(step[1]), raw: step[2].trim(), line: i + 1, do: [], see: [], why: [], order: [] };
      steps.push(current);
      lastLabel = null;
      continue;
    }
    const quote = /^\s+>\s?(.*)$/.exec(raw);
    if (quote && current) {
      const body = quote[1];
      const labelled = /^\*\*(Do|See|Why):\*\*\s*(.*)$/.exec(body);
      if (labelled) {
        lastLabel = labelled[1].toLowerCase();
        current[lastLabel].push(labelled[2]);
        current.order.push(lastLabel);
        continue;
      }
      const unbolded = /^(?:\*\*)?(Do|See|Why)(?:\*\*)?:(?:\*\*)?\s/i.exec(body);
      if (unbolded) {
        problems.push(
          `step ${current.n}: \`${unbolded[1]}:\` needs its bold, written \`> **${unbolded[1]}:** …\``,
        );
        lastLabel = null;
        continue;
      }
      if (lastLabel) current[lastLabel].push(body);
      continue;
    }
    if (raw.trim() === '') {
      current = null;
      lastLabel = null;
    }
  }

  for (const s of steps) {
    s.markers = [...s.raw.matchAll(/`\[([^\]]+)\]`/g)].map((m) => m[1].trim());
    s.text = s.raw.replace(/`\[[^\]]+\]`/g, '').trim();
    s.hasShot = s.markers.includes('shot');
    s.blackout = s.markers
      .filter((m) => m.startsWith('blackout:'))
      .flatMap((m) => m.slice('blackout:'.length).split(','))
      .map((v) => v.trim())
      .filter(Boolean);
    s.do = squash(s.do);
    s.see = squash(s.see);
    s.why = squash(s.why);
  }

  const persona = /^`([^`]+)`(?:\s*\(([^)]+)\))?/.exec(value('Persona') ?? '');
  const isTutorial = /^yes$/i.test(value('Renders as tutorial') ?? '');

  const covers = [...(value('Covers') ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
  if (header.has('Covers') && !covers.length) {
    problems.push('**Covers** lists files or folders in backticks, like `src/check.js`');
  }

  return {
    file,
    name: path.basename(file, '.md'),
    number: title ? title[1] : null,
    title: title ? title[2] : null,
    header,
    value,
    problems,
    persona: persona ? { email: persona[1], role: persona[2]?.split(',')[0].trim() ?? null } : null,
    proves: value('Proves'),
    isTutorial,
    titleCard: value('Title card'),
    keywords: (value('Keywords') ?? '').split(',').map((k) => k.trim()).filter(Boolean),
    automated: !/^no$/i.test(value('Automated') ?? ''),
    covers,
    runsOn: /^phone$/i.test(value('Runs on') ?? '') ? 'phone' : 'browser',
    startsAs: unquote(value('Starts as')),
    startsAt: unquote(value('Starts at')),
    needs: unquote(value('Needs')),
    fixture: unquote(value('Fixture')),
    steps,
    text,
  };
}

/** The journeys in a folder, in name order. Files in capitals are notes, not journeys. */
export function journeyFiles(dir) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !/^[A-Z]+\.md$/.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}
