# 06 — An empty line is refused

- **Persona:** `poet@example.com` (writer)
- **Proves:** a haiku with an empty line isn't saved, and the writer is
  told why
- **Preconditions:** `npm run dev`
- **Starts as:** `poet@example.com`
- **Starts at:** `/haikus/new`

## Steps

1. Type `low tide at sunset` into `line-1`.
2. Type `a gull argues with the wind` into `line-2`.
3. Tap `save-haiku`.
4. `form-error` shows `Write all three lines`.
5. The URL includes `/haikus/new`.
6. Check accessibility as `empty-line`.
