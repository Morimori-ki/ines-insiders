# UX review: Anime watch ratings

**Date:** 2026-12-17 · **Reviewed:** the rebuilt page published 17 Dec 2026, 10:29 (version `1797503324-dc6a`), with 4 sample ratings · **App types:** Recommendations + AI features (it suggests shows and has a Claude chat that reads what she watched)

Screenshots (sample data): `ux-design/reviews/anime-2026-12-17/` in the project files.

## Verdict

Close. The reasons are exactly right ("Similar to *Fullmetal Alchemist: Brotherhood*, which you loved: moral dilemmas and big plot twists"), but percentages crept back in elsewhere ("Knows you 57%", "49% personal", "+2.5" weights), the header overlaps on a phone, and the red fails contrast. Fix those three and it's ready.

**Keep:** the plain "Similar to X, which you loved" reasons, the "Strong match" wording instead of a score, the honest first-visit banner, and My list where every rating can be changed.

## Must fix

| # | Rule | What I saw | Fix | Source |
|---|---|---|---|---|
| 1 | CORE-09 No fake precision · REC-02 A reason, not a score | "Knows you 57%" in the header; "The feed is 49% personal now" in the banner; Taste tab tiles "57% How well I know you", "49% Feed that's personal"; every quality has a "+2.5" style weight | Header: drop the number, keep a short bar or say "Getting to know you · 4 ratings". Banner: "A few more ratings and picks get sharper". Taste: group qualities into **Loves / Likes / Avoid** with a remove button, no numbers | `[APPLE-ML]` `[PAIR]` **Ines** |
| 2 | CORE-06 Phone first, nothing cut off | At 390 px the title "Anime watch ratings" runs under the "Knows you 57%" pill on every screen | Put the pill on its own line under the title, or shorten the title on phones | `[WCAG22]` 1.4.10 |
| 3 | CORE-14 Contrast floor | Red `#e8343a` is 4.21:1 on white: the main button, the red reason text, the active tab, the title. 3.74:1 on the pink banner | Use `#cc232b` for text and filled buttons (5.5:1 on white, 4.9:1 on the pink). Dark mode's red is fine | `[WCAG22]` 1.4.3 |

## Should fix

| # | Rule | What I saw | Fix | Source |
|---|---|---|---|---|
| 4 | CORE-01 Answer first · REC-01 Lead with a few personal picks | On a phone the first pick starts about 520 px down, under the banner, search, 4 tabs and 5 filter chips | Shrink the banner once she has 3+ ratings, and put the 5 chips behind one "Filter" button | `[NNG-REC]` `[NNG-PROG]` |
| 5 | REC-05 Feedback in one tap | Feed cards have no "Not for me" or "Seen it"; she has to open each show to react | Add both as quiet buttons on each card; a dismissed show disappears at once (REC-06) | `[APPLE-ML]` `[NNG-REC]` `[HAX]` G8 |
| 6 | CORE-12 Bright, calm base | Red does four jobs: title, reasons, active tab, buttons, plus the pink banner. Reasons in bold red shout | One accent for the action and selection. Reasons in normal ink with the show name in bold; title in ink | **Ines** `[NNG-HEUR]` 8 |
| 7 | CORE-10 Buttons say what happens · CORE-07 Familiar patterns | Rating buttons are emoji only (👎, 👎👍, 👍, 👍👍); "What stood out? Tap once for a plus, twice for a minus" hides two meanings in one chip | Put the word under each emoji (Not for me / Mixed / Liked / Loved, as My list already does). Split qualities into "What you liked" and "What put you off", one tap each | `[APPLE-ML]` (feedback options state their effect) `[NNG-HEUR]` 4 |
| 8 | AI-08 Works when the AI doesn't · CORE-21 | Outside claude.ai the chat says why only in the input's placeholder, which is cut off; Send is a pale red | Show one visible line above the box ("Chat works when this opens in Claude. You can still rate from Discover") and hide Send | `[APPLE-GENAI]` |
| 9 | CORE-17 Big enough to tap | Filter chips 34 px tall; header pill 36 px | 44 px tall (padding can do it) | `[APPLE-A11Y]` `[ANDROID-TARGET]` |

## Could improve

| # | Rule | What I saw | Fix | Source |
|---|---|---|---|---|
| 10 | REC-04 Make the picks different | Top two picks give the same reason ("moral dilemmas and big plot twists") | Mix a "Something different" pick into the top 3 and label it | `[APPLE-ML]` |
| 11 | CORE-09 (real numbers) | "89 / AniList" in the list has no scale | Write "AniList 89/100", or keep scores on the show page only | `[APPLE-ML]` attribution |
| 12 | CORE-13 Readable type | "AniList" under scores is 11 px; tab labels "Airing now" and "Hidden gems" wrap to two lines | 12 px minimum; shorter tab names ("Airing", "Gems") or a scrolling tab row | `[APPLE-A11Y]` |

## Automatic audit

With 4 sample ratings: 4 Must (overlap, fake precision, two contrast cases), 6 Should (tap sizes), 1 Could (11 px text). All real. The audit can't see the Taste tab's "+2.5" weights (plain numbers with no % or score word); I found those by walking the screens. Not tested: live chat, live search and voice (they need Claude's runtime).
