# 01 — Signing in

- **Persona:** `poet@example.com` (writer)
- **Proves:** a writer can sign in and land on their haikus
- **Preconditions:** `npm run dev`
- **Renders as tutorial:** yes
- **Title card:** Signing in to Haiku Organizer
- **Keywords:** sign in, log in, password, email, account

## Steps

1. Go to `/login`. `[shot]`
   > **Do:** Open Haiku Organizer.
   > **See:** The sign-in screen, with a field for your email, a field
   > for your password, and a Sign In button underneath.
2. Type `poet@example.com` into `login-email`.
   > **Do:** Type your email address into the first field.
   > **See:** Your email address appears in the Email field.
3. Type `five-seven-five` into `login-password`.
   > **Do:** Type your password into the field underneath.
   > **See:** The password field fills with dots, one for each
   > character you type.
   > **Why:** Your password never shows on screen, so nobody looking
   > over your shoulder can read it.
4. Tap `login-submit`.
   > **Do:** Tap Sign In, under the two fields.
   > **See:** The Your haikus screen opens, with a New Haiku button
   > beside its heading and a picker for which season to show.
5. Wait for `haiku-list`. `[shot]`
   > **See:** Five haikus in a list, newest first. Each shows its first
   > line, a badge saying whether it follows 5-7-5, and its season.
   > **Why:** This is where you land every time you sign in.
6. The URL includes `/haikus`.
7. Check accessibility as `haiku-list`.
