# Ines' Insiders

**One agent** for Ines' life: money, chores, work and learning. The agent does its work by following **playbooks**, one for each kind of job (cash rebate, finance, groceries, …). Whenever Ines asks for something in Claude, this file picks the playbook. Each playbook lives in `playbooks/<name>/`, with its instructions (`CLAUDE.md`), code, data, evals and page. One request can use several playbooks.

## Pick the playbook

| Ines asks about… | Playbook | Start with |
|---|---|---|
| Which credit card to use, a purchase to log, card caps, HSBC / Citi / Hang Seng offers and registrations, a card statement, rebates or miles | **Cash rebate** | `playbooks/cash-rebate/CLAUDE.md` |
| Spending and budget: where money went, monthly totals, budgets | **Finance** *(planned, not built)* | Until built: the purchase log in the Cash Rebate page is the only spending data |
| Grocery deals, shopping plan, which shops | **Groceries** *(planned, not built)* | Project doc `claude/grocery-agent-brief.md`; the morning brief already covers grocery deals |
| What leftover foreign cash is worth, a photo of notes and coins to count | **Leftover currency** | `playbooks/leftover-currency/CLAUDE.md` |
| Anything else | No playbook yet | Answer normally. If it will recur, suggest it as a new playbook. |

When a request needs several playbooks (for example "can I afford this trip, and which card should I book it on?"), follow each one and give a single answer.

## Standing rules (from Project Ego's operating manual)

- **Finance:** facts only, no investment advice. Rebate answers say what the bank terms pay; they don't tell Ines to spend.
- **Email:** draft replies only. Never send, delete or label anything.
- **Never act for Ines** at a bank: no registering, paying, applying or logging in. Remind her and say exactly where to do it.
- **Verification:** try every reasonable source (official first, then 2–3 alternatives, other phrasings, extended search). If something still can't be confirmed, say in one line what was tried and why it failed. If sources conflict, say which ones disagree.
- **Who acts:** every open question is labelled `you` (only Ines can do it), `claude` (unconfirmed; the agent keeps checking) or `tip` (good to know).
- **UI:** clean and minimal, one focus per screen, answer first, details on demand.

## Data

- Ines' real data (cards, purchases, registrations, statements) lives only in each playbook's private Claude page database, or in her own Supabase project for a playbook's installable app (locked to her login by Row Level Security). It is never committed here.
- Never ask for, store or commit a Supabase secret / service_role key. Only the public URL and publishable key go in an app's `config.js`.
- Playbooks can read each other's data. For example, Finance can read the Cash rebate purchase log.
- The repo holds code, rules, sample data and evals only.

## Adding a playbook

Create `playbooks/<name>/` with its `CLAUDE.md` (the jobs it handles and how to do each), its code and data, and its evals under `evals/`. Then add one row to the table above and one to the list below.

## Changing a playbook

1. Read the latest `## Agent Handoff Log` entry in `playbooks/<name>/CLAUDE.md` (and `page/LIVE-CHANGES.md` if present) before editing, so Claude and Gemini don't duplicate or revert each other's verified work.
2. Change its code or data.
3. Run its evals (its `CLAUDE.md` names the command). Don't publish if a check fails without a written reason.
4. **If the change touches anything Ines sees** (layout, colours, fonts, words, a new screen): run the UX design playbook's review (Job 1: audit, rule-by-rule walk, written review in the project's `ux-design/reviews/<app>-<date>/`). Fix every Must before merging; link the review in the pull request. Ines asked for this on every UX change (20 Dec 2026).
5. Rebuild and republish its page.
6. **Agent handoff note (Claude & Gemini):** Whenever you change rules, engine logic, parser behaviour, or UI, append a concise dated entry to `## Agent Handoff Log` in `playbooks/<name>/CLAUDE.md` (and `page/LIVE-CHANGES.md` for page changes) stating **what** changed, **why** (with verbatim bank T&C PDF/clause or user decision), **do-not-revert** constraints, and any **open/on-hold items** for the next agent.
7. Commit, push and open or update its pull request. Merge only after step 4 has a review with no open Must.

## Playbooks

| Playbook | What it does | Page | Status |
|---|---|---|---|
| `playbooks/cash-rebate` | Best card per purchase after fees, and one-line expense logging; caps; offers; registration tracking; statement checks (Hong Kong). Also a friends' edition with its own database | [Moolah](https://claude.ai/artifact/BU4NBoQKwWFAknFNTW82yQ) | Live |
| `playbooks/leftover-currency` | Counts foreign notes and coins from a photo and converts the total | [Leftover money counter](https://claude.ai/artifact/SYZ9gQYnFqHbfAMgnMDD79) | Live |
| `playbooks/finance` | Spending and budget | — | Planned |
| `playbooks/groceries` | Grocery deals and shopping plan | — | Planned |
