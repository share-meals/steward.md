/**
 * GENERATED from journeys/07-finding-help.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('07 — Finding help', () => {
  it('anyone can open Help without signing in, and a tutorial\'s page has its video, its transcript, and its steps', () => {
    // 1. Go to `/login`.
    cy.step(1);
    cy.goTo('/login');

    // 2. Tap `help`.
    cy.step(2);
    cy.tap('help');

    // 3. The URL includes `/help`.
    cy.step(3);
    cy.expectPath('/help');

    // 4. `tutorial-list` shows `Signing in to Haiku Organizer`.
    cy.step(4);
    cy.expectText('tutorial-list', 'Signing in to Haiku Organizer');

    // 5. Check accessibility as `help`.
    cy.step(5);
    cy.checkA11yPage('help');

    // 6. Tap `tutorial-sharing-a-haiku`.
    cy.step(6);
    cy.tap('tutorial-sharing-a-haiku');

    // 7. The URL includes `/help/sharing-a-haiku`.
    cy.step(7);
    cy.expectPath('/help/sharing-a-haiku');

    // 8. `tutorial-video` is visible.
    cy.step(8);
    cy.expectVisible('tutorial-video');

    // 9. Tap `open-transcript`.
    cy.step(9);
    cy.tap('open-transcript');

    // 10. `transcript` shows `Tap Share, under the haiku`.
    cy.step(10);
    cy.expectText('transcript', 'Tap Share, under the haiku');

    // 11. `tutorial-steps` shows `A Shared panel opens below`.
    cy.step(11);
    cy.expectText('tutorial-steps', 'A Shared panel opens below');

    // 12. Check accessibility as `help-tutorial`.
    cy.step(12);
    cy.checkA11yPage('help-tutorial');

    // 13. Tap `back-to-help`.
    cy.step(13);
    cy.tap('back-to-help');

    // 14. `tutorial-list` is visible.
    cy.step(14);
    cy.expectVisible('tutorial-list');

    // 15. Go to `/help/no-such-tutorial`.
    cy.step(15);
    cy.goTo('/help/no-such-tutorial');

    // 16. `tutorial-missing` shows `There's no tutorial at this address`.
    cy.step(16);
    cy.expectText('tutorial-missing', 'There\'s no tutorial at this address');
  });
});
