# 05 — Stopping sharing

- **Persona:** `poet@example.com` (writer)
- **Proves:** a shared link works without signing in, and stops working
  once sharing stops, with a page that says so
- **Preconditions:** `npm run dev`

## Steps

1. Go to `/h/kettle01`.
2. `shared-haiku` shows `morning kettle sings`.
3. Sign in as `poet@example.com`.
4. Go to `/haikus/h-kettle`.
5. `share-link` shows `/h/kettle01`.
6. Tap `stop-sharing`.
7. `share-link` does not exist.
8. `share-haiku` is visible.
9. Sign out.
10. Go to `/h/kettle01`.
11. `shared-missing` shows `This haiku isn't shared any more`.
