/**
 * GENERATED from journeys/06-an-empty-line-is-refused.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('06 — An empty line is refused', () => {
  it('a haiku with an empty line isn\'t saved, and the writer is told why', () => {
    cy.startAs('poet@example.com', '/haikus/new');

    // 1. Type `low tide at sunset` into `line-1`.
    cy.step(1);
    cy.fill('line-1', 'low tide at sunset');

    // 2. Type `a gull argues with the wind` into `line-2`.
    cy.step(2);
    cy.fill('line-2', 'a gull argues with the wind');

    // 3. Tap `save-haiku`.
    cy.step(3);
    cy.tap('save-haiku');

    // 4. `form-error` shows `Write all three lines`.
    cy.step(4);
    cy.expectText('form-error', 'Write all three lines');

    // 5. The URL includes `/haikus/new`.
    cy.step(5);
    cy.expectPath('/haikus/new');

    // 6. Check accessibility as `empty-line`.
    cy.step(6);
    cy.checkA11yPage('empty-line');
  });
});
