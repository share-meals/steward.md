/**
 * GENERATED from journeys/02-writing-a-haiku.md
 *
 * The journey is authoritative. Change it there and generate this
 * again; the journey check fails if this file drifts from it.
 */

describe('02 — Writing a haiku', () => {
  it('a writer can write a haiku, check it follows 5-7-5, and save it with a season', () => {
    cy.startAs('poet@example.com', '/haikus');
    cy.beginJourney('Writing a haiku');

    // 1. Tap `new-haiku`. `[shot]`
    cy.step(1);
    cy.tap('new-haiku');
    cy.shot('01');

    // 2. Type `rain on the tin roof` into `line-1`.
    cy.step(2);
    cy.fill('line-1', 'rain on the tin roof');

    // 3. Type `a drum nobody asked for` into `line-2`.
    cy.step(3);
    cy.fill('line-2', 'a drum nobody asked for');

    // 4. Type `the dog sleeps through it` into `line-3`.
    cy.step(4);
    cy.fill('line-3', 'the dog sleeps through it');

    // 5. Tap `check-haiku`. `[shot]`
    cy.step(5);
    cy.tap('check-haiku');
    cy.shot('05');

    // 6. `check-result` shows `This follows 5-7-5`.
    cy.step(6);
    cy.expectText('check-result', 'This follows 5-7-5');

    // 7. Choose `Summer` in `season`.
    cy.step(7);
    cy.choose('season', 'Summer');

    // 8. Tap `save-haiku`. `[shot]`
    cy.step(8);
    cy.tap('save-haiku');
    cy.shot('08');

    // 9. `haiku-line-2` shows `a drum nobody asked for`.
    cy.step(9);
    cy.expectText('haiku-line-2', 'a drum nobody asked for');

    // 10. Check accessibility as `haiku-saved`.
    cy.step(10);
    cy.checkA11yPage('haiku-saved');

    cy.endJourney();
  });
});
