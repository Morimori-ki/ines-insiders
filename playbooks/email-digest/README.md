# Email digest

Sorts the last 24 hours of a Gmail inbox into **Needs you**, **Money and dates**, **Worth a look** and **Skipped**, on one clean page. Code decides the tabs, sender rules, caps and grouping; Claude writes each email's one-line gist and what to do. Replies can be saved as Gmail drafts; nothing is ever sent.

- Instructions for the agent: [`CLAUDE.md`](CLAUDE.md)
- Checks: `node evals/checks/email_digest.js`
- Page: `node playbooks/email-digest/page/build.js` → `page/dist/index.html`
