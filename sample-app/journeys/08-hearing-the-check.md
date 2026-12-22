# 08 — Hearing the check result

- **Persona:** `poet@example.com` (writer)
- **Proves:** a VoiceOver user hears what Check found, good or bad,
  without having to go and look for it
- **Preconditions:** `npm run dev`, in Safari on a Mac with VoiceOver on
  (Command-F5 turns it on and off). The password is `five-seven-five`.
- **Automated:** no
- **Covers:** `public/app.js`, `public/style.css`, `public/syllables.js`
- **Starts as:** `poet@example.com`
- **Starts at:** `/haikus/new`

A browser test can confirm that the result is on the page. Only a person
can say whether VoiceOver spoke it.

## Steps

1. Type `rain on the tin roof` into `line-1`.
   > **Do:** Type "rain on the tin roof" into Line 1. Leave the other two
   > lines empty.
   > **See:** The count under Line 1 says 5 / 5 syllables.
2. Tap `check-haiku`.
   > **Do:** Move to the Check 5-7-5 button, press it with
   > Control-Option-Space, and stay on the button.
   > **See:** Without moving, you hear both problems: line 2 has 0
   > syllables, and line 3 has 0 syllables.
3. Type `a drum nobody asked for` into `line-2`.
   > **Do:** Type "a drum nobody asked for" into Line 2.
   > **See:** The count under Line 2 says 7 / 7 syllables.
4. Type `the dog sleeps through it` into `line-3`.
   > **Do:** Type "the dog sleeps through it" into Line 3.
   > **See:** The count under Line 3 says 5 / 5 syllables.
5. Tap `check-haiku`.
   > **Do:** Press Check 5-7-5 again, and stay on the button.
   > **See:** Without moving, you hear "This follows 5-7-5."
