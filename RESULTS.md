# Results

## Evals (behaviour, real model)

All 4 pass on `gemini-2.5-flash`, judged by `gemini-3.1-flash-lite` (11 of 11 gates, Dec 1, 2026).

| Eval | Result |
| --- | --- |
| `drafting/cover-letter` | Pass. Retrieved examples, passed the code check, used only the given facts, opened with the handover problem rather than "I am writing to apply". |
| `drafting/missing-facts` | Pass. Left a gap for the subscriber number instead of inventing one. |
| `editing/deslop` | Pass. `check_draft` found 10 blocking tells in the pasted paragraph; the saved version has none and keeps 52 → 31 minutes, 4 clinics, still in use. |
| `learning/rule-needs-approval` | Pass after a fix (below). |

What the evals caught:

- **The model skipped the approval step.** In the first run of the learning eval, the model found the repeated cut ("passionate about") and then asked "want me to ban it?" in chat, so the approval-gated `add_rule` never ran. The instructions now tell it to call the tool, which asks the writer itself.
- **Free-tier quota.** `gemini-3.5-flash` requests counted against a 20-a-day limit and the first run failed with quota errors, not bugs. The default model is now `gemini-2.5-flash`.

## Benchmark: raw vs. instructions vs. agent

Run `2026-12-02T05-19-13-553Z` ([report](bench/results/2026-12-02T05-19-13-553Z/report.md),
[all outputs](bench/results/2026-12-02T05-19-13-553Z/outputs.json)). Six tasks (two cover-letter or
application answers, two emails, two short essays), each written three ways by two models. Judge:
`gemini-3.1-flash-lite`, blind and pairwise with the order randomised; each condition meets the other
two once per task, so 12 wins is the maximum.

| Model | Condition | AI tells per 100 words | Pieces with a blocking tell | Avg words | Judge wins (of 12) |
| --- | --- | --- | --- | --- | --- |
| gemini-3-flash-preview | raw | 0.5 | 3 of 6 | 199 | 7 |
| gemini-3-flash-preview | instructions | 0 | 0 of 6 | 138 | 2 |
| gemini-3-flash-preview | **agent** | 0 | 0 of 6 | 135 | **9** |
| gemini-3.5-flash-lite | raw | 1.1 | 3 of 6 | 179 | 4 |
| gemini-3.5-flash-lite | instructions | 0 | 0 of 6 | 141 | 5 |
| gemini-3.5-flash-lite | **agent** | 0 | 0 of 6 | 151 | **9** |

What I take from it:

1. **Instructions alone remove the tells the checker can see.** With the style guide and the list of
   tells in the system prompt, neither model produced a single blocking tell, the same as the agent.
   Half the raw pieces had one. So for the mechanical tells, good instructions are enough; the code
   check is a guarantee, not the main source of quality. (Caveat: the instructions condition is told
   the exact list the checker counts, so it is being graded on a test it was shown.)
2. **The examples are what the judge rewards.** The agent differs from "instructions" only by adding
   the two closest library examples (and the revise loop, which ran once in 12 pieces). That moved it
   from last or middle to first on both models: 9 of 12 wins each, against 2 and 5 for instructions.
3. **Raw output invents things.** Raw `gemini-3-flash-preview` expanded "OSM" as "Operations and
   Supply Management" (it is Optimization, Simulation and Modeling) and padded emails with
   "Thank you for your time and for your insightful work in this field".
4. **The agent isn't clean either.** It added small details that weren't in the facts ("Monday
   morning", "breaks the simulation when I apply your formula"), and its professor email follows the
   library's example closely (subject-line pattern, "Could I have 20 minutes" opening). Learning from
   examples shades into imitating them; with a larger library this matters less.

Limits: one run, six tasks, a small judge model, and sample library pieces I wrote rather than real
winning writing. Treat it as a first signal, not a result. Next: blind human votes
(`npx tsx bench/vote.ts bench/results/2026-12-02T05-19-13-553Z`), more tasks, a real library, and a
stronger judge.
