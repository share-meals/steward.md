/**
 * Counts syllables in English, by rule of thumb.
 *
 * English spelling doesn't say how many syllables a word has, so this
 * counts groups of vowels, drops a silent final "e", and corrects the
 * words it gets wrong with a short list of exceptions. It's right for
 * most everyday words and wrong for some. The sample's seed data and
 * journeys only use words it counts correctly.
 *
 * Used by both the page and the server, so the count a writer sees is
 * the count that's saved.
 */

const EXCEPTIONS = {
  loses: 2,
  people: 2,
  every: 3,
  evening: 3,
  fire: 1,
  hour: 1,
  poem: 2,
  quiet: 2,
  being: 2,
  create: 2,
};

export function countWord(raw) {
  const word = raw.toLowerCase().replace(/[^a-z']/g, '').replace(/'/g, '');
  if (!word) return 0;
  if (EXCEPTIONS[word] !== undefined) return EXCEPTIONS[word];
  if (word.length <= 3) return 1;
  const trimmed = word
    .replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, (m) => m[0])
    .replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 0);
}

export function countLine(line) {
  return line
    .split(/[\s\-–—]+/)
    .reduce((total, word) => total + countWord(word), 0);
}

export const PATTERN = [5, 7, 5];

const ORDINAL = ['first', 'second', 'third'];

/**
 * Checks three lines against 5-7-5.
 *
 * Returns the count for each line, whether all three match, and a
 * message with one line for each line that doesn't.
 */
export function checkHaiku(lines) {
  const counts = lines.map(countLine);
  const problems = counts
    .map((count, i) => (count === PATTERN[i]
      ? null
      : `Line ${i + 1} has ${count} syllable${count === 1 ? '' : 's'}. ` +
        `A haiku's ${ORDINAL[i]} line has ${PATTERN[i]}.`))
    .filter(Boolean);
  return {
    counts,
    follows: problems.length === 0,
    message: problems.length === 0 ? 'This follows 5-7-5.' : problems.join('\n'),
  };
}
