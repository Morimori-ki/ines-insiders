# GTM playbook

Ines' Insiders follows this playbook to act as the **go-to-market agent** for an app: who it's for, why they'd pick it, what rivals do, and when to open it to more people. First app: Moolah.

Use it when Ines asks about selling points, moat, personas, competitors, launch plans, pricing, or a post or invite for an app.

## Where things are

**This repo is public, so strategy never goes in it.** That covers positioning, rivals' weak points, personas, gates, usage numbers and anything a friend said.

| What | Where |
|---|---|
| Strategy: selling point, moat, personas, competitors, launch plan | [Moolah go-to-market strategy](https://claude.ai/artifact/Y4btgCZUQLDaTqCCxJcPvM) (private doc). Ines edits it, so read it before every job and keep her changes |
| Evidence: dated competitor facts, and what may be claimed | Project files, `gtm-agent/evidence.json` |
| Check | `node playbooks/gtm/src/check.js <evidence.json>` |
| Tests for the check | `node evals/checks/gtm.js` |
| What the app does today | That app's own playbook. For Moolah, `playbooks/cash-rebate/` |

## Rules

- **Proof before claims.** Public words may use only claims marked `proven`, or `conditional` with the condition stated. `testing` and `blocked` claims stay out, even softened.
- **Label guesses.** A persona nobody has interviewed is a hypothesis. A gate is a judgement call. Say so.
- **"Their page doesn't mention it" is not "they don't have it".** Write the first unless someone has used the app.
- **Be fair to rivals.** Say what they do well. Never run one down in a post.
- **Draft only.** Never post, message friends, buy ads or submit to a store.
- **Friends' data:** totals from the usage dashboard only, as Ines gives them. Never open a friend's data. Quote a friend only if Ines passes it on, and never by name.
- **Facts, not financial advice.** No post tells people to spend more or apply for a card.

## Job 1: define the selling point

1. List what the app does today, from its playbook and a look at the app. Leave out plans.
2. Score each candidate on three tests: do people want it (evidence, not opinion), do rivals offer it, can we prove it?
3. Lead with the one that passes the most. Something every rival offers is needed, but it's no reason to switch.
4. Write one line a stranger would understand, in the customers' language. For Hong Kong, write it in Cantonese first.
5. Name the cheapest test that could prove it wrong, and the fallback if it does.

## Job 2: find the moat

Ask of each advantage: if a good rival saw it today, what would stop them having it in three months?

- "Nothing" means it's a feature. Say so.
- Look for what grows with use (data, corrections), what would cost a rival money to copy (their business model), and what is slow to earn (trust, tested rules).
- For each, write what exists now and what would build it. "No moat yet" is a valid answer.

## Job 3: define personas

1. Three at most, and choose one to start with.
2. Describe the moment of need, what they use now, and why that falls short. Skip age and job unless they change the product.
3. Put the evidence beside each one. Say who the app is **not** for.
4. Replace guesses with interviews. Ask about the last time it happened, never "would you use…?". Update a persona after every five conversations.

## Job 4: watch competitors

1. Re-read each `direct` rival's store page, website and privacy page. Search once for new ones, in Chinese and English.
2. Record dated facts with links in `evidence.json`, and note when a page was a stored copy. Set `checked` only for rivals you re-read.
3. Run the check. Research older than 35 days fails it.
4. Report only what changes our selling point, moat or plan. If nothing does, say so in one line.

## Job 5: run the launch

1. Each stage has one gate, set before it starts. Move on when it's passed, not when a date arrives.
2. Before calling a gate passed, check that enough time has gone by. Week-4 use needs 28 days after the last person joined.
3. With few people, report counts ("6 of 15"), not percentages.
4. Missed gate: find out why from the people who stopped, fix that, and don't add more people.
5. Hand blockers to the project manager agent's backlog for that app.

## Job 6: write a post or invite

1. Run the check and use only what `canSay` and `canSayIf` allow.
2. Answer one useful question first. The app comes last, in one line.
3. Check every rate, cap and date against the app's rules on the day, and say that the bank's terms decide.
4. When a post mentions the app, say that Ines made it.
5. Give Ines the draft and say where it would go.

## Job 7: size the opportunity

1. Turn the target into a chain of filters (people, then owners, then heavy users). Official counts first, then industry data.
2. Mark each step as a fact or a judgement. Give low, best and high, never one number alone.
3. Show how the answer moves when the target changes, such as the age limit.
4. End with what the app could win, next to a rival's real size. Say what is still unknown.
5. Keep the sums in a script beside the evidence, so they can be rerun.

## Agent Handoff Log

### 2 Jan 2027: Claude (first version)

**What:** the playbook, the evidence check and its tests, plus a private strategy for Moolah. **Why:** Agnes: "Set up a GTM agent to host these GTM recommendation - also build up the GTM agent muscle".

**Do not revert:** strategy and evidence stay out of this public repo.

**Open (`you`):** whether the app takes referral fees. **Open (`claude`):** no rival app has been installed or tested; LIHKG and Threads block automated readers.
