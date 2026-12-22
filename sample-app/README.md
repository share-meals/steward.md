# Haiku Organizer

A small app for writing and sharing haiku, built to show steward.md
working on something real. It uses the template in `../template/` in
place; a project of your own would copy the template in.

- Write a haiku, line by line, with a syllable count under each line
- Check it against 5-7-5, and see which line is off and by how much
- Give it a season, and filter your list by season
- Share it with a link anyone can open without signing in, and stop
  sharing it again
- Open Help, signed in or out, to watch a tutorial or follow it step by
  step

Syllables are counted by rule of thumb, with a short list of
exceptions. That's right for most everyday English words and wrong for
some. The seed data and the journeys only use words it counts
correctly.

## Running it

Needs Node 20 or later, and Chrome for the tests and the tutorials.

```bash
npm install
```

```bash
npm run dev
```

Then open <http://127.0.0.1:4321> and sign in as `poet@example.com`,
password `five-seven-five`.

## The journeys

Eight journeys in [`journeys/`](journeys/): four tutorials, three tests,
and one that a person runs.

| Journey | Type |
|---|---|
| 01 Signing in | Tutorial |
| 02 Writing a haiku | Tutorial |
| 03 Fixing a line that's too long | Tutorial |
| 04 Sharing a haiku | Tutorial |
| 05 Stopping sharing | Test |
| 06 An empty line is refused | Test |
| 07 Finding help | Test |
| 08 Hearing the check result | Manual |

With `npm run dev` running in another terminal:

```bash
npm run journeys:check
```

```bash
npm run journeys:specs
```

```bash
npm test
```

- **`journeys:check`** holds every journey to `VOCABULARY.md` and to
  its spec. It needs no app or browser and takes well under a second.
- **`journeys:specs`** writes each journey's Cypress spec into
  `cypress/e2e/`. Run it after changing a journey; the check fails
  until you do.
- **`npm test`** runs every spec in Chrome, including an accessibility
  check against WCAG 2.1 AA on six screens.

### The manual one

Journey 08 asks whether VoiceOver reads the result of Check aloud, which
no browser test can hear. With `npm run dev` running in another
terminal, on a Mac:

```bash
npm run journeys:manual
```

It resets the app's data, shows one step at a time, and saves the result
in `journeys/manual-runs/`. Until someone has run it, the check lists it
as due.

## The tutorials

The four tutorial journeys also become narrated videos, with captions,
a transcript, and a step-by-step guide with pictures. With `npm run dev`
running in another terminal:

```bash
npm run tutorials -- --all
```

That checks the journeys, then takes each tutorial through four stages.
Each stage can also be run on its own, on `--all` or on the journeys
whose names start with what you give it, like `npm run tutorials:render -- 02`.

| Stage | What it does | Writes |
|---|---|---|
| `tutorials:voice` | Speaks each Do: and See: line, and the title, with Kokoro, on this machine | the clips, and how long each runs |
| `tutorials:record` | Runs the spec in Chrome, slowed to the narration, with a cursor to follow | Cypress's video, and when each line was spoken |
| `tutorials:render` | Crops the video to the app, lays each clip where it was spoken, and checks the result | `<journey>.mp4`, `.vtt`, and `.txt` |
| `tutorials:guide` | Takes a picture from the video for each step | `<journey>.guide.json` and its pictures |

All four tutorials build in about 5 minutes. Recording resets the app's
data, as the tests do.

- **Needs:** ffmpeg, and Kokoro's model, which `tutorials:voice`
  downloads (about 90 MB) the first time, into
  `~/.cache/steward-md/models`.
- **Finished files** go to `.steward/output/`.
- **Working files** go to `.steward/work/<journey>/`: the clips,
  Cypress's video, the timing, and `guide-preview.html`, a page to look
  each guide over before publishing it.

### Showing them in the app

The app's Help page shows the finished tutorials. Each one has a page
with its video and captions, its transcript, and its steps with their
pictures. Help works signed out too, since one of the tutorials is how
to sign in.

Once you've watched the new videos, put them in the app:

```bash
npm run tutorials:publish
```

- **It copies the finished files into `public/tutorials/`,** replacing
  what's there. Unlike `.steward/`, that folder is meant to be
  committed, so Help works in a fresh clone without building anything.
- **It adds what Help's list needs:** `index.json`, with each tutorial's
  title, length, and address, and a picture of each title card.
- **It refuses a tutorial that isn't built,** or whose journey has
  changed since its video was made. It can't tell when the app has
  changed, so rebuild after changing a screen the tutorials show.

This is the sample's own script,
[`tools/publish-tutorials.mjs`](tools/publish-tutorials.mjs). The
template has no publisher yet.

## What's where

| Path | What it is |
|---|---|
| `server.mjs` | The server: pages, a JSON API, and storage in `data/db.json` |
| `public/` | The page, its styles, and the syllable counter |
| `public/tutorials/` | The published tutorials that Help shows |
| `tools/publish-tutorials.mjs` | Copies the finished tutorials there |
| `data/seed.json` | One account and five haikus, restored before every journey |
| `journeys/` | The journeys |
| `journeys/manual-runs/` | The latest result of each manual journey, once it has been run |
| `steward.yaml` | The address, screen size, and folders the template reads |
| `cypress/support/app.js` | This app's own commands: signing in, starting signed in, resetting data |
| `cypress/e2e/` | The specs, generated from the journeys |

`server.mjs` has 2 routes only the journeys use: `/dev/reset` puts the
data back, and `/dev/sign-in` signs in without a password. They answer
only when the server is started with `npm run dev` *and* is listening
on this machine alone.
