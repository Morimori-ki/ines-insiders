# Ines' Insiders

One agent for Ines' life: money, chores, work and learning. Whenever Ines asks for something in Claude, this file decides which folder does the work. Each folder under `agents/` is one area of work, with its own playbook (`CLAUDE.md`), data, code and evals. Folders don't talk to each other directly; this agent reads whichever folder a request needs, and can use several for one request.

## Route each request

| Ines asks about… | Folder | Start with |
|---|---|---|
| Which credit card to use, a purchase to log, card caps, HSBC / Citi / Hang Seng offers and registrations, a card statement, rebates or miles | `agents/01-card-rebate/` | `agents/01-card-rebate/CLAUDE.md` |
| Spending and budget: where money went, monthly totals, budgets *(planned)* | `agents/02-spending/` (not built) | Until built: the card purchase log in Cash Rebate is the only spending data |
| Grocery shopping: deals, shopping plan, which shops *(planned)* | `agents/03-groceries/` (not built) | Project doc `claude/grocery-agent-brief.md`; the morning brief already covers grocery deals |
| Anything else | No folder yet: answer normally. If it will recur, suggest it as the next folder. | — |

When a request spans folders (for example "can I afford this trip, and which card should I book it on?"), read each folder's playbook and answer once.

## Standing rules (from Project Ego's operating manual)

- **Finance:** facts only, no investment advice. Rebate answers say what the bank terms pay; they don't tell Ines to spend.
- **Email:** draft replies only. Never send, delete or label anything.
- **Never act for Ines** at a bank: no registering, paying, applying or logging in. Remind her and say exactly where to do it.
- **Verification:** try every reasonable source (official first, then 2–3 alternatives, other phrasings, extended search). If something still can't be confirmed, say in one line what was tried and why it failed. If sources conflict, say which ones disagree.
- **Who acts:** every open question is labelled `you` (only Ines can do it), `claude` (unconfirmed; the agent keeps checking) or `tip` (good to know).
- **UI:** clean and minimal, one focus per screen, answer first, details on demand.

## Data

- Ines' real data (cards, purchases, registrations, statements) lives only in each area's private Claude page database. It is never committed here.
- The repo holds code, rules, sample data and evals only.

## Changing code

1. Change the folder's code or data.
2. Run its evals (each playbook names the command). Don't publish if any check fails without a written reason.
3. Rebuild and republish its page (each playbook has the steps).
4. Commit to the folder's branch and push; open or update its pull request.

## Folders

New areas (up to about 10 more) are added the same way: one folder under `agents/` with its own `CLAUDE.md` playbook, data, evals and page, plus one row in the routing table above. Areas can share data: for example, spending can read the card purchase log.

| # | Folder | What it does | Page |
|---|---|---|---|
| 1 | `agents/01-card-rebate` | Best card per purchase after fees, caps, seasonal and single-shop offers, registration tracking, statement checks (Hong Kong) | [Cash Rebate](https://claude.ai/artifact/BU4NBoQKwWFAknFNTW82yQ) |
