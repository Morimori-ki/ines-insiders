# Response to the independent review (9 Dec 2026)

Two separate Claude Sonnet reviewers worked without seeing each other's work:
- **Terms reviewer.** Checked every rule and offer against bank pages and secondary sources (`terms_review.md`, 76 rows).
- **Calculation reviewer.** Built its own reference model from bank sites before opening the engine. Its cases were frozen with a hash, then compared with the engine (`calc_review.md`, `blind_cases.json`).

## Scores before the fixes
| Review | Result |
|---|---|
| Terms (65 checked) | 41 match · 14 partial · 6 unverifiable · 4 mismatch · 11 offers missing |
| Blind calc: best card | 32/47 |
| Blind calc: net value per card | 127/188 |
| Blind calc: descriptions | 132/135 fields |

The reviewer sorted the disagreements. 18 rows were the reviewer's own errors, for example assuming Red earns RYC. 37 rows depended on unpublished or conflicting terms. That left 4 engine bugs and 7 rule-data errors.

## Fixed (rules 2026-12-09d)
| Finding | Fix | Test |
|---|---|---|
| Registration flag never enforced | Rules with `registration` earn nothing until the saved registration date | ryc-2027-not-registered |
| RYC 2027 period started 23 Nov 2026 | Now 1 Jan–31 Dec 2027 | — |
| HS tuition: e-Banking bill pay excluded | Bill-pay exclusion skips tuition (`exceptCategory`) | hs-tuition-billpay |
| HS tuition cap $200 per year | $200 per half-year (`per: "half"`); no registration | hs-tuition-new-phase |
| VS 3X only overseas and dining | Adds HSBC's RYC designated-merchant list (read 9 Dec 2026); HK$100k/yr cap | online-hkd, broadway-3500-tier |
| Red: FamilyMart key never matched | Separate overseas rule (region overseas) sharing the HK$1,250 cap | red-familymart-japan |
| "cosme" matched Cosmed; Sushiro Japan got 8% | Merchant keys match whole words only; HK merchants need region hk | cosmed-not-cosme, sushiro-japan |
| Exclusions ignored category | Tax → 0 on all cards; bills/insurance → HSBC 0.4%, Citi/HS 0; new Insurance category | tax-by-card-online, insurance-online |
| VS bill pay 0 | 0.4%, same as Red | bill-payment |
| Citi HK$3 tier only on the crossing purchase | Lifts all foreign spend in the statement | citi-tier-lifts-cycle |
| Citi statement boundary | Setting is now the statement (closing) date; old "starts on" values migrate | citi-statement-date |
| Citi CNY/MOP treated as foreign currency | HK$8 a mile, still 1.95% fee | citi-cny |
| Citi earned on e-wallet top-ups | Treated as nothing until confirmed | payme-topup |
| Reader: 淘寶 ¥ → JPY; "payment" → PayMe; T-money | Fixed | parse cases |
| DCC markup counted on top of the HKD amount | Markup = amount − amount/1.03 | dcc-japan |
| Instant discount added on top of full rewards | Rewards are now earned on the amount charged after the discount | xiaomi-instore |
| Hang Seng rankings used fractional units | Uses whole units actually credited | hk-dining, tuition-rounding |
| PayAll label implied 1% at HK$50k | Label says 1% needs HK$300k | — |
| HSBC Fortress cached tiers were wrong | Replaced with the expired Mar–May 2026 terms; still off | — |
| HS winter HK$6,000 tier missing | Added, marked probable | — |
| HSBC tax: Red eligibility unclear | Red confirmed eligible; Visa boost noted | — |
| HSBC × SOGO missing | Added (23 Oct 2026–3 Jan 2027, 6% over HK$3,500, cap $700 RC) | — |

## Where the reviewer was wrong (engine kept)
- **Wellcome is not an RYC supermarket.** HSBC's RYC list names ParknShop, Donki, 759 and others, but not Wellcome. VS correctly earns 0.4% there (L01, S01).
- **F08 RYC part.** Red is not in RYC.
- **A01.** In 2027, without registration, 5X is not earned. The reviewer's own problem #1 says the same thing.
- **C03.** The answer depends on Ines's real Citi statement date. With a calendar-month cycle, the engine's answer is right.

## Still unresolved (shown as flags)
- Red 4%/8% after 31 Dec 2026.
- VS 3X cap: only the 2024 terms state it.
- Citi rounding and e-wallet top-ups.
- Hang Seng Xiaomi 18 Pro × Fortress terms.
- HS winter HK$6k tier for non-Visa cards.
- Broadway tier-1 cap ($120 vs $100).

## Not added (low value or not earn rules)
- K11 (paid in K Dollars).
- Mainland China dining 3%: ends 31 Dec, added as a reminder.
- Card perks: cinemas, lounges.
- Travel Guru: dormant.
- Mastercard × Fortress coupons: none live.
- Hang Seng Visa-only offers.

## After the fixes
- Own evals: **242/242 checks**, 43 cases, best card 27/27.
- Blind set: every remaining disagreement is either reviewer error or an unpublished term, listed above.

## 26 Dec 2026: rewards count at the bank's cash rate

The blind set values miles at HK$0.10. Since 26 Dec 2026 Ines wants each bank's own cash rate, so its Citi figures now differ by 12/205 ÷ 0.10 = 0.585. Example: M05 expects HK$37.50; 375 miles = 4,500 points ÷ 205 = HK$21.95. The set is kept unchanged as evidence.
