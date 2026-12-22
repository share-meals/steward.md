# steward.md

**One Markdown file, 5 outputs: an e2e test, a narrated video, captions, a transcript, and a step-by-step guide.**

Markdown e2e tests come first: each step is a sentence, run against your
real app in CI. Tutorials come with them. Record any test and it becomes a
narrated video with captions and a guide, and because it's still a test, it
fails before the tutorial goes out of date.

## Why

Every engineering team needs e2e tests. Tutorials are what gets skipped.

- **E2E tests are code**, so only developers can read them.
- **Tutorial videos are made by hand**, if they're made at all, and nothing
  tells you when they go stale.
- **Demo scripts kept beside the tests** drift away from them.
- **Accessibility is an afterthought**, when it belongs at the start.

steward.md starts with the e2e tests you need anyway. Write them in Markdown,
one sentence per step, and run them in CI like any other test. Add a line under
each step saying what a person would see, and tutorials come as a bonus: a
narrated video, captions, a transcript, and a step-by-step guide, with
narration that describes every screen. Because they're still tests, a tutorial
whose steps no longer work fails in CI before anyone watches it.

## What you get

Every journey is an e2e test. Mark one as a tutorial, and recording it also
writes:

| Output | File | What it's for |
|---|---|---|
| E2E test | your runner's usual report | Pass or fail in CI, like any other test |
| Narrated video | `<journey>.mp4` | The tutorial: the real app, at a pace you can follow, with a voice saying what to do and what appears |
| Captions | `<journey>.vtt` | Every spoken line, timed to the video, on by default |
| Transcript | `<journey>.txt` | Every spoken line in order, for reading instead of watching |
| Step-by-step guide | `<journey>.guide.json` and images | One step per screen, with a picture of that screen, for a help page or docs site |

<p>
  <img src="docs/images/tutorial-video.png" width="400" alt="A tutorial page titled Fixing a line that's too long. Its video is paused 13 seconds in, on the app's Edit haiku screen, with a caption showing. A closed Transcript section is below it.">
  <img src="docs/images/tutorial-steps.png" width="359" alt="Further down the same page, under Step by step: two numbered steps, each with its words beside a picture of the screen. Step 1 says to tap Check 5-7-5. Step 2 describes the amber box that appears.">
</p>

*A tutorial on the sample app's Help page: the video, with its captions
and transcript, then the step-by-step guide. All of it was made from
[one Markdown file](sample-app/journeys/03-fixing-a-line.md).*

## How it works

Every journey goes through the first 2 stages, which make it a test. A
tutorial goes through the rest.

```
journey.md
  ├─ translate  write its Cypress spec, one command per step
  ├─ check      every step is one steward.md understands, every screen change has a See: line, and the spec still matches
  ├─ voice      speak each line and measure how long it takes      → clip lengths
  ├─ record     run the spec, holding each step for its clip       → video and step timings
  ├─ render     lay the voice onto the video, write captions and the transcript
  ├─ guide      pick one picture per screen for the step-by-step guide
  └─ publish    upload, filed by tutorial, app version, and language (not in the template yet)
```

## Adding it to your project

steward.md is a template for now, not a package: you copy it into your
project and connect it to your app. [`sample-app/`](sample-app/) is a
small haiku organizer set up this way. It's the quickest way to see the
whole thing work.

You need Node 20 or later, Cypress 16, and Chrome. Tutorials also need
ffmpeg.

1. **Copy `template/`** into your project, for example as `steward/`.
2. **Install what it uses.** Kokoro is only needed for tutorials.

   ```bash
   npm install --save-dev cypress@16 yaml axe-core kokoro-js@1.2.1
   ```

3. **Add `steward.yaml`** at your project's root, saying where your app
   runs and at what size. Every setting is in
   [docs/configuration.md](docs/configuration.md).

   ```yaml
   app:
     url: http://localhost:5173
     viewport: { width: 375, height: 812 }
   ```

4. **Point Cypress at it,** in `cypress.config.mjs`:

   ```js
   import { defineConfig } from 'cypress';
   import { loadConfig } from './steward/lib/config.mjs';
   import { stewardE2E } from './steward/cypress/plugin.mjs';

   export default defineConfig({
     e2e: { ...stewardE2E(loadConfig()), supportFile: 'cypress/support/e2e.js' },
   });
   ```

5. **Load the steps** in `cypress/support/e2e.js`, beside your app's own
   commands:

   ```js
   import '../../steward/cypress/steps.js';
   import './app.js';

   beforeEach(() => cy.resetData());
   ```

6. **Write your app's own commands** in `cypress/support/app.js`. That
   means resetting your data, plus whichever app steps and header lines
   your journeys use, such as signing in without the form for
   **Starts as**. Only your app knows how to do these. The sample's
   [app.js](sample-app/cypress/support/app.js) shows the usual ones.
7. **Add the scripts** to `package.json`:

   ```json
   "journeys:check": "node steward/check.mjs",
   "journeys:specs": "node steward/translate.mjs",
   "journeys:manual": "node steward/manual.mjs",
   "tutorials": "node steward/build.mjs"
   ```

Then write a journey in `journeys/`, run `journeys:specs` to write its
spec, and run it with Cypress.

## Writing a journey

A journey is a Markdown file: a few header lines, then numbered steps.
Each step is a sentence steward.md knows how to run, naming elements by
their test ID. This is the sample app's
[Signing in](sample-app/journeys/01-signing-in.md) journey, which you can
run and watch:

```markdown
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
```

Without `**Renders as tutorial:** yes`, the narration lines are ignored
and the journey is only a test.

Each step can have three narration lines:

- **Do:** what to do, spoken *before* the step runs, so it's an
  instruction rather than a commentary.
- **See:** what's on screen *after* the step, described for someone who
  can't see it. Required on every step that changes the screen; the
  check stage refuses a tutorial without it.
- **Why:** optional commentary, allowed only after a **See:**.

Labels like `**Renders as tutorial:**` and `**Do:**` must be bold,
exactly as shown. The check stage flags one that isn't, so a missing
pair of asterisks can't quietly turn a tutorial into a plain test or
silence a step.

A **See:** line has to describe, not point:

- ✅ Your dashboard opens, with today's tasks in a list and an Add button at the bottom.
- ❌ And you're all set!

Every step sentence, header line, and marker is listed in
[VOCABULARY.md](VOCABULARY.md).

## Accessibility

Accessibility is part of the format, not something added at the end.

| What | How | WCAG |
|---|---|---|
| Captions | Every spoken line, timed to the video | 1.2.2 Captions (A) |
| Audio description | The **See:** lines describe every change on screen, in the main narration. The check stage refuses a tutorial that changes the screen without describing it. | 1.2.3 (A), 1.2.5 (AA) |
| Transcript | Every spoken line in order, descriptions included, for people who would rather read | |
| No flashing | The render refuses a video whose title card flashes more than 3 times a second | 2.3.1 (A), 2.3.2 (AAA) |
| Guide pictures | Each picture's step text describes it, so the pictures carry empty alt text instead of repeating it | 1.1.1 (A) |
| Your app | ``Check accessibility as `{label}`.`` runs an accessibility checker on any page, inside the same test | |

What steward.md can't check for you:

- **Whether a See: line is still true.** The check stage can tell a line
  exists, not that it matches the screen. A redesign that keeps the same
  test IDs still passes.
- **Whether a guide picture shows more than its words say.** Look at the
  guide preview before you publish.
- **Your video player.** Captions on by default, no autoplay, and
  keyboard controls are up to the page that shows the video.

## Adapters

steward.md doesn't care what drives your app, records the screen, or
speaks the lines. Each of those is an adapter, and the stages share only
plain files:

- `narration.json`: how long each spoken line takes
- `timing.json`: when each step started, counted from the title card
- the video, which opens on a black leader and then the title card

The render finds the end of the black and lines everything up from
there, so it never needs to know which tool made the video.

| Adapter | Its job | In the template | Could also be |
|---|---|---|---|
| Driver | Runs each step against your app, holding it for as long as its line takes to say | Cypress: `cypress/steps.js` and `cypress/plugin.mjs` | Playwright, Puppeteer, WebdriverIO, Selenium, Appium |
| Recorder | Records the screen while the driver runs | Cypress's own video, in Chrome | Playwright's video, ffmpeg, `simctl io recordVideo`, `adb screenrecord`, scrcpy |
| Voice | Turns each line into an audio clip | Kokoro, on your own machine, with no account or API key | any text-to-speech tool with a command line or an API |
| Setup | Puts your app in the state a journey's header lines ask for: signed in, seeded, a hold owed | Your app's own Cypress commands, which you write | |
| Publisher | Uploads the finished files, filed by tutorial, app version, and language | None yet: finished files wait in `.steward/output/` | a folder, Directus, S3, any CMS |

**Native apps need one addition** (not in the template yet). In a browser, the driver paints the
black leader and title card into the page. It can't paint into a native
app, so the app needs a development-only screen that shows them.

How to write each adapter is in [docs/adapters.md](docs/adapters.md).

## Versions and publishing

**Not in the template yet.** This is how Share Meals does it, and how
the template will. For now, the finished files wait in
`.steward/output/`, to publish however you like.

Your users don't all run the same version of your app, especially on
phones, where an update arrives whenever someone accepts it. A tutorial
recorded on your newest screens is wrong for everyone still on the last
version.

So steward.md files each tutorial under the app version it was recorded
on, and publishing adds a version instead of replacing one:

| Tutorial | Language | Recorded on app version |
|---|---|---|
| sign-in | en | 2.0.0 |
| sign-in | en | 2.3.0 |

Your app shows each person the newest recording that isn't newer than
the app they're running. Someone on 2.2 sees the 2.0.0 recording, and
someone on 2.3 or later sees the new one.

Publishing also:

- **Refuses a broken video:** one whose title card is missing or
  flashes.
- **Starts each new version unpublished,** so you can watch it before
  anyone else does.
- **Replaces files in place** when you publish the same version again,
  so links to them keep working.
- **Keeps the last 3 versions** of each tutorial and removes older ones.
- **Carries the keywords and audience,** so your app can search
  tutorials and label who each one is for.

## Running as tests

Every journey is an e2e test, tutorial or not. In test mode it runs at
full speed against your app, with no narration and no recording, and
passes or fails like any other test in CI.

Each journey has a Cypress spec, written from it by `translate.mjs`: one
command per step, under a comment that repeats the step. Every phrasing
in the vocabulary translates to exactly one command, so writing the spec
takes no judgment, and you never edit it by hand. Change the journey,
then write its spec again.

- **The check stage** reads every journey and its spec without running
  any of them. It confirms that each step is in the vocabulary, each
  header line is one it knows, each tutorial has its title card,
  keywords, and See lines, and the spec still makes the calls its
  journey translates to. It needs no app and no database: it checks the
  sample's 8 journeys in about 20 ms, and Share Meals' 124 in under a
  second, fast enough for a pre-commit hook.
- **A journey that fails makes no tutorial.** The recording is the test,
  run slowly, so a step that no longer works stops it.
- **Manual journeys,** marked `**Automated:** no`, are run by a person.
  See [Running a journey by hand](#running-a-journey-by-hand).
- **Phone journeys** (not in the template yet), marked
  `**Runs on:** phone`, run on a simulator or emulator.

### Running a journey by hand

A browser can't tell whether a screen reader spoke, or whether a text
arrived on a phone. A person can, so those journeys are manual. The
sample's
[08-hearing-the-check.md](sample-app/journeys/08-hearing-the-check.md)
asks whether VoiceOver reads a result aloud.

`npm run journeys:manual` lists them, with the ones that are due first,
then shows one step at a time:

```
Step 2 of 5
  Do    Move to the Check 5-7-5 button, press it with Control-Option-Space,
        and stay on the button.
  See   Without moving, you hear both problems: line 2 has 0 syllables, and
        line 3 has 0 syllables.

  Enter: that's what happened   p: something's wrong   b: back   q: quit
  >
```

It needs no AI. It prints plain lines rather than redrawing the screen,
so it works with a screen reader on.

**The result is a small file you commit,** one per journey, in
`journeys/manual-runs/`. It holds whether the journey passed, when, what
it was tested with, what went wrong if something did, and a fingerprint
of each file the journey covers. Quitting partway records nothing.

**The check says when a journey is due again:**

- it has never been run, or its last run found a problem
- a file on its **Covers** line has changed since it passed
- the journey itself has changed
- its last pass is more than 90 days old

Being due doesn't fail the everyday check. Before a release, add
`--release`, and it does:

```bash
npm run journeys:check -- --release
```

If you've looked at what changed and it can't matter, say why instead of
running the journey again. The reason is saved beside the pass, which
keeps its original date:

```bash
npm run journeys:manual -- 08 --not-affected "Only the footer changed"
```

## Limitations

- **A manual journey only watches the files it names.** A change
  anywhere else, or in a browser or a screen reader, doesn't make it
  due. The 90-day limit is there to catch those.

- **A passing journey doesn't prove the video is current.** The test
  checks that the steps still work, not that the screens still look the
  way the See lines say. A redesign that keeps the same test IDs still
  passes, and the old video goes on describing the old screens.
  Re-record after a visual change.
- **Your app needs test IDs.** Every element a journey touches needs a
  `data-testid`, so an app without them needs those added before its
  first journey.
- **English only, for now.** Tutorials are already filed by language and
  the voice is an adapter, so the pipeline is ready for more. What's
  missing is a place to write translated narration and a check that
  keeps it in step with the English.
- **Recording is slow.** Each step waits for its line to be spoken, and
  the app's data is reset before every journey. A recording takes at
  least as long as the finished video, so record before a release, not
  on every commit. Test mode runs at full speed. The sample's 4
  tutorials, about 4 minutes of video, take about 5 minutes to build.
- **Cypress and Chrome only, for now.** The driver and recorder are
  Cypress 16's, recording in Chrome. Other drivers are adapters still to
  be written.
- **No publisher yet.** The finished files are written to a folder, and
  getting them to your users is up to you.
- **System dialogs are out of reach.** A file picker or a system prompt
  sits outside the page, so a journey can't attach a photo.
- **You write your app's own commands.** Signing in, seeding data, and
  resetting state work differently in every app.
- **Native apps need a development-only screen** that shows the black
  leader and title card.

## Prior art

steward.md sits between two kinds of tool, each of which does half of
what it does. This survey is from December 2026.

steward.md was built on its own, inside the Share Meals app, starting in
August 2026. Several of the tools below appeared after it and arrived at
the same timing independently.

**Narrated demo videos from browser scripts.**
[Argo](https://github.com/shreyaskarnik/argo) is the most used, and a
dozen smaller tools do the same, most built on Playwright with Kokoro as
the voice. They time the video the way steward.md does: speak each line
first, then hold each step for as long as its line takes. Most keep the
demo apart from the test suite.
[playwright-recast](https://github.com/ThePatriczek/playwright-recast)
is the exception: it narrates a real Playwright test.

**Documentation that runs as tests.**
[Doc Detective](https://github.com/doc-detective/doc-detective) reads
Markdown, drives browsers and phones, and can record the run, but its
recordings have no sound. [Gauge](https://gauge.org) runs Markdown files
as acceptance tests, and [Cucumber](https://cucumber.io) runs
plain-language steps from an open-ended library. steward.md's vocabulary
is a fixed list on purpose: that's how the check stage knows which steps
change the screen and need a See line.

**Commercial walkthrough tools** such as Guidde, Clueso, and Arcade make
polished videos from a screen recording, with cloud voices. Their videos
aren't tests.

| | Runs as your e2e tests | Narrated video | Checks the narration describes each screen | Serves recordings by app version |
|---|---|---|---|---|
| Argo and similar | No | Yes | No | No |
| playwright-recast | Yes | Yes | No | No |
| Doc Detective | Yes | Silent | No | No |
| Gauge, Cucumber | Yes | No | No | No |
| steward.md | Yes | Yes | Yes | Yes |

Three things we found in no other tool, open source or commercial:

- **Narration checked as audio description.** W3C's technique G226 lets
  narration that already describes the screen stand in for a separate
  description track. steward.md enforces that by refusing any screen
  change without a See line.
- **Recordings matched to the app version** each person is running.
- **Narration split into roles,** so one file gives the instruction, the
  description, and the guide.

And none narrates Cypress runs.
[cypress-movie](https://github.com/bahmutov/cypress-movie), which added
on-screen text to Cypress videos, has had no commits since 2021.

## Status

steward.md is a template, pulled out of the Share Meals app, where the
same pipeline runs today. Nothing is released as a package.

**In this repository:**

- the template: the check, the spec writer, the Cypress steps, the
  runner for manual journeys, and the voice, record, render, and guide
  stages
- a sample app with 8 journeys: 4 tutorials, which build with one
  command, 3 tests, and 1 manual journey

**In Share Meals:**

- 124 journeys, checked on every push
- 33 of them written as tutorials
- publishing to Directus

**Not in the template yet:** publishing and app versions, audiences,
phone journeys, native apps, and adapters other than Cypress
and Kokoro.

## License

[GPL-3.0](LICENSE). Using steward.md to test your app and make its
tutorials doesn't put your app or the videos under the GPL. It applies
when you share a modified copy of steward.md, or code built on it.
