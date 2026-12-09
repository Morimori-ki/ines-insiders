# 01 · Card rebate agent (Hong Kong)

Tells me which of my credit cards to use for a purchase so I get the most back, keeps track of monthly and yearly caps, and makes sure I register for seasonal bank offers and reach their spend targets.

**Live page:** a private Claude page ("Which Card"). This folder holds its code, data and evals.

## What it does

| Job | How |
|---|---|
| Rank cards for a purchase | `src/engine.js` scores each card in the wallet: base rate, bonuses (non-stacking groups), caps left, expiry, exclusions, then subtracts FX (1.95%) or HKD-abroad (1%) fees. Miles are valued at a mile value I set. |
| Remember my cards and spending | The page saves the wallet, settings and every purchase privately in its own database. Statements (PDF or CSV) can be imported and replace hand-logged entries. |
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

`node evals/checks/card_rebate.js` runs 22 hand-worked purchases and 4 seasonal-offer scenarios (expected values calculated by hand from the published terms, not by the engine).

| Version | Best-card accuracy | Checks passed | Notes |
|---|---|---|---|
| 2026-12-09 | 22/22 | 95/95 | First version. Known gaps below. |

## Known gaps

- RYC designated-merchant lists (supermarkets, shopping, entertainment) are not encoded, so Visa Signature's extra 1.2% there is not counted.
- Red's online/merchant offers end 31 Dec 2026; 2027 terms unknown.
- Siu C flymiles has not been located yet, so cross-checking uses Mr Miles, bank pages and MoneyHero/MoneySmart.
- FX conversion in "Describe it" uses Claude's estimate of the rate.

## Build the page

```
node agents/01-card-rebate/page/build.js   # → page/dist/index.html (engine + data inlined)
```
