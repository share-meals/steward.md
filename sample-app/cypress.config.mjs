/**
 * Cypress for the haiku organizer. The address, the screen size, and
 * where the specs are all come from steward.yaml, so the journeys, the
 * check, and Cypress can't disagree about them.
 */
import { defineConfig } from 'cypress';
import { loadConfig } from '../template/lib/config.mjs';
import { stewardE2E } from '../template/cypress/plugin.mjs';

export default defineConfig({
  e2e: {
    ...stewardE2E(loadConfig()),
    supportFile: 'cypress/support/e2e.js',
  },
});
