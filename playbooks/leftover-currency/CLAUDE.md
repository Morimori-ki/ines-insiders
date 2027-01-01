# Leftover currency playbook

Use when Ines asks what leftover foreign cash is worth, sends a photo of notes and coins, or wants the counter changed.

## Jobs

**Count a photo sent in chat.** Follow `PROMPT` in `app/count.js`: list every piece, say which are uncertain, never guess at hidden ones. Add up with `Count.total()` and `app/rates.json`, not in your head. Answer with the total in HKD first, then a line for each currency.

**Refresh rates.** Run `src/update-rates.js`, run the evals, then republish `rates.json` to the artifact. The page can't fetch rates itself, because Claude pages block outside requests.

**Change the page.** Edit `app/`, run the evals, do the UX review, then publish the three files in `app/` to the same artifact. There is no build step.

## How it works

| Part | File |
|---|---|
| Prompt, known notes and coins, checks on Claude's reply, maths | `app/count.js` |
| Page | `app/index.html` |
| Rates: units of each currency for 1 US dollar | `app/rates.json` |

1. The page shrinks the photo. If it is over 1600 px, it adds four overlapping close-ups so small coins stay readable.
2. Claude (the page's `sample` capability, `{images: true}`, on the viewer's own Claude account) lists each piece with its currency, value and position.
3. `clean()` checks each value against the known list. Anything unusual is kept and marked "Check this".
4. `total()` does all the sums. Claude never adds up.

## Rules

- Say what the money is worth; don't advise on where to change it.
- Money with no market rate, such as drachmas, is listed but left out of the total, and the page says so.
- Photos are never saved. Counts stay in the viewer's browser.
- Don't commit photos. The evals hold only photo ids and readings.

## Evals

`node evals/checks/leftover_currency.js` checks the maths and the cleaning of Claude's reply, using four real photos read by eye. It does not measure how well Claude counts.

## Agent Handoff Log

- **1 Jan 2027 (Claude):** First version. Built for anyone, not only Ines (her words: "let people take a picture and you count it for them"). HKD is the default when the time zone isn't recognised. **Open:** live counting accuracy on real piles is not yet measured; rates are refreshed by hand.
