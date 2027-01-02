# GTM agent

Works out who an app is for, why they'd pick it, and when it's ready for more people. First app: Moolah.

Ask it:

- "What's our selling point?" or "What's our moat?"
- "What are competitors doing?"
- "Are we ready for the next launch stage?"
- "Write a post about …"

It writes drafts and never posts them. Every claim needs proof first.

Strategy and evidence are private, because this repo is public. They live in the project's `gtm-agent/` folder and the strategy doc.

```bash
node playbooks/gtm/src/check.js <evidence.json>   # stale research, unsourced facts, unproven claims
node evals/checks/gtm.js                          # tests for that check
```

How it works: [CLAUDE.md](CLAUDE.md).
