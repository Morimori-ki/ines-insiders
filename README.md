# Ines' Insiders

One AI agent for my own life: money, chores, work and learning. The agent works by following **playbooks**, one per kind of job (cash rebate, finance, groceries, …). When I ask Claude for something, the root `CLAUDE.md` picks the playbook, and the playbook's `CLAUDE.md` says how to do the job. Each playbook ships with an eval score, a cost per task and its known failures.

## Layout

```
CLAUDE.md      the agent: picks a playbook for each request; standing rules
playbooks/     one folder per playbook (CLAUDE.md instructions, code, data, page, README)
evals/         shared eval layer used by every playbook
  test_sets/   labelled examples per playbook
  checks/      code checks for answers with one right answer
  judge/       LLM-judge rubrics, calibrated against my own grades
  cost/        tokens and £ per task
  scorecards/  one page per playbook: score, cost, failures, versions
```

## Data rule

Only made-up sample data is committed. Real email, journal, spending and TfL data stay private and are git-ignored.

## Playbooks

| # | Playbook | Status | Eval score | Cost per task |
|---|---|---|---|---|
| 1 | [Cash rebate (HK)](playbooks/cash-rebate/) | Live | 27/27 best card · 244/244 checks · independent review | — |
| 2 | Finance (spending and budget) | Planned | | |
| 3 | Groceries | Planned | | |
| 4+ | To be added | | | |
