# Adapters

steward.md does the parts that are the same for every app: checking
journeys, timing the narration, rendering the video, writing the
captions, transcript, and guide, and refusing a broken video. Five
adapters do the parts that differ from app to app:

| Adapter | Does | Used in |
|---|---|---|
| Driver | Runs each step against your app | Test mode and the record stage |
| Recorder | Records the screen | The record stage |
| Voice | Speaks each line | The voice stage |
| Setup | Puts your app in the state a journey's header lines ask for | Test mode and the record stage |
| Publisher | Uploads the finished files | The publish stage |

In the template, each adapter is a set of files you can change or
replace:

| Adapter | Files |
|---|---|
| Driver | `cypress/steps.js`, the commands each step calls; `cypress/plugin.mjs`, Cypress's setup and the tasks the commands need from Node; and `translate.mjs`, which writes each journey's spec |
| Recorder | Cypress's own video, set up in `cypress/plugin.mjs` and run by `record.mjs` |
| Voice | `lib/kokoro.mjs`, used by `voice.mjs` |
| Setup | your app's own `cypress/support/app.js` |
| Publisher | none yet |

Adapters as packages, picked in the config file, are not in the
template yet. The options the built-in ones take are in
[configuration.md](configuration.md).

## The shared files

Adapters never talk to each other. Each stage reads and writes plain
files, and these three are the whole contract between them.

### narration.json

Written by the voice stage: how long each clip is, in milliseconds.

```json
{ "title": 1525, "3-do": 3900, "3-see": 4725 }
```

`title` is the title card, `3-do` is step 3's Do line, and `3-see` is
step 3's See line, with its Why line spoken in the same clip. A step
with no narration has no entry.

### timing.json

Written by the driver during a recording: when each clip started, in
milliseconds after the title card appeared.

```json
{
  "journey": "sign-in",
  "cues": [
    { "cue": "title", "ms": 0 },
    { "cue": "title-end", "ms": 2410 },
    { "cue": "3-do", "ms": 5120 },
    { "cue": "3-see", "ms": 9200 }
  ]
}
```

`title-end` marks a moment, not a clip: the first frame of the app after
the title card.

### The video

Written by the recorder. It has to open with:

1. **at least 2.5 seconds of pure black.** The render cuts everything up
   to the end of the black, so the leader costs nothing in the finished
   video. A shorter one risks the recorder never capturing it.
2. **the title card,** in one solid colour.

The end of the black is time zero. It's the moment the title card
appeared, which is also zero in `timing.json`, and it's how the render
lines up a video with timings that a different program wrote.

The render also measures when the card comes down in the video, and
compares that with `title-end`. It refuses a recording where the two
differ by more than a second, since then the video and the timings don't
belong together. It doesn't move the clips by the difference. In the
sample's recordings, the card came down 90 to 260 ms after `title-end`,
while the taps after it landed within 10 to 80 ms of their timings.
Share Meals moves every clip by the card's difference. In the template,
that put the guide's tap pictures after the tap.

## Driver

The driver runs each step against your app, in one of two modes:

- **Test mode:** each step runs as fast as the app allows. A failure
  names the step number and its sentence.
- **Record mode:** the same steps run slowly enough to narrate, and the
  driver writes `timing.json`.

### Which steps it runs

A driver says which steps from the vocabulary it supports (not in the
template yet). The check stage refuses a journey that uses a step its
driver can't run, and gives the driver's reason. Share Meals' phone
driver does this for steps a phone has no way to perform, like resetting
the browser's location permission.

The template has one driver, which runs every step except the
phone-only ones, and the check refuses those in a journey that doesn't
run on a phone. To add a phrasing, add an entry to `lib/vocabulary.mjs`
and a line to `VOCABULARY.md`, plus a Cypress command if it needs a new
one. The "someone else acts" steps in [VOCABULARY.md](../VOCABULARY.md)
are Share Meals' own.

### Record mode, in order

Before anything is drawn, your app's commands for the header lines run,
so signing in and seeding data stay off camera. Then:

1. Paint 2.5 seconds of black, then the title card. Write `title` at 0,
   and hold the card for its clip, at least 2.2 seconds.
2. Take the card down and write `title-end`: straight away if the
   journey's page is already open, or, if step 1 opens the page, once
   that page shows `app.ready`.

Then, for each step:

3. If the step has a Do line, write `3-do` and hold the screen still for
   that clip.
4. Run the action at a pace people can follow: move the cursor to the
   element, show the tap, and type one key every 80 ms.
5. When the action has finished, write `3-see` and hold for that clip.

After every clip, pause briefly before going on. The template pauses
450 ms, `recording.pauseAfterClipMs`.

### Rules learned the hard way

- **Write a See time when the action finishes, not when it starts.**
  Otherwise "the map opens" plays over a loading spinner.
- **Never play an instruction over the title card.** If step 1 is what
  lifts the card, hold its Do line until the app is showing.
- **Refuse a clip that's too long instead of cutting it short.** Holding
  for less than the clip lasts puts the voice out of step with the
  picture. Share Meals stops at 35 seconds and asks for the step to be
  split.
- **Skip anything that would show in the video and shouldn't.** That
  includes screenshots (Cypress blanks the screen while it takes one)
  and checks that resize the window.

### The shared script for browser drivers

Every browser driver injects one script that draws the black leader, the
title card, and the cursor. In the template, the leader and the card are
`lib/cover.mjs`, and the cursor is in `cypress/steps.js`. While the card
is up, the script changes its colour 10 times a second, by a step too
small to see, because some recorders save no frames while the screen is
still. The change is in hue, never in brightness, so it doesn't count as
flashing under WCAG 2.3.2.

- **Match brightness the way a video encoder measures it,** not only
  the way WCAG does. Matched only by WCAG's measure, the sample's blue
  card flickered 5 times a second in the finished video, over WCAG's
  limit of 3, and the render refused it.

A native app can't have a script injected into it; see
[Native apps](#native-apps).

### The first driver: Cypress

The template's driver is Cypress 16. `translate.mjs` writes one spec per
journey, which calls a command from `cypress/steps.js` for each step,
and the check holds each spec to its journey. `cypress/plugin.mjs` sets
Cypress up from `steward.yaml`: the address, the screen size, and where
the specs are. It also gives the commands what they need from Node:
reading the narration, writing `timing.json`, and saving accessibility
results. Record mode is on when `STEWARD_RECORD=1` is set, which
`record.mjs` does.

## Recorder

The recorder captures the screen while the driver runs a journey in
record mode. It has four duties:

1. **Start before the black leader and stop after the last clip.**
   Anything extra at either end is cut off by the render.
2. **Save one file per journey,** in any format ffmpeg can read. It can
   include more than your app, such as a test runner's window around it:
   the render finds your app by the area that went black during the
   leader, and crops to it.
3. **Capture enough detail.** The app's area has to be at least 1.8
   times its width in CSS pixels, so a 375-pixel-wide phone layout needs
   at least 675 pixels in the recording. The render refuses anything
   smaller, then scales every tutorial to 1.5 times the app's width, so
   they all match.
4. **Keep capturing when the screen is still.** A recorder can save
   frames only when something changes. That's fine for the app, but it
   must not lose the leader or the title card, so the shared script
   keeps the card changing. See
   [the shared script](#the-shared-script-for-browser-drivers).

### Rules learned the hard way

- **The browser decides the resolution.** In Share Meals, the same
  journey recorded at 1124×2438 in one browser and 750×1624 in another.
  Check the size after changing browsers. The sample's tutorials
  recorded at 750×1624 in both Chrome and Electron, with Chrome's window
  size and pixel density set to match.
- **Don't animate your app to help the recorder.** It's tempting when a
  still app drops frames, but a tutorial that slides between pages your
  real app cuts between teaches an app that doesn't exist.
- **`adb screenrecord` stops after 3 minutes by default.** A longer
  Android tutorial needs a recorder without that limit, such as scrcpy.

### The first recorder: Cypress's own video

The template uses the video Cypress records, in Chrome, at twice the
screen's pixel density. `cypress/plugin.mjs` copies it into the
journey's working folder.

## Voice

The voice adapter turns each narration line into an audio file. It's a
module that exports one function, which returns three things:

```js
export function createVoice(options, root) {
  return {
    name: 'kokoro',
    config: { voice: 'af_heart', speed: 1, dtype: 'q8' },
    async synthesize(text, outPath) {
      // write an audio file ffmpeg can read to outPath
    },
  };
}
```

- **`name` and `config`** together identify the voice. `config` holds
  every setting that changes the audio.
- **`synthesize`** writes one clip. It doesn't measure it: the voice
  stage does that and writes `narration.json`.

To use another voice, write a module like it and change the import at
the top of `voice.mjs`.

The voice stage applies `pronounce` before the text reaches the voice,
and keys each clip on what's said, so fixing a word re-speaks only its
lines.

### Why the voice has to be repeatable

A clip's length is the pipeline's clock. The driver holds each step for
it, and the render places the audio by it. The voice stage keeps every
clip and speaks a line again only when its text, `name`, or `config`
changes.

So a voice has to give the same audio for the same text and settings.
Kokoro does, with no random seed to manage. With a voice that varies,
losing the saved clips would change their lengths, and every tutorial
would have to be recorded again.

### The speech's own licence

You publish the audio, so the voice's licence has to allow that.
Kokoro's code and its voice files are both Apache-2.0. Check this for
any other voice. Some voice models have open code but voice files that
forbid commercial use, and some free online voices give you no right to
publish what they say.

### Rules learned the hard way

- **Put every setting that changes the audio in `config`.** A cache
  keyed on the text alone hands back a clip in the old voice after
  someone switches voices. Even Kokoro's precision setting changes the
  sound.
- **Use one voice per language.** Clips from two voices differ in
  length, so timings measured with one are wrong for the other.
- **Keep large model files outside `node_modules`.** Kokoro's model is
  92 MB, and a routine reinstall would delete it and download it again.
- **Listen for numbers.** Kokoro reads "5-7-5" as "five to seven to
  five". `pronounce` fixes a word in the audio without changing the
  captions.

### The first voice: Kokoro

`lib/kokoro.mjs` runs Kokoro-82M on your own machine, through kokoro-js
1.2.1, pinned exactly because a new release could change the sound. It
needs no account and no API key, and sends nothing anywhere. Its default
voice is `af_heart`, in American English. It downloads its model the
first time it runs.

## Setup

The setup adapter puts your app in the state a journey's header lines
ask for, before the title card, so none of it appears in the video.
Every app signs people in and stores data differently, so there's no
general one: you write it, implementing only the header lines your
journeys use.

In the template, setup is your app's own Cypress commands, in
`cypress/support/app.js`, and the spec calls them. The check stage
refuses a journey whose header line has no hook (not in the template
yet).

| Header line | Command | In the template | How Share Meals does it |
|---|---|---|---|
| **Starts as**, **Starts at** | `cy.startAs(email, path)` | Yes | Signs in without the form, then opens the path |
| **Needs** | `cy.needs(scenario)` | Yes: the spec calls it, and you write it | Builds the data described in a file beside the journey |
| **Fixture** | `reset(fixture)` | Not yet. Your support file calls `cy.resetData()` before every journey. | Wipes the local database and reseeds it |
| **Fresh account** | `freshAccount(email)` | Not yet | Deletes the account from the sign-in service and the database |
| **Signed up beforehand** | `signedUpBeforehand(email, name)` | Not yet | Creates the account and confirms its address |
| **Reports only** | `reportsOnly(ids)` | Not yet | Closes every other open report |
| **Owes hold**, **Owes only**, **Owes nothing** | `owesHold`, `owesOnly`, `owesNothing` | Not yet | Clears or settles the user's answers to holds |

Most apps need only a reset and `startAs`.

### Rules learned the hard way

- **Lock setup to development, twice.** These hooks delete accounts and
  rewrite data. Share Meals turns its setup routes on only when the
  server says it's running locally *and* isn't connected to the live
  sign-in service. A setting can be wrong without anyone noticing, but
  the service it's connected to can't. The sample's `/dev/` routes do
  the same: they answer only when the server is started with
  `npm run dev` *and* is listening on this machine alone.
- **Reset before every journey by default.** A journey that posts
  something leaves it behind, the next journey's narration stops
  describing what's on screen, and nothing fails. Resetting costs Share
  Meals about 4.5 seconds a journey.
- **Delete both halves of an account.** A sign-up run that stops partway
  can leave an account in the sign-in service with nothing in the
  database, so deleting only what the database knows about misses
  exactly the case that needs cleaning up.
- **Keep a journey's data beside the journey, not in the shared seed.**
  The narration describes that data ("24 servings"), so editing a shared
  seed can quietly turn a passing tutorial into a wrong one.
- **Check that setup can work before recording.** If sign-in has no
  accounts, fail in seconds, not four minutes into a recording.

## Publisher

**Not in the template yet.**

The publisher uploads a finished tutorial and the facts your app needs
to show it. Before calling it, steward.md has already refused any video
whose title card is missing or flashes, and decided which old versions
to remove.

For each tutorial it receives:

- **the files:** the video, captions, transcript, and step-by-step guide
  with its pictures
- **what it is:** slug, language, the app version it was recorded on,
  title, keywords, audience, and length

It has four duties:

1. **Add a version; never replace one.** A new app version gets new
   files beside the old ones, so people who haven't updated still see
   their own screens.
2. **Replace files in place when the same version is published again,**
   so links to them keep working.
3. **Upload each new version unpublished.** A person turns it on.
4. **Remove the versions steward.md says to,** which is all but the
   newest 3 of each tutorial.

### How your app picks a recording

For each tutorial and language, show the published recording with the
highest app version that isn't newer than the app the person is running.

### Rules learned the hard way

- **Never turn new versions on automatically.** "Make 26 tutorials
  visible" is one keystroke from "make a half-uploaded set visible", on
  a page anyone can open.
- **Check the files are really there after uploading.** Share Meals'
  server accepts a video from anyone who isn't an admin, reports
  success, and deletes it a moment later.
- **Name the destination by its ID, not its name.** A folder with the
  right name and a different ID accepts uploads happily, then refuses
  them to every viewer.

### The first publisher: a folder

`@steward-md/publisher-folder` writes each version to its own folder,
`<slug>/<app version>/<language>/`, and keeps a `manifest.json` that
lists everything published:

```json
{
  "tutorials": [
    {
      "slug": "sign-in",
      "language": "en",
      "appVersion": "2.3.0",
      "title": "Signing in",
      "keywords": ["sign in", "log in", "password"],
      "audience": "everyone",
      "published": false,
      "durationMs": 84200,
      "dir": "sign-in/2.3.0/en/"
    }
  ]
}
```

Serve the folder however you like, and have your app read the manifest.
Share Meals publishes to Directus instead, where its server applies the
picking rule above.

## Native apps

**Not in the template yet.**

A driver can't draw into a native app, so a native app needs a
development-only screen that shows the black leader and then the title
card. The driver opens it at the start of record mode, for example
through a link the app handles.

The screen follows the same rules as
[the shared script](#the-shared-script-for-browser-drivers): at least
2.5 seconds of pure black, then a card whose colour changes too little
to see, in hue and never in brightness. Build it into development builds
only, so it can never ship.

An app that runs inside a web view, like Share Meals, can keep using
test IDs, because the phone driver runs its steps inside the web view. A
fully native app finds elements by their accessibility identifiers
instead.

Share Meals runs its phone journeys as tests on an iOS simulator and an
Android emulator. It hasn't recorded a tutorial on a phone yet.

## Testing an adapter

This repository includes a small sample app and a set of journeys
written against it. An adapter is ready when it passes these checks:

- **Driver:** every sample journey passes in test mode, and fails
  against a copy of the sample app that's been broken on purpose. A test
  that can't fail proves nothing. In record mode, the timings it writes
  match the recorded video to within 200 ms.
- **Recorder:** the render finds the leader and the title card in every
  recording, and the app's area is at least 1.8 times its width. Run it
  10 times: Share Meals lost the title card in 1 recording in 5 before
  it kept the card changing.
- **Voice:** the same text and settings give a clip of the same length,
  every time. Changing a setting changes the cache key.
- **Setup:** every sample journey passes twice in a row, so nothing one
  run leaves behind breaks the next.
- **Publisher:** publishing the same version twice keeps the same links.
  Publishing a new version leaves the old one in place. New versions
  arrive unpublished, and only the newest 3 are kept.
