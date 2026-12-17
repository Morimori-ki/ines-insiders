# Assistants, chat and AI-generated content

**What it is:** anything where Claude writes or decides something on the page: chat-style assistants, AI summaries (email gists), AI-sorted lists, reply drafts, receipt reading, "Ask Claude" buttons.

**What matters most:** she can tell what's AI, what it can do, how sure to be, and can easily fix, redo or ignore it.

## Rules

- **AI-01 · Say where AI is used.** Mark AI-written or AI-sorted content in a light, consistent way (a small "Sorted by Claude" note, not a badge on every line). *Must.* `[APPLE-GENAI]` (communicate where your app uses AI) `[HAX]` (G1)
- **AI-02 · Say what it can and can't do.** On first use or in the empty state, one or two lines on what to ask, plus 2 to 4 specific example prompts drawn from her real use. *Should.* `[APPLE-GENAI]` (set clear expectations; offer curated suggestions) `[NNG-PROMPT]` (specific, contextual suggestions) `[HAX]` (G1, G2)
- **AI-03 · Follow-up suggestions after answers.** After an answer, offer 1 to 3 short next steps or follow-up questions tailored to it. *Could.* `[NNG-PROMPT]` (follow-up questions are the most useful suggestion type)
- **AI-04 · Make it easy to fix, redo or undo.** Next to generated content: Edit, Retry and Undo (or "Not right"); a correction shows its effect at once. *Must.* `[APPLE-GENAI]` (refine or revert; acknowledge corrections) `[APPLE-ML]` (corrections) `[HAX]` (G9 efficient correction)
- **AI-05 · Never act without asking.** Generated drafts are drafts: the AI never sends, pays, deletes or registers. Anything with consequences needs her explicit tap, and the button says the consequence ("Save as Gmail draft"). *Must.* `[APPLE-GENAI]` (permission before irreversible tasks) `[HAX]` (G16) **Ines** (never send email)
- **AI-06 · Honest about uncertainty, in words.** When the AI isn't sure, say so plainly ("Couldn't tell if this needs a reply") or show two options; don't invent precision. Facts that matter (amounts, dates, addresses, terms) are checked against the source or marked unconfirmed. *Must.* `[PAIR]` (categories or N-best instead of numbers) `[APPLE-GENAI]` (raise awareness of hallucinations) `[CORE-09]`
- **AI-07 · Specific progress while it works.** Say what it's doing ("Reading 42 emails from the last 24 hours…") and let the rest of the page stay usable. *Should.* `[APPLE-GENAI]` (factor in processing time; specific feedback) `[LAWS-UX]` (Doherty threshold)
- **AI-08 · Works when the AI doesn't.** If Claude is unavailable, the page still shows what it can without it and says so in one line. *Should.* `[APPLE-GENAI]` (non-AI fallback)
- **AI-09 · Short answers, structured.** Answer in the first sentence, then the minimum detail, using lists or a small table for comparisons; long text is collapsed. *Should.* `[GOVUK-CLEAR]` `[NNG-PROG]` `[CORE-01]`
- **AI-10 · Feedback is optional and quick.** A thumbs up/down or "Not right" that's easy to find but never interrupts. *Could.* `[APPLE-GENAI]` (let people share feedback; always voluntary) `[HAX]` (G15)
- **AI-11 · Remember within the session; tell her about changes.** Don't make her repeat herself; if rules or behaviour change, say so once. *Could.* `[HAX]` (G12 remember recent interactions, G18 notify users about changes)

## Common mistakes to flag

AI text presented as fact with no source (AI-06) · a chat box with no examples (AI-02) · a "Send" button on a draft (AI-05) · "Processing…" for 20 seconds (AI-07) · a blank page when Claude can't be reached (AI-08) · confidence percentages (CORE-09).
