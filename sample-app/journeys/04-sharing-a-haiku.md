# 04 — Sharing a haiku

- **Persona:** `poet@example.com` (writer)
- **Proves:** sharing a haiku makes a link, and the link opens a page
  showing the haiku
- **Preconditions:** `npm run dev`
- **Starts as:** `poet@example.com`
- **Starts at:** `/haikus/h-lowtide`
- **Renders as tutorial:** yes
- **Title card:** Sharing a haiku
- **Keywords:** share, link, send, public, open

## Steps

1. Tap `share-haiku`. `[shot]`
   > **Do:** Tap Share, under the haiku.
   > **See:** A Shared panel opens below, saying anyone with the link
   > can read this haiku without signing in. The link is underneath,
   > with Copy, Open, and Stop Sharing buttons.
   > **Why:** Copy puts the link on your clipboard, ready to paste into
   > a message.
2. `share-link` shows `/h/`.
3. Tap `open-shared`. `[shot]`
   > **Do:** Tap Open, to see the page other people will see.
   > **See:** The shared page: the haiku in large type, then its season,
   > Summer, and a note that it was shared from Haiku Organizer. There
   > are no buttons to edit it.
4. The URL includes `/h/`.
5. `shared-haiku` shows `a gull argues with the wind`.
6. Check accessibility as `shared-page`.
