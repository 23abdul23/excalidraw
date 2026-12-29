# Tablet app features

What the tablet app must do to match Excalidraw and the System Design mode on `master`, adapted for the pen and fingers. IDs come from `.claude/research/2026-12-28-feature-inventory.md`, which gives the source files of each item. Items are built in this order, one commit each (some small neighbours share one).

A tick means: unit tests for its logic pass, the GitHub build is green and the emulator check passes. Nothing is tried with a real pen before the user does, on the tablet.

Rules that every item keeps: everything works with no network (offline-first); the pen's live ink stays native and JavaScript does nothing while it moves; palm rejection; each change is saved when the pen lifts; undo writes a newer version, never an older one; elements the app does not know are kept as they are.

## Excalidraw features

### Foundations

- [x] F01 Scene model for all element types: every type is kept and saved as it was, shown repaired by the engine's `restoreElement` (drawn from F02 on); unknown types keep their JSON and show a notice
- [x] F02 Shapes drawn with the engine's rough.js outlines in Skia (rectangle, diamond, ellipse, line, arrow, arrowheads, fills, stroke styles, roundness, opacity, angle): same look as the website; adds the `excalli://demo/gallery` and `excalli://demo/blank` scenes, never saved, for the CI screenshots
- [x] F03 Text drawn and measured with the Excalidraw fonts: fonts converted from WOFF2 to TTF and bundled (offline); measuring through Skia, set in the engine with `setCustomTextMetricsProvider`. Not bundled: Liberation Sans (its licence is GPL with a font exception, not OFL) and Xiaolai (13 MB of Chinese, Japanese and Korean); Android's sans-serif and system fonts stand in, so such text can be a little wider or narrower than on the website
- [x] F04 Images drawn from the stored files, with crop, round corners and flip; grey while loading or missing. SVG images are drawn by Skia's own SVG module (not checked off the device)
- [x] V05 Dark theme: follows the system theme; the drawing's colours inverted as on the website, dark bars. A change of the system theme shows when a note opens next
- [x] F05 Hit testing: larger tolerance for a finger than for the pen (the engine's rules; used by selection, F06)
- [x] F06 Selection: tap selects, drag on empty canvas draws a box, add or remove with the pen's side button or a "multi-select" toggle; tap on empty canvas deselects. Selected elements get a dashed box; the box being drawn follows the pen on the UI thread
- [x] F07 Move, resize, rotate: handles drawn small, touch targets at least 24 dp; "keep ratio" and "from centre" toggles replace Shift and Alt; the moving selection is drawn on the UI thread, JavaScript only on lift. The engine moves, resizes and turns (bound arrows and labels follow); while the pen moves, the UI thread shows it by moving the elements' pictures
- [x] F08 Delete: trash button in the selection bar. Deletes the selection with its labels, in one undo step
- [x] F09 Undo and redo for every change: buttons; two-finger tap undoes, three-finger tap redoes. Every change (writing, erasing, moving, resizing, turning, deleting) is one step; the taps are detected natively: fingers that move or that Android cancels as a palm don't count
- [x] F13 Selection bar (properties): floating bar beside the selection, never over it; 48 dp targets. It follows the page on the UI thread and hides while the selection moves; it holds Delete, and the style items will add their controls
- [x] F14 Long-press menu: long press with a finger or the pen's side button; never from a palm or a moving pen. Detected natively (a finger held still for Android's long-press time, or the pen with its side button held still in Select); it selects what is held and switches to Select. For now the menu has Delete, or Select all on empty paper; later items add theirs
- [x] F15 Infinite canvas: the page also grows sideways and upwards, as in Excalidraw, instead of a fixed-width page. The page is the content (at least the old 1000-wide page, in steps of 500 across and of a band down) plus one screen of margin on every side, and may start at negative x and y; the pen view keeps the page within it. Bands span the content: wider than 1000, they have fewer pixels across, so they are blurred while the page moves and sharp once it stands still. Zooming out stops where the content fits the screen, or where the 24 bands in memory would no longer cover the screen
- [x] F10 Pan and zoom: pinch exists; add zoom in, out, reset (tap the zoom chip), fit all, fit selection, two-finger double tap to fit. A zoom bar at the bottom left: minus, the zoom in percent (a tap goes back to 100% around the centre), plus (steps of 10%), and "Fit all" (at most 100%) or "Fit selection" when something is selected. Zoom goes from the content-fitting minimum (F15) to 1000%. Not done: the two-finger double tap, because the first tap of it is already undo (a gesture the user checked); the Fit button replaces it
- [x] F11 Scroll back to content: floating chip when nothing is on screen. Checked when the page stops moving and after every change; the chip fits the content (or the selection) in the view
- [x] F12 Pen mode: palm rejection exists natively; add a "pen only / finger draws" toggle. "Finger draws" in the toolbar, off by default (pen only). When on, with the pen or eraser tool, one finger writes like the pen (same native ink path); a second finger drops that stroke and the two scroll, zoom or tap (undo, redo); the pen coming down also drops it. Palms can write while it is on. Not kept after the note closes

### Tools

- [x] T08 Lasso: the pen draws the loop; the default selection for the pen. In Select, a pen drag on the paper draws a loop (on the UI thread, JavaScript only at lift); it selects by the website's own rules (its `lasso/utils.ts`, through the `excalidraw-lasso` alias): elements wholly inside and not crossed, groups only whole; the side button or "Add to selection" adds. A "Box select" toggle brings back the box
- [x] T07 Hand tool: lets the pen pan. "Hand" in the toolbar: the pen scrolls and flings like a finger (native "pan" mode); fingers still scroll and zoom, a still pen or finger opens the long-press menu
- [x] T01 Rectangle, diamond, ellipse: pen drag draws; "keep ratio" toggle; a tap places a default size. Toolbar buttons; the pen drags the shape (a plain outline on the UI thread, the engine's rough shape from the lift), "Keep ratio" and "From centre" apply; a pen tap places a 100 x 100 shape around it. The website's default style (round edges, width 2, no fill) in the chosen colour; the width buttons do not apply to shapes until S06. Fingers still scroll; the tool stays on (T10)
- [x] T02 Line, with several points and closed polygons: tap points, double tap or "Done" ends, ending on the first point closes it. "Line" in the toolbar: a pen drag draws a straight line; a pen tap starts a line of several points, each further tap (or drag) adds one at the lift, a tap on the last point (so a double tap) or "Done" (bottom right) ends it, a tap on the first point of 3 or more closes it as a polygon. The segments follow the pen on the UI thread, placed points get dots; JavaScript runs only at a lift that changes this state. The website's default style (round, so it curves; width 2) in the chosen colour. Changing tool ends the line, and so do the app going to the background and the note closing, so an open line is saved
- [x] T03 Arrow: pen drag; binds to shapes. "Arrow" in the toolbar, drawn like the line (drag, or taps for several points, "Done"; an arrow never closes). The website's default style (round, arrowhead at the end, width 2) in the chosen colour. At the lift, each end binds by the engine's own rules (`bindOrUnbindBindingElement`, start then end, as the website does) to the shape it is on or near; the arrow and the shapes that now list it are saved in one undo step. The preview is plain segments: no arrowhead, no highlight of the shape it will bind to (R01), and the binding zone is the website's, not yet larger for touch (R01)
- [x] T10 Tool lock: tools stay active by default (plan rule); the lock toggle does the opposite. "Keep tool" in the toolbar (shape, line and arrow tools), on by default: the tool stays on after drawing. Off, as the website without its lock: once a shape, line or arrow is drawn (pen lift, or "Done"), Select takes over with it selected. The pen and eraser always stay on, as on the website. Not kept after the note closes
- [x] T06 Eraser for every element type: exists for strokes; the pen's eraser end erases. At the lift (JavaScript idle meanwhile) the eraser deletes, in one undo step, by the website's rules: strokes as before, any other element whose outline it crosses (within its 16 px width), or whose inside it touches where the website lets the inside be grabbed (filled shapes, text, images, shapes with a label); whole groups, a label with its shape; never locked elements. The pen's eraser end (a stylus that reports one) erases with every tool except Hand (native, one line in PenView; ink mode unchanged). Arrows bound to an erased shape keep their binding data (as with Delete, F08)
- [x] T04 Pressure on or off for the pen: property in the bar. "Pressure" in the toolbar with the pen (off by default, moved here from the Test panel) sets it for new strokes; "Pressure" in the selection bar, shown when strokes are selected, turns it on or off for them in one undo step (the website's `changeFreedrawMode`: `strokeOptions.variability`; the pressures were always saved). Not kept after the note closes
- [x] T05 Text tool: tap places a native text field over the canvas, with the soft keyboard. "Text" in the toolbar: a pen or finger tap opens a native multi-line field there (it follows the page on the UI thread, sized at the zoom it opened at; the window pans so the keyboard doesn't cover it); a tap on the page, or closing the keyboard, ends it and adds the text: the website's default style (Excalifont, 20, left) in the chosen colour, the first line centred on the tap; blank text adds nothing. A tool change, the app going to the background and the note closing also add it. "Keep tool" applies. While typing, the field shows Android's font (the app's fonts are only in Skia); once added the text is drawn with Excalifont
- [x] T11 Draw to shape: a rough sketch becomes a clean shape; also "hold at the end of a stroke". "Draw to shape" in the toolbar: the pen writes with the native ink (JavaScript idle), and at the lift the engine's own `convertToShape` (the website's tool) turns the sketch into a rectangle, diamond, ellipse, line or arrow in the default style and the chosen colour; a line from a shape to elsewhere becomes an arrow, and arrows bind to the shapes at their ends (one undo step). A sketch that looks like no shape stays a stroke, so nothing is lost. "Keep tool" applies. Not built: "hold at the end of a stroke", as it would change the verified ink path; use the Draw to shape tool
- [x] T12 Sticky note: tap places one, drag sizes it. "Sticky note" in the toolbar (with the shapes): a pen tap places the website's default 250 x 250 note around it, a drag sizes a square (the website frees the ratio with Shift, which a tablet lacks) never smaller than one line of its label; "From centre" applies. The website's default look: yellow paper, a shadow, the date at the bottom right, drawn in Skia from the engine's own outline (`getStickyNotePathCommands`); sticky notes in existing notes are now drawn too (the gallery has one). Its colours are the website's sticky-note defaults, not the pen colour, until S01/S02. Not yet: typing its text, which comes with labels (X06)
- [x] T13 Bucket fill: pen tap inside a closed region. "Fill" in the toolbar: a pen or finger tap fills the region enclosed there by the engine's own `computeBucketFillPolygon` (the website's tool: a strokeless closed line, inserted in the order the engine gives, gaps bridged), at the point where the pen came down; a tap on an existing fill gives it the new colour; a short message says when no enclosed region (or too complex a one) is there. The colour is the light shade of the chosen pen colour (green for black, the website's fallback) until S02 adds a background colour. The tool stays on, as on the website
- [x] T14 Drag a tool out of the bar onto the canvas: pen or finger. Drag a shape button (Rectangle, Diamond, Ellipse, Sticky note) down out of the toolbar with the pen or a finger: its default-size shape (as a tap places) follows under the pen and is placed where it is let go, in the pen colour; let go off the page and nothing is placed. A tap still chooses the tool, and the current tool stays. A palm drag while the pen writes places nothing. Sticky text waits for X06, as on the website where a dropped note starts typing
- [x] T09 Laser pointer: fading trail behind the pen. "Laser" in the toolbar: the pen leaves a red trail that thins toward its tail and fades within a second, as on the website. It is drawn on the UI thread only (JavaScript does nothing while it moves) and never saved or added to undo. Fingers still pan and zoom. Not built: the website's collaborator laser (no collaboration yet)
- [x] T15 Frame: drag draws it; tap its title to rename. "Frame" in the toolbar: a pen drag draws one (a tap or a drop from the toolbar places a 300 square), in the website's frame style, and what it is drawn completely around goes into it (groups only whole, with labels), as on the website. Frames show their outline and name as the website exports them, and what is in a frame is cut off at its edge. Moving a frame moves what is in it (the engine's drag). With Select, a tap on a frame's name opens it to rename; an empty name goes back to "Frame". Not built yet: things drawn or moved into a frame later do not join it, and things moved out do not leave it (the website does both while dragging). Deleting or erasing a frame leaves its contents, out of the frame, as the website does when only frames are deleted
- [x] T18 Image: Android photo picker and camera; large photos scaled down. "Photo" opens Android's photo picker (no storage permission), "Camera" the camera app (asks for the camera permission). The picture is scaled down to the website's 1440 px longest side, encoded again (JPEG, or PNG for PNGs), which also drops its metadata such as the location, stored under the SHA-1 of its bytes as the website names files, then placed in the middle of the view at its size (smaller to fit). The file is stored before the element that shows it; files are never removed. Pictures Skia can't decode (maybe HEIC) give a message
- [x] T16 Web embed: a link card with the address, opened in the browser on tap (no live page). "Web embed" asks for a web address (https is added if it has none; anything but http and https is refused) and places the website's embed for it in the middle of the view, at the size the engine gives that kind of page (as when a link is pasted on the website). Embeds, also from files, show as the website shows an embed it doesn't run: a grey card with the address. With Select, a tap on the embed already selected opens its address in the browser (only http and https)

### Style

- [x] S01 Stroke colour: swatches in the bar; full picker with hex in a bottom sheet. The toolbar keeps the website's five quick colours; "More colours" opens a bottom sheet with the website's whole stroke palette (each colour with its shades) and a field for any colour code (hex or a CSS name, checked by the engine's normalizeInputColor). For a selection, "Stroke colour" in the selection bar opens the same sheet and recolours what has a stroke, with the labels of shapes, as one undo step (the website's changeStrokeColor, sticky notes kept readable). The native live ink gets the colour in a form Android reads. Not built: recently used colours (the website lists the custom colours of the drawing; S03 pins colours)
- [x] S02 Background colour: same. With the rectangle, diamond, ellipse, line and fill tools, the toolbar shows the website's five background picks (for Fill its bucket picks, white first) and a "Background" button that opens the whole background palette with a colour field. New shapes and lines get it (a line shows it once closed); Fill uses it, or the light shade of the pen colour while it is "no background". For a selection, "Background" in the selection bar fills what has a background (the website's changeBackgroundColor; a sticky note never becomes see-through), as one undo step
- [x] S05 Fill style: segmented control. Hachure, cross-hatch, solid (zigzag shows as hachure, as on the website). The website's options and labels, in a "Style" sheet (rows of choices) from the toolbar for new shapes, lines and arrows, and from the selection bar for what is selected, as one undo step; only the rows that apply are shown (the engine's hasFillStyle, hasStrokeWidth, hasStrokeStyle, hasRoughness, canChangeRoundness)
- [x] S06 Stroke width: segmented control. The toolbar's three widths now set new shapes, lines and arrows too, by the engine's getStrokeWidthByKey (1, 2, 4 for shapes; 0.5, 1, 2 for pen strokes); the selection's Style sheet has Thin, Bold, Extra bold
- [x] S07 Stroke style (solid, dashed, dotted): segmented control. In the Style sheet, as S05
- [x] S08 Sloppiness: segmented control. Architect, artist, cartoonist, in the Style sheet, as S05
- [x] S09 Edges (sharp or round): toggle. Sharp or round in the Style sheet, as S05: adaptive radius for rectangles, embeds and images, proportional for the rest, as on the website; elbow arrows are left alone (arrow types are R*)
- [x] S10 Opacity: slider with a large thumb. A row in the Style sheet: a 36 dp thumb on a 48 dp tall track, moved by the pen or a finger anywhere on the track, in steps of 10 as on the website; the value is set when it lifts (one undo step), and screen readers can step it up and down. For new shapes, lines and arrows from the toolbar's Style sheet, and for a selection with the labels of shapes (the website's changeOpacity). Pen strokes stay opaque when drawn, as the native live ink is
- [x] S11 Copy and paste styles: long-press menu. "Copy styles" and "Paste styles" in the long-press menu of a selection, as the website's actions: colours, fill, stroke, roughness, edges, opacity, arrowheads for arrows, and font, size and alignment for labels and text (a label takes the copied label's style); frames stay transparent and sharp, sticky notes stay notes. The copy lives until the app closes
- [ ] S12 Shape switch (rectangle, diamond, ellipse; arrow and line types): button in the selection bar
- [ ] S03 Pinned colours and fonts: long press a swatch to pin, drag to reorder
- [ ] S04 Eyedropper: tap the canvas, with a magnifier under the pen

### Text

- [ ] X01 Edit text: double tap with the pen or a finger opens a native text field placed and scaled like the element
- [ ] X02 Font family: list with previews in a bottom sheet
- [ ] X04 Font size, bigger and smaller: segmented control and +/- buttons
- [ ] X05 Text align and vertical align: segmented controls
- [ ] X06 Labels in shapes and on arrows (bind, unbind, wrap in a container): double tap a shape to type its label; the rest in the long-press menu
- [ ] X07 Auto-resize or fixed width, wrap: side handle sets the width; reset in the long-press menu
- [ ] X10 Copy text: long-press menu
- [x] X09 List numbers go up on duplicate: comes with duplicate. The engine's `advanceDuplicatedListMarkers` (`1. foo` gives `2. foo`); here in the same undo step as the duplicate (the website makes it a step of its own)
- [ ] X08 Text at an arrow's tip: a "+T" knob on the selected arrow (no hover on a tablet)
- [ ] X03 Google fonts: offline-first, so never downloaded; text in such a font keeps its font name and is drawn with a bundled font

### Arrows and lines

- [ ] R01 Arrows stay attached to shapes; binding on or off: larger binding zone for touch; the target is highlighted while dragging
- [ ] R02 Arrow type (sharp, curved, elbow): segmented control
- [ ] R03 Arrowheads, start and end: grid picker in a sheet; swap button
- [ ] R05 Edit the points of a line or arrow: double tap to start; tap a midpoint to add; long press a point to delete; 24 dp targets
- [ ] R06 Move an elbow arrow's segment: drag its midpoint
- [ ] R04 Double-sided arrow tool: its own button
- [ ] R07 Flowchart: four "+" knobs around a selected shape; tap adds a linked shape in that direction, drag places it

### Arrange

- [x] O01 Layers (backward, to back, forward, to front): buttons in the selection bar. "Arrange" in the selection bar opens a sheet at the bottom with "To back", "Backward", "Forward", "To front" (48 dp each; the sheet stays open to press again). The engine's own `moveOneLeft`/`moveAllLeft`/... give new indices (labels and frames' contents go along); each press is one undo step, saved; the app keeps its elements in index order
- [x] O02 Align: shown when 2 or more are selected. In the Arrange sheet: left, centre, right, top, middle, bottom, by the engine's `alignElements` (a group counts as one; one selected group alone aligns what is in it; never for frames, as on the website); bound arrows follow, and what leaves a frame leaves it
- [x] O03 Distribute: shown when 3 or more are selected. In the Arrange sheet: "Across" and "Down", by the engine's `distributeElements`, same rules as align
- [x] O04 Group, ungroup, edit inside a group: buttons; double tap enters the group. "Group" and "Ungroup" in the Arrange sheet, as the website's (labels join the group; the group goes to its top element's layer; what came from different frames leaves them). Selecting is group-aware everywhere (tap, box, lasso, menu): an element brings its whole group, a tap while adding takes the group out. A double tap (two taps within 500 ms) on the selected group edits inside it: then a tap selects one element (or its inner group); selecting outside the group, or nothing, ends it. Shortcuts: ungrouping doesn't put the elements back into frames they lie in (the website does); a group gets one dashed box per element, not one around it
- [x] O05 Lock, unlock, unlock all: long press a locked element shows "Unlock". "Lock" in the long-press menu of a selection locks it with its labels (then it can't be selected, moved or erased, as on the website); a long press on a locked element offers "Unlock" (its whole locked group), which unlocks and selects it; on empty canvas "Unlock all" appears when something is locked. Each is one undo step. Shortcut: locking several doesn't join them in a temporary group as the website does (that group lives in the website's app state, which notes don't keep)
- [x] O06 Flip: buttons. "Horizontal" and "Vertical" under Flip in the Arrange sheet, the website's flip (its actionFlip followed on the engine's `resizeMultipleElements`): around the selection's centre, with labels and frames' contents; arrows rebind; a selection of only bound arrows swaps their heads; one undo step
- [x] O07 Duplicate: button; drag with the pen's side button held. "Duplicate" in the long-press menu of a selection, and dragging the selection with the side button held drops a copy there (the original stays). The engine's `duplicateElements` in place: labels, frames' contents and groups (as new groups) come along, each copy just above its original, moved 10 as on the website; the copies get selected; one undo step
- [ ] O08 Copy, cut, paste, also with other apps: Android clipboard; "Paste here" from a long press on empty canvas
- [ ] O09 Frame commands (select all in frame, remove from frame, wrap in frame, frame rendering): long-press menu
- [ ] O10 Crop an image: double tap the image, drag the crop handles
- [ ] O11 Pie slice of an ellipse: long-press menu, then drag the wedge's handles
- [ ] O12 Chart from pasted spreadsheet numbers: pasting shows the chart choice

### Navigation and view

- [ ] L04 Minimap: tap or drag on it to move
- [ ] L03 Search in the canvas: search field; tap a result to zoom to it
- [x] V01 Grid, snapping to it: toggle in the menu. "Grid" in the new Menu (toolbar, right): the website's grid (lines every 20, bold every 100, its colours, the thin ones dashed and hidden when they'd be under 10 px apart) drawn on the paper under the drawing; shapes, lines and arrows put their points on it, a move puts the selection's top left corner on it, a resize puts the pen on it (turning doesn't snap; the pen's ink never snaps, as on the website). Kept on this device (a new settings table), as the website keeps it in the browser
- [x] V02 Snapping to objects and midpoints: toggles. "Snap to objects" in the Menu: a move snaps the selection's corners and centre to those of the other elements in view, within the website's 8 px (its own `getReferenceSnapPoints` and `getElementsCorners`, through the `excalidraw-snapping` alias, computed once at pen-down; the snapping itself runs on the UI thread), before the grid; red snap lines with crosses show while it moves. Not built: the website's gap snapping (equal spacing), snapping while resizing or drawing new shapes. Kept on this device
- [x] V03 Zen mode: toggle. "Zen mode" in the Menu hides the toolbar, the zoom bar and the selection bar (as the website hides its panels); the pen keeps its tool, the long-press menu still works, and "Exit zen mode" (top right) brings them back. For this session only
- [x] V04 View mode (read only): toggle. "View mode" in the Menu ends any line or text being drawn, clears the selection and hides the bars; the pen and fingers only scroll and zoom (native "pan" mode, so the eraser end does nothing either), the long-press menu and the undo/redo finger taps are off. "Exit view mode" (top right) goes back. For this session only
- [x] V06 Canvas background colour: swatches in the menu. The Menu has the website's five quick canvas colours and "More canvas colours" (the background palette and a colour code, in the colour sheet). The paper is drawn in it (inverted in the dark theme, as on the website; transparent shows white), and it is saved in the note as the website's `viewBackgroundColor` (the note's appState, never in the elements). Not undoable (the app's undo covers elements only)
- [x] V07 Stats panel (x, y, size, angle, font size): side sheet with number fields. "Stats" in the Menu opens a panel at the top left of the page (the canvas stays usable): for one element its X, Y, width, height, angle and font size (of a text, or of a shape's label), for several their X, Y, width and height; nothing selected shows the note's element count. A typed number is applied when the field is left, as the website's stats panel applies it: the engine's `resizeSingleElement`, `updateBindings` and `updateBoundTextAngle`, the sticky-note-aware font size update, and the move of F07 (labels and bound arrows follow), in one undo step. X and Y are the element's own (not its turned corner, as the website shows); several elements can only be moved here, not resized; no dragging of the numbers
- [x] V08 Hints for the current tool: short chip at the top; can be turned off. A one-line hint for the current tool at the top of the page, worded for the pen and fingers (as the website's hints: select, lasso, line points, shapes, text, fill...), another while a line of several points is open; it gives way to messages. "Tool hints" in the Menu turns it off (kept on this device); hidden in zen and view mode
- [x] V09 Clear canvas: with confirmation, undoable. "Clear canvas" in the Menu asks first (Android dialog), then deletes everything on the page in one undo step (F08's delete: labels, bindings, frames as on the website). Elements of types the app doesn't know are never deleted: they stay in the note. The canvas colour stays
- [x] V10 Drawing name: done as the note title
- [x] V13 Welcome hints on an empty note: "Write with the pen, move with two fingers". Shown in the middle of an empty page (never over a drawing, nor when the note only holds elements the app can't show), with the undo/redo taps, the long press and the Menu; it lets the pen through and goes once something is drawn. Hidden in zen mode and while typing
- [x] V14 Languages: follows the Android language; reuses the website's translations. The website's own language files (all 56, bundled for offline use, about 2 MB, each read only when it is the language) are chosen by Android's locale (same language and country, else the language, else English). Every button and menu text the website also has is shown in that language (tools, undo and redo, delete, select all, menu, grid, snapping, zen and view mode, clear canvas, canvas colour, stats...), and screen readers read it so. Not yet: the app's own texts that the website lacks (messages, hints, the gestures sheet) stay English; right-to-left languages keep the left-to-right layout; a language change shows from the next start
- [ ] L05 Command palette: search button listing all commands
- [x] V11 Help: a "Gestures" sheet instead of the shortcut list. "Gestures and keys" in the Menu (or ? on a keyboard): a sheet listing what the pen, its eraser end and side button, one, two and three fingers, a held finger, a palm and a drag out of the toolbar do, then the keyboard's keys
- [x] V12 Keyboard shortcuts with a hardware keyboard: Android key events. The pen module hears the hardware keyboard's keys (it wraps the window's key dispatch and passes every key on, so text fields still get them; PenView and the ink are untouched) and the app does the website's shortcuts: tool letters and numbers, Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, Delete or Backspace, Escape, Ctrl+A, Ctrl+plus/minus/0, Shift+1, Ctrl+', Alt+S, Alt+Z, Alt+R, Alt+/ and ?. Nothing while a text field is being typed in; view mode only lets the view keys through. Not built: the website's rarer keys (copy styles, layers, align... come with their items)

### Files and library

- [ ] E01 Open an `.excalidraw` file: "Open with" and the system file picker; always a new note
- [ ] E02 Save an `.excalidraw` file, and save back to the opened file: system "create document", keeping the permission to save back
- [ ] E03 Export and copy PNG and SVG (background, dark, scale, embed scene, only selected): drawn by Skia off screen
- [ ] E04 Share sheet: send PNG, SVG or `.excalidraw` to other apps
- [ ] E05 Images by paste or drag and drop from another app: split screen drag and drop
- [x] E08 Autosave: done, each change saved in SQLite when the pen lifts
- [ ] B01 Personal library (add, place, delete, reorder): side panel; drag an item onto the canvas
- [ ] B02 Import and export `.excalidrawlib`: file picker and share sheet
- [ ] B03 Public libraries: the site opens in the system browser; the downloaded `.excalidrawlib` is imported with the file picker or the share sheet
- [ ] L01 Link on an element: badge; tap opens the browser after a confirmation
- [ ] L02 Link to an element: an app link instead of a web address; tap the badge to jump

### Diagram generation

- [ ] M01 Mermaid to diagram: text sheet with a preview. Needs a spike first: the converter runs Mermaid, which needs a DOM, so it may need a hidden WebView

## System Design features (from master)

- [ ] SD02 Component catalogue (15 components in 5 categories): the website's file reused, as it needs only the engine at run time
- [ ] SD03 Components are ordinary element groups (body, decoration lines, label): any Excalidraw can open them; arrows bind to the body
- [ ] SD04 MySQL and Redis logos with their credit lines: shown in an About screen too
- [ ] SD01 Mode switch, kept per device: in the app's preferences, never in the note
- [ ] SD05 Component bar with categories and previews: at the top, horizontal by default; previews by the same Skia renderer
- [ ] SD06 Place by tap (at the visible centre, repeated taps offset) or by drag: pen or finger; preview under the pointer while dragging
- [ ] SD07 Lasso and double-sided arrow in the bar, in this mode only: part of the bar
- [ ] SD08 Arrow tool stays active, and the next arrow does not grab the last one: default for every tool
- [ ] SD09 Pen-only canvas: only the pen selects and moves; finger taps never select
- [ ] SD10 Palm rejection everywhere, no long-press menu from a palm or a moving pen: native, and the same rule for the long-press menu
- [ ] SD11 The pen mode switch stays visible once a pen was used
- [ ] SD12 Shift+L (lasso) and Shift+D (double arrow): hardware keyboard only
- [ ] SD13 Bars that move and turn: move handle, horizontal or vertical, snap to an edge, "Reset bars" in the menu (app plan, section 5)

## Blocked / not possible on Android

- T17 Magic frame (wireframe to code): blocked, needs a paid AI API (user decision).
- M02 Text to diagram and diagram to code with AI: blocked, needs a paid AI API (user decision).
- E07 Live collaboration, share links, export to the Excalidraw server: blocked, needs a server (user decision).
- B04 Publish a library: blocked, needs an outside service and an account, like share links.
- N01 Regions API for host pages: web layout API for sites that embed the editor; the app has its own layout.
- N02 PWA install, browser file handlers, Sentry, debug canvas: parts of the website's shell; Android installs and opens files its own way.
- N03 Excalidraw+ promotions: already removed on `master`.
- N04 Mobile web toolbar: replaced by native bars; its System Design layout rules are used in SD05 and SD13.
- N05 Social and GitHub links in the menu: not a feature; an About screen can hold them.
- N06 Brave browser text-measuring warning: only for that browser; the app measures text with Skia.
- T16 as a live web page: Android has no DOM to run it inside the canvas, so embeds show as link cards (see T16 above).

## Phase 2
