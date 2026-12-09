# Ines' Insiders

Ten AI agents for my own life: chores, work, money and learning. Each one ships with an eval score, a cost per task and its known failures.

## Layout

```
agents/        one folder per agent (prompt, code, sample data, README)
evals/         shared eval layer used by every agent
  test_sets/   labelled examples per agent
  checks/      code checks for answers with one right answer
  judge/       LLM-judge rubrics, calibrated against my own grades
  cost/        tokens and £ per task
  scorecards/  one page per agent: score, cost, failures, versions
```

## Data rule

Only made-up sample data is committed. Real email, journal, spending and TfL data stay private and are git-ignored.

## Agents

| # | Agent | Status | Eval score | Cost per task |
|---|---|---|---|---|
| 1 | [Card rebate (HK)](agents/01-card-rebate/) | Live | 27/27 best card · 242/242 checks · independent review | — |
| 2-10 | To be added | | | |
