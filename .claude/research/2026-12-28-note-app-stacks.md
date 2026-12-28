# What good handwriting apps are built with

Date: 2026-12-28. Research for `2026-12-28-native-app-plan.md`. Only public statements and open code are listed; companies rarely publish their full stack.

## Answer

- **New pen-first Android apps mostly use Kotlin, Jetpack Compose and Google's Ink library.** Notability is the strongest example.
- **React Native works only if the pen is native code underneath.** One app I found does this in production, and its author says JavaScript drawing failed.
- **Web technology is the weak route for pens.** Goodnotes used it on Android, and users asked for a native app.

**For us:** keep React Native, with the pen in Kotlin and Ink as planned. Choose full Kotlin only if handwriting on Android matters more than iOS and reusing the Excalidraw engine. The pen trial serves both, because its pen view is Kotlin and Ink either way.

## Evidence

| App | Stack | Source and strength |
|---|---|---|
| **Notability** (Android) | One Kotlin codebase with Jetpack Compose, and Jetpack Ink for drawing. Ink spared them from managing drawing buffers and threads themselves | [Summary of an Android Developers video](https://daily.dev/posts/how-to-build-adaptively-scaling-notability-across-android-screens-ya7mexakz), 1 Dec 2026; [talk page](https://developer.android.com/events/dev-summit/talks/inside-the-first-wave-on-googlebook-with-notability-and-logitech). I did not watch the video |
| **Goodnotes** (iOS) | Swift | [swift.org](https://www.swift.org/blog/bringing-goodnotes-to-web-with-swift/), 1 June 2026 |
| **Goodnotes** (Android, Windows, web) | The Swift engine compiled to WebAssembly, React, packaged as a Trusted Web Activity: the route you rejected | [web.dev](https://web.dev/case-studies/goodnotes). Users report lag and [ask for a native app](https://feedback.goodnotes.com/forums/950440-customer-suggestions-for-goodnotes-android-windo/suggestions/46392064-develop-goodnotes-for-android-as-a-native-app). In October 2026 the company [spoke of a native Android experience](https://www.linkedin.com/posts/goodnotes_whats-next-for-goodnotes-on-android-goodnotes-activity-7516041051799834624-tLZR); no release found |
| **MathNotes** (iOS, Android engine at "V1") | React Native, with its own C++ and Skia drawing engine underneath | [Author's article](https://medium.com/@markmiller0470/four-engines-in-nine-months-what-it-actually-takes-to-build-a-performant-notebook-app-8cc3f6cf9bfc), 30 July 2026; [open engine](https://github.com/mathnotes-app/mobile-ink) |
| **Saber** (open source, about 5,200 stars) | Flutter | [Repo](https://github.com/saber-notes/saber). Some users [report pen delay](https://github.com/saber-notes/saber/issues/1512); another on the same devices sees none |
| **Cahier** (Google's sample note app) | Kotlin, Compose, Ink, Room database | [Repo](https://github.com/android/cahier) |
| **openink**, **tratto**, **vgnotes** (small, new, open source) | Kotlin with Jetpack Ink | [openink](https://github.com/Parth-Kinkar/openink), [tratto](https://github.com/Frumorn12/tratto), [vgnotes](https://github.com/pacale/vgnotes) |

I found no reliable public source for Samsung Notes, OneNote, Nebo, Concepts, Noteful or Squid, so they are left out.

## The routes for this project

| | React Native, Kotlin pen (plan) | Kotlin, Compose, Ink | Flutter |
|---|---|---|---|
| Proven for handwriting | One app, mainly on iOS | **Notability and Google's sample** | Saber, with mixed reports |
| Our engine: shapes, arrows, `.excalidraw` files, System Design | **Reused** | Written again | Written again |
| iOS later | Most code shared; pen written again | Interface mostly written again, or Compose on iOS | Shared |
| Pen quality on Android | Should match Kotlin while writing, as it is the same Ink code (inference) | Best supported | Less certain |

**The case for Kotlin** is real: it is what the best comparable app chose, and it removes the biggest unknown in our plan, Ink inside a React Native view. It loses because the whole Excalidraw engine would have to be rewritten and kept matching the website.

## What to copy from MathNotes

Its author rewrote the engine four times in nine months. Web canvas, JavaScript strokes and Apple's PencilKit all failed for them.

| Lesson | Our plan |
|---|---|
| No JavaScript while the pen moves | Already so |
| Scrolling and zooming must not wait for JavaScript either | **Added** to the trial |
| Undo stores changes, not copies of the page. Copies used up to 600 MB | Already so: our history stores deltas |
| Limit image memory when zoomed in; cache in tiles | **Added:** a fixed cache limit, checked at full zoom |
| Do not create and destroy drawing surfaces while scrolling | One canvas for the whole page, so it does not arise |
| **Never let an unfinished load overwrite real notes with an empty page.** They shipped that bug | Row-by-row saving prevents it: a missing element is never a deletion |
| Curve smoothing took months to feel right | Use the engine's existing smoothing. Expect tuning |

**Do not adopt their engine.** It has its own stroke format, is tested with older React Native and Skia versions, and calls its Android support version 1. Its Android code is a useful reference (Apache-2.0). It does read the batched pen points, which supports our finding about the touch library.

**openink** is the best reference for our riskiest part: it hands a stroke from Ink to the normal layer without flicker (`InkSurfaceView.kt`). It is GPL-3.0, so read it for ideas but **do not copy its code** into this MIT-licensed repo.
