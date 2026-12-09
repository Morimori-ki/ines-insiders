# Finance playbook (spending and budget)

Ines' Insiders follows this playbook when Ines asks where her money went, wants a spend logged (card, cash, Octopus, FPS, PayMe…), sends a receipt photo or a card statement for spending, asks about budgets, or asks what's unusual. "Which card should I use?" stays with **Cash rebate**; one request can use both.

## Her data

- **The Finance page** holds it: slug `74619226-e9b2-475f-b589-b3e51e2d4b8b` ([Finance](https://claude.ai/artifact/FNXrAFxnL4fSBnch6YLYH8)). Read and write it with the artifact database tools.
  - `me/profile`: `settings` = `fx` ({GBP: HK$ per £1, date, source}), `budgets` ({total?: HK$, <category>: HK$} a month), `repeats` ([{id, name, amount, currency, category, method, card?, day, from "YYYY-MM", until?}]).
  - `me/profile/tx/<id>`: one entry, fields in the header of `src/engine.js`.
- **Categories, payment methods and card names:** `data/categories.json`. Use only those ids.
- **Money rules** (also in `src/engine.js`):
  - Spending = spends minus refunds. Top-ups (card → Octopus, PayMe…) and cash taken out are moves between her own pots, so they're left out; what she spends from the pot counts instead.
  - Totals are in HK$, with £ beside them: an entry paid in £ keeps its own amount; everything else is HK$ ÷ `fx.GBP`.
  - Repeating payments are added on their day each month, unless a logged entry already covers them.

## Where entries come from

| Source | How | `source` |
|---|---|---|
| Typed on the page, or a receipt photo the page reads with Claude | Log tab | `page`, `receipt` |
| Chat ("lunch 85 octopus", a receipt photo, "I paid rent") | "Log this" below | `chat` |
| Cash Rebate purchases | "Copy from Cash Rebate" below, or her Cash Rebate backup file on the Set up tab | `cash-rebate` (id `cr-<Cash Rebate id>`) |
| A card statement (PDF/CSV) | Set up tab, or in chat ("Statement" below) | `statement` |
| Repeating payments | Set up tab; added by the engine, never stored | `repeat` |

## Jobs

Before any job that reads her data: read `me/profile` and every `me/profile/tx` document, and save them as `{ "profile": …, "tx": [...] }` in a scratch `state.json`. Use Hong Kong's date for today.

### "Log this" / "I spent …" / a receipt photo
1. Text: `node playbooks/finance/src/cli.js parse "<her words>" --state state.json`. A photo: read it yourself (shop, date, total, currency, how paid).
2. Fill what's missing with defaults: date today, kind `spend`, method `card`, category from the reader or `other`. Ask only if the amount is missing or the currency isn't HKD and there's no `fx` rate for it.
3. Check for the same date, amount and shop already in `tx` (often already copied from Cash Rebate). If there is one, say so and don't add it.
4. Write `me/profile/tx/<new id>` with `source: "chat"` (or `"receipt"`). Confirm in one line: amount, category, how paid, date. If a budget for that category is now `near` or `over`, add that in one more line.

### "How much did I spend …?" / "Where did my money go?"
`cli.js month [YYYY-MM] --state state.json`. Answer first with the total in HK$ and £ and the change from last month, then the top 3 categories with their change. Offer the page's Month tab for the rest.

### Budgets: "How am I doing?" / "Set my dining budget to 4,000"
- Status: `cli.js budgets --state state.json`. Lead with anything `over`, `near` or `pace`, then what's left per day.
- Setting one: update `me/profile.settings.budgets[<category or total>]` (HK$ a month) with the version you just read. Only amounts Ines gave.

### "Anything odd?"
`cli.js unusual --state state.json`. Each item has `who`: `you` (only she can check it: a duplicate, a price rise, money in a pot that isn't logged as spent) or `tip`. Never delete a duplicate yourself; tell her which two entries they are.

### Copy from Cash Rebate
1. Read the Cash Rebate page's purchases (slug `54c28ad5-49f5-4761-bcc8-5c4f3dbec353`, collection `me/profile/tx`) into `cash-rebate-state.json` as `{ "tx": [...] }`.
2. `cli.js from-cash-rebate cash-rebate-state.json --state state.json` prints the ones not yet in Finance (ids `cr-<id>`, so copying twice never doubles them).
3. Write them to `me/profile/tx/<id>`, at most 50 per call, 2 seconds apart.
4. If the Cash Rebate page has none (she may use the installable app, whose data chat can't read yet), ask her for a Cash Rebate backup (Wallet → Export backup) and use that file's `tx`.

### Statement
Read the statement, list purchases and refunds (skip payments, fees, interest, rewards). Save them as `[{date, hkd, merchant, refund}]` in `lines.json` and run `cli.js match lines.json --card <card id> --state state.json` (same HK$ amount ±HK$1 or 1%, within 3 days, same card). Add only the new ones (`source: "statement"`, `method: "card"`, `card`). Say how many were already logged and how many you added. A statement Ines also wants checked for rewards goes to **Cash rebate** too.

### Weekly summary (scheduled)
`cli.js weekly --state state.json`, after refreshing `fx.GBP` (official or widely used source first; on a conflict, say which sources disagree) and copying any new Cash Rebate purchases. Send a short message only:
1. Last week's spending (HK$ and £) vs the week before, and the top 3 categories.
2. The month so far (HK$ and £), with all of last month (`month.prev`) beside it.
3. Budget alerts, then `unusual` items, each labelled `you` or `tip`.
4. Nothing to say → one line: total and "budgets on track".

## Changing code

```
node evals/checks/finance.js           # must stay all-pass; add a hand-worked case for every rule change
node playbooks/finance/page/build.js   # → page/dist/index.html
```
Then republish `page/dist/index.html` to the slug above, and commit and push to the branch `agent/02-finance`. The page also inlines the Cash rebate reader (`playbooks/cash-rebate/src/parse.js`), so rebuild and republish Finance after that file changes.

## Guardrails

Facts, not advice: totals, budgets she set and things worth a look; never tell her what to cut or how to invest. Never pay, transfer or log in at a bank for her. Real entries live only in the page's database; the repo holds sample data only (`data/sample_state.json`).
