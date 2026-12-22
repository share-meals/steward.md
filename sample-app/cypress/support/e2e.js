/**
 * Loaded before every spec: steward.md's commands, then this app's own.
 */
import '../../../template/cypress/steps.js';
import './app.js';

// Every journey starts from the seed data, so no journey depends on
// what another one left behind. This is `recording.reset: each`.
beforeEach(() => {
  cy.resetData();
});
