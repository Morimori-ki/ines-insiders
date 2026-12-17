# Money, trackers and logging apps

**What it is:** the app records things she does and works out totals, limits and best choices: Cash rebate, Finance, budgets, habit or spending logs.

**What matters most:** numbers are right, clear and traceable; logging is fast; nothing costly happens without her say.

## Rules

- **FIN-01 · The answer is a decision in words, with the money.** "Use HSBC Red: HK$12.40 back" beats a table of every card. Show the runner-up only when it's close. *Must.* `[CORE-01]` `[APPLE-ML]` (convey confidence as actionable suggestions: "This is a good time to buy")
- **FIN-02 · Amounts are exact, consistently formatted and labelled.** Currency on every amount (HK$, £), thousands separators, the same decimals everywhere (whole dollars unless cents matter), negative amounts with a minus sign or word (not colour alone). *Must.* `[NNG-HEUR]` (4 Consistency) `[CORE-15]`
- **FIN-03 · Show how a number was worked out, on demand.** Every total, reward or forecast has a "How?" that shows the inputs and the rule used (rate, cap, fee), and the source of the rule with its date. *Must.* `[PAIR]` ("don't say 'what' without saying 'why' in a high-stakes scenario") `[CORE-22]` `[HAX]` (G11 make clear why the system did what it did)
- **FIN-04 · Facts, not advice; flag what's unconfirmed.** Say what the terms pay or what was spent; don't push spending or investing. Anything not confirmed from an official source is visibly marked and says who checks it (you / claude / tip). *Must.* **Ines** (standing finance rule) `[APPLE-GENAI]` (minimise hallucinations; avoid AI content where it could misinform and harm)
- **FIN-05 · Logging takes one line.** A single text field that accepts natural input ("lunch 85 octopus"), with smart defaults (today, the usual card) and the parsed result shown for a quick check before saving. *Should.* `[LAWS-UX]` (Tesler's law: the app absorbs the complexity) `[NNG-HEUR]` (6 Recognition rather than recall, 7 Flexibility)
- **FIN-06 · Check before saving, undo after.** Show what will be saved (amount, card, category) before it's final; after saving, offer Undo and let her edit any entry. Prevent duplicates by warning on a same-day, same-amount entry. *Must.* `[WCAG22]` (3.3.4 Error prevention: legal, financial, data) `[NNG-HEUR]` (3, 5)
- **FIN-07 · Never act at the bank for her.** Registering, paying or applying is a reminder with a link to where she does it, never a button that does it. *Must.* **Ines** `[APPLE-GENAI]` (avoid actions that are hard to undo, like purchases) `[HAX]` (G16 consequences)
- **FIN-08 · Limits and progress in words and a bar.** Budgets and spend targets show "HK$1,200 of HK$6,000 · HK$4,800 to go by 31 Dec" with a simple horizontal bar; over-limit uses a word ("Over by HK$200") and an icon, not just red. *Should.* `[NNG-DASH]` (length is the most accurate cue; use bullet bars, not gauges) `[LAWS-UX]` (goal-gradient effect) `[CORE-15]`
- **FIN-09 · Alerts are rare and specific.** Only alert on something she would act on (over budget, offer ends this week, duplicate charge), and say exactly what and by when. *Should.* `[NNG-PUSH]` `[NNG-TXN]`
- **FIN-10 · Numbers line up.** Right-align amounts in lists and use tabular figures (`font-variant-numeric: tabular-nums`) so columns can be compared. *Could.* `[NNG-HEUR]` (8)
- **FIN-11 · Private by default.** Real data stays in her own database; screens that could be seen over her shoulder (totals, card numbers) don't need to show full detail; never show full card numbers. *Should.* `[APPLE-GENAI]` (privacy: minimise data, be transparent)

## Common mistakes to flag

A comparison table instead of a decision (FIN-01) · amounts without currency or with mixed decimals (FIN-02) · a reward with no way to see how it was worked out (FIN-03) · red/green as the only signal (CORE-15) · a "Register" button that implies the app will do it (FIN-07) · gauges or donuts for budgets (FIN-08).
