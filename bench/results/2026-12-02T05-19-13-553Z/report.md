# Writing benchmark

Tasks completed per model: gemini-3-flash-preview 6 of 6, gemini-3.5-flash-lite 6 of 6. 3 conditions. Judge: gemini-3.1-flash-lite (blind, pairwise, order randomised).

| Model | Condition | AI tells per 100 words | Pieces with a blocking tell | Avg words | Judge wins (max 2 per task) |
| --- | --- | --- | --- | --- | --- |
| gemini-3-flash-preview | raw | 0.5 | 3 of 6 | 199 | 7 |
| gemini-3-flash-preview | instructions | 0 | 0 of 6 | 138 | 2 |
| gemini-3-flash-preview | agent | 0 | 0 of 6 | 135 | 9 |
| gemini-3.5-flash-lite | raw | 1.1 | 3 of 6 | 179 | 4 |
| gemini-3.5-flash-lite | instructions | 0 | 0 of 6 | 141 | 5 |
| gemini-3.5-flash-lite | agent | 0 | 0 of 6 | 151 | 9 |

Each condition meets the other two once per task, so the most it can win is 2 per task.
Outputs: `outputs.json`. Blind human votes: `npx tsx bench/vote.ts bench/results/2026-12-02T05-19-13-553Z`.
