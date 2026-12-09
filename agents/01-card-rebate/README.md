# 01 · Card rebate agent (Hong Kong)

Tells me which of my credit cards to use for a purchase so I get the most back, keeps track of monthly and yearly caps, and makes sure I register for seasonal bank offers and reach their spend targets.

**Live page:** a private Claude page ("Cash Rebate"). This folder holds its code, data and evals.

## What it does

| Job | How |
|---|---|
| Rank cards for a purchase | `src/engine.js` scores each card in the wallet: base rate, bonuses (non-stacking groups), caps left, expiry, exclusions, then subtracts every fee line: the card's foreign-currency fee (1.95% on all four cards), the Visa or Mastercard exchange-rate spread for that currency, or for HKD charged abroad the 1% cross-border fee plus the DCC markup (~3%, editable). Miles are valued at a mile value I set. At an overseas till it also shows how much paying in local currency saves versus accepting HKD. |
| Describe, don't fill in | One box: "¥12,000 dinner in Osaka, Apple Pay". `src/parse.js` reads amount, currency, place, merchant, channel, category and payment instantly on the device; Enter asks Claude to double-check. Fields sit behind an editable summary. Log it with one tap under the recommended card, with undo. |
| Remember my cards and spending | The page saves the wallet, settings and every purchase privately in its own database. Statements (PDF or CSV) can be imported and replace hand-logged entries. |
| Bank crediting rules | Each bank credits whole units differently: HSBC $1 RC per full HK$250 per multiplier with the leftover carried to the next purchase; Hang Seng drops fractions under $1; Citi rounds to whole points. `creditFor` / `predictCredited` model this so predictions match what the app and statement show. |
| Statement check | Importing a statement reads the rewards the bank says were earned and compares them with the agent's prediction for that period. Each check is saved; the twice-weekly task investigates mismatches. This is the real-world accuracy metric. |
| Track caps | Caps are worked out by replaying the spend log, per pool and period (calendar month, year, statement cycle, offer). |
| Seasonal offers | `data/promos.json` lists each offer's period, phases, registration, and spend requirements. The page shows registration status, progress, the weekly pace needed, and alerts. |
| Stay current | A scheduled task re-checks Mr Miles, Siu C flymiles and the banks twice a week. It cross-checks the sources, confirms any difference with a third source, flags anything it cannot confirm, and sends me reminders. |

## Cards covered (my wallet)

HSBC Red · HSBC Visa Signature (RYC 5X on 賞世界) · Citi PremierMiles · Hang Seng CUHK affinity card.

## Guardrails

- Facts about rebates, not financial advice. Bank terms decide what is paid.
- Every rule and offer has its sources and a verified date. Disagreements between sources are shown as flags, never silently resolved.
- Never registers, pays or applies for anything. It reminds me; I act.
- Real transactions live only in the private page database, never in this repo.

## Evals

`node evals/checks/card_rebate.js` runs hand-worked purchases, seasonal-offer scenarios, bank-crediting cases and description-reading cases (expected values calculated by hand from the published terms, not by the engine). Real-world accuracy comes from statement checks: predicted vs credited rewards, recorded per statement in the page.

| Version | Best-card accuracy | Checks passed | Notes |
|---|---|---|---|
| 2026-12-09 | 22/22 | 95/95 | First version. |
| 2026-12-09 (b) | 26/26 | 114/114 | Fees itemised; DCC; Visa vs Mastercard exchange-rate spreads. |
| 2026-12-09 (d) | 26/26 | 181/181 | Bank crediting rules (12 crediting checks); statement check. |
| 2026-12-09 (c) | 26/26 | 168/168 | Describe-first logging: instant reader reads 55/55 hand-labelled fields across 15 descriptions. |

## Known gaps

- RYC designated-merchant lists (supermarkets, shopping, entertainment) are not encoded, so Visa Signature's extra 1.2% there is not counted.
- Red's online/merchant offers end 31 Dec 2026; 2027 terms unknown.
- Siu C flymiles has not been located yet, so cross-checking uses Mr Miles, bank pages and MoneyHero/MoneySmart.
- FX conversion in "Describe it" uses Claude's estimate of the rate.
- Visa and Mastercard spreads default to 0 until measured (twice-weekly task) or set by hand; neither network offers a free rates feed.
- The DCC markup is a typical figure (HKMA: about 1.5%–4%); the real one is set by the merchant's provider.

## Build the page

```
node agents/01-card-rebate/page/build.js   # → page/dist/index.html (engine + data inlined)
```

## Independent review (9 Dec 2026)
Two separate reviewers checked terms and calculations. See `evals/independent/RESPONSE.md` for the findings, the fixes and what is still open.
