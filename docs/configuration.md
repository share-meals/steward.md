# Configuration

The template reads one file, `steward.yaml`, from your project's root.
This is the sample app's:

```yaml
app:
  url: http://127.0.0.1:4321
  viewport: { width: 375, height: 812 }
  # A page has drawn once its heading is there.
  ready: main h1

titleCard:
  background: "#1e3a8a"
  text: "#ffffff"

adapters:
  voice:
    # Kokoro reads a dash between numbers as "to".
    pronounce:
      "5-7-5": five seven five

paths:
  journeys: ./journeys
  specs: ./cypress/e2e

manual:
  # Puts the data back before a person runs a manual journey.
  reset: curl -fsS -X POST http://127.0.0.1:4321/dev/reset
```

Only `app.url` and `app.viewport` are required. Everything else has a
default.

Adapters are named by package, or by a path for one you wrote yourself,
and an adapter with options takes `use` for its name, with its options
beside it (not in the template yet: it has one of each built in, so
`adapters` holds only their options).

The file holds settings, never code. Anything you write yourself, such
as your app's own commands, is a JavaScript module your project loads.

**Secrets never go in this file.** A setting that needs one names the
environment variable to read it from (not in the template yet, since
nothing in it needs a secret):

```yaml
  publisher:
    use: "@steward-md/publisher-directus"
    url: https://api.example.com
    token: { env: DIRECTUS_TOKEN }
```

steward.md checks the file every time it starts, and refuses any setting
it doesn't recognise. A misspelled key is an error, not a setting that's
quietly ignored.

## Adapters

`adapters` holds the options of the adapters the template has built in.

### Driver: Cypress

| Option | Default | What it does |
|---|---|---|
| `recordBrowser` | `chrome` | The browser recordings are made in. Tests run in whichever browser your `test` script names. |

Share Meals records in Electron. Cypress 16 deprecates Electron as a
test browser, and the sample's tutorials came out the same in both, so
the template records in Chrome.

### Recorder: Cypress's own video

No options. It uses the video Cypress records of the run.

### Voice: Kokoro

| Option | Default | What it does |
|---|---|---|
| `voice` | `af_heart` | Which Kokoro voice speaks |
| `speed` | `1` | `1` is the voice's natural pace |
| `dtype` | `q8` | The model's precision: `q8` is a 92 MB download, `fp32` is 326 MB, and each sounds slightly different |
| `modelCache` | `~/.cache/steward-md/models` | Where the model is kept, outside `node_modules` so a reinstall doesn't delete it |
| `pronounce` | none | Words to say differently from how they're written, such as `"5-7-5": five seven five`. Only whole words are replaced. It changes only the audio: the captions and transcript keep the written words. |

Changing `voice`, `speed`, or `dtype` changes every line, so every
tutorial needs voicing and recording again. Changing `pronounce`
re-speaks only the lines that contain the word.

### Setup

As a setting, not in the template yet. For now, setup is your app's own
Cypress commands, loaded by your support file, with no setting. See
[Setup](adapters.md#setup).

### Publisher: `@steward-md/publisher-folder`

Not in the template yet.

| Option | Default | What it does |
|---|---|---|
| `dir` | none; required | Where tutorials and `manifest.json` are written |

## Your app

```yaml
app:
  url: http://localhost:5173
  viewport: { width: 375, height: 812 }
  ready: main h1
  version: ./package.json
  steps: ./steward/steps.js

titleCard:
  background: "#0b7c3f"
  text: "#ffffff"
  font: system-ui, sans-serif
  logo: ./steward/logo.svg
```

| Setting | Default | What it does |
|---|---|---|
| `app.url` | none; required | Where your app runs while journeys run |
| `app.viewport` | none; required | Your app's size in CSS pixels. The render checks that the recording has the same shape. |
| `app.ready` | `body` | A CSS selector for something that's on the page once it has drawn. Record mode waits for it before taking the title card down, so the video goes from the card straight to a finished screen. |
| `app.version` | `./package.json` | (so far, only recorded with a manual run) Where the app's version comes from: a `package.json`, or a version written out, such as `2.3.0` |
| `app.steps` | none | (not read yet: for now, a new phrasing goes in `lib/vocabulary.mjs` and `VOCABULARY.md`) A module that adds your own steps; see [Driver](adapters.md#which-steps-it-runs) |
| `titleCard.background` | `#1e3a8a` | The card's colour. It can't be black, or the render couldn't tell the card from the leader. |
| `titleCard.text` | `#ffffff` | The title's colour. It needs a contrast of at least 4.5:1 against the background, the AAA level for text this large. |
| `titleCard.font` | `system-ui, sans-serif` | The title's font |
| `titleCard.logo` | none | (not read yet) An image shown above the title |

The card takes these settings and no HTML of its own. The render finds
the card by its colour, so the colour comes from this one setting, which
both the card and the render read. steward.md works out the card's
invisible colour change from it.

Share Meals' card is its brand green, `#0b7c3f`, with white text: a
contrast of 5.3:1. The sample's card is the default blue, `#1e3a8a`,
with white text: 10.4:1.

## Who a tutorial is for

**Not in the template yet.**

A tutorial's audience comes from the role in brackets on its **Persona**
line. You map roles to audiences here:

```yaml
audiences:
  everyone: [member]
  admin: [admin, community admin, superadmin]
```

- **Only the part before a comma counts,** so `(member, the author)` is a
  member.
- **A tutorial whose role isn't listed is refused,** not published for
  everyone. Falling back to everyone is how an admin-only tutorial would
  end up marked for everybody, with nothing looking wrong.
- **Journeys that aren't tutorials** can describe their persona however
  they like.
- **Without an `audiences` block,** every tutorial is for everyone.

The audience is a label your app can show, not a lock. To hide tutorials
from people outside their audience, enforce that on the server that
serves them, not only in your app's interface.

## Where files go

```yaml
paths:
  journeys: ./journeys
  specs: ./cypress/e2e
  scenarios: ./journeys/data
  manualRuns: ./journeys/manual-runs
  work: ./.steward/work
  output: ./.steward/output
```

| Setting | Default | What it holds |
|---|---|---|
| `paths.journeys` | `./journeys` | The journey files |
| `paths.specs` | `./cypress/e2e` | The Cypress specs written from the journeys, one per journey |
| `paths.scenarios` | `./journeys/data` | (not read yet) The data files that **Needs** lines name |
| `paths.manualRuns` | `./journeys/manual-runs` | The latest result of each manual journey, to commit |
| `paths.work` | `./.steward/work` | Each journey's clips, timings, and raw recording, kept between runs so unchanged lines aren't spoken again |
| `paths.output` | `./.steward/output` | Finished tutorials, waiting to be published |

Keep `work` and `output` out of git. A render can't be repeated exactly,
because step timings shift with how busy the machine is. So the place
you publish to is the record of what shipped, not your repository.

## Recording

```yaml
recording:
  typingDelayMs: 80
  pauseAfterClipMs: 450
  longestClipMs: 35000
  reset: each
```

| Setting | Default | What it does |
|---|---|---|
| `recording.typingDelayMs` | `80` | Time between keys when a step types in record mode. Test mode types as fast as the app allows. |
| `recording.pauseAfterClipMs` | `450` | A pause after each clip, before the next action |
| `recording.longestClipMs` | `35000` | The longest one clip may run. A longer clip stops the recording and asks for the step to be split. |
| `recording.reset` | `each` | (not read yet: the sample resets its data in its support file, before every journey) When to reset your app's data: `each` before every journey, `group` once for each set of seed data, `never` not at all, stopping if the data is the wrong set |

Some values aren't settings, on purpose:

| What | Fixed at | Why |
|---|---|---|
| Black leader | at least 2.5 s | A shorter one risks the recorder never capturing it |
| Capture size | at least 1.8 × the app's width | Anything smaller loses detail the finished video needs |
| Finished width | 1.5 × the app's width | So every tutorial is the same size |
| Video | H.264, quality 26 | In Share Meals, half the size of quality 20, with no visible difference |
| Audio | mono AAC, 48 kbps | Indistinguishable from higher settings for a single voice |
| Caption background | 75% opaque | The lightest that keeps captions at 7:1 contrast over a white screen |

## Manual journeys

```yaml
manual:
  reset: npm run reset-data
  dueAfterDays: 90
```

| Setting | Default | What it does |
|---|---|---|
| `manual.reset` | none | A command that puts your app's data back to its starting point. It runs from your project's root before a person starts a manual journey. If it fails, the run stops and nothing is recorded. |
| `manual.dueAfterDays` | `90` | How many days a pass lasts when nothing the journey covers has changed. `never` turns this off. |

The files a journey covers aren't a setting. They're on its own
**Covers** line; see
[Manual journeys](../VOCABULARY.md#manual-journeys).

## Publishing

**Not in the template yet.**

```yaml
publishing:
  keep: 3
```

`publishing.keep` is how many versions of each tutorial to keep. Older
ones are removed when you publish. The default is `3`.

To publish to more than one place, such as a beta server and a live
one, give each a name under `publishing.targets` instead of using
`adapters.publisher`, and pick one when you publish:

```yaml
publishing:
  targets:
    beta:
      use: "@steward-md/publisher-directus"
      url: https://beta-api.example.com
      folder: 9d2f6a10-7c4e-4b8a-9f31-0a5c2e7d1b44
      token: { env: BETA_DIRECTUS_TOKEN }
    live:
      use: "@steward-md/publisher-directus"
      url: https://api.example.com
      folder: 9d2f6a10-7c4e-4b8a-9f31-0a5c2e7d1b44
      token: { env: LIVE_DIRECTUS_TOKEN }
```

New versions always arrive unpublished. That's not a setting, for the
reason in [Publisher](adapters.md#publisher).

## Reference

| Setting | Type | Default | See |
|---|---|---|---|
| `app.url` | address | none; required | [Your app](#your-app) |
| `app.viewport` | width and height | none; required | [Your app](#your-app) |
| `app.ready` | CSS selector | `body` | [Your app](#your-app) |
| `app.version` | path or version | `./package.json` | [Your app](#your-app) |
| `titleCard.background` | colour | `#1e3a8a` | [Your app](#your-app) |
| `titleCard.text` | colour | `#ffffff` | [Your app](#your-app) |
| `titleCard.font` | font list | `system-ui, sans-serif` | [Your app](#your-app) |
| `adapters.driver.recordBrowser` | browser | `chrome` | [Adapters](#adapters) |
| `adapters.voice.voice` | Kokoro voice | `af_heart` | [Adapters](#adapters) |
| `adapters.voice.speed` | number | `1` | [Adapters](#adapters) |
| `adapters.voice.dtype` | `q8` or `fp32` | `q8` | [Adapters](#adapters) |
| `adapters.voice.modelCache` | path | `~/.cache/steward-md/models` | [Adapters](#adapters) |
| `adapters.voice.pronounce` | written → said | none | [Adapters](#adapters) |
| `paths.journeys` | path | `./journeys` | [Where files go](#where-files-go) |
| `paths.specs` | path | `./cypress/e2e` | [Where files go](#where-files-go) |
| `paths.manualRuns` | path | `./journeys/manual-runs` | [Where files go](#where-files-go) |
| `paths.work` | path | `./.steward/work` | [Where files go](#where-files-go) |
| `paths.output` | path | `./.steward/output` | [Where files go](#where-files-go) |
| `recording.typingDelayMs` | milliseconds | `80` | [Recording](#recording) |
| `recording.pauseAfterClipMs` | milliseconds | `450` | [Recording](#recording) |
| `recording.longestClipMs` | milliseconds | `35000` | [Recording](#recording) |
| `manual.reset` | command | none | [Manual journeys](#manual-journeys) |
| `manual.dueAfterDays` | days, or `never` | `90` | [Manual journeys](#manual-journeys) |

### Accepted, not read yet

The template accepts these settings, so a file written for what's coming
doesn't stop it, but nothing reads them yet.

| Setting | Type | Default | See |
|---|---|---|---|
| `app.steps` | path | none | [Your app](#your-app) |
| `titleCard.logo` | path | none | [Your app](#your-app) |
| `adapters.recorder` | adapter | none | [Adapters](#adapters) |
| `adapters.setup` | path | none | [Adapters](#adapters) |
| `adapters.publisher` | adapter | none | [Adapters](#adapters) |
| `audiences` | audience → roles | every tutorial is for everyone | [Who a tutorial is for](#who-a-tutorial-is-for) |
| `paths.scenarios` | path | `./journeys/data` | [Where files go](#where-files-go) |
| `recording.reset` | `each`, `group`, or `never` | `each` | [Recording](#recording) |
| `publishing.keep` | number | `3` | [Publishing](#publishing) |
| `publishing.targets` | name → publisher | none | [Publishing](#publishing) |
