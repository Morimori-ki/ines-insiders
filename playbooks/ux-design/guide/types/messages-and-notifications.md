# Messages and notifications

**What it is:** output that arrives as a push notification, chat message or email instead of a page: the Uniqlo offers note, the weekly finance summary, the morning brief, refresh reminders.

**What matters most:** it's worth the interruption, readable on a lock screen, and complete enough to act on.

## Rules

- **MSG-01 · Only send what's worth an interruption.** Send when there's something new or actionable; stay silent otherwise. *Must.* `[NNG-PUSH]` (only relevant content) `[NNG-TXN]` (reserve notifications for timely, important content) `[APPLE-ML]` (proactive features need a higher bar)
- **MSG-02 · The first line is the point.** The first line (the part a lock screen shows, about 40 to 60 characters) says what happened and why it matters: "3 new XS sale coats, from HK$299". No greeting first. *Must.* `[NNG-TXN]` (summarise the purpose in the headline)
- **MSG-03 · Short but complete.** Include what's needed to act without opening anything else: amounts, dates, end dates, where to go. *Should.* `[NNG-TXN]` (concise but includes dates, details and next steps)
- **MSG-04 · Group, don't burst.** One message per run, grouped by theme, rather than one per item. *Should.* `[NNG-PUSH]` (avoid bursts; combine several notifications)
- **MSG-05 · Labelled sections and who acts.** In longer messages, short bold section labels and each open item labelled `you`, `claude` or `tip`. *Should.* **Ines** (who-acts rule) `[NNG-PROG]`
- **MSG-06 · Easy to change or stop.** Say in one line how to change what she gets ("Reply 'fewer coats' to change this"). *Could.* `[NNG-PUSH]` (easy to turn off) `[HAX]` (G17 global controls)
- **MSG-07 · Link to the page for detail.** A message is the summary; the page holds the detail. *Could.* `[NNG-PROG]`

## Common mistakes to flag

"Here's your update!" as the first line (MSG-02) · a message when nothing changed (MSG-01) · five separate pushes (MSG-04) · prices without currency or end dates (MSG-03, FIN-02).
