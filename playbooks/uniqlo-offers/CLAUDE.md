# Uniqlo HK offers playbook

Ines' Insiders follows this playbook when Ines asks about Uniqlo deals, sales or limited offers in Hong Kong, what to buy for the Hong Kong weather, or winter clothes to take back to the UK. It also runs as a scheduled check every 3 days at about 08:00 Hong Kong time. Paying for a purchase stays with **Cash rebate** ("which card for Uniqlo?"); logging it stays with **Finance**.

## What it decides

For every item in Uniqlo HK's women's **Limited offers** (期間限定) and **Sale** (減價商品) that has her size (**XS**) in online stock:

1. **Is it a deal?** Limited offer or sale, with the discount from the original price and the offer's end date.
2. **Her size:** listings are filtered to XS online stock; the new matches are then checked item by item for the XS colours and units left ("only 3 left in XS").
3. **Hong Kong weather:** the Hong Kong Observatory forecast for the next 7 days picks which warmth suits now (cool week → knits, fleece, flannel, HEATTECH).
4. **UK winter:** warm and very warm pieces (down, PUFFTECH, padded, coats, HEATTECH, fleece, cashmere, merino, wool), never short sleeves, AIRism or UV pieces.
5. **New since last time:** only items not told about before, or cheaper than when told. Colourways of one style at one price are one line.

Every rule lives in `data/rules.json` and is documented at the top of `src/engine.js`.

## Where things are

| What | Where |
|---|---|
| Rules (size, sections, warmth, weather bands, UK winter, exclusions, notify cap, notes) | `data/rules.json` |
| Engine (pure, tested) | `src/engine.js` |
| Browser functions (read-only on uniqlo.com.hk) | `src/browser_fetch.js` |
| Command line | `src/cli.js` |
| What was already sent (not in the repo) | `/mnt/project-files/ines-insiders/uniqlo-offers/seen.json` |
| Evals | `evals/checks/uniqlo_offers.js`, `evals/test_sets/uniqlo-offers/cases.json` |

## Why the built-in browser

`www.uniqlo.com.hk` blocks requests from the cloud (Akamai bot protection), so every fetch runs in the **built-in browser on Ines' Mac** (`browser_repl`). The whole engine goes into the browser with the data, and only the message comes back. The Mac and the Claude desktop app must be on. If the browser tools are missing or offline, say so in one line and stop; don't retry, and don't try another way in.

## Jobs

### Scheduled check (every 3 days, 07:43 Hong Kong time, so the note is there by about 08:00)
1. `node playbooks/uniqlo-offers/src/cli.js bundle --seen /mnt/project-files/ines-insiders/uniqlo-offers/seen.json > /tmp/uq-run.js`
2. Read `/tmp/uq-run.js` and pass it, unchanged, as the code of one `browser_repl` call. (It opens its own tab, reads, closes the tab.)
3. The output has the message between `=====MESSAGE=====` and `=====COUNTS=====`, then `MARKS {…}`.
4. If `counts.sent` is 0: send nothing (Ines chose silent runs). Still record the marks.
5. Otherwise send a push notification ("Uniqlo HK: N new in XS, M end tomorrow") and post the message as is.
6. After sending: `node playbooks/uniqlo-offers/src/cli.js mark /mnt/project-files/ines-insiders/uniqlo-offers/seen.json '<MARKS json>'`.
7. A `(problems: …)` line: if the listing or the weather failed, say in one line what failed. A stock check that stopped early is fine (those items trust the XS filter).

### "Any Uniqlo deals?" / "more Uniqlo" / "show me everything"
Same as the scheduled check, but with `bundle --all` (every current match, ignoring what was sent, up to 200 lines). Don't record marks for `--all`.

### "Why didn't you tell me about X?"
Ask for the link or the product number (six digits, e.g. 487408). Run a normal bundle and find it; or, offline, `cli.js why <fetched.json> <code>` prints each rule's verdict. If it isn't in the fetch, it isn't on offer online in XS today.

### Adding a rule (Ines: "new rules can be added later")
1. Decide where it goes in `data/rules.json`:
   - "Don't show me jeans" → `exclude.match` (regex on the English name or a category code).
   - "Only 30% off or more" → `offers.minDiscountPct`.
   - "Size S for knits" or another size → `profile`/`fetch.sizeCode` (XS = `SMA002`, S = `SMA003`, M = `SMA004`).
   - "Also men's sale" → add a section to `fetch.sections` (`sale-men`, `limitedoffers-men`) and its id to `offers.sections`.
   - "I fly to London on 20 Jan" → `profile.ukTrip`; mention the date in the UK group until then.
   - Anything that doesn't fit a field → add it to `notes` as a plain sentence and follow it when writing the message; if it keeps coming up, turn it into a field and code.
2. Add a hand-worked case in `evals/test_sets/uniqlo-offers/cases.json` (`rulesChanges` takes a rules patch).
3. `node evals/checks/uniqlo_offers.js` must stay all-pass.
4. Commit and push to the playbook's branch (`claude/project-thread-r5fb1u`, PR "Uniqlo HK offers playbook"); tell Ines in one line what changed.

## Guardrails

- Read-only on uniqlo.com.hk: never sign in, add to cart, favourite or buy. A list and links only.
- Prices and dates come from Uniqlo's own site; the weather from the Hong Kong Observatory. Nothing guessed: if the weather fails, say only UK-winter picks were judged.
- No advice to spend: it says what is on offer in her size, not that she should buy it.
- `seen.json` holds only product codes and prices, not purchases or personal data.

## Changing code

```
node evals/checks/uniqlo_offers.js                        # must stay all-pass
node playbooks/uniqlo-offers/src/cli.js digest --date 2026-12-09   # message on the sample
node playbooks/uniqlo-offers/src/cli.js bundle > /tmp/run.js        # check it still parses
```
