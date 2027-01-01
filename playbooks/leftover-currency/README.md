# Leftover money counter

Photograph your leftover foreign notes and coins to see what they're worth.

**[Open the app](https://claude.ai/artifact/SYZ9gQYnFqHbfAMgnMDD79)** · needs a Claude sign-in to read photos

- **Counts from a photo:** Claude finds each note and coin and labels it on your picture.
- **Adds it up:** by currency, then as one total in yours.
- **Shows doubts:** pieces Claude isn't sure of say "Check this".
- **Lets you fix it:** change any count, or tap in the money by hand.

Knows the notes and coins of 28 currencies and converts about 150.

## Limits

Claude can miscount piles and worn coins, so spread the money out and check the labels. The total uses mid-market rates. Money changers pay less, and most don't take coins.

## Development

```bash
node evals/checks/leftover_currency.js                   # tests
node playbooks/leftover-currency/src/update-rates.js     # get today's rates
```

Details: [CLAUDE.md](CLAUDE.md).
