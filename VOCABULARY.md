# Vocabulary

Every numbered step in a journey is one sentence from this file. A step
that doesn't match one is an error, not a guess: the check stage refuses
it.

Values in backticks are what the step acts on. A bare name like
`sign-in` is a test ID (`data-testid`). Text to type, a path, and an
email address go in backticks too.

Labels must be bold, exactly as written here: `- **Title card:** Signing
in` and `> **See:** …`. The check stage flags a label written without
its bold, so a missing pair of asterisks can't quietly turn a tutorial
into a plain test or silence a step.

This is the vocabulary steward.md starts from: everything the journeys
in the Share Meals app use, where it was first built.

## Header lines

A bulleted list under the journey's title.

### About the journey

| Line | Example | What it does |
|---|---|---|
| **Persona** | `` `jo@example.com` (member) `` | Who the journey is about. In a tutorial, the role in brackets sets who the tutorial is for. |
| **Proves** | one sentence | What a passing run demonstrates. |
| **Preconditions** | prose | What must be true before the run. |
| **Renders as tutorial** | `yes` | Makes the journey a tutorial, and turns on the narration rules below. Without it, the journey is only a test and needs no narration. |
| **Title card** | `Signing in` | The title on the opening card, also spoken as the first line. Required in a tutorial. |
| **Keywords** | `sign in, log in, password` | Words people would type to find the tutorial: comma-separated, lower case, no repeats. Required in a tutorial. |
| **Automated** | `no` | A person runs this journey by hand. See [Manual journeys](#manual-journeys). |
| **Covers** | `` `src/check.js`, `src/voice/` `` | The files and folders a manual journey tests, from the project's root. When one changes, the journey is due to be run again. Required in a manual journey, and only allowed there. |
| **Runs on** | `phone` | Runs on a simulator or emulator instead of in a browser. Needed for the phone-only steps. |

### Where it starts

| Line | Example | What it does |
|---|---|---|
| **Starts as** | `` `jo@example.com` `` | Opens already signed in as this user. It happens before the title card, so it costs nothing in the video. |
| **Starts at** | `` `/dashboard` `` | Where that session opens. Defaults to `/`, and needs **Starts as**. |
| **Starts unverified** | `yes` | Opens with the user's email address not yet confirmed. |
| **Fresh account** | `` `new@example.com` `` | Deletes this account before the run, so a sign-up journey can run more than once. |
| **Signed up beforehand** | `Ada Lovelace` | Makes the **Fresh account** off camera, under this name, so the journey can open inside it. |
| **Fixture** | `reports-pending` | Which seed data the run needs. |

### What it needs

A *hold* is something the app makes a user answer before going on, like
a welcome tour or new terms of service.

| Line | Example | What it does |
|---|---|---|
| **Needs** | `` `08-read-a-post` `` | Builds the data the journey depends on, from a file beside it, before the app opens. |
| **Owes hold** | `` `welcome-tour` `` | Clears the persona's answer to this hold, so it appears again. |
| **Owes only** | `` `welcome-tour` `` | The same, and answers every other hold, so this is the only one that appears. |
| **Owes nothing** | `yes` | Answers every hold the persona owes, so none appears over the screen. |
| **Reports only** | `` `post-17` `` | Closes every open report except these, so the moderation queue shows the one the journey is about. |
| **Why it declares the hold** | prose | Says why the journey needs its **Owes hold** or **Owes only** line. |
| **Why it declares a scenario** | prose | Says why the journey needs its **Needs** line. |

## Steps

In a tutorial, every step that changes the screen needs a **See:**
line. The last column says which steps do.

### Signing in and moving around

| Step | What it does | Changes the screen |
|---|---|---|
| Sign in as `{email}`. | Signs in through the real form, on camera. | Yes |
| Sign out. | | Yes |
| Go to `{path}`. | | Yes |

### Tapping and typing

| Step | What it does | Changes the screen |
|---|---|---|
| Tap `{testid}`. | | Yes |
| Tap the first `{prefix}` row. | Taps the first element whose test ID starts with `{prefix}`. | Yes |
| Type `{text}` into `{testid}`. | Adds to what's already there. | Yes |
| Clear `{testid}`. | Empties a field. | Yes |
| Choose `{option}` in `{testid}`. | Picks an option from a choice box. | Yes |
| Turn on `{testid}`. | Sets a switch on, if it isn't already. | Yes |
| Turn off `{testid}`. | Sets a switch off, if it isn't already. | Yes |

### Waiting and scrolling

| Step | What it does | Changes the screen |
|---|---|---|
| Wait for `{testid}`. | Waits until it appears. | Yes |
| Wait up to `{n}` seconds for `{testid}`. | The same, for something slow by design. | Yes |
| Scroll to `{testid}`. | Scrolls until it's in view. | Yes |
| Scroll to the first `{prefix}` row. | | Yes |
| Scroll to the `{prefix}` row this run created. | Finds the row whose ID the server made during this run. | Yes |
| Scroll to the end of `{testid}`. | Scrolls a scrolling area to its bottom. | Yes |

### Checks

| Step | What it does | Changes the screen |
|---|---|---|
| `{testid}` shows `{text}`. | Its text contains `{text}`. | No |
| `{testid}` is set to `{option}`. | A choice box has this option chosen. | No |
| `{testid}` is visible. | | No |
| `{testid}` does not exist. | | No |
| `{testid}` is disabled. | | No |
| `{testid}` is enabled. | | No |
| `{testid}` holds `{n}` characters. | A field holds exactly this many characters. | No |
| The URL includes `{fragment}`. | | No |
| Check accessibility as `{label}`. | Runs an accessibility check on the page and saves the result under `{label}`. | No |

### Accounts and email

| Step | What it does | Changes the screen |
|---|---|---|
| Confirm the email for `{email}`. | Confirms the address the way the emailed link would, with no inbox needed. | No |
| Nothing is left of `{email}`. | The account is gone from every system that held it. | No |
| `{email}` has agreed to `{slug}`. | The server recorded this user agreeing to this document. | No |
| `{email}` has not agreed to `{slug}`. | | No |

### Someone else acts

These run on the server as another user. The journey's own screen
changes afterwards, and the step after this one is where that's
described. They are Share Meals' own steps, and an example of the steps
an app adds for itself.

| Step | Changes the screen |
|---|---|
| `{email}` closes the swipe share `{id}`. | No |
| `{email}` closes the post `{id}`. | No |
| `{email}` reports the post `{id}`. | No |
| `{email}` posts `{id}` in `{community}`. | No |
| `{email}` limits posting in `{community}` to its admins. | No |

### Push notifications

During a run, pushes are written to a file instead of being sent, and
these steps read that file.

| Step | What it does | Changes the screen |
|---|---|---|
| Pushes are recorded from here. | Starts counting from this point. | No |
| One push says `{text}`. | | No |
| `{n}` pushes say `{text}`. | | No |
| One push sets the badge to `{n}`. | A push with no words, only a badge number. | No |
| No push is sent. | | No |

### Network and server

| Step | What it does | Changes the screen |
|---|---|---|
| `{route}` stops answering. | That request fails, for example `` `POST /items/posts` ``, until it answers again. | No |
| `{route}` answers again. | | No |
| The server stops. | The whole server goes away. | Yes |
| The server starts again. | | Yes |

### Browser permissions

| Step | What it does | Changes the screen |
|---|---|---|
| Location has not been asked for yet. | Puts the browser back to never having asked for the user's location. | No |
| When the browser asks, allow location at `{lat}, {lng}`. | Allows it, at that position. | No |

### Phone only

Allowed only in a journey with `**Runs on:** phone`.

| Step | What it does |
|---|---|
| The app is closed. | Quits the app. |
| Notifications are turned on. | Allows the app to show notifications. |
| The app goes to the background. | Presses Home. |
| The phone opens the link `{path}`. | Opens a link the way the phone would, with the app as its target. |
| A new-post notification for `{id}` is tapped. | Sends a notification and taps it. |
| `{testid}` clears the system bars. | It sits clear of the status bar and the home indicator. |

## Markers

Added at the end of a step, in backticks:

| Marker | What it does |
|---|---|
| `[shot]` | Takes a screenshot named for the step number. In a tutorial, the step needs a **See:** line. |
| `[blackout: a, b]` | Hides those test IDs before the screenshot, for things that change every run, like timestamps. |

## Narration

Narration lines sit under a step, indented and starting with `>`.

```markdown
4. Tap `sign-in`. `[shot]`
   > **Do:** Tap Sign In, under the password box.
   > **See:** Your dashboard opens, with today's tasks in a list and an Add button at the bottom.
   > **Why:** This is where you'll land every time you sign in.
```

- **Do:** what to do. Optional. It's spoken *before* the step runs, so
  it's an instruction rather than a commentary. It's only allowed on a
  step that does something, not on a check.
- **See:** what's on screen once the step has happened, described for
  someone who can't see it. Required in a tutorial on every step that
  changes the screen, and on every `[shot]` step. Checks don't need one.
- **Why:** optional commentary. It's only allowed after a **See:**, so
  the listener hears what something is before why it matters.

Each step speaks up to twice, on either side of its action:

```
previous step's See:  →  this step's Do:  →  the action  →  this step's See:  →  Why:
```

The title card is spoken too, as the first line of every tutorial.

### Writing a See: line

Describe the screen; don't point at it.

- ✅ Your dashboard opens, with today's tasks in a list and an Add button at the bottom.
- ❌ And you're all set!

The check stage fails a step that changes the screen and has no
**See:**, fails a **Why:** with no **See:** before it, and warns about
a **See:** that's very short or only points ("tap here", "now this
one").

**See:** is required because it's the tutorial's audio description.
Captions turn the audio into text for people who can't hear it. The
**See:** lines turn the screen into audio for people who can't see it.
When every change on screen is described, the video needs no separate
description track (WCAG 1.2.3 and 1.2.5).

## Manual journeys

Some things only a person can judge: whether a screen reader spoke a
message, or whether a text arrived on a phone. Mark that journey
`**Automated:** no`. It uses the same steps and the same narration, and
a person runs it with `manual.mjs`.

```markdown
- **Automated:** no
- **Covers:** `public/app.js`, `public/syllables.js`

## Steps

1. Tap `check-haiku`.
   > **Do:** Press Check 5-7-5, and stay on the button.
   > **See:** Without moving, you hear "This follows 5-7-5."
```

- **Every step that changes the screen needs a See: line.** It's the
  test: the person compares it with what happened.
- **It needs a Covers: line,** naming files that exist. Nothing can work
  out which files matter, so whoever writes the journey says.
- **It can't be a tutorial or take a `[shot]`,** because both come from
  the automated run.
- **Anything outside the app goes in the Do: line,** such as turning on
  a screen reader or picking up a phone. The step itself stays one from
  the tables above.
- **Header lines that set up data do nothing here.** `manual.mjs` shows
  them to the person, who sets it up before starting.
