# Email digest

Sorts the last 24 hours of a Gmail inbox into **Needs you** (replies drafted ahead), **Money and dates**, **The New York Times** (headlines linked to the articles, no opinion), **Worth a look** and **Skipped** (with promo labels), one line per sender, nothing said twice. Replies are saved as Gmail drafts; nothing is ever sent.

- Instructions for the agent: [`CLAUDE.md`](CLAUDE.md)
- Checks: `node evals/checks/email_digest.js`
- Page: `node playbooks/email-digest/page/build.js` → `page/dist/index.html`
