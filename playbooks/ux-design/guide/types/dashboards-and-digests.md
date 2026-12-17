# Dashboards and digests

**What it is:** the app gathers information and shows the state of things at a glance, usually refreshed on a schedule: the email digest, the morning brief, weekly summaries, a finance overview.

**What matters most:** the answer to "do I need to do anything?" in the first few seconds, then the detail in order of importance.

## Rules

- **DASH-01 · The first two lines give what she needs.** Top of the page: within the first two lines she knows what the page covers and whether anything needs her. The published default is one summary sentence ("2 emails need you today"). **Ines' digests:** a plain title with the date ("Email brief · 17 Dec") and one line of scope ("53 emails from the last 24 hours"), then the "Needs you" items straight after; no summary counts that repeat the sections. *Must.* `[APPLE-CHART]` (descriptive headline or summary, e.g. "Chance of light rain in the next hour") `[CORE-01]` `[CORE-24]` **Ines**
- **DASH-02 · Sort by what needs action.** Sections go from "needs you" to "good to know" to "skipped"; inside a section, most important or soonest first. Empty sections collapse to one line ("Nothing needs you"). *Must.* `[NNG-HEUR]` (8 minimalist design) `[LAWS-UX]` (serial position effect) `[NNG-PROG]`
- **DASH-03 · Each item is one line you can act on.** Who or what, the gist, the action or date, in one line; details expand on tap. *Should.* `[NNG-TXN]` (purpose first; concise but complete) `[NNG-PROG]`
- **DASH-04 · Show freshness.** Say when it was last updated and give a Refresh; if a source couldn't be read, say which one rather than silently showing less. *Should.* `[NNG-HEUR]` (1 Visibility of system status) `[CORE-22]`
- **DASH-05 · Chart only when it tells something.** Use a chart to show a trend or comparison that matters, with a plain-language headline above it saying what to notice ("Food spending is up 20% on last month"). Otherwise use a number or a short list. *Should.* `[APPLE-CHART]` (use a chart to highlight; descriptive text; data may suit a list or table better)
- **DASH-06 · Bars and lines, not pies or gauges.** Bars for comparing categories (sorted by size), lines for change over time. Avoid pies, donuts, gauges, treemaps and 3D. A single big number with a comparison ("HK$4,210, HK$300 less than November") often beats a chart. *Should.* `[NNG-DASH]` `[APPLE-CHART]` (prefer common chart types)
- **DASH-07 · Colour marks meaning, not quantity.** Use one neutral colour for data and the accent only for the thing to notice; never encode amounts in colour shades; label lines directly instead of using a legend where possible. *Should.* `[NNG-DASH]` (colour is not perceived as ordered) `[WCAG22]` (1.4.1) `[CORE-15]`
- **DASH-08 · Same look for the same data.** A metric looks the same on every screen it appears on (same chart type, colour, units). *Could.* `[APPLE-CHART]` (consistency and continuity across charts)
- **DASH-09 · Charts are accessible.** Every chart has a text equivalent (its headline plus values on tap or in a table) and works for screen readers. *Must.* `[APPLE-CHART]` (make every chart accessible) `[WCAG22]` (1.1.1)
- **DASH-10 · Done means gone.** Items she has handled can be ticked off and leave the "needs you" list (with Undo). *Could.* `[NNG-HEUR]` (3 User control and freedom) `[LAWS-UX]` (Zeigarnik effect)

## Layout pattern

1. Title with the date ("Email brief · 17 Dec") + one scope line ("53 emails from the last 24 hours · Updated 08:02 · Refresh").
2. "Needs you" (red mark + word), one-line items with an action.
3. "Money and dates" / "Good to know", collapsed after the first few.
4. "Skipped" collapsed, count only.

## Common mistakes to flag

Counts, bars or summaries that repeat what the sections show (CORE-24) · the answer below the first two lines (DASH-01) · equal weight for every section (DASH-02) · pie or donut charts (DASH-06) · status shown by a coloured dot alone (CORE-15) · no "last updated" (DASH-04).
