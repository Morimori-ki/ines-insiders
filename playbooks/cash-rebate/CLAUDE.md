# Cash rebate playbook (Hong Kong)

Ines' Insiders follows this playbook when Ines asks which card to use, wants a purchase logged, asks about caps, offers, registrations, rebates or miles, or sends a card statement.

## Her cards and data

- **Cards:** HSBC Red (Mastercard) · HSBC Visa Signature (RYC 5X on 賞世界) · Citi PremierMiles (Mastercard) · Hang Seng CUHK card (Visa, confirmed by Ines on 9 Dec 2026).
- **Asked for on 27 Dec 2026:** HSBC EveryMile (Visa) and Amex Explorer. The app knows both; she adds them in Wallet → + Add a card.
- **Other cards the app knows** (for friends, or if she gets one): Hang Seng enJoy, AEON Purple, HSBC Premier, DBS Eminent Signature and Platinum, DBS Black World, Citi Rewards, Standard Chartered Cathay, Standard Chartered Simply Cash. They are not in her wallet. A missing wallet falls back to `defaultWallet` in `rules.json`, never to every card.
- **Every card read against its T&C (26 Dec 2026):** DBS e-wallets and Octopus earn on the first HK$5,000 a calendar month, per cardholder (`spendLimits`); Eminent's 5% and 1% include e-wallets but not Octopus auto top-up; Citi Rewards' two bonuses share 113,400 extra points a statement (`cap.weight`); Hang Seng's +FUN Dollars terms exclude e-Banking bills and stored-value or e-wallet top-ups, but not Octopus auto top-up. Spending goals (`minStatementSpend`) count local spend and lift earlier foreign spend when crossed; DBS Black's runs by calendar month (`goalPer`). Hang Seng's 2.4% covers university tuition (CUHK included) only through e-Banking, 2.4% in all, capped at $200 a phase; by card it covers only the colleges, exam bodies and bookstores in clause 6 (`card.tips` points to e-Banking, or asks for the school's name). `src/parse.js` reads the school from the whole text and stores one name for it; schools outside clause 6, and courses at exam bodies, earn no 2.4%. `goalWhen` leaves patacas out of DBS Black's goal. Sources and open points: Card source tracker.
- **DBS 2027 terms (read 26 Dec 2026):** Eminent and Black run on through 2027 with the same rates and caps, but need a new registration (`dbs-eminent-2027`, `dbs-black-2027`): from 17 Dec 2026, counting from 1 Jan if done by 31 Dec, otherwise from the next day. Pet shops, pet food and supplies, and vets join Eminent's 5%. From 1 Feb 2027 e-wallets count on the first HK$3,000 a month: for Eminent that covers all rewards; for Black only the goal and the extra miles, because the DBS$ scheme terms still say HK$5,000. A goal counts its own e-wallet limit even when Octopus has used up the basic one. The app shares Eminent's HK$3,000 across both Eminent cards and keeps it inside the DBS$ scheme's HK$5,000: cautious, the terms don't say. Eminent counts by posting date and Black by transaction date; the app uses the purchase date. "Top up Octopus with Apple Pay" is e-wallet spending, not Octopus auto top-up. `spendLimits` takes `valid`, `registration` and `rule` for this.
- **Still unpublished for 2027 (26 Dec 2026):** HSBC Red, Visa Signature's extra 3X, Standard Chartered Cathay's HK$4 categories. Not settled by the terms: paying a shop by AlipayHK or WeChat Pay on Standard Chartered cards.
- **Reading bank sites:** HSBC, Hang Seng and Standard Chartered block automated readers; the built-in browser on Ines' Mac opens them. Use `www.hangseng.com/cms/…`, not `cms.hangseng.com`, and scroll and screenshot PDFs. Hang Seng offer pages carry their full terms at the bottom.
- **Blog cross-checks for the friends' six cards (25 Dec 2026):** rates match Mr Miles, and Siu C except Citi Rewards (that page dates from 2013). Standard Chartered's category terms (01/2026, PDF sent by Ines) are applied: hotel restaurants and booking sites earn the basic HK$6, Octopus auto top-up earns, wallet top-ups don't. Its Cathay and HK Express offer terms give HK$2 a mile on HK$8,000, once (kept as an offer, not a rate). Citi Rewards' terms leave Octopus out of the extra points only, so the app counts the basic point; they don't mention e-wallet top-ups, so the app counts 0 and says so.
- **HSBC Travel Guru:** the level is picked in Wallet (`choices.tg`: `none`, `go`, `ging`, `guru`) and lives in her own data, not here. HSBC's published terms end 31 Dec 2026; the app assumes the rates carry on to 31 March 2027, then stops. Ask Ines about her membership then (a scheduled task does). Look for new terms on each refresh.
- **HSBC Red in 2027:** Ines decided on 25 Dec 2026 to keep the 8% and 4% rates, with the same caps, through 2027. HSBC's published terms end 31 Dec 2026, so the rules carry `valid.published` and the app says "assumed to continue". Don't expire them on a refresh. When HSBC publishes 2027 terms, use those, drop `published`, and tell Ines if they differ.
- **Friends' app:** `docs/friends/`, its own Supabase project and invite codes. See `app/friends/README.md`. Never open friends' data unless Agnes asks, and never mix it with hers.
- **Where Ines logs (their choice, 25 Dec 2026):** the installable app, on phone and Mac, saved in their own Supabase. The Claude page's log is the copy up to the move. When asked in chat to log a purchase, point to the app; don't add it to the Claude page, or the two logs drift apart. For questions about spending after the move, ask for a backup export.
- **Two front ends, same screens:** the Claude page (below) and the installable app (`app/`, synced through Ines' own Supabase project, see `app/README.md`). Chat can't read the app's Supabase data yet; if she uses the app, ask her for a backup export (Wallet → Export backup).
- **Her data** in the Claude page lives in the page's database. The slug is `54c28ad5-49f5-4761-bcc8-5c4f3dbec353`; read and write it with the artifact database tools.
  - `me/profile`: `wallet`, `settings` (`statementDates` ({card id: day}) and `lastStatements` ({card id: "YYYY-MM-DD"}, the date picked under the card in Wallet; the day drives the engine, and a day with no date shows as "about"; `citiStatementDate` is the older form); `mileValue`, `dccMarkup` and `networkSpread` may exist in old profiles and are ignored: the app uses `fees` in `rules.json`; `choices.tg`; `choices.ryc`: `dining`, `home`, `shopping`, `lifestyle` or `world`; HSBC also allows a split such as 3X + 2X, which the app can't hold yet), `registrations` ({offer id: "YYYY-MM-DD"}), `settings.offerStart` (spent on an offer before logging began; see the handoff log of 27 Dec 2026) and `customOffers` (offers she added herself: tracked, never counted in the ranking).
  - `me/profile/tx/<id>`: one purchase, `{date, card, amount (HKD), currency: hkd|fx|dcc, fxCurrency, fxAmount, region: hk|overseas, channel: instore|online, category, merchant, payment: card|ewallet|ewallet_topup|octopus|billpay, mobile: true for Apple/Google/Samsung Pay, source, share}`. `trip` is a trip's id or `"none"` (see the handoff log of 2 Jan 2027). `share` (HK$) is there only when part of the payment is her own spending; no `share` = all of it. **Spending totals add up `share`; cards, caps, offers and statement checks always use `amount`** (`myShare` in `src/parse.js`). `own` = the id of her own category, from `settings.cats` (`[{id: "my-…", name}]`); list spending under it when it's there, and never use it for cards, caps or offers, which read `category`. No `card` = paid another way (`cash`, `octopus_spend`, `ewallet`, `uk_chase`).
  - `me/profile/recon/<id>`: statement checks (predicted vs credited).
  - `config/rules`, `config/promos`, `config/fxrates`: the shared rule data. (`config/flags` is no longer shown: open source questions live in the [Card source tracker](https://claude.ai/artifact/386vggq6Lwz9XUT1jVefU7).) The page uses whichever is newer, this repo's copy or the database's.
- **HK$ value of a reward (Ines, 26 Dec 2026):** each card counts at its own bank's cash rate (`units.*.cash`): RewardCash, DBS$, +FUN and CashBack $1 = HK$1, PremierMiles 205 points = HK$1, Citi Rewards 270 points = HK$1, Amex Explorer 300 points = HK$1. Standard Chartered Cathay's miles have no cash rate: show miles, count HK$0 when ranking by cash, and never estimate a HK$ value (Ines: "don't make up stuff"). Never use one bank's rate for another.
- **Cash or miles:** ranking is by cash after fees unless `settings.rankBy` is `miles` (the switch under the answer). Miles view ranks by miles at the bank's own rate (`miles` in the cli output); HK$ offers and fees stay in HK$ and only break ties; a card that can't earn miles counts as 0.
- **Points to miles and cash** differ by bank. They live in `units` in `rules.json`, each with its `sources`, `checked` date and where it comes from (`milesBasis`, `cashBasis`: `bank` = the bank's or Cathay's own words, `example` = worked out from a bank's example, `app` = read in the bank's own app by Ines, `blog` = a card site only, `absent` = the bank offers or publishes none). The [Card source tracker](https://claude.ai/artifact/386vggq6Lwz9XUT1jVefU7) is the readable record: rates, terms by card, and terms still missing. Change both together.
  - `mileFee` is a fee that grows with the miles (DBS Eminent, HK$100 per 5,000) and is taken off the value. `transferFee` is a flat fee per transfer (Citi, HK$200): shown, not taken off, because it depends on the batch.
  - Read rate tables in the page's HTML. DBS's table has one merged cell for all its other cards; as plain text those rows look blank, which once led the app to call the Eminent rate unconfirmed.

## Jobs

### "Which card for …?"
1. Read `me/profile` and `me/profile/tx` and save them as `{ "profile": …, "tx": [...] }` in a scratch `state.json`.
2. Run `node playbooks/cash-rebate/src/cli.js recommend "<her words>" --state state.json`. You can also pass JSON for the purchase.
3. Answer with the winner: net HK$ after fees first, then the same reward in miles (or "can't be turned into miles" for +FUN Dollars: no route found in Hang Seng's terms, and Mr Miles agrees). Then check `targets` in the output: for any registered spend target the winner doesn't count toward, say which card does and what it costs today (e.g. "Visa Signature earns most, but only your CUHK card counts toward Hang Seng's HK$6,000 this month (HK$1,200 so far), HK$9.80 less now"). Each target also has `gain`: what this purchase itself adds from that offer if it counts (`rate`: the extra % on matching spend, e.g. Winter Delight 3% on dining/overseas; `complete`: it reaches the target; `share`: its share of a fixed reward, paid only if the target is reached; `progress`: counts but adds nothing itself). Say it as an option: "Pay with X and it counts: +$24 RC more once you reach HK$15,000, about HK$36.80 instead of HK$12.80." Give the runner-up only if it's close (within HK$5 or 10%). Add any warning, any offer she could register for first, and the DCC tip when abroad ("pay in local currency").
4. Ask before logging it unless she said to log it.

### "Log this" / "I paid …"
Write `me/profile/tx/<new id>` with the fields above, plus `source: "chat"`. Confirm in one line which card, the amount and the expected reward. A purchase the page has already logged must not be added twice; check same-day entries with the same amount first.

### "Set up my <card>" / a card waiting as "Being set up"
Cards Ines adds in Wallet → **+ Add a card** that aren't in `data/rules.json` wait in `me/profile.cardRequests` as "Being set up". The twice-weekly refresh also picks them up from the Claude page. Give a new card the same treatment the first four got:

1. **Identify the exact card:** issuer, product name, network (Visa / Mastercard / UnionPay / Amex; ask Ines if the logo is unclear), and the reward currency (cash, points or miles; points-to-HK$ or points-to-miles value).
2. **All-year earn rules, from the bank's own card page and terms (KFS / T&C PDF) first:**
   - base rate;
   - every bonus category with its cap (spend or reward, per month / year / statement), validity dates and whether it needs registration;
   - non-stacking groups;
   - exclusions (e-wallets, top-ups, Octopus, bill pay, tax, insurance, utilities);
   - how points are credited and rounded.
3. **Fees:** foreign-currency fee, cross-border HKD fee, DCC treatment, annual fee, and any points-transfer fee.
4. **Offers:** current seasonal offers (with registration, phases, tiers) and single-shop offers from the bank's offer pages.
5. **Cross-check** with Mr Miles and Siu C flymiles, then a third source where they differ. Anything still unconfirmed becomes a `flags` entry `{who, text}`.
6. **Write it up:**
   - Add the card to `data/rules.json`: `id`, `name`, `issuer`, `network`, `unit`, `aliases` (include the name Ines typed, so her request switches on by itself), `earn`, `exclude`, `crediting`, `feeNote` and `sources`.
   - Add its offers to `data/promos.json`.
   - Add hand-worked eval cases: at least base, each bonus, a cap crossing, an exclusion and an overseas purchase with fees.
7. **Ship it** with "Changing code" below. Once the new rules are live, the card leaves "Being set up" and joins her wallet on its own.
8. **Tell Ines** in a few lines what the card is best for, where it beats her other cards, and anything she has to do (register, check the logo).

### "Did I register?" / "How far am I from …?"
- `cli.js offers --state state.json` gives registration and spend progress.
- `cli.js caps --state state.json` gives caps left.

Answer per offer: registered or not (and where to register, by when), then spend so far / target and the rebate.

The figure is Claude's count from logged purchases, not the bank's. Before saying a target is reached, check that requirement's rules against the terms' definition of eligible spend. If it's marked `unchecked`, call the figure an estimate and ask Ines to compare it with the bank app.

### "I registered for X on <date>"
Update `me/profile.registrations[<offer id>]` (offer ids are in `data/promos.json`). Only write a date Ines gave.

### Statement
- In chat: read the statement, add missing purchases (`source: "statement"`), then run `cli.js predict --card <id> --from <cycle start> --to <statement date>`. Compare it with the rewards printed on the statement. Explain any gap with the crediting rules in `data/rules.json`; anything unexplained becomes a `claude` flag.
- Otherwise point her to the page's "Import a statement" button.

### Offers changed / "Is there an offer at …?"
Check the bank's own offer page first, then Mr Miles and Siu C flymiles, then a third source if they differ.
- Update `data/promos.json` (seasonal offers: `promos`; single shop: `merchantOffers`) or `data/rules.json`, with `sources` and a `flags` entry `{who, text}` for anything unconfirmed.
- Every spend target (a requirement without `onlyCategory`) states where spend counts: `onlyWhen`, or `anyRegion: true` once the terms are read. It also leaves out tax (`excludeCategory`). If the terms couldn't be read, set `unchecked` to what isn't confirmed. The eval lint fails otherwise. HSBC's standard wording counts HKD at Hong Kong merchants and foreign currency abroad, but not HKD charged by an overseas merchant.
- Then follow "Changing code" below.

## The page

Two tabs. **Pay** has one input: no payment in the text compares cards; a card, cash, Octopus or wallet in the text logs it. Below it, the month is one closed line that opens upward to the wheel, then to each category's log. **Wallet** runs cards, offers, caps, statement import, with Settings and backup behind a link.

The look is the forest (Agnes, 25 Dec 2026): one theme block marked `FOREST` in the page, scenery drawn by `sceneSvg()`. The scenery is a garden that counts days, not money:
- One plant for each day logged this month, in the fixed order of `PLANTS`: 8 small trees, 8 big trees, 8 flowers, 7 cherry blossoms. A missed day leaves no hole. A shorter month starts with its missing days planted.
- A sprout marks the next place. Today's first expense grows the plant there; nothing else moves, and later expenses that day add none. Removing a day's only expense removes the last plant.
- The bird waits outside its birdhouse until the first purchase of the day is logged. It flies to the card to use when comparing, and flies home once a purchase is logged, for the rest of the day. A new plant grows only after it lands: one thing moves at a time. No plant count on screen; the screen-reader label says it.
- Categories use the plain icons in `CATICON`.

## Changing code

`page/dist/index.html` is the page itself: edit it there. Never run `page/build.js` or rebuild from `page/template.html`; both are out of date (see `page/LIVE-CHANGES.md`).

```
node playbooks/cash-rebate/page/embed.js      # copies data/ and src/ into the page; run after changing either
node evals/checks/cash_rebate.js              # must stay all-pass; add a hand-worked case for every rule change
node evals/independent/run_blind.js           # independent blind set (disagreements are explained in evals/independent/RESPONSE.md)
node playbooks/cash-rebate/app/build.js       # builds docs/cash-rebate/ (Ines) and docs/friends/
node playbooks/cash-rebate/app/test/private.js # after build.js, when host.js or private.js changed: private data, in a browser with a stand-in database
```

A new card also needs a line in the page's `UNITS` table if its reward is a new currency. Then update the Claude page at the slug above from `page/dist/index.html`, and open a pull request to `main`. Merging updates both apps through GitHub Pages.

## Scheduled work

"Card rebate refresh" (Mon and Thu 8:00 HK) re-checks sources for every card in `rules.json`, cross-checks Mr Miles and Siu C flymiles, investigates statement mismatches, updates the `config/*` docs and the Card source tracker, opens a PR and reminds Ines about registrations and targets. It never changes her registrations or purchases.

## Guardrails

Facts, not advice. Bank terms decide what is paid. Never register, pay or log in at a bank for her.

## Agent Handoff Log (Claude ↔ Gemini)

> **Working interchangeably:** Both Claude and Gemini edit this playbook. Before modifying rules, engine, parser, or UI, check the latest entry below so verified T&C fixes and Ines' explicit preferences are preserved. Append a new dated entry whenever you ship or open a PR.

### 2 Jan 2027: Claude (Gemini's review of PR 48)

Each point was checked in the bank's own page or terms before anything changed.

- **Fixed, discount and cap together:** the engine capped points on the full price, then shrank them by the discount. It now works out the card's rewards again on the amount paid. AEON HK$3,000 by phone on the 20th earns 30,700 points, not 29,450. **Do not** go back to scaling.
- **Fixed, AEON days:** they run past 28 Feb. [AEON Stores' page](https://www.aeonstores.com.hk/thanks_giving_day?lang=en) gives no end date, adds Komeda's Coffee, and lists what doesn't count. The app runs them to 31 Dec 2027.
- **Fixed, enJoy restaurants:** chapter, CURRY ROOM and CENTRAL TABLE earn 4X, not 2X (logo block on [Hang Seng's page](https://www.hangseng.com/cms/emkt/pmo/grp06/p13/eng/index.html)). Jade Garden at Plaza Inn no longer gets 4X.
- **Fixed, Shell's reason:** Hang Seng's page shows no Shell rate. 2X stays, because the 2025 terms list 1 + 1 under the same 2-point headline.
- **Kept, GNC 6%:** Hang Seng's page lists GNC with Mannings for the 1st and 20th, and the discount terms have a GNC section on page 2. **Do not remove.**
- **Kept, `tips[].upTo`:** it is the total return, because the page compares it with the best card's total.

### 2 Jan 2027: Claude (AEON Purple)

**What:** a new card, `aeon-purple`, in both apps. **Why:** Agnes: "Also add the Aeon card", then "It's the purple card".

| AEON Purple | Rule | Source |
|---|---|---|
| Basic | 1 point per HK$1; 2 at AEON Stores, no registration | [Points terms](https://www.aeon.com.hk/en/credit-card/bp-catalogue.html) cl. 3; [Purple Everyday Rewards](https://www.aeon.com.hk/en/privilege/promotion_purplepremium.html) cl. 4.2 |
| Extra, registered | Hong Kong restaurants, AEON Stores and transport: 15 points in all by phone, 5 by physical card. Extra points stop at 25,000 a calendar month for each. 1 Sep 2026 to 28 Feb 2027 | same, cl. 2 to 4; [shop list](https://www.aeon.com.hk/en/pdf/privilege/Eat_Live_Ride_Spending_Category_EN.pdf) |
| Registration | Once, AEON HK app. Counts from the 1st of the month you register (`registrationMonth`) | cl. 3.2 |
| Value | 250 points = HK$1, at 100,000 points = HK$400 (35,000 points give only HK$100). 25,000 points = 800 Asia Miles | [Bill rebate](https://www.aeon.com.hk/en/privilege/promotion_bpp.html), [Asia Miles](https://www.aeon.com.hk/en/privilege/promotion_asiamiles_0219.html) |
| Limit | Bills, e-wallets, Octopus top-ups and transfers: 10,000 points a month together. Tax earns nothing | Points terms cl. 3(b), 4 |
| AEON days | 5% off on the 2nd and 20th, showing the card | [AEON Stores](https://www.aeonstores.com.hk/thanks_giving_day?lang=en) |
| Fees | 1.95% foreign currency, 1% HKD abroad, no annual fee | [Fee schedule](https://www.aeon.com.hk/en/useful-info/fee-schedule.html) |
| Welcome offer | Not in the app. New customers: up to 175,000 points, to 28 Feb 2027 | [Welcome terms](https://www.aeon.com.hk/en/privilege/promotion_welcomeoffer_0325.html) |

**Only the Visa and Mastercard versions.** UnionPay has lower fees and its own overseas offer; JCB can't pay by phone. Neither is in the app.

**Do not revert:** a purchase counts as paid by phone only if it says so; otherwise the app shows 5 points with a tip. The tip shows only when registered and under the cap. Hotel restaurants don't count: the terms (cl. 4.1(i)) beat the FAQ.

**Engine:** `registrationMonth`; tips can need a registration, a start date and room under a cap. The spending caps list wrote every cap but Citi's as RewardCash; AEON's now says points. "Uber Taxi" is read apart from "Uber". "AEON card" typed in the log means the AEON card you hold; "AEON" alone is the shop.

**Open (`claude`):** terms after 28 Feb 2027; how cents are treated; whether the 2 basic points at AEON Stores outlast the offer (the app stops them on 28 Feb). Adding a card by typing only "AEON card" picks Purple, the only AEON card in the app.

### 2 Jan 2027: Claude (Hang Seng enJoy)

**What:** a new card, `hs-enjoy`, in both apps. **Why:** Agnes: "Add a new card - Hang Seng Enjoy card. Find all the Enjoy card T&C".

| enJoy | Rule | Source |
|---|---|---|
| Points | 1 per HK$1 everywhere; 4X at Maxim's, Starbucks, KFC, Pizza Hut; 3X at Wellcome, Mannings, 7-Eleven, IKEA, GNC; 2X at Shell, Genki Sushi, IPPUDO and others. Hong Kong only, no cap | [yuu Reward terms, TC-R8 08/2026](https://www.hangseng.com/content/dam/wpb/hase/emkt/cac/yuu_reward_pt_TnC_EN.pdf) cl. 5; [Hang Seng's enJoy page](https://www.hangseng.com/cms/emkt/pmo/grp06/p13/eng/index.html) |
| The shop's share | 2 of the 4, or 1 of the 3, needs the yuu app's QR code or a tap of the physical card. The app counts it and says so (`tips`) | same, cl. 5 |
| Value | 200 yuu Points = HK$1 (`YUU`). No miles: no route found, and debitbaba agrees | same, cl. 8 |
| Nothing | e-Banking bills, tax by e-Banking, e-wallet top-ups. Octopus auto top-up earns 1X | same, cl. 7 |
| Discount days | Wellcome group 8% on 3, 13, 23 (HK$100 in store, HK$600 online); Mannings and GNC 6% on 1, 20; 7-Eleven 5% on 8, 18 | [Year-round terms PPL605EN-R28, 2026-2027](https://www.hangseng.com/content/dam/wpb/hase/emkt/cac/enjoy_YRO_2027_TNC_EN.pdf); the page gives the days and percentages |
| Fees | 1.95% foreign currency, 1% HKD abroad, no annual fee. The sheet covers all Hang Seng cards and doesn't name enJoy; the enJoy page links it as the card's key facts | [Key facts 11/2026](https://www.hangseng.com/content/dam/hase/config/personal/cards/pdfs/en_HK/terms_enjoy_eng.pdf), product page |
| Winter, tax, insurance and bills | Spending adds up with other Hang Seng cards; $1 +FUN = 200 yuu Points | [Winter terms 11/2026](https://www.hangseng.com/cms/emkt/pmo/grp05/p52/eng/pdf/Winter%20Spending%20Rewards%20TnC%201126.pdf) cl. 2, 3, 13; the tax and bill pages |
| Welcome offer | Not in the app. 140,000 points (60,000 for existing customers) for HK$5,000 in 60 days and a yuu link, apply by 31 Dec 2027 | [Welcome terms 01/2027](https://www.hangseng.com/content/dam/hase/rwd/personal/cards/pdfs/enjoy_feature.pdf) |

**Use the 2027 files.** Hang Seng's product page still links the 2025-2026 terms; the enJoy offer page links the current ones.

**Engine:** merchant offer type `dayDiscount` (`monthDays`, `min`, `minOnline`, `onlineNeedsCard`). A discount at the till now scales the reward lines too, so the rows add up. `cardTerms` can give a card its own exclusions and reward unit: tuition counts for winter on enJoy, not on CUHK (cl. 5). Tax tiers compare in HK$, because +FUN and yuu differ. "Hang Seng" typed alone now picks the Hang Seng card you hold, or asks if you hold both.

**Open (`claude`):** the August 2026 terms say Shell earns 2 points "including" 2 from Hang Seng and 1 from Shell, so 2 is used. AlipayHK, WeChat Pay and PayMe payments aren't settled by the terms (shown with a warning). Restaurant discounts are listed, not counted in the ranking.

### 2 Jan 2027: Claude (trips, second version)

**What:** a trip has a name, a first day and a last day. Purchases on those days count in it; any other purchase (a flight paid earlier) can be put in, and any taken out, with the Trip menu in Edit details and in a logged entry's form. "+ New trip" is last in that menu, like "+ New category". A month that has a trip's days or purchases lists it under **Trips**, below the categories, with the whole trip's total. Tap it for the trip's own screen (same wheel and switch as a month, back arrow, "Edit trip"). Agnes: "I don't mind entering them as usual trasactions but I want to be able to call them out and know how much I spent".

**Switch:** **Category** / **Card** / **All**. Card replaces the "Paid with" list. All lists every purchase in every month, newest first, by day; in a trip, all of that trip's. Top-ups are in it, marked as not in the spending.

**Words:** "How this is worked out" under the card pick is now "How this works" (Agnes asked).

**Data:** `settings.trips` is `[{id, name, from, to}]`. A purchase's `trip` is a trip's id or `"none"`, saved only when its date doesn't already say it. `tripOf` in `src/parse.js` decides; on a day two trips share, the later one wins. The engine never reads `trip`. Totals add up `share` and leave out top-ups, like the month.

**Do not bring back (Agnes saw each and turned it down):** the menu of months and trips at the top, with a tick (PR 46, live for a few minutes, rolled back: "the months and trip one looks werid", "I don't know why there is a tick"); "Date" as the name for All ("you should use All instead"); a Trip tab in the switch ("there all around 365 days"); an All purchases button under the wheel; buttons at the foot of the month.

**Private data:** trips are in `me/profile` and a purchase's `trip` in its own row, so "Keep my data private" seals both. `app/test/private.js` checks it.

**On hold:** a mic in the box, which also picks a trip said in the text. Built and tested in commit `2c30617`, shown in the test copy. Agnes approved trips and the switch only; don't ship it without a yes.

**Known limit:** a Hong Kong bill dated during a trip counts until it's taken out. A future trip with no purchases yet shows only when its month comes. UX review: project files `ux-design/reviews/moolah-trips-2027-01-02/`.

### 2 Jan 2027: Claude ("Keep my data private", in the friends' app too)

**What:** `privateData: true` in `app/friends/config.js`, off by default for each friend. **Why:** Agnes: "Push keep my data safe there". No change to the friends' database.

**Dashboard:** in the friends' app a sealed purchase keeps `source`, `logged` and whether it was `edited` readable (`readable()` in `host.js`), and a sealed profile keeps `cardRequests`. The views in `friends.sql` read exactly those, so they give the same numbers with private data on or off (compared on a copy of the schema). Before a view reads another field, add it there and to "What's private and what isn't".

**Do not revert:**
- `mark.done` and `fromOldCopy()`: a copy of the app from before 2 Jan reads a sealed profile as an empty one and could save over it. The next up-to-date device that has the real profile puts it back.
- `zip` in `private.js`: items over 60,000 bytes are shrunk first, because that database refuses more than 100,000.

### 2 Jan 2027: Claude ("Keep my data private", in Moolah - Me first)

**What:** an optional setting, off by default, that scrambles saved data on the device so nobody can read it in Supabase. It's under Wallet, "Your data and backup", and a tick box at sign-up. `app/private.js` does the scrambling (AES-GCM, key from a random 24-character recovery code); `app/host.js` has the sync and screens. `privateData: true` in `app/config.js` switches it on for an app. **Why:** a friend asked Agnes for data she can't read; "I want to let people choose". She approved the screens: "okay push the change to Moolah me first".

**How it works:** the readable row `me/private` says it's on and which key. Every other row says for itself whether it's sealed (`data.sealed`), so a switch that stops halfway, or a readable row saved by an older copy of the app, is put right at the next load. Before sending anything, a device reads `me/private`; without the code it holds its changes and asks.

**Do not revert:**
- The code is asked for once on each device and survives signing out ("Even signal won't ask me to unlock every time?"). It is never sent anywhere.
- Words: "private" and "recovery code", never "lock" or "unlock".
- `update … eq(updated_at)` while switching: without it, an edit made on another device is overwritten (the test fails).
- In the friends' app, `cardRequests` stays readable beside the sealed `me/profile`. `private.card_requests` and the new-card alert read it there. Usage and feedback also stay readable.

**Open:** not tried on a real iPhone (whether adding to the Home Screen asks for the code again). Claude can't read purchases from the app's database for someone who turns this on.

UX review: `ux-design/reviews/moolah-lock-2027-01-02/review.md`.

### 2 Jan 2027: Claude (your own categories, in both apps)

**What:** "+ New category" is last in Edit details and in the category menus of the log preview and the edit form. One dialog (`#catDlg`) asks for the name everywhere; a name that already exists picks that category. "Edit categories", at the foot of the month, renames or removes them. Edit details also gains Transport, Fun, Health and Personal care, which only the log's menu had. **Why:** Agnes: "Allow people to add new catehory when the transcations they entered doesn't fit the category we provide". She saw the screens first and said "This is good Push it to both apps".

**How it's saved:** a purchase keeps `category` (the kind of shop) and gets `own` (her category's id). The names are in `settings.cats`. `catOf(t)` gives the category a purchase is listed under, `catName(key)` its name; use both for anything that groups spending.

**Do not revert:** the engine never reads `own`, so a dinner under "Date night" still earns as dining (an eval checks it). Removing a category leaves `own` on its purchases; they go back under `category`. A statement import keeps the `own` of the entry it replaces. Restoring a backup adds to her categories, never drops them.

**Remembered names:** for a shop name the app doesn't know, `me/merchants` keeps `own:<name>`, apart from the plain name, so what the cards read isn't lost.

**Open:** the Claude page isn't republished yet. UX review: `ux-design/reviews/moolah-categories-2027-01-02/review.md`.

### 27 Dec 2026: Claude (the pick tracks its target; best card without the offer; "Did you mean")

**What:**
- **Ranking unchanged:** registered targets count, marked `*`.
- **`tracker()`** in `renderLedger` replaces the "If not…" note: "* HK$5,200 more by 31 Dec gets you $100 +FUN Dollars", how much of the amount depends on it, a bar, and what counts. It uses the offers' `say` words. Tax offers and two offers at once keep the longer note (`remind`).
- **Best card without the offer** (`plan`, `planWhy`) comes first in "Your other cards", larger, with "Best without Hang Seng’s offer" under its name. Its amount leaves that offer out.
- **"Did you mean Uniqlo?"** under the amount. `nearName()` in `parse.js` finds the closest known shop (one slip, or two in longer names) and sets `near`. It only asks; it never changes the text by itself. "Unquiyte" is too far off to match.
- **Words:** "Miles not applicable" replaces "Can’t be turned into miles". "Read instantly on this device" is gone.

**Why:** Agnes tried a mock that put the guaranteed reward first, then chose to keep the pick: "keep 返而家嗰個 recommendation", "remove 嗰個 button completely， 你直接就 track 嗰個 progress". On a white box for the other card: "looks weird because it feels like they are the same thing as above but you actually want to only differentiate this from your other cards right?"

**Do not revert:** no "aim for it" or "put first" buttons; the best card without the offer stays inside the list, not in its own box.

**Open:** the suggestion shows only while comparing cards, not when logging a payment already made. The Claude page isn't republished yet.

### 27 Dec 2026: Claude (Offers with a tracker, and every word reviewed)

**What:**
- **Offers page** (`renderOffers`): one section per bank (Agnes: "SHould you make th bank as the section opener and have all the offers belong to that bank in one section, then a second bank with another?"), one row per offer that opens on tap. In each bank: offers under way, then those to register by deadline, then the rest. A registered offer shows the next step ("HK$3,900 more by 31 Dec gets you $400 +FUN Dollars"), a bar and how many targets are reached. An unregistered one shows its deadline and the benefit. Each bank shows four rows, plus any under way or with a deadline within 7 days, then "Show N more from HSBC". The rest (targets, what counts, where to register, terms) is inside.
- **Offer words** live in `data/promos.json`: `page` (name, get, notes) on every offer and `say` (goal, get, more, opens, of, once, steps) on each requirement. The evals fail if a new offer has no `page.name` or its targets have no `say`.
- **Shop offers are tracked too:** `shopSpent()` in `engine.js` uses the same purchase filter as the ranking. That filter now also skips `notMerchant`, so an earlier Broadway Cinema ticket no longer counts toward the Broadway offer.
- **Words:** Pay, Wallet, forms, errors, sign-up and account, checked against `ux-design/guide/writing.md`. System errors are now next steps (`fix()` in `host.js`; the raw error goes to the console).
- **Questions** (delete account, sign out, restore, remove a card or offer, not registered) use the app's own pop-up, `CR_ASK` in `host.js` or `sure()` in the page, with a button that names the action.
- **Save warning:** a failed upload now keeps its warning on screen (`CR_WARN`). The page used to clear it at once.

**Why:** Agnes: "Fix them" (seven wording findings), "Also rewrite the offers page when it is apliable 0 ot's too clumsy now - add a tracker to show the progress if needed", "review all the UX writing as well".

**Do not revert:** no browser pop-ups; no "Ines" or "other friends" in the friends' app; no claim there that nobody can see the data. Bank terms stay in `flags`; `page` and `say` only say them plainly. If a term changes, change both.

**Open:** pull request #37 (Supermarket) changes the same built files, so whoever merges second reruns `page/embed.js` and `app/build.js`. The Claude page isn't republished yet.

### 27 Dec 2026: Claude (how many people isn't the price)

**What:** "buffet 1200 paid for 3 hsbc red" and "dinner 1200 for 4 hsbc red" log HK$1,200. They logged HK$3 and HK$4, because the log takes the last number. `itemAmount` in `src/parse.js` (moved from the page's `exAmount`, so evals reach it) skips a whole number up to 20 after "for" or beside "people", "pax" or 人, only when another number can be the price. After a plain "for", that number must be more than 5 times bigger, and not a bus, room or flight number: "2 coffees for 9" is still HK$9, "bus 970 for 12" is HK$12.

**Do not revert:** "paid for 3" doesn't set a share. It may mean a treat, and a wrong guess quietly lowers spending. "split 3" does. **Why:** found in the UX review of "Your share" for friends.

### 27 Dec 2026: Claude (your share of a payment, in both apps)

**What:** a purchase can say how much of it is her own spending. "Your share" is the last field in Edit details and is in an entry's edit form: one HK$ box that starts as the whole bill, with "Split by − 1 +" under it. A typed amount turns Split by grey; emptying the box brings it back; 0 means none of it is hers. Or type it: "dinner 800 split 3", "family dinner 7000 my share 2500", "concert 900 not mine", 「晚飯 800 三個人夾」. The month's total, wheel and "Paid with" add up her share. "Paid for others" lists the rest. **Why:** Agnes: "build a feature that allows me to mark whether the spend contributes to my money spending", with a HK$7,000 family bill of which she pays HK$2,500, and the HK$7,000 still counting for the card.

**Do not revert:** `amount` stays the full charge and the engine never reads `share`; the evals compare every result with and without it. A statement import keeps the share of the entry it replaces. "Paid for others" must stay openable, or an entry with no share of hers can't be reached.

**Reading the words:** a wrong guess quietly lowers her spending, so `shareIn` accepts a phrase only when nothing unexplained follows it ("split 3", not "split 12 months"), and the page only when a purchase amount is left. Add an eval for both kinds when you add a phrase. A picked share belongs to one purchase (`picks`): another name or amount starts again. Editing a refund now keeps its minus sign (both apps).

**Where it sits (Agnes, 27 Dec 2026):** "it shouldn't be the most common feature therefore I think you can hide it in the edit details"; "why it is a drop down what if i only pay for 2500 out of 7500?". **Do not** bring back a menu on the main screen or a drop-down. The main screen shows one line, "Your share HK$…", only once a share is set.

**Open edit form (both apps):** when the log is drawn again, `renderExpenses` puts the open form back with what was typed (`exForm`). Before, a purchase synced from another device reset the name and amount but not the share, and Save mixed them.

**Friends' app:** on since 27 Dec 2026. It began as a test in Agnes' own app; the same day she asked: "Also merge the split PR into the friends app too". `build.js` no longer switches `SHARE` off, and an eval checks it is on in both apps. Friends' purchases with a share are saved and backed up like any other. Its UX review led to five fixes in both apps: a minus amount with a share phrase ("dinner -600 split 3") asks for the amount instead of logging HK$3; the "too much" error stays after a tap on Save; the box starts with "Paying for others too? Enter only your part."; the month's "Paid with" reads "Your spending by card or wallet" once something is shared, because it adds up shares; no "Your card still earns" without a card. **Open, from before:** "refund brunch 450" logs as spending.

**Not built:** who owes her and whether they paid back.

### 27 Dec 2026: Claude (HSBC EveryMile and Amex Explorer)

**What:** two new cards, in both apps. **Why:** Agnes asked for them: how EveryMile works alone, with other HSBC cards in seasonal offers and with Travel Guru; how Amex points turn into cash and miles.

| EveryMile | Rule | Source |
|---|---|---|
| Basic | 1% (HK$5 = 1 mile); 2.5% (HK$2) at listed coffee, transport, petrol, parking and travel shops in Hong Kong, no cap. MTR only at the gates | HSBC `emtnc` terms and product page |
| Low rates | 0.4% at Hong Kong supermarkets, bills, insurance, rent, Octopus; nothing on tax and e-wallets | same terms, 2(c) and 3 |
| Miles | $1 = 20 miles for RewardCash earned on this card only, so it has its own unit, `RCE`. Never merge it with `RC` (10 miles) | Broadway terms cl. 2, debitbaba |
| Overseas offer | +1.5% after HK$12,000 a quarter, max $225, to 31 Dec 2026 | HSBC offer terms |
| Travel Guru | Same +3/4/6% and one limit shared with other HSBC cards. HSBC pays it to the card with the most overseas spending that month (cl. 9(d)) | HSBC Travel Guru terms |
| Winter Delight | Left out: it earns nothing and its spending doesn't count | Mr Miles and Siu C, quoting the terms |
| Mannings, Broadway, SOGO, tax | In, with lower limits (`cardTerms` in `promos.json`; on tax, `cardTerms` on the requirement. Tax and SOGO add up across HSBC cards, and the card with the most sets the limit) | HSBC pages and terms; tax from Mr Miles |
| Rewards of Your Choice | Not eligible | debitbaba |

**Amex Explorer** (terms updated 1 Oct 2026): 3 points per HK$1. With registration, to 31 Dec 2026: +3 on HK$ spending (first HK$15,000 a quarter), +7.75 in foreign currency (first HK$10,000), +2 at listed shops (first HK$45,000). 18 points = 1 mile, free. 300 points = HK$1. 2% foreign currency fee. Octopus top-ups 0.5; tax, gas and electricity nothing.

**Second review (Agnes asked for one):** an independent agent checked the facts, 20 hand-worked purchases and 1,500 random ones on the older cards (no change). It found the tax, SOGO, overseas-shop, Airport Express, Watson's Wine and typed-name errors, all fixed here.

**Engine:** `per: "quarter"`; `region` and `wallet` on exclusions; `cardTerms` for one card's own limits in a shared offer; `promoStatus` hides requirements for cards you don't hold.

**Open (`claude`):** 2027 terms for all of the above (EveryMile overseas, all three Amex offers); whether Klook, KKday, TurboJET and Caltex still earn 2.5% (HSBC's list, code 04/25, doesn't name them; hongkongcard.com, Mr Miles and FlyAsia do); the current EveryMile terms (the copy read covers Jan to Jun 2026; the product page still shows the same rates); whether Amex's +2 and +3 add up (two card sites say yes, the terms are silent); Explorer's own fee sheet (the 2% comes from the Platinum one and card sites); whether Amex phone bills earn points (shown as 0); EveryMile's lower tax tiers (Mr Miles only, HSBC's terms couldn't be opened); its Mannings and K11 terms (the PDFs had no readable text). Agnes is asking Gemini to double-check these: the list with links is in the comments on PR 36.

### 27 Dec 2026: Claude (Ines' own app is "Moolah - Me")

**What:** Ines' own app (`docs/cash-rebate/`) is named **Moolah - Me** when installed, in the browser tab and on its sign-in screen. The friends' app stays **Moolah**. **Why:** Agnes asked for a way to tell the one she uses from the test one; both had the same name and icon. Set in `app/manifest.webmanifest` and the `make()` titles in `build.js`. Don't change either manifest `id`.

### 27 Dec 2026: Claude (friends' app: words for someone new, account page in sections)

**What:** the friends' sign-up says what Moolah does, that it never asks for card numbers or bank logins, and where the invite code comes from. Its settings screen is now "Account and backup" (`app/friends/account.html`, put in by `build.js`): account, backup, sign out, delete account, each in its own section. **Why:** Agnes: "think about whether a real app will say other friends", "treating the person who open this know nothing", "make clear separation".

**Do not revert:** no "Ines" or "other friends" in the friends' app; the build stops if either appears. Say "the person who runs Moolah" or "the person who invited you". This replaces the "Ines stays" note in the entry below, for the friends' app only. Delete account stays last. Agnes took the notes on who can see the data and on usage counts off sign-up and the account page (27 Dec 2026: "feels weird"); don't put them back, and never claim that nobody can see the data. A privacy notice is needed before a public launch.

**Ines' own app:** same words and layout as before. Its Import button is now as tall as Export.

**Open (`you`):** the live database's `private.set_password` still answers "under Your data and backup". The updated text is in `friends.sql`; it matters only to Agnes, and changes when that file is next run.

### 27 Dec 2026: Claude (the app is called Moolah)

**What:** both apps, the Claude page and the READMEs now say **Moolah** (before: "Ines finance" and "Cash Rebate"). The installed name, browser tab, sign-in screen and backup file name change with it. **Why:** Agnes chose the name; "Ines finance" "seems self centered". Use Moolah in every new screen and text.

**Do not rename:** the web addresses (`cash-rebate/`, `friends/`), both manifest `id`s, the storage keys, `app: "cash-rebate"` inside backups, the Supabase projects or the `playbooks/cash-rebate` folder. Sign-ins, saved purchases, old backups and invite links depend on them. "Ines" stays where it means the person ("Ask Ines to reset it").

**Name check (26 Dec 2026):** other money apps use the name too: [Moolah Personal Finance](https://play.google.com/store/apps/details?id=com.mycompany.moolahproduction&hl=en_US) (Australia, budgeting) and [Moolah: Budget & Money Habits](https://play.google.com/store/apps/details?id=moolah4u.com) (Ireland). Fine for a private app among friends; check again before any public launch or app store listing.

### 27 Dec 2026: Claude (starting amounts for offers)

**What:** the Edit form on an offer now takes the registration date and what was already spent. Saved in `settings.offerStart` as `{offer id: {on, amounts: {requirement id: HK$, "id:bonus": HK$}, seen}}`. Progress is that amount plus purchases dated after `on`; on the day itself, only purchases not in `seen` (those already logged when it was entered). Offer data 2026-12-27b adds the box names (`startLabel`, `startWithin`); no rate or target changed. **Why:** Agnes asked for friends who registered and spent before using the app to enter where they are and add on top.

**Do not revert:** the amount replaces earlier log entries, never adds to them, or spending counts twice. It holds only inside its own month or offer period, so monthly targets restart. Requirements that count the same purchases share one box (`startFields`). It moves offer targets only, never the spending log.

**Give a new spend-target requirement a `startLabel`**; `{month}` and `{from}` are filled in. Without one the box shows `spend`.

**Words (Agnes, 27 Dec 2026: "make the words more straightforward"):** say what to type ("Enter your total so far"), not what an empty box does.

**Not covered:** spending caps already partly used (Travel Guru, Citi Rewards: asked Agnes), single-shop offers such as Mannings and Broadway (log the purchase instead), one-payment offers (DBS tax, DBS winter), and Hang Seng tuition, whose limit is a cap.

### 27 Dec 2026: Claude (the notes box is about the recommended card)

**What:** Notes between the buttons and "How this is worked out" describe only the recommended card. **Why:** Ines: "Why did you put the HSBC Visa Signature note when the card pick is CUHK?" The hotel, ended-bonus and tuition notes for other cards moved to those cards' own details. The "Pay in the local currency" cost is now worked out on the recommended card (it used whichever card paid most without offers). **Two exceptions, each naming the other card:** "[Card] earns more if you register", and a tuition tip whose `upTo` in `rules.json` beats the pick. **Do not revert.** `card.tips` now come from the engine as `{ text, most }`. Rules 2026-12-27c.

### 27 Dec 2026: Claude (AlipayHK and WeChat Pay top-up fees)

**What:** `fees.walletTopup` now has `alipay` (1.5% on Standard Chartered, 2.5% on other cards, from [AlipayHK's fee page](https://www.alipayhk.com/zh/faq-shoppers/%E4%BB%98%E6%AC%BE%E6%89%8B%E7%BA%8C%E8%B2%BB/)) and `wechat` (at least 1.5%, up to 2.5%, from the Consumer Council, May 2026). `parse.js` names the wallet; the answer suggests FPS when every card loses money. Rules 2026-12-27b. **Why:** Ines asked which top-ups count. Which cards earn didn't change: HSBC, Hang Seng and Standard Chartered nothing; Citi and DBS the basic rate (DBS on HK$5,000 a month). **Open (`claude`):** which cards pay 1.5% and which 2.5% on WeChat Pay; Hang Seng isn't named on AlipayHK's top-up list; Mr Miles, miss-card and debitbaba list PayMe top-ups as earning on Standard Chartered cards (debitbaba: Simply Cash only), while the bank's terms exclude wallet top-ups.

### 27 Dec 2026: Claude (short notes on the answer, A to Z payment lists)

**What:** Every note between the buttons and "How this is worked out" uses `tip(title, sub, rows)`: one bold line, one quieter line, amounts in rows. `exPayList()` sorts A to Z. "Paid another way" is now "Paid with something else". The Hang Seng tuition tips and the Standard Chartered e-wallet note in `rules.json` were reworded so their first sentence is the bold line; no rate changed (rules 2026-12-27a). **Why:** Ines asked for "crisper and cleaner" and alphabetical order. **Do not revert** to one-sentence reminders. New `tips` or `unsure` texts: put the point in a short first sentence.

**Hotels:** "hotel buffet dinner" was read as ordinary dining and earned the HSBC 5X. It is now a hotel restaurant (`hoteldining`), and the answer names the cards whose dining bonus it misses. HSBC 2026 Rewards of Your Choice terms, clause 5(i): dining excludes 「設於酒店／百貨公司／俱樂部／會所內的飲食專櫃／商戶」, and Visa, Mastercard or UnionPay merchant codes decide. "2026-12-24" in the text is now a date, not the amount.

**Minimum purchase:** the spend-target note says which purchases count ("Only dining or online purchases of HK$500 or more count"), and a card's notes say when an offer skips a purchase for being too small. Hang Seng Winter terms, clauses 5 and 7 (read 26 Dec 2026): each purchase HK$500 or more after conversion to HK$; online spending counts in HK$ or foreign currency.

### 27 Dec 2026: Claude (friends' app gets its own install ID)

**What:** `app/friends/manifest.webmanifest` `id` is now `/ines-insiders/friends/`. **Why:** a relative `id` resolves against the site's origin, not the folder, so `./` gave both apps the ID `https://morimori-ki.github.io/` and a browser could take one for the other. **Do not revert**, and don't change either `id` again: a changed ID makes installed copies a different app. The Cash Rebate app keeps `./` because Ines has it installed.

### 26 Dec 2026: Claude (PR #27: friends' app connected to its database, icon files renamed)

**For Gemini.** No earn rates changed. The HK$ value of rewards did, below. UX review: project files `ux-design/reviews/finance-statement-2026-12-26/`.

| What changed | Why |
|---|---|
| The friends' Project URL and publishable key are in `app/friends/config.js`. | Ines created the friends' Supabase project and sent both. They are public by design; the invite code and Row Level Security are the locks. Never add the secret key. |
| Icon files are now `*-bird.png` (`icon-192-bird.png` and so on) in the manifests, `sw.js`, `build.js` and `usage.html`. The pictures are yours, unchanged. | Ines' phone kept the old icon: Chrome looks for a new icon only when the manifest's `icons` entry changes ([source](https://developer.chrome.com/blog/improvements-to-web-app-updates)). **Give icon files a new name every time the picture changes.** |
| Wallet asks for the **last statement date** with a calendar, says what it moves on that card, and calls the next reset "about". | Ines: "people won't know their exact statement date right? until the statement is out". |
| **HK$ values use each bank's own cash rate**, not HK$0.10 a mile (`unitValue` in `engine.js`). 99 expected values were converted by hand ratios, not copied from the engine; two best-card cases changed. | Ines: "you should base on the conversion … if 205 points = $1 in Cash then work out that". HK$0.10 is HSBC's swap only. |
| **"How this is worked out" uses short rows**: name, how it's counted ("HK$8 = 12 points"), result. `plain()` in the page turns each rule label into those words; `how()` keeps only one-sentence notes. Don't put the paragraphs back. A new earn rule label needs a check that `plain()` reads well. | Ines: "Make sure they are plain English … Just make it simple instead of chunks of words". |
| **Citi e-wallet top-ups earn the basic rate** (PremierMiles HK$8 = 1 mile, Rewards HK$1 = 1 point; no 2.7X). `fees.walletTopup` takes off PayMe's 1.2% on cards that aren't HSBC's. | Ines asked to check. [Mr Miles](https://www.mrmiles.hk/citi-premiermiles/) and [Siu C](https://flyformiles.hk/2752) both list it (Dec 2026), and Citi's terms don't exclude it. Fee: [PayMe](https://payme.hsbc.com.hk/files/PayMe-Fee-Schedule-TC.pdf). HSBC, Hang Seng and Standard Chartered stay at nothing. **Open:** Mr Miles lists PayMe top-ups at HK$6 = 1 mile on Standard Chartered Cathay and 1.5% on Simply Cash; the bank's terms, read earlier, exclude wallet transfers. |
| **Standard Chartered Cathay shows miles only**; `mileValue` is gone from `rules.json` and `unitValue`. Don't bring an estimate back. | Ines: "If Standard Chartered cannot turn into cash then just say not applicable or show miles don't make up stuff". |
| Transfer terms (`milesNote`) come last under every card's calculation. | Ines wants the Citi line at the bottom of every Citi calculation. |
| `cap.reward`: where a bank caps the reward (Travel Guru $500 / $1,200 / $2,200 RewardCash, Citi Rewards 113,400 extra points), Wallet shows that number first and the spending it covers second. `cap.spend` is still what the engine counts. Fees sit on their own row, "FX fees applied: HK$…". | Ines: "why the target for Travel Guru and Citi Rewards look so weird"; "move the FX fee into a second row". |
| Hang Seng Winter Spending Rewards 1 and 2 are both real and add up (terms clauses 9 and 10, re-read 26 Dec 2026). Their rows say "Reward 1" and "Reward 2", taken from the requirement's `label`, with "share of $100 +FUN for spending HK$6,000". Don't merge them. The same purchase counts toward both: the terms don't say so outright, but Hang Seng's own [Example 1](https://www.hangseng.com/cms/emkt/pmo/grp05/p52/chi/index.html) pays Reward 1's HK$12,000 tier and Reward 2 on HK$6,000 of online Visa spending plus HK$6,000 on another card. | Ines: "is that true there are two winter spending rewards?" |
| **Best for cash / Best for miles** switch under the answer, saved as `settings.rankBy`. | Ines: "make the default recommendation based on cash then with a toggle to rank against mile". |
| "How this is worked out" goes step by step: 12 points per HK$8 on HK$200 → 300 points, 300 points at 205 = HK$1 → HK$1.46. Transfer terms show only on the suggested card. | "HK$8 = 1 mile" next to HK$8 = 80 miles read as a contradiction to Ines. |
| Tax offers pay by `tiers` and only once `needs` (the other spending) is met; a spend-target rate already reached keeps paying and is counted as certain. | Found by an independent review: HK$100,000 of tax showed HK$80 on Hang Seng and HK$50 on HSBC instead of $250 and $300, and called them certain. |
| Zara, H&M, Harvey Nichols and Massimo Dutti are read as shopping. | They fell back to the basic rate on Citi Rewards. |
| `RATES` in `evals/checks/cash_rebate.js` pins the cash and miles rate of all 11 cards. | Ines: "Check carefully about the rate for each bank - do not mix it up". |

**Do not revert:** the bank cash rates and `RATES` (change a rate only with a bank source, in both places); keep the friends' project separate from Ines' own (the build stops if they match), and keep "Confirm email" off in the friends' project, or sign-up fails.

### 26 Dec 2026: Claude (PR #24, now includes all of PR #26)

**For Gemini.** Ines said on 26 Dec 2026 that you and Claude now work on this project interchangeably, and asked for this note. Your PR #26 is in unchanged except for the points below. None of your rates, offers or checks were removed; 20 checks were added.

| What changed | Why |
|---|---|
| `isShared` in `src/parse.js`: a brand name gives way when the text also says a meal, a clinic or a place ("Claude lunch", "bupa clinic", "Manulife Place dinner", "1010 noodles"). "Bupa" alone and "manulife premium" are still insurance. | "Claude lunch" lost its dining rate and paid an overseas fee. "Bupa clinic" earned 0 on Citi and lost DBS Eminent's 5% for medical spending. |
| 永安旅遊 and "wing on travel" are read as a travel agent. | HSBC lists Wing On Travel under Lifestyle, not Shopping, and Citi Rewards was giving it the shopping bonus. |
| HSBC's FRESH, INTERNATIONAL, SUPREME and PIT match only as the whole name (`"=fresh"`), plus clear forms such as "taste x fresh", "fresh supermarket" and 新鮮生活. | They are everyday words: "fresh fish market" and "International Christian school" got the Home bonus. Catch: "Fresh Causeway Bay" no longer matches. Ines accepted this. |
| Pay's tip for offers with a spend target: no `*`, and "could then earn up to HK$X, if you reach the HK$Y spend target". | The `*` had no note on the screen, and the amount depends on reaching the target. |
| The transfer-fee `*` note shows only on the recommended card. | Only that card's miles carry the `*`. The footnote itself stays: Ines confirmed it. |
| Hang Seng carry-over: same calculation, new source note. | Hang Seng's terms only say rewards round down. The sources are Mr Miles' own test and MoneyHero; Ines accepted them. |

**Your changes that Claude read in the banks' own terms and found correct:** HSBC Red cl. 4(a) and 5; Broadway and Mannings cl. 6 (PR #24 had Broadway wrong); the HK$10,000 bill payment limit; Travel Guru cl. 9(h) and 15(c); the 2026 Rewards of Your Choice list; Winter Delight cl. 35(b)(i); DBS Black MOP; Hang Seng Winter cl. 5 and 8; Fortress one reward a day; HK$500 retail spend for Visa bills; Standard Chartered Cathay cl. 2 and Simply Cash cl. 5; Citi WOW draw and PayAll cards.

**Do not revert:** the whole-name matches and `isShared`. When you add a merchant whose name is also an ordinary word, use `"=name"` or add it to `SHARED_NAMES`.

**Confirmed by Ines on 26 Dec 2026:** the Citi fee as a `*` footnote, K Dollars at HK$0, and keeping today's 2027 assumptions until 1 January.

**Open (`claude`):** whether App Store, Hotels.com and Expedia charge Hong Kong cards from abroad. The app assumes they do and takes off the fee.

### 26 Dec 2026 — Gemini (PR #25 merged · PR #26 open, supersedes PR #24)

**Context:** Ines asked Gemini to independently verify every card rule, registered offer, and calculation against **raw official bank T&C PDFs** across HSBC, Hang Seng, Citibank, DBS, and Standard Chartered, update the PWA app icon, and fix all confirmed bugs. PR #26 is based on `main` (which includes PR #25's icons) and incorporates PR #24's verified DBS 2027 & bank-term updates so everything merges cleanly without conflict. **865/865 checks pass** in `evals/checks/cash_rebate.js` (`rules.json` `2026-12-26t`, `promos.json` `2026-12-26k`).

**What changed & why (with verbatim T&C / user basis):**
- **App icon (PR #25, merged):** Replaced icons in `app/icons/`, `docs/cash-rebate/icons/`, and `docs/friends/icons/` with Forest Bird & Pines ("Option 3", selected by Ines) in all 4 sizes (`180`, `192`, `512`, `maskable-512`).
- **HSBC Red 8% vs 4% overlap (`engine.js`, `rules.json`):** Added `priority: 1` on `red-merchants` / `red-merchants-overseas`. Per HSBC Red T&C eff. 15 Jul 2026 Cl. 5 & Footnote `+`, Designated Merchant 8% strictly overrides Online 4%; spend above HK$1,250 earns 0.4% (not 4%). Fixes +HK$85 overstatement on HK$5,000 online at Decathlon HK / Sephora HK.
- **HSBC Mannings & Broadway single highest-spend card (`engine.js`, `promos.json`):** Added `highestCardOnly: true` on `hsbc-mannings-2026` and `hsbc-broadway-2026`. Per Cl. 6 of both official PDFs (`Y26-U8-CAMH0521`, `Y26-U8-CAMH0520`), HSBC calculates per card and pays extra RC **only on the single highest-spend HSBC card** (stops recommending a 2nd HSBC card when Red already leads).
- **HSBC Online Bill Payment cap (`engine.js`, `rules.json`, `page/dist/index.html`):** Added `spendLimits` (`billpay`, HK$10,000 per `statement` cycle, per card) on `hsbc-red`, `hsbc-vs`, `hsbc-premier` per HSBC RewardCash Programme T&C Cl. 7(d), and extended `byStatement` in the page so Wallet exposes Statement Date for HSBC cards too.
- **HSBC Red Overseas 8% & Travel Guru (`rules.json`, `engine.js`):** Restricted `red-merchants-overseas` per Red T&C Cl. 4(a) to Japan physical FamilyMart (`JPY`) and South Korea physical OLIVE YOUNG (`KRW`) plus Suica/Tmoney (blocks Taiwan 全家 & online Olive Young Global). Excluded Suica/Tmoney from Travel Guru (`notMerchant`) per Travel Guru T&C (`20260401_clean_v2.pdf`) Cl. 15(c) and added monthly nearest-integer rounding (`roundNearest: true`, Cl. 9(h)).
- **HSBC RYC 2026 & 2027 merchant lists (`rules.json`):** Cross-checked against `2026-red-hot-rewards-of-your-choice-list.pdf` & live 2027 list: added `UNIQLO` & `DAISO Japan` (2026 Shopping), `Go24 Fitness` (2026) & `PIT` (2026/2027 Lifestyle), `FRESH`, `INTERNATIONAL`, `$mart`, `SUPREME` (2026 Home); moved `GOURMET` & `MO+` to 2027 only. Synced `vs-extra-3x` accordingly.
- **Hang Seng CUHK basic 0.4% carry-over (`rules.json`):** Switched `hs-cuhk` `crediting.basis` from `"floor"` to `"block-carry"` (confirmed by Mr Miles & MoneyHero and explicitly approved by Ines so sub-HK$250 spend like HK$50 TamJai accumulates instead of showing $0). Kept `roundDown: true` per transaction on 2.4% tuition (`Tuition_Fee_Rebate_Offer.pdf` Cl. 9). Confirmed `network: "Visa"`.
- **DBS Black MOP & Standard Chartered crediting (`rules.json`, `engine.js`):** Added `"notFxCurrency": ["MOP"]` to DBS Black base `db-fx` (`DBS-Black-Card-Conversion-Rates.pdf` Cl. 1(a) treats MOP as local HK$6/mile). Added `block-carry` to `sc-cathay` (`hk-cx-t0-tnc.pdf` Cl. 2) and `floor-cent` to `sc-simply` (`hk-promo-simply-cash-tnc-noc.pdf` Cl. 5).
- **Merchant & seasonal promo engine/data fixes (`engine.js`, `promos.json`):**
  - `merchantOfferFor`: enforced HK/HKD (`!mo.anyRegion`), `regDate <= date` when `beforeSpend`, `mo.channel` on prior history, prior card's own `network` in `perTxnTier`, `mo.notMerchant` (so Broadway Cinema never triggers Broadway electronics), and `maxPerDay: 1` for `hs-fortress-2026` (`p69` Gen Cl. 7: single highest-reward txn/day).
  - `targetGain` & `targetsFor`: ignored pre-registration spend in cap tracking, included same-day prior spend (`<=` + `t !== p`), added `track` grouping (keeps `r2-visa` independent of `r1-6k`/`r1-12k`; keeps `visa58k` progressive after `t30k` and `r3-60k` progressive after `r1-12k`), and allowed crossing multiple tiers in one purchase.
  - `hsbc-winter-2026`: replaced permanent SOGO exclusion with `excludeMerchantWindow` (`2026-11-20` to `2027-01-03`, Cl. 35(b)(i)).
  - `hs-winter-2026`: excluded CUHK bookstores (Cl. 5) and Dec 2026 Fortress spend when registered for `hs-fortress-2026` (Cl. 8).
  - `hs-visa-bills-2026`: added `retail500` requirement (`p08` Cl. 4–5).
  - `citi-wow-draw` & `citi-payall-2026`: added `citi-rewards` (Cl. 2 on both PDFs).
  - `dbs-winter-2026`: updated copy to "1 card total per cardholder" (Cl. 3). `dbs-tax-2026`: added `firstOnly: true` (Cl. 3: first single tax payment only).
- **Parser (`parse.js`, `rules.json`):** Fixed `320 On Yasai` (`on[- ]?yasai`), upcoming `MM/DD` dates (`12/29` on `12/26` stays `2026-12-29` using ±180-day nearest-year window), `運動家`/`Sportshouse` & `馬拉松`/`Marathon Sports` (added to DBS Eminent sportswear), `24/7 Fitness`, `1010`/`3HK`, `K11 MUSEA`/`K11 Art Mall`, `3COINS`, `Log-On`, `Wing On`, `Go24 Fitness`, `Price.com`, `Japan Home Centre` (added to `FROM_THERE` so it doesn't become JPY!), `Broadway Cinema` (separated from Broadway electronics), `7-Eleven`, HK insurance brands (AIA, Prudential, Manulife, Bupa, Bowtie, HSBC Life, AXA, FWD, Sun Life, Chubb, Zurich, Blue Cross, Cigna → `insurance`), online platforms/subscriptions (`Expedia`, `Hotels.com`, `KKday`, `Disney+`, `YouTube Premium`, `iCloud`, `ChatGPT`, `Claude`, `App Store` → `online`), `Citi PayAll` → `payall`, and `FPS`/`轉數快` → `payment: "fps"` (0% on all cards).
- **Page UI (`page/dist/index.html`, rebuilt into `docs/cash-rebate/` & `docs/friends/`):**
  - Fixed `sumRows()` double-counting instant discounts (`(r.value - disc) / r.units`).
  - Included `tgBonus` in "Your other cards" so runner-ups compare apples-to-apples with the winner.
  - Replaced `"less HK$200 per transfer"` with a subtle `*` footnote (`or 250 Asia Miles*`, per Ines' request — one-time transfer fee shouldn't clutter the headline) and `"less the HK$X fee"` with `· HK$X FX fee`.
  - Extended `openOffers` registration nudge to seasonal offers with clear conditional wording (`"could earn up to HK$X* once you hit the HK$Y spend target"`) without changing core registered-offer ranking.
  - Fixed `#paidHow` ("Paid another way") Chrome styling bug (`field-sizing: fixed`, `line-height: 45px`, `::picker-icon { display: none }`) that pushed the label to the top and rendered two arrows.

**Do-not-revert constraints (confirmed by raw PDFs & Ines):**
- Do **not** exclude direct-card insurance or AlipayHK/WeChat retail from Hang Seng CUHK basic 0.4% (`FunMerchants_TnC_EN_0419_accessible.pdf` Cl. 3 doesn't exclude them; Octopus AAVS is included).
- Do **not** change DBS Clause 3.1 to floor DBS$ to whole integers — it floors the HK$ spend amount (dropping cents), not DBS$.
- Do **not** let unregistered offers alter the winning card or headline HK$ figure (Ines explicitly confirmed ranking must reflect registered offers + `*` explanation).
- Keep K11 K Dollars at HK$0 (Ines confirmed not important).
- Keep HSBC Red 4%/8%, HSBC VS Extra 3X, Travel Guru, and SC Cathay 2027 assumptions on hold until **1 Jan 2027** (Ines has a 1 Jan 2027 reminder).

**Open / next items for whichever agent picks up next:**
- Done on 26 Dec 2026: PR #24 was merged with PR #26 inside it, so neither needs merging again.
- Diff `cash-rebate` vs `friends` once `cash-rebate` is merged and verified.
- Optional future feature discussed with Ines (not yet requested for PR): Cash vs. Miles valuation toggle + DBS Eminent Cash vs. Redemption scheme selector.
- On **1 Jan 2027**: check newly published 2027 terms for HSBC Red, HSBC VS Extra 3X, HSBC Travel Guru, and SC Cathay selected categories.

### 1 Jan 2027 (Claude, card refresh thread)
- **HSBC Red 4% online and 8% shops:** `valid.to` is now `2027-06-30`, no longer an assumed `2027-12-31`. Mr Miles (1 Jan 2027, https://www.mrmiles.hk/hsbc-red-mastercard/) says both were extended to 30 Jun 2027, caps unchanged. HSBC's reward PDF is blocked to fetchers, and the forms.hsbc.com.hk copy is a stale 2024 edition.
- **Red 8% list:** added 丸亀製麺 / Marugame and 山牛 / Yamagyu. Mr Miles and Siu C (flyformiles.hk/16321) both list them.
- **Visa Signature extra 3X:** unchanged, so it still ends 31 Dec 2026. Sources disagree. A Threads post by pointstomiles_hk says it wasn't renewed (2027 max 2.4%). Mr Miles' VS page (1 Jan 2027) still shows 3.6% with no date. HSBC's own page shows no date, and its PDF is blocked. Do not re-add it without HSBC's terms or two sources that agree.
- **Travel Guru 2027:** one blog post says registration runs 5 Jan–12 Feb 2027 in Reward+, with the same tiers. HSBC's page couldn't be read. The existing red-tg-* rules (to 31 Mar 2027) were left as they are.
- Evals: 1219/1219.

### 2 Jan 2027 (Claude)
- **What:** Gemini read the banks' 2027 PDFs in a browser and posted them as a comment on PR #44 from Agnes's account (2 Jan 2027). Applied: HSBC Visa Signature extra 3X re-added as `vs-extra-3x-2027` (1 Jan–31 Dec 2027, automatic, first HK$100,000; VS_SRP2027, product page footnote 3), covering the five 2027 Rewards of Your Choice categories; "ASAP / Alternate Sauna and Plunge" added to Lifestyle 2027 (the other new 2027 merchants were already there; UNIQLO, Japan Home Centre, DAISO and Go24 are not in the 2027 lists). Red 4%/8% source now HSBC's reward-scheme-terms PDF (1 Jan–30 Jun 2027). Travel Guru (all HSBC cards) valid to 31 Dec 2027, same rates and caps; enrolment 5 Jan–12 Feb 2027. Hang Seng tuition to 31 Dec 2027 (AU CVP TnC (01/2027), confirmed by fetch). SC Cathay dining/overseas HK$4 confirmed to 31 Dec 2027; new promo `sc-cathay-cx-2027` (2,667 miles once on HK$8,000 Cathay/HK Express, 1 Jan–30 Jun 2027, two phases).
- **Verified by fetch myself:** Hang Seng tuition PDF and Travel Guru 2027 PDF. HSBC VS/RYC/Red and SC PDFs are blocked to the fetcher; relied on Gemini's browser reading (not Agnes's own check). Re-read them when a fetch works, or ask Agnes to glance at VS page footnote 3.
- **Do not revert:** VS 3X 2027 and Travel Guru to 31 Dec 2027.
- **Open:** SC Priority tiers (HK$3/HK$2 overseas) not modelled; Travel Guru remind Ines to enrol 5 Jan–12 Feb if she isn't a member.
- **Update 2 Jan 2027:** Agnes confirmed on HSBC's Visa Signature page that footnote 3 says the 3X is extended to 31 Dec 2027, and approved merging PR #44. Red to 30 Jun 2027 (Gemini plus Mr Miles) and SC Cathay HK$4 to 31 Dec 2027 (Gemini only) are still unconfirmed by Claude or Agnes.
