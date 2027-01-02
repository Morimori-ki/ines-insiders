# Moolah

Type what you're paying for, e.g. "¥12,000 dinner in Osaka", to see which card earns the most after fees. Add how you paid, e.g. "lunch 68 cash", and it's logged as an expense.

**[Open the app](https://morimori-ki.github.io/ines-insiders/cash-rebate/)** · works in any browser and installs on your phone. Friends get [their own copy](app/friends/README.md) with a separate database.

## Features

- **Best card for each purchase:** in HK$ first, then miles, net of foreign-currency fees, cross-border fees, DCC and Visa/Mastercard exchange rates.
- **Spending by month:** a wheel by category or card, from one-line entries.
- **Trips:** see what a whole trip cost, flights paid earlier included.
- **Caps tracking:** knows how much of each bonus cap you've used this month or year.
- **Bank offers:** seasonal and single-shop offers from the five banks below, with registration reminders and progress. Add your own offers too.
- **Statement check:** import a statement to compare the rewards you got with what you should have got.
- **Your cards:** add or remove cards; new cards are set up from the bank's own terms.
- **Sync and offline:** your data syncs between phone and computer, and the app works without a connection.

## Cards supported

HSBC Red, Visa Signature, EveryMile and Premier · Amex Explorer · Citi PremierMiles and Rewards · Hang Seng CUHK and enJoy · DBS Eminent (Signature, Platinum) and Black World · Standard Chartered Cathay · AEON Purple (Visa, Mastercard)

## How it works

| Part | File |
|---|---|
| Rules engine (earn rates, caps, fees, offers, rounding) | `src/engine.js` |
| Reads a typed description into amount, currency, shop and category | `src/parse.js` |
| Card rules and bank offers, each with sources | `data/rules.json`, `data/promos.json` |
| App (web and phone) | `app/` |
| Command line, used by the agent in chat | `src/cli.js` |

Card terms and offers are re-checked twice a week against the banks' own pages, Mr Miles and Siu C flymiles. Anything the sources disagree on is flagged, not guessed.

## Development

```bash
node evals/checks/cash_rebate.js             # tests (hand-worked expected answers)
node playbooks/cash-rebate/page/embed.js     # after changing data/ or src/: copy them into the page
node playbooks/cash-rebate/app/build.js      # build docs/cash-rebate/ and docs/friends/
node playbooks/cash-rebate/src/cli.js recommend "HK$800 ParknShop"
```

To run your own copy of the app with sync, see [app/README.md](app/README.md).

## Disclaimer

Moolah gives facts about card rewards, not financial advice. The bank's terms decide what is paid.
