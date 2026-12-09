# Uniqlo HK offers

A note every 3 days of new Uniqlo Hong Kong sale and limited-offer items that come in your size, suit this week's Hong Kong weather, or are worth bringing back for a UK winter.

## Features

- **Your size only:** XS in online stock, with the colours left and a warning when only a few remain.
- **Deals only:** limited offers (with their end date) and sale items, with the original price and the discount.
- **Weather-aware:** the Hong Kong Observatory's 7-day forecast decides what suits now; a cold week brings coats and HEATTECH forward, a warm one brings light layers.
- **UK winter picks:** down, PUFFTECH, padded jackets, coats, HEATTECH, fleece, cashmere, merino and wool.
- **Only what's new:** each item once, again only if it gets cheaper. Colourways of one style are one line.
- **Rules you can change:** size, sections, warmth, weather bands, exclusions and the message length all live in `data/rules.json`.

## How it works

| Part | File |
|---|---|
| Rules | `data/rules.json` |
| Warmth, weather fit, UK fit, new-or-cheaper, grouping, message | `src/engine.js` |
| Reads Uniqlo HK and the Hong Kong Observatory in a browser tab | `src/browser_fetch.js` |
| Builds the browser script; records what was sent | `src/cli.js` |

Uniqlo HK blocks requests from servers, so the check runs in a real browser and the engine goes with it.

## Development

```bash
node evals/checks/uniqlo_offers.js                          # tests (hand-worked expected answers)
node playbooks/uniqlo-offers/src/cli.js digest --date 2026-12-09     # message on the sample data
node playbooks/uniqlo-offers/src/cli.js why u0000000056029 --date 2026-12-09   # each rule's verdict for one item
```

## Disclaimer

Lists what Uniqlo HK has on offer. It never buys anything and isn't advice to spend.
