# Finance

Where did my money go? Type what you spent, e.g. "lunch 85 octopus", or upload a receipt photo, and Finance files it by category and how you paid. Totals are in Hong Kong dollars with pounds beside them.

## Features

- **One-line logging:** amount, what for and how you paid, in any order ("taxi 68 cash yesterday", "£12.50 Pret card", "FPS 15000 rent 1/12"). Receipt photos are read by Claude.
- **Every way you pay:** cards, cash, Octopus, FPS, PayMe, AlipayHK, WeChat Pay. Top-ups and cash withdrawals are moves between your own pots, so they aren't counted twice.
- **Month by month:** totals by category and by payment method, each against last month.
- **Budgets with alerts:** per category or overall; warns when one is nearly used, over, or on course to go over. Fixed monthly charges count once in the projection.
- **Worth a look:** duplicates, subscriptions you haven't listed, price rises, unusually large spends, and top-ups that aren't matched by logged spending.
- **Repeating payments:** rent, phone and subscriptions are added on their day each month, unless you've logged them already.
- **Brings in spending** from Cash Rebate and from card statements, skipping anything already logged.

## How it works

| Part | File |
|---|---|
| Totals, budgets, repeating payments, checks, statement matching | `src/engine.js` |
| Reads a typed line (uses the Cash rebate reader for amount, currency and shop) | `src/parse.js` |
| Categories, payment methods, cards | `data/categories.json` |
| Page | `page/template.html` → `page/build.js` → `page/dist/index.html` |
| Command line, used by the agent in chat | `src/cli.js` |

## Development

```bash
node evals/checks/finance.js                      # tests (hand-worked expected answers)
node playbooks/finance/page/build.js               # build the page
node playbooks/finance/src/cli.js weekly           # weekly summary on the sample data
node playbooks/finance/src/cli.js parse "taxi 68 cash yesterday"
```

## Disclaimer

Finance reports your own spending and the budgets you set. It isn't financial advice.
