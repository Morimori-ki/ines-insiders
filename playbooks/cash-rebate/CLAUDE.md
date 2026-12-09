# Cash rebate playbook (Hong Kong)

Ines' Insiders follows this playbook when Ines asks which card to use, wants a purchase logged, asks about caps, offers, registrations, rebates or miles, or sends a card statement.

## Her cards and data

- **Cards:** HSBC Red (Mastercard) · HSBC Visa Signature (RYC 5X on 賞世界) · Citi PremierMiles (Mastercard) · Hang Seng CUHK card (Visa, confirmed by Ines on 9 Dec 2026).
- **Two front ends, same screens:** the Claude page (below) and the installable app (`app/`, synced through Ines' own Supabase project, see `app/README.md`). Chat can't read the app's Supabase data yet; if she uses the app, ask her for a backup export (Wallet → Export backup).
- **Her data** in the Claude page lives in the page's database. The slug is `54c28ad5-49f5-4761-bcc8-5c4f3dbec353`; read and write it with the artifact database tools.
  - `me/profile`: `wallet`, `settings` (`mileValue`, `citiStatementDate`, `dccMarkup`, `networkSpread`) and `registrations` ({offer id: "YYYY-MM-DD"}).
  - `me/profile/tx/<id>`: one purchase, `{date, card, amount (HKD), currency: hkd|fx|dcc, fxCurrency, fxAmount, region: hk|overseas, channel: instore|online, category, merchant, payment: card|ewallet|ewallet_topup|octopus|billpay, source}`.
  - `me/profile/recon/<id>`: statement checks (predicted vs credited).
  - `config/rules`, `config/promos`, `config/flags`, `config/fxrates`: the shared rule data. The page uses whichever is newer, this repo's copy or the database's.
- **Mile value:** HK$0.10 unless `settings.mileValue` says otherwise.

## Jobs

### "Which card for …?"
1. Read `me/profile` and `me/profile/tx` and save them as `{ "profile": …, "tx": [...] }` in a scratch `state.json`.
2. Run `node playbooks/cash-rebate/src/cli.js recommend "<her words>" --state state.json`. You can also pass JSON for the purchase.
3. Answer with the winner and its net HK$ after fees. Give the runner-up only if it's close (within HK$5 or 10%). Add any warning, any offer she could register for first, and the DCC tip when abroad ("pay in local currency").
4. Ask before logging it unless she said to log it.

### "Log this" / "I paid …"
Write `me/profile/tx/<new id>` with the fields above, plus `source: "chat"`. Confirm in one line which card, the amount and the expected reward. A purchase the page has already logged must not be added twice; check same-day entries with the same amount first.

### "Did I register?" / "How far am I from …?"
- `cli.js offers --state state.json` gives registration and spend progress.
- `cli.js caps --state state.json` gives caps left.

Answer per offer: registered or not (and where to register, by when), then spend so far / target and the rebate.

### "I registered for X on <date>"
Update `me/profile.registrations[<offer id>]` (offer ids are in `data/promos.json`). Only write a date Ines gave.

### Statement
- In chat: read the statement, add missing purchases (`source: "statement"`), then run `cli.js predict --card <id> --from <cycle start> --to <statement date>`. Compare it with the rewards printed on the statement. Explain any gap with the crediting rules in `data/rules.json`; anything unexplained becomes a `claude` flag.
- Otherwise point her to the page's "Import a statement" button.

### Offers changed / "Is there an offer at …?"
Check the bank's own offer page first, then Mr Miles and Siu C flymiles, then a third source if they differ.
- Update `data/promos.json` (seasonal offers: `promos`; single shop: `merchantOffers`) or `data/rules.json`, with `sources` and a `flags` entry `{who, text}` for anything unconfirmed.
- Then follow "Changing code" below.

## Changing code

```
node evals/checks/cash_rebate.js              # must stay all-pass; add a hand-worked case for every rule change
node evals/independent/run_blind.js           # independent blind set (disagreements are explained in evals/independent/RESPONSE.md)
node playbooks/cash-rebate/app/build.js       # → page/dist/index.html (Claude page) and docs/cash-rebate/ (app)
```
Then republish `page/dist/index.html` to the slug above (the app updates through GitHub Pages), and commit and push to the branch `agent/01-card-rebate` (PR #2).

## Scheduled work

"Card rebate refresh" (Mon and Thu 09:17 HK) re-checks sources, cross-checks Mr Miles and Siu C flymiles, investigates statement mismatches, updates the `config/*` docs, opens a PR and reminds Ines about registrations and targets. It never changes her registrations or purchases.

## Guardrails

Facts, not advice. Bank terms decide what is paid. Never register, pay or log in at a bank for her.
