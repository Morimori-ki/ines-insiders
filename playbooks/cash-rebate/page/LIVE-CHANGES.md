# Live page changes not yet in template.html

`page/dist/index.html` is a copy of the live Moolah page (called Ines finance until 27 Dec 2026) (artifact `54c28ad5-49f5-4761-bcc8-5c4f3dbec353`, version `1797511110-e5c5`, 17 Dec 2026; updated to `1797685859-06c2` on 19 Dec 2026, and to `1797742008-d71c` on 20 Dec 2026 for the cha chaan teng restyle and its UX review fixes; `1798032541-19b0` on 23 Dec 2026), committed on 18 Dec 2026 at Ines' request. These changes were made on the live page and are **not yet in `template.html`**, so running `build.js` and republishing would undo them. Until the template catches up, change the live page with `edit_version`, then copy it back here.

## 27 Dec 2026: Offers with a tracker, and clearer words

Each offer is one row that opens on tap. Registered offers show what's left to spend, by when, what it gets, and a bar. Words were reviewed across the page, and browser pop-ups were replaced with the page's own. Not yet on the Claude page: publish after the pull request merges.

## 27 Dec 2026: your share of a payment

"Your share" in Edit details, and in a logged entry's form, says how much of a payment is Ines' own spending: an amount box with "Split by" under it. The month counts that share; cards and offers count the full amount. "Paid for others" lists the rest. In the friends' app too, since later the same day. Not yet on the Claude page: publish after the pull request merges.

## 27 Dec 2026: backup buttons the same height

Import backup was 4 px shorter than Export backup. Not yet on the Claude page: publish after the pull request merges.

## 27 Dec 2026: renamed to Moolah

Page title, hidden heading, search description and backup file name. Nothing else changed. Not yet on the Claude page: publish after the pull request merges.

## 27 Dec 2026: starting amounts for offers

Edit on a registered offer, "I've registered" on a new one, and Edit on your own offer open one form: registration date and what was already spent. One amount box at first; its parts and the "Total as of" date appear once an amount is typed. A line under the offer says what was entered. Offers that don't add up spending keep the plain date picker. Not yet on the Claude page: publish after the pull request merges.

## 26 Dec 2026: plain words in "How this is worked out"

Short rows (name, how it's counted, result) replace the bullet paragraphs. Standard Chartered Cathay shows miles only. Transfer terms come last under every calculation. PayMe's top-up fee has its own row. FX fees sit under the miles line. Offer rows say which reward they are and what the amount is a share of. Wallet shows Travel Guru and Citi Rewards limits in RewardCash and points, as the banks state them. Words are set in `plain()`, `UNITS` and `how()`. Numbers changed only for Citi e-wallet top-ups, PayMe's fee and Cathay's HK$ estimate (removed).

## 12 Dec 2026

### New: Expenses tab (agent build #4)
- One line, many entries: "lunch 68, taxi 45, coffee 38" becomes separate expenses with date, category and payment.
- Paid with: Cash, Octopus, PayMe/Alipay/WeChat, or any card in the wallet (single "Paid with" dropdown; default remembered).
- Payment per item by typing ("taxi 45 octopus", "lunch 68 hsbc red"); a payment on its own ("..., hsbc red") applies to earlier items.
- "yesterday"/琴日 sets the date; Chinese items and separators work.
- Keyword categories, with Claude filling in unknown ones; editable before and after logging.
- Duplicate guard: same amount within a day of an existing entry is unticked and flagged.
- Preview shows an item only once it has an amount (nothing pops up mid-word); Enter logs (no Log button) with a "Press Enter to log N entries" note; Undo after logging.
- Monthly view: month header with arrows, "Spent HK$X", split by payment method/card, category breakdown behind a toggle (state remembered), day-by-day list with inline category edit and Delete.
- Same database as the card log (me/profile/tx): card purchases and imported statements show here; nothing stored twice. Card top-ups of Octopus/e-wallets are left out of spending totals.
- Rebate engine only sees card entries (cardTx()), so cash entries never affect caps or offers; card-paid expenses do.

### App structure
- Renamed to "Ines finance". Tabs: Cash rebate · Expenses · Offers · Wallet.
- Spending merged into Wallet (cards and settings first, then caps, spend log, statement import, checks, purchases). Old #spending links open Wallet.

### Cash rebate tab
- Heading "What are you paying for today?".
- Amount line shows "Edit details" beside it; "Validate" (Claude double-check) on the line below, only when there's an amount; old Check button and grey Edit details removed.
- Big number = what you get after fees, plus any registered spend-target bonus; miles cards also show "or N Asia Miles".
- Short sum under it: Rewards (x%) + / Foreign currency fee (x%) − / Discount at the till + / offer bonus (official offer name, e.g. "HSBC Red Hot Winter Delight (最紅冬日賞)*").
- Reminder box when a bonus depends on reaching a target: amount to go, what you get otherwise, and which card would be better without it.
- Cards are ranked with registered target bonuses included; only the best tier per offer counts (5% replaces 3%).
- Fixed: "Merchant offer + HK$0.01" rounding line removed.
- HSBC/Hang Seng/Citi app line keeps one sentence with a *; the explanation moved to the Appendix.
- DCC tip: "Never pay in HKD: it costs about X% (HK$Y) more."
- Appendix (was "How this is worked out"): full breakdown table, * note, all spend targets (shorter wording), calculation.
- Buttons: "Paid with this card" and "Use another card" (matching style, dropdown sized to its text).

### Design
- Editorial look after euveka.com: warm ivory / deep warm dark, beige hairlines, square corners.
- Fonts: Inter for everything; Cormorant Garamond only for the logo and page questions. Big figures in light Inter with lining numbers.
- Tab bar: even weight, underline fits text, Offers count as a small badge.
- Fixed: box inside the input pill; mismatched Paid with / date controls (both underline style, 14px).

### Offers data
- Removed the "check you re-registered for Red Hot Rewards of Your Choice 2027" to-do and the 1 Jan 2027 reminder: Agnes confirmed she re-registered.
- Expenses: hint paragraph removed; the input's placeholder shows the example instead ("lunch 68, taxi 45 octopus, coffee 38 hsbc red"), which disappears as you type.

## 17 Dec 2026

- Restyled to the shared white design (UX review 17 Dec): white background, Hanken Grotesk, sentence-case tabs and labels, teal accent, 44 px tap targets. Added as a style block marked "UX review 17 Dec 2026" after the "EDITORIAL" block; logic unchanged. Version 1797510741-7415.
- The "Checked by Claude" note clears whenever the entry is edited or cleared (`#fText` input handler empties `#parseMsg`). Version 1797511110-e5c5.

## 19 Dec 2026

- Restaurants recognised (Ines: "200 温野菜" picked Citi because the page didn't know it was dining, so the Winter Delight bonus was missing). `src/parse.js`, which the page embeds:
  - About 50 HK restaurant chains, in traditional and simplified spellings (溫野菜/温野菜, 大家樂, 太興, 一蘭, 鼎泰豐, 海底撈 …).
  - Eatery words for names it doesn't know (小館, 酒家, 茶樓, 燒臘, 冰室, 野菜, 火鍋, shabu, bistro, pizzeria …): dining.
  - A name it still can't place is kept as the merchant (`merchantGuess`).
- Page: Claude looks up a name the parser couldn't place (quick model, about 0.7 s after typing stops), then sets the category and says so ("Ho Lee Fook: dining (looked up by Claude)"). Answers are remembered on the device and in `me/merchants`, so each name is looked up once. When Ines changes the category of a guessed name in Edit details, that is remembered too.
- The target reminder now says by when: "HK$6,000 for Hang Seng Winter Spending Rewards by 31 Dec".
- Winter Delight checked against HSBC's terms (Y26-U8-CAMH0106, PDF from Ines): HKD charged by overseas merchants (Agoda, DCC) and tax no longer count toward the target; the extra 3%/5% is only for Hong Kong restaurants (not in hotels) and overseas shops, in person, in foreign currency. Offer data `2026-12-19` embedded in the page and written to `config/promos`. Version 1797680788-b152.
- Agoda, Booking.com, Amazon and other merchants that can bill from abroad: the country on the statement line decides. Typing "hk" ("agoda.com Tokachigaw HK") makes it local spend (no overseas fee; counts toward Winter Delight). Without it the page assumes overseas billing and says how to switch. Statement import asks Claude to use the line's country code. Version 1797681030-e316.
- Hang Seng Winter Spending Rewards checked against its terms (T&C_EN 11/2026, PDF from Ines): insurance and tax no longer count; Reward 2 counts Hong Kong restaurants in person (not hotels) or online. Offer data `2026-12-19b` embedded and written to `config/promos`. Version 1797681873-f7b1.
- Expenses tab: a card item is read like the Cash rebate tab (online, overseas, foreign currency, hotel dining) so caps and offers count it right; a known shop or restaurant sets the category (温野菜 is dining, not groceries; Agoda is travel). Version 1797682157-26b4.
- Dates in the text: "12/12", "12 Dec", "Dec 12", "12月12日" (day first; a date later than today is last year's). Cash rebate tab sets the purchase date; in Expenses a date applies to its item and the ones after it ("12/12 lunch 68, taxi 45, 13/12 dinner 300"), shown beside each item. `QuickParse.dateIn` in `src/parse.js`. Version 1797682307-018b.
- Slash dates are month first, as Ines writes them ("12/8" = 8 Dec); a first number over 12 is read day first ("25/12"). Version 1797683258-bf65.
- Expenses: Edit beside Delete on each logged entry opens an inline form (name, amount, date, paid with); Enter saves, Escape cancels. Version 1797683440-e980.
- Undo (after logging in Expenses or "Paid with this card") stays 5 seconds with a ring that empties, then goes away; the ring is still under reduced motion. Version 1797683827-9ecd.
- HSBC × Mannings checked against its terms (Y26-U8-CAMH0521, PDF from Ines): GNC added; each HSBC card counted on its own (`perCard`); the weekend 5% also covers earlier Fri–Sun purchases once HK$1,000 is reached. Engine embedded again from `src/engine.js`; offers `2026-12-19c` in the page and `config/promos`. Ines registered 19 Dec (saved to `me/profile.registrations`). Version 1797685161-a245.
- "Category breakdown" and "Appendix" are one control each: label plus a chevron that turns when open, no underline or separate +/−. Version 1797685272-d4e6.
- The same chevron on every expandable row: "Your other cards" rows (had no sign they open) and Offers → Not registered (had a + on the right). Version 1797685639-3e2e.
- RYC 2027 re-registration to-do removed again (Ines confirmed it is done, 19 Dec); kept as a tip so a refresh does not re-add it. Offers `2026-12-19d`. Version 1797685859-06c2.

## 20 Dec 2026

- **Cha chaan teng restyle** (Ines picked it from six mock-ups; font: chalk handwriting). One `<style>` block before `rulesData`, after every other theme: cream ground, red-and-white tablecloth edge, red accent, and the answer chalked on a green menu board with a wood frame. LXGW WenKai TC and Kalam for titles, the board and big figures; Figtree for everything else. Dark mode keeps the board on a dark wood ground. No logic changed.
- Offers badge text 9 px → 12 px (UX audit CORE-13).
- UX review fixes (review in project files `ux-design/reviews/cash-rebate-2026-12-20/`): handwriting fonts fall back to Figtree/system sans, never a serif; tabs, labels and inputs moved from Inter to Figtree (two families); tablecloth edge uses dark wood squares in dark mode.
- On the board, the spend-target reminder and the "In the bank app this should show" note now sit below the buttons, and the Appendix below them (Ines; UX review CORE-03, CR-B22). `render` builds `remind` separately from the `eq` table.
- Buttons and the "Use another card" menu use the handwriting font, to match the board and titles (Ines).

## 23 Dec 2026

- Expenses: new payment "UK Chase" (Ines) in Paid with, per item and in Edit. Stored as `payment: "uk_chase"` with no card, so it counts in spending totals but not in card rebates. Typing "chase" or "uk chase" after an item picks it. Amounts are still logged in HK$. Version 1798032541-19b0.

## 25 Dec 2026

- **One input** (Agnes): Cash rebate and Expenses are one tab, Spending. No payment in the text compares cards; a card, cash, Octopus or wallet logs it. Several purchases on one line each get their best card.
- **HK$ first, then miles** on every card, from one `UNITS` table and `units` in `rules.json`.
- **Five new cards**, with `choice` (HSBC's extra 5X), `minAmount`, `notMerchant` and `mobile` conditions in the engine.
- **One Wallet tab**: cards, offers (with "Add your own offer"), caps, statement import. Settings and backup moved behind a link. The source check moved to the Card source tracker doc.
- **Category wheel** replaces the category list. Tap a slice to filter the month.
- Statements can be read without Claude (CSV and simple PDFs) in the phone apps.
- Fixed: "taxi" read as tax; "bus 12 octopus" read as 12 October and "market 30" as 30 March; a failed save was only shown in Wallet.
- UX review: project files `ux-design/reviews/cash-rebate-2026-12-25/`. Version 1798191157-44a9.
- From now on `page/embed.js` copies `data/` and `src/` into the page.

## 26 Dec 2026 (Gemini · PR #25 & PR #26)

- **New app icon (PR #25, merged):** Forest Bird & Pines ("Option 3", chosen by Ines) exported across `app/icons/`, `docs/cash-rebate/icons/`, and `docs/friends/icons/`.
- **Raw-PDF T&C & engine fixes (PR #26, includes PR #24 DBS 2027 updates):** HSBC Red 8% vs 4% precedence (Cl. 5), HSBC Mannings/Broadway single highest-spend card (Cl. 6), HSBC HK$10,000/statement `billpay` cap (Cl. 7(d)) with Statement Date in Wallet, HSBC Red JP/KR store scope (Cl. 4(a)), Travel Guru Suica/Tmoney exclusion & monthly rounding (Cl. 15(c)/9(h)), HSBC RYC 2026/2027 merchant sync, Hang Seng CUHK `block-carry` for basic 0.4% (sub-HK$250 spend accumulates; 2.4% tuition still floors per txn), DBS Black MOP exclusion (Cl. 1(a)), SC Cathay `block-carry` & Simply Cash `floor-cent`, Winter Delight SOGO cutoff (3 Jan 2027), Hang Seng Fortress 1 highest-reward txn/day, Hang Seng Winter bookstores/Dec Fortress exclusions, Hang Seng Visa Bills HK$500 retail unlock, Citi Rewards on WOW Draw & PayAll, DBS Winter 1-card-total copy, DBS Visa Tax first-payment-only, and `targetGain`/`targetsFor` pre-reg, same-day, and track-progression fixes.
- **Parser fixes (`src/parse.js`):** Fixed `320 On Yasai`, upcoming `MM/DD` dates (`12/29`), `運動家`/`馬拉松`, `24/7 Fitness`, `1010`/`3HK`, `K11 MUSEA`/`K11 Art Mall`, `3COINS`, `Log-On`, `Wing On`, `Go24 Fitness`, `Price.com`, `Japan Home Centre` (no longer JPY), `Broadway Cinema` (no longer electronics), `7-Eleven`, HK insurance brands, online platforms/subscriptions (`Expedia`, `Hotels.com`, `KKday`, `Disney+`, `YouTube Premium`, `iCloud`, `ChatGPT`, `Claude`, `App Store`), `Citi PayAll`, and `FPS`/`轉數快` (0% across all cards).
- **UI fixes (`page/dist/index.html`):** Fixed `sumRows()` instant-discount double-count, included `tgBonus` in "Your other cards", changed Citi's one-time HK$200 transfer fee to a `*` footnote (`or 250 Asia Miles*`) and FX fees to `· HK$X FX fee`, added conditional spend-target wording to seasonal registration nudges, and fixed `#paidHow` ("Paid another way") vertical alignment + Chromium duplicate `::picker-icon` arrow. Full details and do-not-revert guardrails in `playbooks/cash-rebate/CLAUDE.md` (`## Agent Handoff Log`).

## 26 Dec 2026 (Claude · PR #24 with PR #26 inside)

- "Claude lunch", "bupa clinic" and "fresh fish market" are read as what they are. The tip for offers with a spend target says "could then earn up to HK$X, if you reach the HK$Y spend target". UX review: project files `ux-design/reviews/finance-gemini-2026-12-26/`.

## 26 Dec 2026 (Claude · PR #27)

- Wallet: "Last statement date" with a calendar replaces the day-of-month list. "How this is worked out" shows points and miles step by step. HK$ values use each bank's own cash rate, and a "Best for cash / Best for miles" switch changes the ranking. UX review: project files `ux-design/reviews/finance-statement-2026-12-26/`.

## 27 Dec 2026 (Claude: short notes, A to Z payment lists, hotels)

- Notes above "How this is worked out" are one bold line, one quieter line, then rows of amounts. "Paid with something else" replaces "Paid another way". Payment lists run A to Z. A hotel meal shows "Hotel restaurants don't count as dining". UX review: project files `ux-design/reviews/finance-notes-2026-12-27/`.
- Alipay and WeChat Pay top-ups now take off the wallet's own fee, and the answer suggests FPS when every card loses money.
- The notes box is about the recommended card only. Another card is named only when registering, or paying tuition its way, would beat the pick.
- HSBC EveryMile and Amex Explorer added (rules `2026-12-27d`, offers `2026-12-27c`). When two sign-ups add up on one purchase, the note names both. Offers show a card's own limits, and only the rows for cards you hold. UX review: project files `ux-design/reviews/finance-new-cards-2026-12-27/`.

## 27 Dec 2026 (Claude: target tracker on the answer)

- The note under the answer tracks the target with a bar. The best card without the offer leads "Your other cards". "Did you mean Uniqlo?" offers the right spelling. UX review: project files `ux-design/reviews/moolah-guaranteed-first-2026-12-27/`.

## 27 Dec 2026 (Gemini: raw-PDF verification fixes for HSBC EveryMile & Amex Explorer)

- **Travel Guru & cross-card HSBC miles (`engine.js`, `page/dist/index.html`):** Miles view and "Or in miles" now use exact `r.miles` / `t.gain.miles` so Travel Guru extra RewardCash (Cl. 9(d)) and shared HSBC offers (SOGO, Mannings, Broadway, Tax) count at 10 vs 20 miles/$1 according to which single HSBC card leads spend, including overtaking flips and HSBC Cl. 8 tie-breaking.
- **Rules & offers (`rules.json` `2026-12-27e`, `promos.json` `2026-12-27f`, `parse.js`):** Added HSBC Tax Offer 2 Visa 300k+ tier (`$700` VS / `$560` EveryMile), EveryMile Apple Pay Octopus top-up at `0.4%`, EveryMile overseas Suica/Tmoney exclusion, EveryMile HK street taxi at `2.5%` (Uber stays `1%`), Amex Explorer direct phone/internet bills at `3X/6X` (only gas/electricity `0X`), Amex Explorer `5X` online vs retail start dates, `31 pts/HK$4` FX carry crediting, and official KFS/CMA/Apple Rewards Store terms. Full details in `playbooks/cash-rebate/CLAUDE.md` (`## Agent Handoff Log`).
