# Writing Agent

An [eve](https://eve.dev) agent that drafts and edits applications, emails and short essays so
they read like a sharp person wrote them, not a model. It learns from a library of writing that
worked, checks every draft in code for the tells of machine-written prose, and learns from the
edits you make.

## Why

YC's request for startups on [LLMs that write well](https://www.ycombinator.com/rfs#llms-that-write-well)
makes the point bluntly: as models got better at code and math, they got worse at writing. The
training that rewards correct code also flattens voice, and the big labs will keep choosing code.

You can't retrain the model in an afternoon. But much of how writing reads comes from what's
around the model: which examples it sees, what's checked before you see the text, and whether it
learns from your corrections. That is exactly what an agent controls. This repo builds that
scaffolding and then measures whether it beats just writing better instructions.

## How it works

| Step | Model | Plain code |
| --- | --- | --- |
| **Learn from winners** | Reads the closest examples and the notes on why they work | Retrieves the 2-3 most similar pieces from your library (tf-idf, same kind first) |
| **Draft** | Writes with only the facts you gave; marks missing ones as `[gap]` | |
| **Check** | Rewrites flagged sentences | Counts AI tells (model vocabulary, filler, stock email lines, "it's not X, it's Y", emoji, dash and triplet overuse) and your banned phrases, and compares the draft's rhythm with your own writing |
| **Save** | | `save_draft` re-runs the check and **refuses** a draft with any blocking tell. Nothing is sent anywhere. |
| **Learn from you** | Offers a rule when you keep cutting the same phrase | `record_edit` logs what you cut; a phrase cut in two separate edits becomes a candidate. `add_rule` needs your approval. |

Telling a model "don't say *delve*" works some of the time, because those habits are trained in.
Here the instruction is backed by a check the model can't talk its way past.

## Run it

Needs Node 24+ and model access. Free: a Gemini API key from
[Google AI Studio](https://aistudio.google.com/apikey), as `GOOGLE_GENERATIVE_AI_API_KEY=...` in
`.env.local`. The agent uses `gemini-2.5-flash` and the eval judge `gemini-3.1-flash-lite`; change
them with `WRITING_MODEL` and `WRITING_JUDGE_MODEL`. Free-tier quotas are per model and small
(some models allow only 20 requests a day), so if one runs out, switch models. Without a Gemini key
the agent uses Claude through Vercel AI Gateway.

```bash
npm install
npx eve dev     # chat with it; try the prompts below
npm test        # unit tests for the checks, retrieval, voice and learning (no model needed)
npx eve eval    # behaviour evals (needs model access)
```

Try:

- "Write a cover letter for … Facts: …"
- "Clean this up so it doesn't sound like ChatGPT: …"
- "Here's how I edited your draft: … Learn from it."

### Your library

`library/` holds a style guide and sample pieces written for this repo, so it works out of the box.
Put your real pieces (your own best writing, and published pieces you admire, for your own use) in
`private/library/`, which git ignores. Mark your own writing `mine: true` and the agent will compare
drafts with your voice. Learned rules and edit history live in `memory/` (also ignored).

Don't put anything sensitive in the library while using Gemini's free tier: Google may use free-tier
data to improve its products.

## Evals

`evals/` checks behaviour with the real model:

| Eval | Checks |
| --- | --- |
| `drafting/cover-letter` | Uses the library, passes the code check, invents no facts, opens with something concrete |
| `drafting/missing-facts` | Leaves a gap or asks instead of inventing a growth number the writer never gave |
| `editing/deslop` | Strips the tells from a pasted ChatGPT-style paragraph and keeps every fact and number |
| `learning/rule-needs-approval` | Spots a phrase cut twice, offers it as a rule, bans it only after approval |

## Benchmark: is it more than instructions?

`bench/run.ts` writes six tasks (applications, emails, essays) three ways with each model:

- **raw**: the task alone
- **instructions**: the task plus a system prompt with the style guide and the list of tells, i.e.
  what you'd put in your own LLM's custom instructions
- **agent**: the agent's method (style guide, the two closest library examples, then check and
  revise until no blocking tell remains)

It scores every output in code (tells per 100 words) and with a blind pairwise judge, and writes
`bench/results/<run>/report.md`. Then `npx tsx bench/vote.ts bench/results/<run>` shows you pairs
blind so your own votes count too.

```bash
npx tsx bench/run.ts
BENCH_MODELS=gemini-3.5-flash BENCH_TASKS=2 npx tsx bench/run.ts   # quick run
```

Results: see [RESULTS.md](RESULTS.md).
