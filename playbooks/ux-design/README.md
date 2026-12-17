# UX design

A UX designer for every app in Ines' Insiders. It doesn't use made-up taste rules: every rule comes from an established guideline (Nielsen Norman Group, Apple's Human Interface Guidelines, Google, Microsoft's Human-AI guidelines, W3C WCAG 2.2, GOV.UK, Laws of UX, Baymard) and is cited.

## What's inside

- **Rules by app type:** 23 core rules for every app, plus rules for recommendation apps, dashboards and digests, money and trackers, AI features and chat, messages and notifications, and deals and shopping (`guide/`).
- **Sources:** each with publisher, author, date and what it's used for (`guide/sources.md`).
- **Reviews:** an automatic audit (`src/audit.js`) takes phone, dark-mode and desktop screenshots and checks contrast, tap sizes, text size, sideways scrolling, missing labels, motion, and fake precision like "92% match". A reviewer then walks the rules for the app's type and writes findings with `review-template.md`.
- **A starting style:** bright, clean CSS that already meets the core rules (`starter/base.css`).

## Try it

```
node playbooks/ux-design/src/audit.js playbooks/finance/page/dist/index.html --out /tmp/ux-finance
node evals/checks/ux_design.js
```
Needs Node and Playwright with Chromium. Set `UX_AUDIT_CHROMIUM` to a Chromium path if Playwright can't find one.
