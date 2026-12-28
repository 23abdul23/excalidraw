# Plan: a native app with React Native

Date: 2026-12-28, second version. A plan only; the user decides. It replaces `2026-12-28-android-app-plan.md` (the site inside Chrome), which the user rejected.

**Verified** means read in the code or on the linked page, or run in a small experiment. **Inference** and **Opinion** are marked. Nothing has run on a tablet yet.

## Summary

- **Build with React Native (Expo) and draw with Skia, reusing the existing TypeScript engine.** No web page.
- **The pen itself must be native (Kotlin) from the start.** The usual React Native touch library throws away part of the pen's points; see "Why the pen is native".
- **The engine needs no changes for the first version,** and the file format code does not have to move. A few lines of setup in the app are enough.
- **The app gets its own lockfile.** Sharing the website's would change the website's own dependencies.
- **Checked against other apps** (`2026-12-28-note-app-stacks.md`): the best new Android apps, such as Notability, use Kotlin with Google's Ink. One React Native app works in production by keeping the pen native, as here.
- **Start with a pen trial only.** Its limits are below. Everything after it depends on the result.

### What changed from the first version

| First version | Now | Why |
|---|---|---|
| Pen in JavaScript, native as a fallback | Native pen first | The touch library drops batched points |
| "One-line fix" for `Scene.ts` | No fix needed | React Native defines `window`; my first test ran in Node, which does not |
| Move file and merge code out of `packages/excalidraw/data` | Use it where it is | It pulls in only 3 files of that package |
| App in the shared pnpm workspace | Separate lockfile | Dry run: the shared one changed 4 website and tooling entries |

### Decisions, with the assumption used here

| # | Question | Assumed | If the answer differs |
|---|---|---|---|
| 1 | Fewer features at first? | Yes: handwriting and notes first | System Design first: swap steps 3 and 4. The pen trial stays first |
| 2 | Only the pen trial for now? | Yes | Building everything at once risks the interface work if the pen fails |
| 3 | Stop new website features after the current work? | Yes | Each new one must be planned twice |
| 4 | New `mobile` teammate for `apps/mobile/`? | Yes | `frontend` takes these tasks and pauses website work |
| 5 | Which tablet and Android version? | 64-bit, shipped with Android 10 or later | Older: use Skia 2.15.7, which draws without Vulkan |
| 6 | **New:** may we push a `mobile-trial` branch? | Yes | Without it, the Android tools must be installed on this computer |
| 7 | **New:** does reusing the Excalidraw engine, and iOS later, matter more than the most proven Android route? | Yes: React Native | No: build in Kotlin with Compose and Ink. The trial's pen view is kept; the engine must be rewritten |

Decision 6 does not publish the website: `master.yml` runs only for `master` and pull requests. The branch starts from `origin/master`, so Phase A stays unpushed. The repo is public, so the trial code will be too.

---

## 1. Pen trial

### Why the pen is native

A pen reports more often than the screen refreshes. Android puts the extra points in each event's [history](https://developer.android.com/develop/ui/views/touch-and-input/gestures/movement), which an app must read itself.

- **Verified:** in Gesture Handler 3.3.0, none of the 57 Android source files reads that history. React Native's own touch code does not either; a comment there says it is "left as an exercise for the reader". Neither reads iOS's equivalent.
- The website has a similar gap: it does not use `getCoalescedEvents`. So a native pen could be **better** than the website.
- Google's [Ink library](https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/ink-api-draw-stroke) handles this case: it draws the live stroke with low delay, accepts predicted points and asks for unbuffered input.

### How a stroke travels

```
pen -> PenView (Kotlin, Android's main thread)
         reads every point, draws the live stroke with Ink + prediction
       pen lifts
         -> all points go to JavaScript once
            -> engine creates the element -> SQLite -> Skia draws it
            -> PenView removes its own copy
```

**JavaScript does nothing while the pen moves,** so slow JavaScript cannot delay the ink. Predicted points are only drawn, never saved. Ink [keeps a finished stroke visible until told to remove it](https://developer.android.com/reference/kotlin/androidx/ink/authoring/InProgressStrokesView), which avoids a blink.

**Weak point:** Ink's pen shape differs from ours, so a stroke may change slightly when the pen lifts. If that is disturbing, trial **variant B**: Skia draws our own outline live, from the same native points. It looks exact but depends on JavaScript speed. On this computer an outline took 0.4 ms for 240 points and 1.4 ms for 1,000, in Node. The tablet will be slower; not measured.

### Palm rejection

| Input | Result |
|---|---|
| Pen | Draws. The pen's eraser end erases |
| Finger, no pen down | Scrolls and zooms, never draws |
| Any touch while the pen is down | Ignored until it lifts, even if the pen lifts first |
| Touch already down when the pen lands | Its scroll stops |
| Android marks a touch as cancelled ([Android 13+](https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/advanced-stylus-features)) | Undone |

These follow `packages/excalidraw/components/App.palmRejection.ts`.

### Setup

Exact versions, all older than the repo's 7-day rule (`minimumReleaseAge`):

| Package | Version | Note |
|---|---|---|
| expo | 58.1.4 | 58.1.5 is 6 days old |
| react-native / react | 0.88.2 / 19.3.0 | What Expo 58 uses |
| react-native-skia | 3.14.0 | Expo still lists the old name, `@shopify/react-native-skia`. Version 3 [draws with Vulkan](https://wcandillon.github.io/react-native-skia/docs/getting-started/installation/) |
| react-native-reanimated / worklets | 4.7.1 / 0.13.3 | Needed by Skia |
| react-native-gesture-handler | 3.3.0 | Fingers only |
| androidx.ink / input-motionprediction | [1.0.0](https://developer.android.com/jetpack/androidx/releases/ink) / [1.0.1](https://developer.android.com/jetpack/androidx/releases/input) | In the Kotlin module |

```
apps/mobile/
  package.json          engine as link:../../packages/{common,element,math,history}
  pnpm-workspace.yaml   makes this its own root, with its own lockfile
  app.json              Android id, 64-bit only, minimum Android 8 (API 26)
  metro.config.js  babel.config.js
  src/setup.ts          imported before the engine
  modules/pen/          the Kotlin view, a local Expo module
```

The `android/` folder is [generated at build time](https://docs.expo.dev/workflow/continuous-native-generation/) and not committed.

**Tested in scratch:** with this setup, React Native's bundler accepted the engine and Skia, and produced Hermes bytecode (1,328 modules, 4 MB). It needed four pieces, and will need the fifth to run:

| Problem | Fix, in `apps/mobile` only |
|---|---|
| Metro must use the sources | Add `excalidraw-source` to `resolver.unstable_conditionNames`; add `packages/` and the root `node_modules/.pnpm` to `watchFolders` |
| Imports such as `@excalidraw/math/ellipse` fail, because `exports` maps them to `.js` names while the files are `.ts` | A `resolveRequest` rule mapping them to `packages/<name>/src/<path>.ts` |
| `nanoid` resolves to its Node version | Use its `browser` version, and provide `crypto.getRandomValues` from `expo-crypto` |
| `import.meta` is not valid in Hermes | `unstable_transformImportMeta: true` in `babel-preset-expo` |
| `import.meta.env` is empty, so creating any element fails | `setup.ts` sets `MODE` and `PROD` before the engine loads |

**Two React versions are safe here:** the engine packages do not import React, and the app has its own `node_modules`.

### The 2,000-stroke background

Generated strokes of 120 points each, from the real engine. They are recorded into Skia pictures, one per screen-high band of the page, and a new stroke redraws only its own band. Creating 2,000 outlines took 0.5 s in Node on this computer, so load the visible band first. Scrolling and zooming run off the JavaScript thread, and cached images have a fixed memory limit.

### Measuring: pass or fail

Same tablet, pen, brush width and page, against the live website in Chrome. Film at 240 frames a second (most phones' slow motion), 10 straight strokes each, along a ruler. **Delay** is the number of frames between the pen tip passing a printed mark and ink reaching it. The limits are my proposal.

| Check | Pass |
|---|---|
| Delay, middle value | Not above Chrome's, within 1 camera frame (4 ms) |
| Delay, worst of 10 | At most 2 camera frames above Chrome's worst |
| JavaScript blocked for 500 ms while writing | Live ink does not pause |
| Points | At least 90% of what the pen sends, by comparing the saved points with a counter in the Kotlin view |
| Lost strokes | 0 of 200 quick short strokes |
| Palm | 0 marks and 0 scroll jumps in 5 minutes of normal writing |
| Pen lift | No blink. Any change of shape is acceptable to the user |
| Scrolling and zooming with 2,000 strokes | Smooth: 95% of frames on time, also while JavaScript is blocked |
| Memory at full zoom | Stays under a fixed cache limit and does not grow while writing for 10 minutes |
| **The user's own judgement** | Writes a page in both and does not prefer Chrome |

**Fail:** any of delay, lost strokes, palm or the user's judgement still fails after two rounds of fixes. Then see "What would make us stop".

## 2. Getting it onto the tablet

**The build:** `.github/workflows/mobile-trial.yml`, on GitHub's machines.
1. It starts on a push to the `mobile-trial` branch. A "Run workflow" button [works only once the file is on the default branch](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), so that comes later.
2. Install the root packages, then `apps/mobile`, both with frozen lockfiles.
3. `expo prebuild`, then Gradle `assembleRelease` for `arm64-v8a`. A release build matters: debug builds are slower and would spoil the measurement.
4. Upload the APK as a build artifact, kept for a few days. Read-only permissions, no secrets.

**Keys**

| | Trial | Real app |
|---|---|---|
| App id | `app.aegisid.excalli.trial` | `app.aegisid.excalli` (still to be confirmed) |
| Key | The template's `debug.keystore`. Its password is public, so **anyone could sign an "update"** | Its own key, created by the user, two copies, plus a GitHub secret |
| Notes | None kept | Yes |

Different ids mean both can be installed, and the trial can simply be deleted.

**Your steps**
1. On the tablet, sign in to GitHub in Chrome and open the build we link to.
2. Download the artifact (a zip), open it in the Files app and extract it.
3. Tap the APK, allow installs from this source when asked, and install.
4. Write, film, and tell us the results.

### Protecting the website

I dry-ran both setups in a scratch copy of the lockfile:

| | Result |
|---|---|
| Shared workspace | 350 more packages; **entries of the root, `excalidraw-app`, `packages/excalidraw` and one example changed** (for example `vite` gained `lightningcss`, `autoprefixer` moved to another `postcss`) |
| **Own lockfile (chosen)** | The website's lockfile is untouched |
| Docker image | Not affected: `.dockerignore` lets in only listed folders, and `apps/` is not listed |

Before anything is merged to `master`, three small changes, because root checks scan the whole repo:
- `.eslintignore` (used by both ESLint and Prettier) and the `exclude` list in `vitest.config.mts`: add `apps/mobile`.
- A separate check for the app: its types, its tests, and a bundle build.
- `paths-ignore: apps/mobile/**` for pushes in `master.yml`, so an app change does not republish the website.

The first two are root config, which **nobody owns; the user must allow `backend` to edit them.** TypeScript needs no change: `tsconfig.json` includes only `packages` and `excalidraw-app`.

## 3. Engine work

**Tested** with the globals React Native provides (`window`, `navigator`, no `document`): creating elements, outlines, `Scene`, undo history, `restoreElements` and `reconcileElements` all work once `import.meta.env` exists.

| Browser assumption | Where | Matters in the app? |
|---|---|---|
| `import.meta.env` | `common/src/utils.ts:637-641`, `element/src/elbowArrow.ts:910`, `duplicate.ts:662`, `renderElement.ts:982` | **Yes, at once.** Set in `setup.ts` |
| `window.location.origin` | `common/src/constants.ts:503` | **Yes, when saving files.** Set the existing `window.EXCALIDRAW_EXPORT_SOURCE` |
| Canvas, `Image`, `Path2D` | `element/src/renderEnvironment.ts:59-89` | Yes, if `renderElement` is used. The app draws outlines with Skia instead |
| Measuring text on a canvas | `element/src/textMeasurements.ts` | **Yes, for text.** Use the existing `setCustomTextMetricsProvider`, with Skia |
| `window.location` | `element/src/elementLink.ts:16,86` | Only for element links; not planned |
| `DOMParser` | `element/src/image.ts:112` | Only for adding SVG images; later |
| `document`, `getSelection`, `getComputedStyle`, full screen | `common/src/utils.ts:280-304, 350, 478, 485, 510` | No, do not call them |
| `localStorage` | `common/src/utils.ts:1316-1336`, `editorInterface.ts:200,216` | No; reading was harmless in the test |
| Device detection | `common/src/editorInterface.ts:41-130` | No; the app knows its device |
| `window` checks and debug helpers | `element/src/Scene.ts:73`, `convertToShape.ts:503`, `visualdebug.ts:241-255`, `common/src/colors.ts:14`, `constants.ts:15` | No |
| `requestAnimationFrame`, `setTimeout`, `URL`, `WeakRef` | `common/src/utils.ts:170-245`, `url.ts:30`, `element/src/collision.ts:224` | Exist in React Native (inference for `WeakRef`) |
| None found | `math`, `history` | - |

The special text-wrapping patterns (`element/src/textWrapping.ts`) compiled with React Native 0.88's Hermes and gave correct results in an older Hermes.

**What to move out of `packages/excalidraw/data`: nothing now.** The app imports `restore.ts` and `reconcile.ts` directly. Together they pull in only `appState.ts` from that package. `json.ts` and `blob.ts` need browser file dialogs, so the app writes its own small file reader and writer in the same format.

**Keeping the website safe:** no engine edits are planned. If one becomes necessary, it goes through the website's normal checks. In return, the app's check bundles the engine and runs one create, save and load test **without `document`**, so a website change that breaks the app is noticed.

## 4. First usable version

### Screens

**Notes list:** notes by last change, new note, rename, bin with a 30-day restore, open a file, back up, restore. Portrait and landscape.

**Editor**
- One page that grows downwards, with the rules of `packages/excalidraw/page.ts`. The Back button returns to the list.
- One tool bar: pen (colour, 3 widths), eraser, lasso, undo, redo. Large targets of at least 48 dp, with labels for screen readers.
- Lasso: circle strokes, then move, delete, duplicate or recolour.
- Title and a "Saved" sign. If saving fails, a warning that stays visible.

### Features

| First version | Later | Not planned |
|---|---|---|
| Pen, eraser, lasso, undo and redo | Shapes, arrows that stay attached, typing text | Live rooms |
| Notes list, rename, bin | System Design mode | AI, Mermaid |
| Open and save `.excalidraw` | Sync, image import, PDF and PNG export | Web embeds |
| Backup and restore | Highlighter, templates, note search | Public library |
| **Shows** shapes, text and images from files | iOS | Everything the website can do |
| Dark theme | | |

**Fonts:** the repo has them as split WOFF2 files, while Skia's examples load TTF. Convert them once at build time; `wawoff2` is already a dependency.

### Storage

SQLite, through `expo-sqlite`. The design is Phase B's, in tables:

```sql
PRAGMA journal_mode = WAL;  PRAGMA synchronous = FULL;  PRAGMA foreign_keys = ON;

CREATE TABLE notes (
  id TEXT PRIMARY KEY, title TEXT NOT NULL,
  createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
  deletedAt INTEGER,               -- in the bin since; the row is never removed
  page TEXT NOT NULL, view TEXT, appState TEXT
) STRICT;

CREATE TABLE elements (
  noteId TEXT NOT NULL REFERENCES notes(id), id TEXT NOT NULL,
  version INTEGER NOT NULL, versionNonce INTEGER NOT NULL,
  isDeleted INTEGER NOT NULL,      -- deletion markers stay for good
  data TEXT NOT NULL,              -- the element as JSON
  PRIMARY KEY (noteId, id)
) STRICT, WITHOUT ROWID;

CREATE TABLE files (
  id TEXT PRIMARY KEY, mimeType TEXT NOT NULL,
  createdAt INTEGER NOT NULL, bytes BLOB NOT NULL
) STRICT;
```

Every element write is an insert that replaces an existing row only if the new one wins by the merge rule in `reconcile.ts`: higher `version`, or the same version and a lower `versionNonce`. **Tested** in SQLite 3.46.1: older and late saves are ignored, deletions win when newer, and a save to an unknown note is refused. Sync fields can be added later without converting anything.

**Phase B rules kept:** a missing element is never treated as deleted; opening a file always creates a new note; each save belongs to one note session; opening a note clears undo.

**Saving and crashes**
- When the pen lifts, the element is written at once, in one transaction, before PenView drops its copy. A crash loses at most the stroke being drawn.
- `synchronous = FULL` also keeps finished saves [through a power cut](https://www.sqlite.org/pragma.html#pragma_synchronous).
- A move of many strokes is one transaction: all or nothing.
- If a write fails, the stroke stays on screen, the app retries and the warning shows.

**Backup:** `VACUUM INTO` makes one clean copy of the whole database, images and deletion markers included, and the user picks where it goes. Restoring merges it with the same rule, so it never overwrites newer strokes. Uninstalling deletes all notes, so the notes list shows the date of the last backup.

**Stroke size:** a fast pen makes bigger strokes. In my generated data a stroke was 7.5 KB at 120 points and 29 KB at 480 (about 2 seconds at 240 points a second), against the 2.8 KB assumed in the sync plan. **Before saving, round to 0.01 and drop points that do not visibly change the line.** Then recheck the sync plan's sizes with real strokes.

### Elements the app does not know

**Verified:** `restoreElements` silently drops unknown element types. It keeps unknown properties of known types. So:
- The database always keeps the original JSON. The repaired version is only for display.
- An element is written again only if the user changed it.
- Unknown types stay in the note, are named in a small notice ("1 item cannot be shown here"), and are included when saving a file.

## 5. System Design mode (after the first version)

| From the website | In the app |
|---|---|
| `excalidraw-app/data/systemDesign/components.ts`: 15 components and `createComponentElements` | **Shared.** At run time it uses only engine packages; the website's own packages are imported for types only |
| `logos.ts` (PNG data) | Shared |
| Names in `locales/en.json` | Shared, read as a file |
| `insertComponent.ts`, toolbars | Written again for the app |

Move the first two to a shared package only when the app needs them, with `backend`. The app's bundle has not been tested with these files.

**Your requests, as design rules**
- **Tools stay active** after use. Exceptions: tools that open a dialog, such as image. The handwriting mode does the same.
- **Bars move and turn.** Each bar has a Move handle and a horizontal/vertical switch. A tablet has no hover, so both are always faintly visible. A bar snaps to the nearest edge, stays inside the safe area, and never covers the other.
- **Start positions:** components at the top, horizontal; tools at the right, vertical. Stored per device, with "Reset bars" in the menu.
- Bars ignore touches while the pen is down, so a palm cannot press them.

Two finished website requests depend on `frontend`, which is paused. The app does not wait for them.

## 6. Tasks

Owners assume decision 4. "User" means only the user can do it.

| # | Task | Owner | Needs | Size | Done when |
|---|---|---|---|---|---|
| 0 | Answer decisions 1 to 7; add the `mobile` role file | User, orchestrator | - | S | Recorded in `DECISION.md` |
| 1 | Project setup in `apps/mobile`, on a branch from `origin/master` in the WSL disk, not the Windows drive | `mobile` | 0 | S | The bundle builds with frozen lockfiles; the website's lockfile is unchanged |
| 2 | Trial build workflow | `backend` | 1 | S | A push gives an APK that starts on an emulator or the tablet |
| 3 | PenView: all points, live ink, palm rules | `mobile` | 1 | M | A 500 ms JavaScript block does not stop the ink; the point counter matches |
| 4 | Finished strokes from the engine in Skia, 2,000-stroke page, finger scrolling and zoom | `mobile` | 1 | M | Strokes look like the website's, checked with screenshots of the same file |
| 5 | On-screen test panel: point counts, frame times, "block JavaScript" button | `mobile` | 3, 4 | S | The measuring table can be filled in |
| 6 | **Try it on the tablet and film it** | **User** | 2 to 5 | S | Results for every row |
| - | **Go or no-go** | **User** | 6 | - | Recorded |
| 7 | Root ignores, app check, `paths-ignore`; merge to `master` | `backend` | Go | S | Website checks pass; an app-only push does not publish the site |
| 8 | Real app id and signing key, with two copies | User, `backend` | Go | S | A second build installs over the first and keeps its data |
| 9 | Storage module with the rules above | `backend` | Go | M | Tests: random merges, late saves, unknown elements, a killed write |
| 10 | Notes list and bin | `mobile` | 9 | M | Works after a forced close |
| 11 | Editor: page, tools, eraser, lasso, undo | `mobile` | 4, 9 | L | A 30-minute session without a lost stroke |
| 12 | Open and save files | `backend` format, `mobile` pickers | 9 | M | Website file to app and back: same elements, also with an unknown type |
| 13 | Show shapes, text and images; fonts; dark theme | `mobile` | 4 | M | Screenshots of a test file match the website closely |
| 14 | Backup and restore | `backend`, `mobile` | 9 | S | Uninstall, reinstall, restore: same notes |
| 15 | **Use it for a full day of notes** | **User** | 10 to 14 | - | The user would keep using it |

`testing` checks 9 to 14 from builds and test files. Agents cannot hold a pen, so tasks 6 and 15 are always the user's. Tasks 3 and 4 can run at the same time.

**Ready to start after decision 6: tasks 1 and 2.** Shapes, System Design mode, sync and iOS get their own task lists after task 15.

## 7. Self-critique

### What would make us stop

| Weakest assumption | If wrong | Fallback |
|---|---|---|
| **Ink works inside a React Native view, above Skia.** I found no example inside React Native, though Kotlin apps such as openink do the same hand-over. Both draw on special Android surfaces, whose stacking can go wrong | The live ink is hidden, flickers or lands in the wrong place | Skia in its slower layer mode; then variant B |
| **The live and the finished stroke look alike enough** | Every stroke visibly jumps | Variant B, or save Ink's look as a new brush. The second would change how the website must draw it, so avoid it |
| **Native ink is at least as fast as Chrome.** Not documented anywhere I found | The main reason for a native app falls away | Two rounds of fixes, then ask the user: keep the native app for its other benefits, or stop |
| **The engine is fast enough in Hermes** | Opening long notes is slow | Load by band; store finished outlines; later, move outlines to native code |
| **React Native saves work compared with Kotlin**, which Notability chose | If most of the app becomes Kotlin, React Native only adds weight | Ask at the go or no-go point, and again after task 11. More than the pen and one drawing layer in Kotlin means reconsidering |
| **The user wants a smaller app** | They miss website features at once | The website stays available and files move both ways |

### Other risks

| Severity | Risk | Answer |
|---|---|---|
| Major | Two interfaces to maintain | Decision 3 |
| Major | Notes exist only on the tablet until sync | Task 14 before task 15 |
| Major | The real signing key is lost: a reinstall is needed, which deletes local notes | Two copies; backup |
| Minor | iOS needs its own PenView in Swift | About S to M; the Ink library lists iOS, with drawing still experimental |
| Minor | `unstable_` settings in Metro and Expo change | Exact versions; the app check fails early |
| Minor | Google's rules for apps outside the store, worldwide in 2027 | See the earlier Android note |

### The case against this plan

The rejected route was size S and would run today; this one is L before it replaces the website for daily notes. If the reason for "a real app" is mainly the icon and feel, that is a high price. If it is the pen, offline notes and iOS later, it is the right one. The pen trial costs little and answers the biggest part of that.

## Not verified

- Anything on a tablet, and anything running inside React Native. The bundle was built, not started.
- Ink inside React Native, and fingers passing through PenView to the scroll gestures.
- Engine speed in Hermes.
- The GitHub build itself, including its duration.
- Fonts in Skia, and connecting the tablet to a development server in WSL.
- Whether Cloudflare's Managed OAuth allows a month-long session (needed for sync only).
