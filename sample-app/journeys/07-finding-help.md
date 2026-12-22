# 07 — Finding help

- **Persona:** `poet@example.com` (writer)
- **Proves:** anyone can open Help without signing in, and a tutorial's
  page has its video, its transcript, and its steps
- **Preconditions:** `npm run dev`

## Steps

1. Go to `/login`.
2. Tap `help`.
3. The URL includes `/help`.
4. `tutorial-list` shows `Signing in to Haiku Organizer`.
5. Check accessibility as `help`.
6. Tap `tutorial-sharing-a-haiku`.
7. The URL includes `/help/sharing-a-haiku`.
8. `tutorial-video` is visible.
9. Tap `open-transcript`.
10. `transcript` shows `Tap Share, under the haiku`.
11. `tutorial-steps` shows `A Shared panel opens below`.
12. Check accessibility as `help-tutorial`.
13. Tap `back-to-help`.
14. `tutorial-list` is visible.
15. Go to `/help/no-such-tutorial`.
16. `tutorial-missing` shows `There's no tutorial at this address`.
