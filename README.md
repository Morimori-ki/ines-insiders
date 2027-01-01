# Ines' Insiders

A personal AI agent built on Claude. It handles everyday jobs (money, chores, work and learning) by following **playbooks**, one per job.

## Playbooks

| Playbook | What it does | Status |
|---|---|---|
| [Moolah (cash rebate)](playbooks/cash-rebate/) | Picks the credit card that earns the most for a purchase in Hong Kong, after fees, caps and bank offers | Live · [open the app](https://morimori-ki.github.io/ines-insiders/cash-rebate/) |
| [Leftover money counter](playbooks/leftover-currency/) | Counts foreign notes and coins from a photo and converts the total | Live · [open the app](https://claude.ai/artifact/SYZ9gQYnFqHbfAMgnMDD79) (needs a Claude sign-in) |
| Finance | Tracks where money goes, with a weekly spending summary to stay on budget | Planned |
| Groceries | Deals and a weekly shopping plan | Planned |

## How it works

- **`CLAUDE.md`** is the agent. It reads each request and picks the playbook for it.
- **`playbooks/<name>/`** holds one playbook: its instructions (`CLAUDE.md`), code, data and app.
- **`evals/`** holds the tests each playbook must pass before it ships.

## Project structure

```
CLAUDE.md              the agent: routing and standing rules
playbooks/
  cash-rebate/         instructions, rules engine, card data, app
  leftover-currency/   instructions, counting rules, rates, app
evals/
  checks/              automated tests
  test_sets/           hand-worked expected answers
  independent/         blind review by a separate model
docs/                  published apps (GitHub Pages)
```

## Running the tests

Requires Node 18+.

```bash
node evals/checks/cash_rebate.js
node evals/checks/leftover_currency.js
```

## Privacy

The repo contains code, public bank terms and made-up sample data only. Personal data stays in each app's private storage and is never committed.
