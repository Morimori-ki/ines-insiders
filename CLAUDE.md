# Ines' Insiders

**One agent** for Ines' life: money, chores, work and learning. The agent does its work by following **playbooks**, one for each kind of job (cash rebate, finance, groceries, …). Whenever Ines asks for something in Claude, this file picks the playbook. Each playbook lives in `playbooks/<name>/`, with its instructions (`CLAUDE.md`), code, data, evals and page. One request can use several playbooks.

## Pick the playbook

| Ines asks about… | Playbook | Start with |
|---|---|---|
| Which credit card to use, a purchase to log, card caps, HSBC / Citi / Hang Seng offers and registrations, a card statement, rebates or miles | **Cash rebate** | `playbooks/cash-rebate/CLAUDE.md` |
| Spending and budget: logging a spend (card, cash, Octopus, FPS…), a receipt photo, where money went, monthly totals, budgets, anything unusual | **Finance** | `playbooks/finance/CLAUDE.md` |
| Uniqlo Hong Kong deals: sale and limited offers in her size (XS), what suits the Hong Kong weather, winter clothes to take back to the UK | **Uniqlo HK offers** | `playbooks/uniqlo-offers/CLAUDE.md` |
| Her email: what needs her, a summary or triage of the inbox, what the digest shows or skips | **Email digest** | `playbooks/email-digest/CLAUDE.md` |
| Grocery deals, shopping plan, which shops | **Groceries** *(planned, not built)* | Project doc `claude/grocery-agent-brief.md`; the morning brief already covers grocery deals |
| How a page or app looks or works: a design review, "this looks off", a new app or page, before any page is published or redesigned | **UX design** | `playbooks/ux-design/CLAUDE.md` |
| Anything else | No playbook yet | Answer normally. If it will recur, suggest it as a new playbook. |

When a request needs several playbooks (for example "can I afford this trip, and which card should I book it on?"), follow each one and give a single answer.

## Standing rules (from Project Ego's operating manual)

- **Finance:** facts only, no investment advice. Rebate answers say what the bank terms pay; they don't tell Ines to spend.
- **Email:** draft replies only. Never send, delete or label anything.
- **Never act for Ines** at a bank: no registering, paying, applying or logging in. Remind her and say exactly where to do it.
- **Verification:** try every reasonable source (official first, then 2–3 alternatives, other phrasings, extended search). If something still can't be confirmed, say in one line what was tried and why it failed. If sources conflict, say which ones disagree.
- **Who acts:** every open question is labelled `you` (only Ines can do it), `claude` (unconfirmed; the agent keeps checking) or `tip` (good to know).
- **UI:** clean and minimal, one focus per screen, answer first, details on demand. The UX design playbook holds the full, sourced rules; every new or redesigned page goes through its review first.

## Data

- Ines' real data (cards, purchases, registrations, statements) lives only in each playbook's private Claude page database, or in her own Supabase project for a playbook's installable app (locked to her login by Row Level Security). It is never committed here.
- Never ask for, store or commit a Supabase secret / service_role key. Only the public URL and publishable key go in an app's `config.js`.
- Playbooks can read each other's data. For example, Finance can read the Cash rebate purchase log.
- The repo holds code, rules, sample data and evals only.

## Adding a playbook

Create `playbooks/<name>/` with its `CLAUDE.md` (the jobs it handles and how to do each), its code and data, and its evals under `evals/`. Then add one row to the table above and one to the list below.

## Changing a playbook

1. Change its code or data.
2. Run its evals (its `CLAUDE.md` names the command). Don't publish if a check fails without a written reason.
3. Rebuild and republish its page.
4. Commit, push and open or update its pull request.

## Playbooks

| Playbook | What it does | Page | Status |
|---|---|---|---|
| `playbooks/cash-rebate` | Best card per purchase after fees; caps; seasonal and single-shop offers; registration tracking; statement checks (Hong Kong) | [Cash Rebate](https://claude.ai/artifact/BU4NBoQKwWFAknFNTW82yQ) | Live |
| `playbooks/finance` | Spending log (typed, receipt photos, Cash Rebate, statements), monthly totals in HK$ and £, budgets with alerts, repeating payments, unusual spending | [Finance](https://claude.ai/artifact/FNXrAFxnL4fSBnch6YLYH8) | Live |
| `playbooks/uniqlo-offers` | New Uniqlo HK sale and limited-offer items in XS, judged against the Hong Kong forecast and a UK winter; note every 3 days, only what's new | — (message) | Live |
| `playbooks/email-digest` | Last 24 hours of Gmail sorted into Needs you, Money and dates, Worth a look and Skipped; reply drafts, never sends | [Email digest](https://claude.ai/artifact/U1cqsjDMh1yGA6YKRQiPbR) | Live |
| `playbooks/ux-design` | UX designer for every app: sourced design rules by app type (recommendations, dashboards, money, AI features, messages, deals), reviews with an automatic audit, a bright clean starter style | — | New |
| `playbooks/groceries` | Grocery deals and shopping plan | — | Planned |
