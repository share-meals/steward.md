# 02 — Writing a haiku

- **Persona:** `poet@example.com` (writer)
- **Proves:** a writer can write a haiku, check it follows 5-7-5, and
  save it with a season
- **Preconditions:** `npm run dev`
- **Starts as:** `poet@example.com`
- **Starts at:** `/haikus`
- **Renders as tutorial:** yes
- **Title card:** Writing a haiku
- **Keywords:** write, new haiku, add, syllables, 5-7-5, season, save

## Steps

1. Tap `new-haiku`. `[shot]`
   > **Do:** Tap New Haiku, at the top of your list.
   > **See:** The New haiku screen, with three empty lines. Under each
   > is a syllable count that starts at zero.
2. Type `rain on the tin roof` into `line-1`.
   > **Do:** Type your first line.
   > **See:** The first line reads "rain on the tin roof", and the
   > count underneath says 5 of 5 syllables.
3. Type `a drum nobody asked for` into `line-2`.
   > **Do:** Type your second line, in the field underneath.
   > **See:** The second line's count says 7 of 7 syllables.
4. Type `the dog sleeps through it` into `line-3`.
   > **Do:** Type your third line.
   > **See:** The third line's count says 5 of 5 syllables.
5. Tap `check-haiku`. `[shot]`
   > **Do:** Tap Check 5-7-5, under the three lines.
   > **See:** A green box under the button says "This follows 5-7-5."
   > **Why:** Check counts all three lines at once, so you know the
   > whole haiku fits before you save it.
6. `check-result` shows `This follows 5-7-5`.
7. Choose `Summer` in `season`.
   > **Do:** Choose a season from the list under Season.
   > **See:** The Season picker now reads Summer.
   > **Why:** Haiku traditionally mark the season, and your list can
   > show one season at a time.
8. Tap `save-haiku`. `[shot]`
   > **Do:** Tap Save.
   > **See:** Your new haiku on a screen of its own, in large type. Under
   > it are a 5-7-5 badge, the word Summer, and Edit and Share buttons.
9. `haiku-line-2` shows `a drum nobody asked for`.
10. Check accessibility as `haiku-saved`.
