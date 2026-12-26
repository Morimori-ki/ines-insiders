# Cash rebate playbook (Hong Kong)

Ines' Insiders follows this playbook when Ines asks which card to use, wants a purchase logged, asks about caps, offers, registrations, rebates or miles, or sends a card statement.

## Her cards and data

- **Cards:** HSBC Red (Mastercard) · HSBC Visa Signature (RYC 5X on 賞世界) · Citi PremierMiles (Mastercard) · Hang Seng CUHK card (Visa, confirmed by Ines on 9 Dec 2026).
- **Other cards the app knows** (for friends, or if she gets one): HSBC Premier, DBS Eminent Signature and Platinum, DBS Black World, Citi Rewards, Standard Chartered Cathay, Standard Chartered Simply Cash. They are not in her wallet. A missing wallet falls back to `defaultWallet` in `rules.json`, never to every card.
- **Every card read against its T&C (26 Dec 2026):** DBS e-wallets and Octopus earn on the first HK$5,000 a calendar month, per cardholder (`spendLimits`); Eminent's 5% and 1% include e-wallets but not Octopus auto top-up; Citi Rewards' two bonuses share 113,400 extra points a statement (`cap.weight`); Hang Seng's +FUN Dollars terms exclude e-Banking bills and stored-value or e-wallet top-ups, but not Octopus auto top-up. Spending goals (`minStatementSpend`) count local spend and lift earlier foreign spend when crossed; DBS Black's runs by calendar month (`goalPer`). Hang Seng's 2.4% covers university tuition (CUHK included) only through e-Banking, 2.4% in all, capped at $200 a phase; by card it covers only the colleges, exam bodies and bookstores in clause 6 (`card.tips` points to e-Banking, or asks for the school's name). `src/parse.js` reads the school from the whole text and stores one name for it; schools outside clause 6, and courses at exam bodies, earn no 2.4%. `goalWhen` leaves patacas out of DBS Black's goal. Sources and open points: Card source tracker.
- **DBS 2027 terms (read 26 Dec 2026):** Eminent and Black run on through 2027 with the same rates and caps, but need a new registration (`dbs-eminent-2027`, `dbs-black-2027`): from 17 Dec 2026, counting from 1 Jan if done by 31 Dec, otherwise from the next day. Pet shops, pet food and supplies, and vets join Eminent's 5%. From 1 Feb 2027 e-wallets count on the first HK$3,000 a month: for Eminent that covers all rewards; for Black only the goal and the extra miles, because the DBS$ scheme terms still say HK$5,000. A goal counts its own e-wallet limit even when Octopus has used up the basic one. The app shares Eminent's HK$3,000 across both Eminent cards and keeps it inside the DBS$ scheme's HK$5,000: cautious, the terms don't say. Eminent counts by posting date and Black by transaction date; the app uses the purchase date. "Top up Octopus with Apple Pay" is e-wallet spending, not Octopus auto top-up. `spendLimits` takes `valid`, `registration` and `rule` for this.
- **Still unpublished for 2027 (26 Dec 2026):** HSBC Red, Visa Signature's extra 3X, Standard Chartered Cathay's HK$4 categories. Not settled by the terms: Citi e-wallet top-ups, and paying a shop by AlipayHK or WeChat Pay on Standard Chartered cards.
- **Reading bank sites:** HSBC, Hang Seng and Standard Chartered block automated readers; the built-in browser on Ines' Mac opens them. Use `www.hangseng.com/cms/…`, not `cms.hangseng.com`, and scroll and screenshot PDFs. Hang Seng offer pages carry their full terms at the bottom.
- **Blog cross-checks for the friends' six cards (25 Dec 2026):** rates match Mr Miles, and Siu C except Citi Rewards (that page dates from 2013). Standard Chartered's category terms (01/2026, PDF sent by Ines) are applied: hotel restaurants and booking sites earn the basic HK$6, Octopus auto top-up earns, wallet top-ups don't. Its Cathay and HK Express offer terms give HK$2 a mile on HK$8,000, once (kept as an offer, not a rate). Citi Rewards' terms leave Octopus out of the extra points only, so the app counts the basic point; they don't mention e-wallet top-ups, so the app counts 0 and says so.
- **HSBC Travel Guru:** the level is picked in Wallet (`choices.tg`: `none`, `go`, `ging`, `guru`) and lives in her own data, not here. HSBC's published terms end 31 Dec 2026; the app assumes the rates carry on to 31 March 2027, then stops. Ask Ines about her membership then (a scheduled task does). Look for new terms on each refresh.
- **HSBC Red in 2027:** Ines decided on 25 Dec 2026 to keep the 8% and 4% rates, with the same caps, through 2027. HSBC's published terms end 31 Dec 2026, so the rules carry `valid.published` and the app says "assumed to continue". Don't expire them on a refresh. When HSBC publishes 2027 terms, use those, drop `published`, and tell Ines if they differ.
- **Friends' app:** `docs/friends/`, its own Supabase project and invite codes. See `app/friends/README.md`. Never open friends' data unless Agnes asks, and never mix it with hers.
- **Where Ines logs (their choice, 25 Dec 2026):** the installable app, on phone and Mac, saved in their own Supabase. The Claude page's log is the copy up to the move. When asked in chat to log a purchase, point to the app; don't add it to the Claude page, or the two logs drift apart. For questions about spending after the move, ask for a backup export.
- **Two front ends, same screens:** the Claude page (below) and the installable app (`app/`, synced through Ines' own Supabase project, see `app/README.md`). Chat can't read the app's Supabase data yet; if she uses the app, ask her for a backup export (Wallet → Export backup).
- **Her data** in the Claude page lives in the page's database. The slug is `54c28ad5-49f5-4761-bcc8-5c4f3dbec353`; read and write it with the artifact database tools.
  - `me/profile`: `wallet`, `settings` (`statementDates` ({card id: day}, set under each Citi card in Wallet; `citiStatementDate` is the older form); `mileValue`, `dccMarkup` and `networkSpread` may exist in old profiles and are ignored: the app uses `mileValue.default` and `fees` in `rules.json`; `choices.tg`; `choices.ryc`: `dining`, `home`, `shopping`, `lifestyle` or `world`; HSBC also allows a split such as 3X + 2X, which the app can't hold yet), `registrations` ({offer id: "YYYY-MM-DD"}) and `customOffers` (offers she added herself: tracked, never counted in the ranking).
  - `me/profile/tx/<id>`: one purchase, `{date, card, amount (HKD), currency: hkd|fx|dcc, fxCurrency, fxAmount, region: hk|overseas, channel: instore|online, category, merchant, payment: card|ewallet|ewallet_topup|octopus|billpay, mobile: true for Apple/Google/Samsung Pay, source}`. No `card` = paid another way (`cash`, `octopus_spend`, `ewallet`, `uk_chase`).
  - `me/profile/recon/<id>`: statement checks (predicted vs credited).
  - `config/rules`, `config/promos`, `config/fxrates`: the shared rule data. (`config/flags` is no longer shown: open source questions live in the [Card source tracker](https://claude.ai/artifact/386vggq6Lwz9XUT1jVefU7).) The page uses whichever is newer, this repo's copy or the database's.
- **Mile value:** HK$0.10 unless `settings.mileValue` says otherwise. It is the app's estimate: no bank terms found give a HK$ value for a mile when spent (Standard Chartered charges HK$0.1 for each mile taken back on a time deposit). Say so whenever an answer depends on it.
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
```

A new card also needs a line in the page's `UNITS` table if its reward is a new currency. Then update the Claude page at the slug above from `page/dist/index.html`, and open a pull request to `main`. Merging updates both apps through GitHub Pages.

## Scheduled work

"Card rebate refresh" (Mon and Thu 8:00 HK) re-checks sources for every card in `rules.json`, cross-checks Mr Miles and Siu C flymiles, investigates statement mismatches, updates the `config/*` docs and the Card source tracker, opens a PR and reminds Ines about registrations and targets. It never changes her registrations or purchases.

## Guardrails

Facts, not advice. Bank terms decide what is paid. Never register, pay or log in at a bank for her.
