/**
 * GENERATED from journeys/03-fixing-a-line.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('03 — Fixing a line that\'s too long', () => {
  it('Check names a line with the wrong number of syllables, and a fixed haiku saves as 5-7-5', () => {
    cy.startAs('poet@example.com', '/haikus/h-garden/edit');
    cy.beginJourney('Fixing a line that\'s too long');

    // 1. Tap `check-haiku`. `[shot]`
    cy.step(1);
    cy.tap('check-haiku');
    cy.shot('01');

    // 2. `check-result` shows `Line 1 has 6 syllables`.
    cy.step(2);
    cy.expectText('check-result', 'Line 1 has 6 syllables');

    // 3. Clear `line-1`.
    cy.step(3);
    cy.clearField('line-1');

    // 4. Type `the quiet garden` into `line-1`.
    cy.step(4);
    cy.fill('line-1', 'the quiet garden');

    // 5. `line-1-count` shows `5 / 5 syllables`.
    cy.step(5);
    cy.expectText('line-1-count', '5 / 5 syllables');

    // 6. Tap `check-haiku`.
    cy.step(6);
    cy.tap('check-haiku');

    // 7. Tap `save-haiku`. `[shot]`
    cy.step(7);
    cy.tap('save-haiku');
    cy.shot('07');

    // 8. `badge-h-garden` shows `5-7-5`.
    cy.step(8);
    cy.expectText('badge-h-garden', '5-7-5');

    cy.endJourney();
  });
});
