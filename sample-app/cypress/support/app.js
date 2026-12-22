/**
 * The haiku organizer's own commands: the steps VOCABULARY.md marks as
 * the app's, and the header lines that set up a journey before it
 * opens.
 *
 * They're the only part of the Cypress code that knows how this app
 * signs people in and stores its data. A different app replaces this
 * file and keeps steps.js as it is.
 *
 * The `/dev/` routes only answer when the server runs with
 * `npm run dev`, on this machine.
 */

/** Passwords for the accounts in data/seed.json. */
const PASSWORDS = {
  'poet@example.com': 'five-seven-five',
};

/** Puts the data back to data/seed.json and signs everyone out. */
Cypress.Commands.add('resetData', () => {
  cy.request({ method: 'POST', url: '/dev/reset', log: false });
});

/**
 * `**Starts as:**` and `**Starts at:**`. Signs in without the form, so
 * it costs nothing on camera, then opens the page.
 */
Cypress.Commands.add('startAs', (email, path = '/') => {
  cy.request('POST', '/dev/sign-in', { email });
  cy.visit(path);
});

/** `Sign in as {email}.` Through the real form, on camera. */
Cypress.Commands.add('signInAs', (email) => {
  const password = PASSWORDS[email];
  if (!password) throw new Error(`No password for ${email} in cypress/support/app.js`);
  cy.visit('/login');
  cy.fill('login-email', email);
  cy.fill('login-password', password);
  cy.tap('login-submit');
  cy.location('pathname').should('eq', '/haikus');
});

/** `Sign out.` */
Cypress.Commands.add('signOut', () => {
  cy.tap('sign-out');
  cy.location('pathname').should('eq', '/login');
});
