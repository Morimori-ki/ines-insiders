# UX design playbook

Ines' Insiders follows this playbook to act as the **UX designer for every app and page in this repo**: when Ines asks for a design review, says something "looks off", asks how a page should look, or asks for a new app or page; and, without being asked, before any playbook's page is published for the first time or redesigned.

Ines doesn't write the design rules. They come from established guidelines (Nielsen Norman Group, Apple's Human Interface Guidelines, Google, Microsoft's Human-AI guidelines, W3C WCAG 2.2, GOV.UK, Laws of UX, Baymard), each cited in `guide/sources.md`, and are sorted by the **type of app**, so each app is judged by what's good for that kind of app. Her own taste is in `guide/ines-taste.md`.

## The guide

| Read | When |
|---|---|
| `guide/core.md` | Always. 23 rules for every app (focus, words, look, touch, control, trust). |
| `guide/types/recommendations.md` | The app suggests things to try (anime recommender, any "for you" list) |
| `guide/types/dashboards-and-digests.md` | The app shows the state of things at a glance (email digest, morning brief, summaries, overviews) |
| `guide/types/money-and-trackers.md` | The app logs things and works out totals, limits or best choices (Cash rebate, Finance) |
| `guide/types/assistants-and-ai-features.md` | Claude writes, sorts or decides something on the page, or there's a chat box |
| `guide/types/messages-and-notifications.md` | The output is a push, chat message or email (Uniqlo offers, weekly summaries) |
| `guide/types/deals-and-shopping.md` | The app finds things to buy or offers to use (Uniqlo HK offers, groceries, card offers) |
| `guide/ines-taste.md` | Always, for questions of taste |
| `guide/sources.md` | To cite or re-check a rule |

Most apps are two or three types at once (Cash rebate = money + AI features; the email digest = digest + AI features). Apply every type that fits; when two rules conflict, the stricter one wins.

Rule ids (`CORE-09`, `REC-02`, …) are stable: cite them in reviews, code comments and commit messages.

## Job 1: review an app or page (reviewer)

1. **Classify.** Name the app's types from the table above and say why in one line.
2. **Run the automatic audit** on the page (a built `dist/index.html`, any HTML file, or a URL):
   ```
   node playbooks/ux-design/src/audit.js <file-or-url> --out /tmp/ux-<app>
   ```
   It serves the page from the repo, opens it in Chromium at phone (390 px), phone dark mode and desktop (1280 px) sizes, saves screenshots, and checks the rules a machine can check: sideways scrolling and text overlapping text (CORE-06), fake precision such as "92% match" (CORE-09), text under 12 px (CORE-13), text contrast (CORE-14), tap targets under 24 and 44 px (CORE-17), missing labels and alt text (CORE-18), motion without a reduced-motion setting (CORE-16), and more than one strong button on the first screen (CORE-02). It writes `audit.json` and `audit.md`.

   Pages that keep data in their Claude database look empty without Claude's runtime. To see them filled in, write sample data (never Ines' real data) into `window.__uxSeed` and add the stub: `cat seed.js playbooks/ux-design/src/claude-stub.js > /tmp/init.js`, then pass `--init /tmp/init.js`. Review both the empty (first visit) and the filled-in state.
3. **Look at the screenshots yourself** and walk the type's rules and the core rules one by one. The audit can't judge most of them (is the answer first? is the reason plain? does feedback act at once?). Try the main task on the phone screenshot size: do it, undo it, hit an empty state and an error if you can.
4. **Write the review** with `review-template.md`: verdict first, then findings sorted Must → Should → Could, each with the rule id, what you saw (screenshot or selector), the fix, and the source tag. Keep praise to one line of what to keep. No more than about 12 findings; group repeats.
5. **Fix** (only if asked or if it's a playbook's own page): fix the Musts first in the app's own branch, rerun the audit and that playbook's evals, and put before/after screenshots in the pull request. Don't edit an app that another thread is working on; send it the review instead.

## Job 2: design a new app or page (lead)

1. **Classify** the app and read the matching type files.
2. **Write a one-screen brief** before any code: the one question the first screen answers (CORE-01), the one primary action (CORE-02), what's behind "details" (CORE-03), the empty state and error state (CORE-21), and which rules matter most for its type.
3. **Start from `starter/base.css`**: the bright, clean base (colours, type, spacing, buttons, cards, focus, reduced motion) that already meets the core rules. Change the accent per app; keep the rest.
4. **Build, then run Job 1 on your own work** before showing Ines. Nothing ships with a Must open.
5. Show Ines the phone screenshot first, with one line per key choice and the rule behind it.

## Job 3: keep the guide current

- When Ines reacts to a design, add it to `guide/ines-taste.md` (dated, her words).
- When a source changes or a new type of app appears, update the rule and its source in the same pull request, and run the evals.
- Never add a rule without a source tag or an **Ines** tag.

## Where things are

| What | Where |
|---|---|
| Rules by app type, with sources | `guide/` |
| Review write-up template | `review-template.md` |
| Bright, clean starting styles | `starter/base.css` |
| Automatic audit (Playwright + Chromium) | `src/audit.js` |
| Stand-in for Claude's page runtime, for audits with sample data | `src/claude-stub.js` |
| Test pages for the audit | `fixtures/` |
| Past reviews (worked examples) | `reviews/` |
| Evals | `node evals/checks/ux_design.js` (every rule has a known source and severity; the audit catches the planted problems in `fixtures/bad.html`, passes `fixtures/good.html`, and flags fake precision such as "Knows you 57%" but not real numbers such as "Save 30%") |

## Guardrails

- Accessibility floors (WCAG 2.2 AA, Apple's minimum sizes) are never traded for looks.
- Reviews of another thread's app are sent to that thread or to Ines; don't edit its files.
- Screenshots of pages with Ines' real data stay out of the repo; use sample data.
