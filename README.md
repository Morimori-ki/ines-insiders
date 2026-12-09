# Ines' Insiders

A personal AI agent built on Claude. It handles everyday jobs (money, chores, work and learning) by following **playbooks**, one per job.

## Playbooks

| Playbook | What it does | Status |
|---|---|---|
| [Cash rebate](playbooks/cash-rebate/) | Picks the credit card that earns the most for a purchase in Hong Kong, after fees, caps and bank offers | Live · [open the app](https://morimori-ki.github.io/ines-insiders/cash-rebate/) |
| Finance | Spending log, monthly totals in HK$ and £, budgets with alerts, unusual spending | Live: `playbooks/finance` |
| [Uniqlo HK offers](playbooks/uniqlo-offers/) | A note every 3 days of new sale and limited-offer items in your size that suit the Hong Kong weather or a UK winter | Live: `playbooks/uniqlo-offers` |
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
```

## Privacy

The repo contains code, public bank terms and made-up sample data only. Personal data stays in each app's private storage and is never committed.
