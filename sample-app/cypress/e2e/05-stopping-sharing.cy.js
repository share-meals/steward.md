/**
 * GENERATED from journeys/05-stopping-sharing.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('05 — Stopping sharing', () => {
  it('a shared link works without signing in, and stops working once sharing stops, with a page that says so', () => {
    // 1. Go to `/h/kettle01`.
    cy.step(1);
    cy.goTo('/h/kettle01');

    // 2. `shared-haiku` shows `morning kettle sings`.
    cy.step(2);
    cy.expectText('shared-haiku', 'morning kettle sings');

    // 3. Sign in as `poet@example.com`.
    cy.step(3);
    cy.signInAs('poet@example.com');

    // 4. Go to `/haikus/h-kettle`.
    cy.step(4);
    cy.goTo('/haikus/h-kettle');

    // 5. `share-link` shows `/h/kettle01`.
    cy.step(5);
    cy.expectText('share-link', '/h/kettle01');

    // 6. Tap `stop-sharing`.
    cy.step(6);
    cy.tap('stop-sharing');

    // 7. `share-link` does not exist.
    cy.step(7);
    cy.expectAbsent('share-link');

    // 8. `share-haiku` is visible.
    cy.step(8);
    cy.expectVisible('share-haiku');

    // 9. Sign out.
    cy.step(9);
    cy.signOut();

    // 10. Go to `/h/kettle01`.
    cy.step(10);
    cy.goTo('/h/kettle01');

    // 11. `shared-missing` shows `This haiku isn't shared any more`.
    cy.step(11);
    cy.expectText('shared-missing', 'This haiku isn\'t shared any more');
  });
});
