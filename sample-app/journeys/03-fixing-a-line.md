# 03 — Fixing a line that's too long

- **Persona:** `poet@example.com` (writer)
- **Proves:** Check names a line with the wrong number of syllables, and
  a fixed haiku saves as 5-7-5
- **Preconditions:** `npm run dev`
- **Starts as:** `poet@example.com`
- **Starts at:** `/haikus/h-garden/edit`
- **Renders as tutorial:** yes
- **Title card:** Fixing a line that's too long
- **Keywords:** fix, edit, change, check, syllables, too long, draft

## Steps

1. Tap `check-haiku`. `[shot]`
   > **Do:** This haiku is open for editing, and it begins "the quiet
   > garden waits". Tap Check 5-7-5, under the three lines.
   > **See:** An amber box says "Line 1 has 6 syllables. A haiku's
   > first line has 5."
   > **Why:** Check names the line that's off and by how much, so you
   > know which one to change.
2. `check-result` shows `Line 1 has 6 syllables`.
3. Clear `line-1`.
   > **Do:** Clear the first line.
   > **See:** The first line is empty, its count is back to zero, and
   > the amber box has gone.
   > **Why:** Changing any line clears the old result, so it can't
   > describe words that are no longer there.
4. Type `the quiet garden` into `line-1`.
   > **Do:** Type a shorter first line.
   > **See:** The first line reads "the quiet garden", and its count
   > says 5 of 5 syllables.
5. `line-1-count` shows `5 / 5 syllables`.
6. Tap `check-haiku`.
   > **Do:** Tap Check 5-7-5 again.
   > **See:** The box turns green and says "This follows 5-7-5."
7. Tap `save-haiku`. `[shot]`
   > **Do:** Tap Save.
   > **See:** The haiku on its own screen with its new first line, and
   > its badge now says 5-7-5 where it said Draft before.
8. `badge-h-garden` shows `5-7-5`.
