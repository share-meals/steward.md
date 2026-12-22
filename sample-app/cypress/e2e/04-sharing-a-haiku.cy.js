/**
 * GENERATED from journeys/04-sharing-a-haiku.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('04 — Sharing a haiku', () => {
  it('sharing a haiku makes a link, and the link opens a page showing the haiku', () => {
    cy.startAs('poet@example.com', '/haikus/h-lowtide');
    cy.beginJourney('Sharing a haiku');

    // 1. Tap `share-haiku`. `[shot]`
    cy.step(1);
    cy.tap('share-haiku');
    cy.shot('01');

    // 2. `share-link` shows `/h/`.
    cy.step(2);
    cy.expectText('share-link', '/h/');

    // 3. Tap `open-shared`. `[shot]`
    cy.step(3);
    cy.tap('open-shared');
    cy.shot('03');

    // 4. The URL includes `/h/`.
    cy.step(4);
    cy.expectPath('/h/');

    // 5. `shared-haiku` shows `a gull argues with the wind`.
    cy.step(5);
    cy.expectText('shared-haiku', 'a gull argues with the wind');

    // 6. Check accessibility as `shared-page`.
    cy.step(6);
    cy.checkA11yPage('shared-page');

    cy.endJourney();
  });
});
