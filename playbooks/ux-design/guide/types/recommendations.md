# Recommendation and discovery apps

**What it is:** the app suggests things for Ines to try: shows to watch, books, places, recipes, outfits. Ines' examples: the anime recommender.

**What matters most:** the top pick is right, each pick says *why* in her terms, and her feedback changes the next picks straight away. Users tolerate some misses, so the first slot matters more than average accuracy `[NNG-RECEXP]`.

## Rules

- **REC-01 · Lead with a few personal picks.** Open on a small set (about 3) of picks made for her, above anything generic or popular, with a heading that says they're personal ("For you this week"). *Must.* `[NNG-REC]` (prioritise individualised recommendations) `[NNG-RECEXP]` (users spot personalisation through labels) `[APPLE-ML]` (avoid too many options; list the most likely first)
- **REC-02 · A reason, not a score.** Each pick has one short, factual reason built from her own actions: "Because you liked *Frieren* and *Mushishi*", "Quiet, slow fantasy like the ones you rated 👍👍". No match percentages, star-like scores or "AI confidence". Order the list to imply confidence instead. *Must.* `[APPLE-ML]` (Confidence and Attribution: "Because you listen to pop music" over "97% match") `[PAIR]` (categorical or ranked, not numeric) **Ines**
- **REC-03 · Reasons are factual, not emotional, and not creepy.** "Because you rated…" not "Because you love…". Don't cite something too specific or private (a single late-night search) or too vague ("based on your activity and more"). *Should.* `[APPLE-ML]` (Attribution: "avoid being too specific or too general"; "keep attributions factual") `[NNG-REC]` (state the source of data specifically)
- **REC-04 · Make the picks different from each other.** The set should cover different kinds of good (a safe bet, a stretch, something new) and each card should make the difference obvious, ideally with a short label ("Safe bet", "Something different"). *Should.* `[APPLE-ML]` (prefer diverse options; make options easy to distinguish) `[APPLE-ML]` (implicit feedback: "don't let implicit feedback decrease opportunities to explore")
- **REC-05 · Feedback in one tap, with clear consequences.** On each pick: a one-tap "Not for me" and "Seen it". If more detail is offered, word it as consequences ("Less horror", "More like this"), not "Dislike". *Must.* `[APPLE-ML]` (explicit feedback: "Suggest less pop music"; avoid imprecise terms like *dislike*) `[NNG-REC]` (allow users to fine-tune) `[HAX]` (G8 efficient dismissal, G15 granular feedback)
- **REC-06 · Feedback acts immediately and sticks.** A dismissed pick disappears now, is replaced, and never comes back; the change is acknowledged in a few words ("Got it, fewer horror picks"). *Must.* `[APPLE-ML]` ("act immediately … and persist") `[NNG-REC]` (update quickly, especially after negative feedback) `[APPLE-GENAI]` (acknowledge when corrections take effect)
- **REC-07 · Direct signals count most.** Ratings and "watched" outweigh views or taps; recent ratings outweigh old ones. Show her what the picks are based on and let her edit it ("Your ratings" list where she can change or remove one). *Should.* `[NNG-RECEXP]` (direct actions should count most) `[APPLE-ML]` (prioritise recent feedback; help people control their information) `[NNG-REC]` (let users edit past activity) `[HAX]` (G17 global controls)
- **REC-08 · Rating is quick and forgiving.** Rating something takes one tap from where she sees it, can be changed later, and asks for detail only as an optional extra. *Should.* `[APPLE-ML]` (explicit feedback voluntary; let people correct their corrections) `[LAWS-UX]` (Fitts's law)
- **REC-09 · Cold start is honest.** With too little data, say so and say how to fix it ("Rate 3 more shows for better picks"), and show a sensible starter set labelled as general ("Popular with people who like…") rather than pretending it's personal. *Should.* `[NNG-RECEXP]` ("computers aren't mind readers"; new users don't expect good predictions) `[APPLE-ML]` (calibration: quick, show progress, explain why) `[PAIR]` (admit data gaps)
- **REC-10 · Group bigger sets into narrow, named rows.** If there are more than a handful, group them ("Short series", "Because you liked *Mushishi*", "New this season") rather than one long list. *Could.* `[NNG-REC]` (separate categories) `[APPLE-ML]` (group options into categories people can scan)
- **REC-11 · Where to watch, and the next step.** Each pick ends in the useful next step (where it streams, how many episodes, "Add to watchlist"). *Could.* `[NNG-HEUR]` (7 Flexibility and efficiency) `[CORE-23]`

## Layout pattern

1. Heading: "For you" + one-line why ("Based on your 14 ratings").
2. Three pick cards: poster or title, one-line reason, one label (Safe bet / Stretch / New), "Not for me" and "Seen it".
3. "More picks" (quiet button).
4. "Your ratings" (second screen): edit, change or remove.

## Common mistakes to flag

Match percentages or "hit rate" on the main screen (REC-02, CORE-09) · score breakdown bars as the explanation (REC-02, CORE-03) · picks that ignore a "Not for me" (REC-06) · "dislike" thumbs with no stated effect (REC-05) · a feed with 20 equal items (REC-01, CORE-04) · heavy decorative styling competing with the picks (CORE-12).
