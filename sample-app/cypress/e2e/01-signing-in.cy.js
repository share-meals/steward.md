/**
 * GENERATED from journeys/01-signing-in.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('01 — Signing in', () => {
  it('a writer can sign in and land on their haikus', () => {
    cy.beginJourney('Signing in to Haiku Organizer');

    // 1. Go to `/login`. `[shot]`
    cy.step(1);
    cy.goTo('/login');
    cy.shot('01');

    // 2. Type `poet@example.com` into `login-email`.
    cy.step(2);
    cy.fill('login-email', 'poet@example.com');

    // 3. Type `five-seven-five` into `login-password`.
    cy.step(3);
    cy.fill('login-password', 'five-seven-five');

    // 4. Tap `login-submit`.
    cy.step(4);
    cy.tap('login-submit');

    // 5. Wait for `haiku-list`. `[shot]`
    cy.step(5);
    cy.settle('haiku-list');
    cy.shot('05');

    // 6. The URL includes `/haikus`.
    cy.step(6);
    cy.expectPath('/haikus');

    // 7. Check accessibility as `haiku-list`.
    cy.step(7);
    cy.checkA11yPage('haiku-list');

    cy.endJourney();
  });
});
