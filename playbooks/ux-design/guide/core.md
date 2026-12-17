# Core rules: every app

These apply to every page, app and message in this repo, whatever its type. The app-type files add to them. Each rule has an id (cite it in reviews), what to check, and its sources (see `sources.md`).

Severity, used in reviews:
- **Must**: an accessibility floor or a rule that, broken, misleads or loses data. A page doesn't ship with one open.
- **Should**: clear best practice. Fix it unless there's a written reason.
- **Could**: polish.

## 1. Focus and layout

- **CORE-01 · Answer first.** The first screen answers the question the app exists for (which card, what's new, what to watch next) in one plain sentence or one big item, before any controls, history or settings. *Check:* cover everything below the first 600 px of a 390 px-wide phone; can you still tell the answer? *Must.* `[APPLE-CHART]` `[NNG-PROG]` **Ines**
- **CORE-02 · One focus per screen.** One primary action per screen, visually stronger than everything else. Secondary actions are quieter (text buttons, a menu). *Check:* count filled or coloured buttons on the first screen; more than one is a finding. *Should.* `[NNG-HEUR]` (8 Aesthetic and minimalist design) `[LAWS-UX]` (Hick's law, Von Restorff) **Ines**
- **CORE-03 · Details on demand.** Explanations, breakdowns, history and settings sit behind a tap ("Why?", "Details", a second screen), not on the main view. Never more than two levels deep. *Should.* `[NNG-PROG]` `[APPLE-CHART]`
- **CORE-04 · Few choices at once.** Keep a visible set of options small (about 3 to 7); group larger sets into named categories. *Should.* `[LAWS-UX]` (Hick's law, choice overload, Miller's law) `[APPLE-ML]` (multiple options: "avoid providing too many options")
- **CORE-05 · Group by space, not boxes.** Related things sit close together; unrelated things get more space between them. Use borders and cards only when space alone doesn't group clearly. *Could.* `[LAWS-UX]` (law of proximity, common region)
- **CORE-06 · Phone first, nothing cut off.** Works at 320 px wide with no sideways scrolling (except tables and charts, which may scroll inside themselves). Respects the iPhone safe areas. *Must.* `[WCAG22]` (1.4.10 Reflow)
- **CORE-07 · Familiar patterns.** Use controls people know (tabs, lists, toggles, a back button, a bottom sheet) before inventing new ones; the same thing looks and works the same on every screen and across Ines' apps. *Should.* `[NNG-HEUR]` (4 Consistency and standards) `[LAWS-UX]` (Jakob's law) `[APPLE-A11Y]` ("prefer system gestures")

## 2. Words

- **CORE-08 · Plain language.** Everyday words, active voice, sentences under 25 words, no internal jargon or code names ("engine", "pool", "weights", "embedding"). *Check:* read every label aloud; would a friend understand it with no context? *Should.* `[GOVUK-CLEAR]` `[NNG-HEUR]` (2 Match between the system and the real world)
- **CORE-09 · No fake precision.** Don't show a number the user can't act on or that the system can't stand behind: no "92% match", no scores to decimals, no "confidence 0.81". Say *why* in words ("Because you liked Frieren") or rank instead. Numbers are fine when they are real quantities the user cares about (money, dates, episodes, temperatures). *Must.* `[APPLE-ML]` (Confidence: "displaying '97% match' … doesn't communicate enough information"; Attribution: "avoid technical or statistical jargon") `[PAIR]` ("numeric confidence indicators are risky") **Ines**
- **CORE-10 · Buttons say what happens.** A button's label is the action and its object ("Save card", "Show 3 more"), not "OK", "Submit" or an icon alone. *Should.* `[APPLE-ML]` (feedback options that describe consequences) `[HAX]` (G16 Convey the consequences of user actions)
- **CORE-11 · Specific status messages.** Loading and error text says what's happening and what to do next ("Checking this week's Uniqlo sale…", "Couldn't reach Gmail. Try again"), never just "Loading…" or "Error". *Should.* `[APPLE-GENAI]` (specific, reassuring feedback) `[NNG-HEUR]` (1 Visibility of system status, 9 Recover from errors)

## 3. Look: bright and clean

- **CORE-12 · Bright, calm base.** White or near-white background, near-black text, one accent colour for the primary action and selection, and at most two meaning colours (for example red for "act now", amber for "money / dates"). Generous white space. No decorative textures, heavy borders, drop shadows used as decoration, or gradients behind text. Dark mode is supported but light is the default. *Should.* **Ines** ("bright, super clean") `[NNG-HEUR]` (8 Aesthetic and minimalist design) `[LAWS-UX]` (aesthetic-usability effect)
- **CORE-13 · Readable type.** Body text 16–17 px (iOS default is 17 pt), nothing below 12 px, line height about 1.5, line length 45–75 characters. One font family (the system font is fine), two or three sizes, two weights. *Should.* `[APPLE-A11Y]` (17 pt default, 11 pt minimum; thin weights need bigger sizes)
- **CORE-14 · Contrast floor.** Text at least 4.5:1 against its background (3:1 for 24 px+, or 19 px+ bold); icons, input borders, focus rings and chart lines at least 3:1. Check light and dark modes. *Must.* `[WCAG22]` (1.4.3, 1.4.11) `[APPLE-A11Y]`
- **CORE-15 · Never colour alone.** Every state shown in colour (good / bad, over budget, new) also has a word, icon or shape. *Must.* `[WCAG22]` (1.4.1 Use of color) `[APPLE-A11Y]` `[NNG-DASH]`
- **CORE-16 · Calm motion.** Motion only to show a change (something added, moved, opened), short (under about 300 ms), and switched off under `prefers-reduced-motion`. Nothing blinks, auto-plays or auto-dismisses on a timer. *Should.* `[APPLE-A11Y]` (Reduce Motion, time-boxed elements) `[WCAG22]` (2.2.2 Pause, stop, hide)

## 4. Touch and keyboard

- **CORE-17 · Big enough to tap.** Every tappable thing is at least 44 × 44 px (Apple's default; Android asks 48 dp), with at least 8 px between neighbours. 24 × 24 px is the absolute legal floor and only for dense, secondary controls. *Must* below 24 px, *Should* below 44 px. `[APPLE-A11Y]` `[ANDROID-TARGET]` `[WCAG22]` (2.5.8) `[WCAG-TARGET]` `[LAWS-UX]` (Fitts's law)
- **CORE-18 · Works without a mouse or swipe.** Every action has a visible button (swipe is a shortcut, never the only way); keyboard focus is visible; form fields have labels. *Must.* `[APPLE-A11Y]` (alternatives to gestures) `[WCAG22]` (2.1.1, 2.4.7, 3.3.2)

## 5. Control, errors and trust

- **CORE-19 · Show the system's state.** After every tap something visibly changes within 400 ms (a pressed state, a spinner, the item moving). Say when data was last updated ("Updated 08:02"). *Should.* `[NNG-HEUR]` (1 Visibility of system status) `[LAWS-UX]` (Doherty threshold)
- **CORE-20 · Undo beats "Are you sure?".** Reversible actions happen at once with an Undo. Irreversible or costly ones (delete, pay, send, register) ask first and name the consequence. *Must* for irreversible actions. `[NNG-HEUR]` (3 User control and freedom, 5 Error prevention) `[APPLE-GENAI]` (get permission before irreversible tasks) `[WCAG22]` (3.3.4)
- **CORE-21 · Good empty and error states.** A screen with no data says why and what to do ("Rate 3 shows to get picks"); errors say what went wrong in plain words and keep what the user typed. *Should.* `[NNG-HEUR]` (9) `[APPLE-ML]` (limitations: "suggest alternative ways … instead of showing no results")
- **CORE-22 · Say where data comes from.** Any number or claim the app didn't get from the user says its source and date on demand (a "Source" link, "from HSBC terms, 12 Dec"). Anything unconfirmed is labelled as such. *Should.* `[PAIR]` (name data sources) **Ines** (verification rule)

- **CORE-24 · Say each thing once.** No fact appears twice on a screen: not as a count and a list, a chart and a table, or a heading and its first line. If a count, chart or summary only repeats what the items below already show, remove it. *Should.* **Ines** ("never repeated information") `[NNG-HEUR]` (8 Aesthetic and minimalist design: every extra unit of information competes with the relevant ones) `[APPLE-CHART]` (not every collection of data needs a chart)

## 6. End well

- **CORE-23 · Finish with a clear end.** After the main task, show that it's done and what (if anything) comes next; don't end on a spinner or an unexplained blank screen. *Could.* `[LAWS-UX]` (peak-end rule, goal-gradient)
