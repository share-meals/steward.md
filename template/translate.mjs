#!/usr/bin/env node
/**
 * Writes each journey's Cypress spec from its Markdown.
 *
 * Every step phrasing translates to exactly one command, so the spec is
 * mechanical: no step needs judgment to translate. A step that needs
 * more than its command does belongs in the command, or in a new
 * phrasing in VOCABULARY.md, rather than as code added to the spec,
 * because the next run of this script would erase it.
 *
 * It won't overwrite a spec that doesn't say it was generated.
 *
 * Usage: node translate.mjs           every journey
 *        node translate.mjs 02 03     journeys whose names start with these
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { parseJourney, journeyFiles } from './lib/journey.mjs';
import { GENERATED, writeSpec } from './lib/spec.mjs';

const config = loadConfig();
const journeysDir = config.resolve(config.paths.journeys);
const specsDir = config.resolve(config.paths.specs);
const rel = (p) => path.relative(process.cwd(), p);

const wanted = process.argv.slice(2);
const files = journeyFiles(journeysDir)
  .filter((f) => !wanted.length || wanted.some((w) => path.basename(f).startsWith(w)));

mkdirSync(specsDir, { recursive: true });
let failed = 0;
for (const file of files) {
  const journey = parseJourney(file);
  if (!journey.automated || journey.runsOn === 'phone') {
    console.log(`skip   ${rel(file)}: ${journey.automated ? 'runs on a phone' : 'run by hand'}`);
    continue;
  }
  const out = path.join(specsDir, `${journey.name}.cy.js`);
  if (existsSync(out) && !readFileSync(out, 'utf8').includes(GENERATED)) {
    console.log(`keep   ${rel(out)}: written by hand, so not overwritten`);
    failed += 1;
    continue;
  }
  try {
    const journeyPath = path.relative(config.root, file).split(path.sep).join('/');
    writeFileSync(out, writeSpec(journey, journeyPath));
    console.log(`wrote  ${rel(out)}`);
  } catch (err) {
    console.log(`fail   ${rel(file)}: ${err.message}`);
    failed += 1;
  }
}
process.exit(failed ? 1 : 0);
