# Deals and shopping

**What it is:** the app finds things to buy or offers to use: Uniqlo HK offers, grocery deals, card offers.

**What matters most:** only what fits her (size, needs, shops), the saving and end date at a glance, and a quick way to say "not interested".

## Rules

- **DEAL-01 · Filtered to her before she sees it.** Only items in her size, her shops and her needs; say the filter in one line ("XS, women's, Hong Kong online"). *Must.* `[NNG-REC]` (individualised first) `[LAWS-UX]` (choice overload)
- **DEAL-02 · Price, saving and end date together.** "HK$199 (was HK$299) · ends Sun 21 Dec". Use the real saving in money; percentages only next to the money. *Must.* `[NNG-TXN]` (complete details) `[CORE-09]` `[FIN-02]`
- **DEAL-03 · A reason it suits her.** One short line on why it fits ("Warm enough for a UK winter", "Good for HK's 15–20 °C week"), not a score. *Should.* `[APPLE-ML]` (attribution) `[REC-02]`
- **DEAL-04 · Only what's new or cheaper.** Repeat an item only when its price drops; say so ("Now HK$50 less"). *Should.* `[NNG-PUSH]` (relevant only) `[MSG-01]`
- **DEAL-05 · A dedicated sale list.** If there's a page, sale items have their own clearly named list, not mixed into everything else. *Could.* `[BAYMARD-SALE]`
- **DEAL-06 · Group to save trips.** Group deals by shop or by need so she can act in one visit. *Could.* **Ines** (groceries: at most 2 shops) `[LAWS-UX]` (chunking)
- **DEAL-07 · Stock is honest.** Low stock is shown only when the data says so, in words ("2 left online"); no fake urgency or countdowns. *Must.* `[CORE-09]` `[NNG-HEUR]` (2 match the real world)

## Common mistakes to flag

Percent-off without the price (DEAL-02) · every item in the catalogue instead of her size (DEAL-01) · repeating yesterday's items (DEAL-04) · urgency timers (DEAL-07).
