# antislop audit 001 follow-up (2026-11-30)

Fixed: **1, 3, 5, 9, 11**. Not touched: 2, 4, 6, 7, 8, 10, 12.
Version: **0.1.79**. Tested in WebKit 27.2 (Playwright 1.64, the macOS app's engine) at 1280×800 and 1024×700, and in Chrome.
Pictures: `anti-slop/audit-001-followup/` (`before-*` = 0.1.78, `after-*` = this build).

New tests, run in CI with the others:
- `tests/ui-a11y.js` (suite `a11y`, in Chrome and WebKit): contrast on every page, then the checks for 3, 5, 9 and 11 below.
- `tests/ui-keys.mjs` (WebKit, real key presses; new CI step "Keyboard pass in WebKit"): Tab, Enter, Space, Escape.

All suites pass: ui-syntax, ui-layout, all 16 page suites in Chrome and in WebKit (plus the blank start), the phone remote (WebKit), the keyboard pass, and the native core test.

---

## 1. Contrast (WCAG AA)

**What changed**
- The faint grey token was raised, so every place that uses it now passes: `--faint` went from `rgba(235,235,245,.32)` to `.58` in the macOS skin (the one the app uses), and the two older base values went to the muted grey too. The "Dim" theme's faint went from `.40` to `.64`. `.58` is the lowest value that passes on the lightest panel it sits on (`#28282b`).
- Some places were greyer than the token because of their own opacity or a hard-coded colour:
  - Segue / Auto-next lines (opacity .75 removed).
  - The empty Remote inspector (the whole panel was at opacity .45; now only its controls are dimmed).
  - Perform's section blocks: the sub-line's opacity was removed. Blocks already played were at opacity .35; now they're the section colour under a dark tint, with light text.
  - The song strip in the song editor: dark or white text, whichever reads better on each section's colour. Hover now shows an outline instead of brightening the block, which had made dark text fail.
  - The top display caption is 11 px (was 9.5 px). The old LCD's labels were also raised, but that display no longer shows anywhere (see 9).
  - Canvas hints in empty lanes ("Empty. Double-click…") went from `#4f555f` to `#9a9fa9`.
  - Placeholders use the muted grey (Chrome's own `#757575` was 3.2:1).
- Disabled controls are exempt and still look disabled. Exit loop, when no loop is playing, is now marked `aria-disabled` (it was a dimmed button that did nothing), so it counts as disabled. The suite checks that a disabled button still looks dimmer.
- **The automated check:** the `a11y` suite reads every piece of visible text (and placeholders) and blends its colour, the opacity above it and any see-through backgrounds behind it, down to the first solid one. It fails anything under 4.5:1 (or 3:1 for 24 px text, or 18.66 px bold). It covers:
  - Show (cards and Folders), the song editor, Perform (stopped and mid-song) and Remote
  - all ten Settings tabs
  - in Chrome and WebKit

**Before → after** (WebKit, 1280×800)

| Text | Before | After |
|---|---|---|
| Setlist numbers | 2.65:1 `#5f5f63` | **5.62:1** `#94949b` |
| "↘ Segue" / "⏵ Auto-next 4 s" | 2.05:1 `#4e4e52` | **5.62:1** |
| Inactive "Setlists" tab | 2.65:1 | **5.68:1** |
| Lane labels (Bar, Time signature, Tempo, Sections) | 2.64:1 | **5.58:1** |
| Ruler numbers | 2.65:1 | **5.68:1** |
| "esc" hint | 2.62:1 | **5.89:1** |
| Remote help text ("No screens yet…", "Scan the code…", "Remote network") | 2.59–2.64:1 | **5.20–5.58:1** |
| Remote "Add a screen first." | 1.50:1 | **5.58:1** |
| Remote "Song fields:" | 2.64:1 | **5.58:1** |
| Remote inspector heading | 2.11:1 | **5.23:1** |
| Top display BPM / METER labels | 3.96:1 at 9.5 px | old display gone; its caption is **5.64:1 at 11 px** |
| Perform setlist "↘ Segue" | 3.94:1 | **5.95:1** |
| Perform block sub-line "12 bars · Clean" | 3.70:1 | **5.15:1** |
| Perform blocks already played | 2.04–2.07:1 | pass (dark tint, light text) |
| Song strip "Intro" / "Outro (rit.)" | 3.25 / 3.16:1 | **6.03 / 6.20:1** (white text) |
| Settings faint text ("Server off", "No MIDI inputs found", hints) | 2.64–2.65:1 | **5.55–5.65:1** |
| Search placeholder (Chrome) | 3.17:1 | **5.43:1** |

Lowest ratio per page now: Show 5.02, song editor 4.73, Perform 4.83, Remote 5.03, Settings 5.55 (all AA).

## 3. Accessibility

**What changed**
- **Settings › Audio switches:** the row is now "While listening, also send", and each switch has its own visible label: **Click**, **Cues**, **MIDI**. Each label is a `<label for>`, so clicking the word works too. Every switch in the app now says it's a switch and whether it's on (`role="switch"`, `aria-checked`). The MIDI clock switches also got their own labels.
- **The chip beside the song title** is the song's version picker (it does something). It was squeezed to 26 px, so its text didn't show. It now reads **"Version Album ▾"**, has the tooltip "Version: which arrangement of this song plays…" and the accessible name "Version: Album". Every dropdown chip in the app now has a name: what it chooses, plus what's chosen.
- **Real buttons (5):**
  - the setlist's Segue / Auto-next line (opens the After menu)
  - the time signature badges
  - a track's colour tab
  - a track's level meter (clears the clip light)
  - the click track's on / off icon

  The drag grip on track headers moved 5 px right so it no longer covers the colour tab. Rows that hold their own buttons can't be buttons, so they get a tab stop, a role and Enter / Space instead: version rows, track headers, Perform's setlist rows.
- **`<main>`:** Show's area is `<main>`. Perform and Remote, which replace it, are `role="main"`. Exactly one is exposed on each page (tested).
- **Focus ring:** one 2 px blue `:focus-visible` ring (`#0a84ff`) for everything the keyboard reaches. It's marked `!important`, so it beats every rule that removes the outline: the 17 such rules now remove only the mouse outline. Rows draw the ring inside their edge.
- **Keyboard:**
  - Tab reaches the Show / Perform / Remote tabs (WebKit skips links without a tab stop).
  - Tab stays inside an open dialog and wraps.
  - Escape closes Settings (focus goes back to the gear) and right-click / After menus.
  - Menus work with ↑ ↓, Enter / Space and Escape, and a menu opened from the keyboard opens under its control.
  - Something the keyboard focuses past the edge of the timeline scrolls into view.
  - Enter and Space press the focused control instead of Play / Go to start. **After a mouse click, Space still plays** (a DAW convention, now written down).
  - In the Mac app, the web view turns on `tabFocusesLinks`, so Tab reaches buttons whatever macOS's Keyboard navigation setting is. Safari otherwise visits only text fields. This is in `app-gui/MacDrop.mm`; it builds on the macOS CI.
- **Cursor:** kept the arrow on buttons, as you chose. It's recorded in `docs/daw-conventions.md` › Deliberate differences as an intentional override of the antislop pointer-cursor rule. The suite checks that buttons show the arrow.

**The keyboard pass, element by element:** `anti-slop/audit-001-followup/keyboard-pass.txt` lists every Tab stop on every page in order, with its area and whether it shows a ring. Summary:

| Page | Tab stops | Visible controls reached | Order | Every stop has a ring |
|---|---|---|---|---|
| Show (cards) | 56 | all 43 | top bar → setlist → toolbar → library → timeline | yes |
| Show (Folders) | 157 | all 85 | top bar → setlist → toolbar → timeline | yes |
| Song editor | 146 | all 90 | top bar → setlist → toolbar → song header → panel → timeline | yes |
| Perform | 32 | all 32 | top bar → section blocks → setlist → big controls | yes |
| Remote | 22 | all 22 | top bar → screens panel → canvas | yes |
| Settings › Audio | 18 (trapped in the sheet) | all 18 | close → tabs → settings | yes |

The checks behind that table:
- **Stops and areas:** no stop is hidden, the areas come in screen order, and inside each area each stop is right of or below the one before.
- **Enter and Space** (all pass):
  - Enter on Perform opens Perform without playing; Space on Show opens Show.
  - Space on ⚙ opens Settings, and Escape closes it.
  - Enter on a setlist song selects it.
  - After a mouse click, Space plays.
- **Escape closes:** Settings, New song, Key Commands, the song's right-click menu, the After menu, a confirm box.

## 5. Empty states

**What changed** (same tone as "No output · choose": short, plain, one next step)
- **Settings › Audio, no interface:** "**No audio interface found.** Plug one in, or use this computer's speakers to try things out." with two buttons:
  - **Use this computer's speakers**: the same Listen mode as the top bar's "This computer".
  - **Look again**: asks the audio system to list devices again.

  The blank Driver dropdown, "No devices", the "–" Sample rate / Buffer and the "–" stats are gone; they come back when a device is open. If devices exist but none is open, it says "No audio interface open. Choose your interface under Device…" and Device starts on "Choose an interface…". If you're already listening on the speakers, it says so.
- **Settings › MIDI, no devices:** "**No MIDI devices found.** Plug in your MIDI interface or a USB device (a modeler, a pedal board); it shows up here a few seconds later." with **Look again**. Ports that tracks use are still listed as "(not connected)". The empty MIDI clock box became a sentence.
- **Settings › Outputs, no device:** "**No audio interface connected.** Plug in your interface to name its outputs, or choose it in Audio." with an **Audio settings** button. With a remembered interface: "These are the names from …, the last one connected. Plug it in to rename them." The page no longer shows a list of blank disabled "Out n" fields.
- The suite checks each of these: the message, a working button, no empty dropdown and no bare "–".

**Pictures:** `after-audio.png`, `after-midi.png`, `after-outs.png` (before: `before-audio.png`).

## 9. One top bar everywhere

**What changed**
- Perform and Remote show the approved section panel (Phase 12, concept 4A: `docs/design/phase12/tr4.png`), the same one as Show. The transport buttons and the old LCD no longer appear on any page.
- The logo, the sidebar button and the Show / Perform / Remote tabs never shrink. They sit at the same x on every page, and the suite checks it: logo 14, sidebar 77, tabs 119, panel 323 on Show, Perform and Remote. Before, the tabs moved about 55 px left on Perform because the sidebar button was hidden there.
- The sidebar button is visible on every page and acts on the page you're on (and `[` does the same):
  - Show: the setlist
  - Perform: its setlist column
  - Remote: the screens panel
- Perform's bar also holds Setlist ▾, Lock and Sync MIDI, so its panel is narrower. As the Phase 12 spec says, the small caption drops first, then "next:". In a very small window the status word goes too and its dot stays.

**Nothing on Perform lost a function:**

| Was in the old top bar | On Perform now |
|---|---|
| Play / Stop | big Play / Stop (and Space) |
| Previous / next song | big ‹ › (and P / N) |
| Go to start | ↩, or tap the first section block |
| Cycle | Vamp (loops the section playing) and Exit loop |
| Click on / off | **new big Click button** in the dock (and K) |
| Bar.beat, BPM, meter | the panel's position (BPM and meter are on Perform's song card) |

The suite checks Play, ‹ ›, Vamp, jump timing and Click on Perform, that Click turns the click on and off, and that the sidebar button hides and shows Perform's setlist.

**Pictures:**
- After: `after-top-show.png`, `after-top-perform.png`, `after-top-remote.png` at 1280, and `after-1024-top-*.png`.
- Before: `before-perform.png`, `before-remote.png`.

## 11. Truncation where there's room

**What changed**
- **Song title (editor):** the header is now a grid, and the title row spans its full width above the play and zoom controls. "Glassh…" → "Glasshouse". In a narrow header, the play and zoom controls move to their own row under the details instead of squeezing them into a column (`after-1024-editor.png`).
- **Search placeholder:** "Search songs" (was "Search songs, BPM…", cut to "Search songs, B"). The tooltip says it searches by name, BPM or key.
- **Key Commands subtitle:** on its own line under the title, in full: "Mac and Windows · stored on this computer".
- **Top display:** the song name takes the width it needs (up to 45% of the panel), and the progress bar gives up space first. The fit is redone every 400 ms as names change, not only every 3 s. With a 35-character name at 1280, the progress bar is at its minimum before the name truncates. The old LCD's "Glasshouse … 3:26 LEFT · VERS…" is gone (see 9).
- **Short section blocks:** a block too narrow for its name tries shorter forms: "Turn" → **"Tn"**, "Verse 2" → "V2", "Outro (rit.)" → "Out", "Intro pad" → "In", then the initial. If even that won't fit, the block shows no text; the name is in its tooltip. The sub-line goes "2 bars · Crunch" → "2 bars" → **"2"**. This applies to Perform's blocks and the song strip, and it's redone on resize.

**Tested:**

| Size | Song title | Search | Key Commands subtitle | Perform blocks | Song strip | Top display |
|---|---|---|---|---|---|---|
| 1280×800 | full | full | full | "Tn / 2", the rest full | full or shortened (none cut) | full |
| 1024×700 | full | full | full | "In / 8 bars", "Tn / 2" | short block empty, name in tooltip | Show: song, section, progress, position |

At 1024 on Perform, the bar is genuinely full: Setlist, Lock, the output pill and the search chip need the room. The panel keeps the song and section, and the position and status move to Perform's own big display (bars left, Play / Stop). Fitting that bar into 1024 would mean shrinking other top-bar items, which isn't in this list.

---

## Files
- `ui/1-arrange.html`
  - tokens, contrast fixes, the focus ring, the keyboard layer, the `<main>` landmark
  - the empty states, the sidebar button per page, Perform's Click button
  - the hero grid and the section short forms
- `ui/public/fix12.css`, `ui/public/fix12.js`: one top bar, the fit steps, the 11 px caption, the meter as a button
- `ui/public/ui.js`: dropdown chips are named
- `ui/public/look9.css`, `ui/public/ix10.css`, `ui/public/p15.css`, `ui/public/show9.js`: the dim theme token, the grip offset, the Key Commands header, the search placeholder
- `app-gui/MacDrop.mm`: `tabFocusesLinks` in the Mac app
- `docs/daw-conventions.md`: the arrow cursor and the Space-after-click rule, under Deliberate differences; the transport line now covers every page
- `tests/ui-a11y.js`, `tests/ui-keys.mjs`, `tests/ui-suites.mjs`, `.github/workflows/build.yml`
