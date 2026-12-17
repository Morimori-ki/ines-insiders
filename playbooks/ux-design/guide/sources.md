# Sources

Every rule in this guide cites one or more of these by its tag, for example `[APPLE-ML]`. Nothing in the guide is invented: a rule either restates a source, or (marked **Ines**) records something Ines has said she wants. When two sources disagree, the rule says so and picks the stricter one.

Checked on 17 Dec 2026. When the reviewer re-checks a source and it has changed, it updates the rule and the date here in the same pull request.

| Tag | Source | Publisher, author, date | What we use it for |
|---|---|---|---|
| `NNG-HEUR` | [10 Usability Heuristics for User Interface Design](https://www.nngroup.com/articles/ten-usability-heuristics/) | Nielsen Norman Group, Jakob Nielsen. 1994, last reviewed 30 Jan 2024 | The general review lens for every app: system status, real-world language, control and undo, consistency, error prevention, recognition over recall, minimalist design, error recovery |
| `NNG-PROG` | [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/) | Nielsen Norman Group, Jakob Nielsen. 2006 | Show the main thing first, details on demand |
| `NNG-REC` | [UX Guidelines for Recommended Content](https://www.nngroup.com/articles/recommendation-guidelines/) | Nielsen Norman Group, Aurora Harley. 4 Nov 2018 | Recommendation apps: personal picks high, say what data they come from, narrow categories, fine-tuning, react to feedback quickly |
| `NNG-RECEXP` | [Individualized Recommendations: Users' Expectations & Assumptions](https://www.nngroup.com/articles/recommendation-expectations/) | Nielsen Norman Group, Aurora Harley. 30 Sep 2018 | Get the top pick right; direct actions (ratings, saves) should count more than browsing; label what is personal |
| `NNG-DASH` | [Dashboards: Making Charts and Graphs Easier to Understand](https://www.nngroup.com/articles/dashboards-preattentive/) | Nielsen Norman Group, Page Laubheimer. 18 Jun 2017 | Chart choice: bars and lines over pies, gauges and 3D; colour is not a quantity |
| `NNG-PUSH` | [Five Mistakes in Designing Mobile Push Notifications](https://www.nngroup.com/articles/push-notification/) | Nielsen Norman Group, Alita Kendrick. 18 Nov 2018 | Few, relevant, grouped notifications; easy to turn off |
| `NNG-TXN` | [Transactional Notifications: Their Characteristics and When to Use Them](https://www.nngroup.com/articles/transactional-notifications/) | Nielsen Norman Group, Feifei Liu. 6 Nov 2022 | Purpose in the first line; short but complete (dates, amounts, next step) |
| `NNG-PROMPT` | [Prompt Suggestions](https://www.nngroup.com/articles/prompt-suggestions/) | Nielsen Norman Group, Kate Moran and Tim Neusesser. 25 Apr 2025 | Assistants: specific, contextual suggestions; follow-up questions are the most useful kind |
| `APPLE-ML` | [Human Interface Guidelines: Machine learning](https://developer.apple.com/design/human-interface-guidelines/machine-learning) | Apple. Updated 8 Jun 2026 | Confidence ("97% match" doesn't help; "Because you…" does), attributions, multiple options, explicit and implicit feedback, mistakes, corrections, limitations |
| `APPLE-GENAI` | [Human Interface Guidelines: Generative AI](https://developer.apple.com/design/human-interface-guidelines/generative-ai) | Apple. Updated 8 Jun 2026 | Say where AI is used, keep people in control, warn about made-up facts, ask before irreversible actions, refine or revert, specific progress messages, non-AI fallback |
| `APPLE-A11Y` | [Human Interface Guidelines: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) | Apple. Updated 9 Jun 2025 | iOS text 17 pt default, 11 pt minimum; controls 44×44 pt default, 28×28 pt minimum; spacing; more than colour alone; Reduce Motion; avoid auto-dismissing UI |
| `APPLE-CHART` | [Human Interface Guidelines: Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data) | Apple. 23 Sep 2022 | Use a chart only to highlight something; keep it simple; a plain-language headline above it; common chart types; consistency |
| `PAIR` | [People + AI Guidebook: Explainability + Trust](https://pair.withgoogle.com/chapter/explainability-trust/) | Google PAIR | Numeric confidence is risky; use categories or several options; explain at the moment of action; partial explanations; name the data used; admit data gaps |
| `HAX` | [Guidelines for Human-AI Interaction](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/) (the 18 guidelines, G1–G18) | Microsoft Research, Amershi et al., CHI 2019; [HAX Toolkit](https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/) | AI features: what it can do (G1) and how well (G2), easy dismissal (G8) and correction (G9), why it did that (G11), consequences of actions (G16), global controls (G17), notify about changes (G18) |
| `WCAG22` | [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/) | W3C Recommendation, 5 Oct 2023 (updated 12 Dec 2024) | Level AA is the floor: text contrast 4.5:1 (1.4.3), non-text contrast 3:1 (1.4.11), not by colour alone (1.4.1), reflow at 320 px (1.4.10), focus visible (2.4.7), target size 24 px (2.5.8), error prevention for financial data (3.3.4) |
| `WCAG-TARGET` | [Understanding SC 2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | W3C WAI | How the 24 × 24 CSS px minimum and its spacing exception are measured |
| `ANDROID-TARGET` | [Touch target size](https://support.google.com/accessibility/android/answer/7101858) | Google, Android Accessibility Help | 48 × 48 dp (about 9 mm) targets, 8 dp apart; padding counts toward the target |
| `GOVUK-CLEAR` | [Clear language](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-language/) (Writing to GOV.UK standards) | UK Government Digital Service | Plain English: split sentences over 25 words, paragraphs of 5 sentences at most, active voice |
| `LAWS-UX` | [Laws of UX](https://lawsofux.com/) | Jon Yablonski | Named, research-based effects: Hick's law and choice overload, Fitts's law, Jakob's law, Doherty threshold (400 ms), Miller's law, proximity, Von Restorff, peak-end, aesthetic-usability, Tesler's law |
| `BAYMARD-SALE` | [Sales filter-based category](https://baymard.com/blog/sales-filter-based-category) | Baymard Institute, Edward Scott. 7 Dec 2022 | Shoppers look for a dedicated sale list; 32% of benchmarked sites lack one or get it wrong |

## Could not be read on 17 Dec 2026

- NN/g, *AI Chatbots: Design Guidelines* (`nngroup.com/articles/ai-chatbots-design-guidelines`): the fetch failed twice (server error). The assistant guidance uses Apple, Google PAIR, Microsoft HAX and NN/g's prompt-suggestions article instead. Add it at the next refresh.

## Ines' own words

Tagged **Ines**. They come from her messages and Project Ego's operating manual, not from a published source. They decide matters of taste. They never override an accessibility floor (`WCAG22`, `APPLE-A11Y`).
