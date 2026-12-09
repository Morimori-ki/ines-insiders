# Ines' Insiders

One AI agent for my own life: money, chores, work and learning. It has one folder per area of work (card rebates, spending, groceries, …). When I ask Claude for something, the root `CLAUDE.md` sends the request to the right folder, and that folder's `CLAUDE.md` says how to do the job. Each area ships with an eval score, a cost per task and its known failures.

## Layout

```
CLAUDE.md      the agent: routes each request to an area folder, standing rules
agents/        one folder per area of work (playbook CLAUDE.md, code, data, page, README)
evals/         shared eval layer used by every agent
  test_sets/   labelled examples per agent
  checks/      code checks for answers with one right answer
  judge/       LLM-judge rubrics, calibrated against my own grades
  cost/        tokens and £ per task
  scorecards/  one page per agent: score, cost, failures, versions
```

## Data rule

Only made-up sample data is committed. Real email, journal, spending and TfL data stay private and are git-ignored.

## Areas

| # | Area | Status | Eval score | Cost per task |
|---|---|---|---|---|
| 1 | [Card rebate (HK)](agents/01-card-rebate/) | Live | 27/27 best card · 242/242 checks · independent review | — |
| 2 | Spending and budget | Planned | | |
| 3 | Grocery shopping | Planned | | |
| 4+ | To be added | | | |
