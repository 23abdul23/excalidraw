# Plan: turn the project into an Android app

Date: 2026-12-28. A plan only; the user decides. It builds on `2026-12-27-notes-app-plan.md` (Phases A and B) and `2026-12-28-notes-storage-architecture.md` (sync).

**Verified** means read in the code, on the linked official page, or fetched from the live site. **Inference** and **Opinion** are marked. Nothing was built, installed or tried on a tablet.

## Recommendation

**Build a small Android app around the existing site: a Trusted Web Activity (TWA).** It is a real installable APK with its own icon and no browser bar, and Chrome runs the app inside it.

Why this route:
- **Least change to how the pen behaves.** The app runs in [the user's browser, the same way as today](https://developer.chrome.com/docs/android/trusted-web-activity), so the tablet testing done so far still counts.
- **The current drawing should appear by itself.** The app [shares storage and sign-ins with the browser](https://web.dev/articles/using-a-pwa-in-your-android-app).
- **Updates stay automatic.** A push to `master` reaches the app as it reaches the site now. A new APK is needed only when the name, icon or Android settings change.
- **Phase B and sync stay as designed.** Cloudflare sign-in happens in Chrome, on the same address.
- **It can be replaced later.** An app with the same package name and signing key installs over it, so moving to Capacitor or native code stays possible.

**Be clear about what it is:** the website, packaged as an app. It is not a rewrite, and it adds little that Chrome's "Install app" does not already give. The gains are your own name and APK to share, and a place to add Android code later.

**The main weakness:** notes live in Chrome's storage. Clearing Chrome's site data deletes them, and until sync exists there is no other copy. So Phase B needs a backup button; see "Storage".

### The case against it

- **"I asked for a real app, not a wrapper."** If the app must contain all its code, or needs Android-only features soon (Google's low-latency ink, handwriting recognition, home-screen widgets), choose **Capacitor** now. It costs more: see the comparison.
- **Private storage.** Capacitor keeps notes in the app's own storage, out of reach of Chrome's "clear data". This is its best argument. Sync removes most of the difference.
- **It depends on Chrome and on the site** for the first start and for updates. After that it works offline.

I still prefer the TWA, because everything planned next (notes page, sync) is web code that works the same in either.

## Routes compared

| | Installed web app | **TWA** | Capacitor | Native Kotlin |
|---|---|---|---|---|
| What it is | Chrome's "Install app" | An APK that opens the site in Chrome | An APK with the web code inside, in a WebView | A new app |
| Pen delay and palm rejection | As today | As today (documented: same browser) | Same engine; **delay unknown, needs a trial** | Best possible: [Ink API](https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/about-ink-api) |
| Offline | Yes, after the first start | Yes, after the first start | Yes, from the start | Yes |
| Existing code reused | All | All | Nearly all; files, sharing, links and sign-in need work | Almost none |
| Effort | None | **S** | L | XL |
| Updates | Automatic | Automatic | A new APK for each change | A new APK for each change |
| Storage | Chrome's | Chrome's | The app's own | The app's own |
| Android-only features | No | Few | Yes, through plugins | All |
| Verdict | Use it for the trial | **Recommended** | Second choice | No |

**Not a rewrite:** the editor is the product. Rebuilding shapes, arrows, text, export and old-file support in Kotlin would take far longer than everything planned so far (opinion).

**About pen delay**
- **Documented:** a web canvas is slower than native ink because it must [stay in step with the page](https://developer.chrome.com/blog/desynchronized). Android's [low-latency drawing](https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/advanced-stylus-features) is for native apps.
- **Verified in the code:** the editor uses neither Chrome's `desynchronized` canvas option nor `getCoalescedEvents` (all pen points between frames). Both could improve the pen on **every** route, without native code.
- I found no measurement comparing Chrome with a WebView.
- **Palm rejection** is our own code on pointer events (`packages/excalidraw/components/App.palmRejection.ts`), so I expect it to behave the same in Chrome and in a WebView (inference).

**When to move to Capacitor or native ink:** pen delay still bothers you after trying those two improvements; you need an Android-only feature; or Chrome's storage loses notes.

## What the app needs from this repo

**Already there (verified):** a web app manifest and an offline service worker (`excalidraw-app/vite.config.mts`), registered in `excalidraw-app/index.tsx`. The live site serves both.

### Must change

| What | Where | Why |
|---|---|---|
| Add 512-pixel and maskable icons to the manifest | `excalidraw-app/vite.config.mts` | Installing needs [192 and 512 pixels](https://web.dev/articles/install-criteria). The files exist in `public/` but the manifest lists only up to 192 |
| Set the app's name | `excalidraw-app/vite.config.mts` | It says "Excalidraw" now |
| Add `/.well-known/assetlinks.json` | `public/.well-known/` | Proves the app and site belong together. Without it the [browser bar stays](https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide). The live site returns 404 today |
| Do not reload while someone is writing | `excalidraw-app/index.tsx` | `registerSW()` reloads the page as soon as a new version is ready. That can interrupt a stroke and clears undo. Show "Update ready" and apply it on the next start or tap |

The reload already happens on the site. It matters more in an app used for writing.

### Check each of these in the app

| Area | Expected in a TWA | Where |
|---|---|---|
| Open and save files | Chrome has had [real file dialogs on Android](https://developer.chrome.com/release-notes/132) since version 132. Early versions had [bugs with "save as"](https://groups.google.com/a/chromium.org/g/blink-dev/c/x3IcFv2jY6c), so test saving, overwriting and image export | `packages/excalidraw/data/filesystem.ts` |
| Clipboard and sharing | As in Chrome | `packages/excalidraw/clipboard.ts`, `excalidraw-app/share/ShareDialog.tsx` |
| Fonts | From our own site and kept after first use, **not downloaded in advance**. A font never used before is missing offline. The backup source is `esm.sh`, and optional fonts come from Google | `packages/excalidraw/fonts/ExcalidrawFontFace.ts`, `vite.config.mts` |
| Back button | Goes back in history, then closes the app. It does not close an open dialog first. Phase B's `#note=` links make Back go from a note to the list, if opening a note adds a history step | `excalidraw-app/App.tsx` |
| Full screen and safe areas | The page already allows for cut-outs. Start with the status bar visible | `excalidraw-app/index.html`, `packages/excalidraw/css/styles.scss` |
| On-screen keyboard | As in Chrome. Check text near the bottom | `packages/excalidraw/components/App.text.ts` |
| Links to other sites | Open in a browser view above the app | All `target="_blank"` links |
| Room and share links | Use the site's address, so they stay valid. Tapping one can open the app through [App Links](https://developer.android.com/training/app-links/verify-applinks) | `excalidraw-app/data/index.ts` |
| Library "Browse" | Opens another site and comes back with `#addLibrary`. **It may return to a browser tab instead of the app** | `packages/excalidraw/components/LibraryMenuBrowseButton.tsx` |
| Firebase and AI | Same address, so no difference from the site. They use Excalidraw's own services, and whether those accept our site is still unverified | `excalidraw-app/data/firebase.ts`, `excalidraw-app/components/AI.tsx` |
| "Install app" menu item | Should be hidden inside the app | `excalidraw-app/App.tsx` |

**Failed page loads count as crashes.** In a TWA, a page load that ends in [a 404, a 5xx error or no offline answer](https://blog.chromium.org/2020/06/changes-to-quality-criteria-for-pwas.html) closes the app with an error. The start page is safe because it comes from the device. For sync, this means: never open the sign-in page while offline, and check first that the service answers.

### For comparison: what Capacitor would break

- Room links and element links would start with `https://localhost`, because the code uses `window.location.origin` (`excalidraw-app/data/index.ts`, `packages/common/src/url.ts`, `packages/element/src/elementLink.ts`).
- The share button disappears: WebViews [lack `navigator.share`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share).
- File dialogs work only if [the app connects them](https://groups.google.com/a/chromium.org/g/blink-dev/c/x3IcFv2jY6c).
- Sync, Firebase and AI calls come from another address, so each needs permission from its server.
- Pointing Capacitor at the live site avoids this, but its documentation says that is [not intended for production](https://capacitorjs.com/docs/config).

## Storage

**IndexedDB is the right choice in a TWA.** SQLite is not available to a TWA, because the Android part [cannot reach the page's data](https://developer.android.com/develop/ui/views/layout/webapps/trusted-web-activities).

| Danger | Protection |
|---|---|
| The browser clears data when space runs out | Request [persistent storage](https://web.dev/articles/persistent-storage). Chrome is more willing for installed sites. Show if it is refused |
| **The user clears Chrome's cookies and site data** | Nothing prevents this. A backup file, then sync |
| Uninstalling the app | Notes should stay, because they are Chrome's. Check in the trial |
| Another default browser opens the app | Its storage is separate, so notes would seem to be missing. Keep Chrome as the default (inference) |

### What changes in Phase B

**The storage format and all data-safety rules stay exactly as agreed:** one row per element, one per note, deletion markers kept for good, saves tied to one note. Three additions:

1. **"Back up all notes"**, one file with every note and image, plus restoring from it. This moves forward from step 7 of the sync plan, because until sync works there is no second copy.
2. **Request persistent storage** at the first saved note, and show the result in the notes list.
3. **Opening a note adds a history step**, so Android's Back button returns to the list.

If the choice is Capacitor instead, the format still stays. Capacitor warns that web storage [may be cleared, but Android can mark IndexedDB as persistent](https://capacitorjs.com/docs/guides/storage). I would keep IndexedDB there too and rely on backup and sync, instead of writing a second storage layer.

### Drawings already on the tablet

- **Same browser:** they should appear in the app without any step.
- **Before the first start, save a copy anyway:** "Save to disk" in the browser gives one complete `.excalidraw` file. Export the library as well.
- **If they do not appear,** or the drawings are in another browser such as Samsung Internet, open that file in the app.
- Phase B's move of the current drawing into a note works unchanged.

## Cloudflare sign-in

| Route | What works |
|---|---|
| **TWA** | The planned design, unchanged. Sign-in runs in Chrome itself, so rules against embedded web views do not apply. The browser bar may show while Cloudflare's page is open |
| Capacitor | Google [refuses sign-in inside embedded web views](https://developers.google.com/identity/protocols/oauth2/policies). Email codes may work in one, but the sign-in cookie would belong to another address. The clean way is Cloudflare's [Managed OAuth](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/managed-oauth/): sign in in the system browser, return to the app with a token. More work, but documented |

The sync trial already planned should be run **inside this app**: sign in, close it, start again, and check that it stays signed in.

## Building and signing

**Build in GitHub Actions.**

| | GitHub Actions | Local, in WSL |
|---|---|---|
| Tools | Java and the Android SDK are [already installed](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md) | Must be installed; over 1 GB (estimate) |
| Memory | Not a concern | About 2 GB was free when checked |
| Cost | [Free for public repos](https://docs.github.com/en/billing/concepts/product-billing/github-actions) | None |
| Signing key | Stored as a GitHub secret | Stays at home |

It would run rarely and only when started by hand. A local build is possible as a fallback, in the Linux home folder and not on the Windows drive. The Android project is tiny; the web app is not part of it.

**Create the project with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap)**, Google's tool for this (v1.28.1, December 2026), once. Then keep the generated project in the repo, so it can be changed later.

**The signing key**
- Android accepts an update only from the same key. **If you lose the key, [you can no longer update the app](https://developer.android.com/studio/publish/app-signing).** With a TWA the notes should survive a reinstall, because they are in Chrome.
- Create it once on your computer. Keep the file and its password in a password manager, and a second copy somewhere else.
- For building, add it to GitHub as a secret. [Pull requests from forks do not receive secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets). Anyone with write access to the repo could still misuse it, and `master` gets commits from a second machine, so protect both.
- **Never commit it.** The repo is public.

## Installing and updating

| | **APK file** | Google Play, internal testing |
|---|---|---|
| Cost | Free | [$25 once](https://support.google.com/googleplay/android-developer/answer/6112435); may ask for ID |
| People | See the rules below | [Up to 100 testers](https://support.google.com/googleplay/android-developer/answer/9845334) |
| Installing | Download, allow "unknown apps" once | From the Play Store |
| Updating the APK | By hand, rarely needed | Automatic |
| Public release | - | New personal accounts first need [12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465) |

**Recommended: an APK on the repo's Releases page.** Play's main benefit is automatic updates, and a TWA already gets those from the site.

**Google's new rule for apps from outside the store** ([guide](https://developer.android.com/developer-verification/guides), [questions](https://developer.android.com/developer-verification/guides/faq)):
- **Now:** since 30 September 2026 it applies only to certain app stores in Brazil, Indonesia, Singapore and Thailand. Installing an APK directly is not affected yet.
- **2027:** it is due to apply worldwide. No exact date is given.
- **What to do:** open a free [limited distribution account](https://developer.android.com/developer-verification/guides/limited-distribution) (page dated 1 December 2026). It allows **up to 50 devices**, without a fee or government ID. It needs a Google account with two-step verification and a payments profile with your legal name and address.
- Installing by cable with ADB stays exempt. That is enough for your own tablet, but not for invited people.

This is not needed for the first version, but do it before inviting people.

## Where it lives

| What | Where | Owner |
|---|---|---|
| Android project | New folder `android/` | `backend` (suggested; needs the user's approval) |
| Build workflow, started by hand | `.github/workflows/` | `backend` |
| Manifest, icons, `assetlinks.json`, update message | `excalidraw-app/`, `public/` | `frontend` |
| Backup of all notes | `excalidraw-app/data/`, and its button | `backend`, `frontend` |

The web version is not affected: the Docker build copies only listed folders (`.dockerignore`), and `android/` is not one of them. The formatting check covers all JSON and Markdown files, so it will include this folder unless excluded.

## Steps

**0. Trial without code (you, about 15 minutes).** The riskiest unknown is whether the site feels right as an app on your tablet, so check that first.
- Save the current drawing to a file.
- In Chrome, choose "Install app" or "Add to home screen", then open it from the icon.
- **Done when:** the drawing is there; writing feels the same as in Chrome; with Wi-Fi and mobile data off, it still starts and keeps a new stroke after closing.
- If Chrome does not offer to install it, the missing 512-pixel icon is a likely reason. Continue with step 1.
- If the pen delay bothers you here, tell us before step 1. The TWA will feel the same.

**1. First APK (S).** Manifest icons and name, `assetlinks.json`, Android project, signing key, build workflow.
- **Done when:** the APK installs on the tablet and opens **without a browser bar**; the old drawing appears; it starts with no connection; a site update arrives without a new APK; a second APK installs over the first and the drawing is still there; the website works as before.

**2. Make it feel like an app (S).** "Update ready" message instead of the reload, Back button, hidden "Install app" item, fonts available offline.
- **Done when:** an update during writing never interrupts a stroke; each row in "Check each of these" has a recorded result on the tablet; a font not used before works offline.

**3. Phase B, with the three additions (L).**
- **Done when:** Phase B's own checks pass inside the app; a backup file restored into an empty browser gives the same notes, element by element; Back returns from a note to the list.

**4. Sync (as planned).** Run its trial inside the app.
- **Done when:** sign-in survives closing the app and restarting the tablet, and starting offline with an expired sign-in shows a message instead of a crash.

**5. Better ink (S for the trial, only if wanted).** Try `desynchronized` and `getCoalescedEvents`, filmed in slow motion beside the current version.
- **Done when:** you can see a difference, or we drop it. If it is still not good enough, plan native ink.

Before inviting people: the limited distribution account and its checks.

## Risks

| Severity | Risk | Answer |
|---|---|---|
| Major | Clearing Chrome's data deletes all notes before sync exists | Backup button in Phase B, persistent storage, then sync |
| Major | The signing key is lost or leaked | Two copies, GitHub secret, never in the repo |
| Major | The browser bar appears, because `assetlinks.json` is wrong or blocked | Step 1 checks it on the tablet. Cloudflare sign-in must never cover this file |
| Minor | A bad push reaches the app at once | As today: checks before publishing, and the server goes back to the previous version |
| Minor | The home server is off at the first start or during an update | The first start fails; later starts use the stored copy |
| Minor | Google changes TWAs or the rules for APKs | Same package name and key allow moving to Capacitor or Play |

## Decisions for the user

| # | Question | Suggested answer |
|---|---|---|
| 1 | Is an app that runs your site inside Chrome what you want, or must all the code be inside the app? | The first. Choose Capacitor only if you want Android-only features soon |
| 2 | What should the app be called, and with which icon? | A name of your own, such as "Excalli", with your own icon. "Excalidraw" is another project's name |
| 3 | Package name? **It cannot be changed later** without a new app | `app.aegisid.excalli`, based on your domain |
| 4 | May the signing key be stored as a GitHub secret, with your own two copies? | Yes |
| 5 | May `backend` own the new `android/` folder? | Yes |

## Not verified

- Anything on a real tablet: pen feel, browser bar, Back, file dialogs, keyboard, storage after uninstalling.
- Pen delay in a WebView compared with Chrome.
- Which browser holds the current drawings, and which one is the tablet's default.
- Whether Chrome grants persistent storage to this app.
- Whether Play Protect warns about the APK.
