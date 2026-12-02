/**
 * Does it take more than instructions to make an LLM write well?
 *
 * For each task and model, writes the piece three ways:
 *   raw           the task alone
 *   instructions  the task + a system prompt with the style guide and a list of AI tells to avoid
 *                 (what you'd put in your own LLM's custom instructions)
 *   agent         the writing agent's method: style guide + the two closest library examples,
 *                 then the code check, revising until no blocking tell remains (max 3 rounds)
 * Then scores every output in code (AI tells per 100 words) and with a blind pairwise judge.
 *
 *   npx tsx bench/run.ts                  all tasks, default models
 *   BENCH_MODELS=gemini-3.5-flash BENCH_TASKS=2 npx tsx bench/run.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { findExamples, loadLibrary, styleGuide } from "../agent/lib/library";
import { checkSlop, RULES } from "../agent/lib/slop";

process.loadEnvFile?.(".env.local");

type Task = { id: string; kind: string; task: string };
type Output = { task: string; model: string; condition: Condition; text: string; rounds: number; slop: ReturnType<typeof checkSlop> };
type Condition = "raw" | "instructions" | "agent";
const CONDITIONS: Condition[] = ["raw", "instructions", "agent"];

const models = (process.env.BENCH_MODELS ?? "gemini-3.5-flash,gemini-3.1-flash-lite").split(",").map((s) => s.trim());
const judgeId = process.env.BENCH_JUDGE ?? process.env.WRITING_JUDGE_MODEL ?? "gemini-3.1-flash-lite";
const tasks = (JSON.parse(readFileSync("bench/tasks.json", "utf8")) as Task[]).slice(0, Number(process.env.BENCH_TASKS ?? 99));
const pause = Number(process.env.BENCH_PAUSE_MS ?? 4000); // free-tier per-minute limits

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function gen(model: string, system: string | undefined, prompt: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const { text } = await generateText({ model: google(model), system, prompt });
      await sleep(pause);
      return text.trim();
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(30_000 * (attempt + 1));
    }
  }
}

const OUTPUT_ONLY = "Reply with the finished piece only: no preamble, no notes, no title.";
const TELLS = RULES.map((r) => `- ${r.why}`).join("\n");
const library = loadLibrary();
const guide = styleGuide();

const INSTRUCTIONS_SYSTEM = `You are a skilled writer. Follow this style guide.\n\n${guide}\n\nAvoid these tells of machine-written text:\n${TELLS}\n\nUse only the facts given. ${OUTPUT_ONLY}`;

async function write(model: string, condition: Condition, t: Task): Promise<Omit<Output, "slop">> {
  if (condition === "raw") return { task: t.id, model, condition, text: await gen(model, undefined, `${t.task}\n\n${OUTPUT_ONLY}`), rounds: 1 };
  if (condition === "instructions") return { task: t.id, model, condition, text: await gen(model, INSTRUCTIONS_SYSTEM, t.task), rounds: 1 };

  const examples = findExamples(library, t.kind, t.task, 2)
    .map((e, i) => `Example ${i + 1}: ${e.title}\nWhy it works: ${e.why}\n\n${e.text}`)
    .join("\n\n---\n\n");
  const system = `${INSTRUCTIONS_SYSTEM}\n\nPieces like this that worked (learn from their structure and specificity; never copy their sentences or facts):\n\n${examples}`;
  let text = await gen(model, system, t.task);
  let rounds = 1;
  for (; rounds < 4; rounds++) {
    const r = checkSlop(text);
    if (r.blocking === 0) break;
    const problems = r.findings.filter((f) => f.severity === "block").map((f) => `- ${f.why} Found: ${f.examples.map((x) => `"${x}"`).join(", ")}`).join("\n");
    text = await gen(model, system, `${t.task}\n\nYour draft:\n\n${text}\n\nA checker found these problems. Rewrite the affected sentences (do not just swap synonyms) and keep every fact:\n${problems}`);
  }
  return { task: t.id, model, condition, text, rounds };
}

/** Blind pairwise judgement: order randomised, labels hidden. Returns the winning condition. */
async function judge(t: Task, a: Output, b: Output): Promise<Condition | "tie"> {
  const flip = Math.random() < 0.5;
  const [x, y] = flip ? [b, a] : [a, b];
  const verdict = await gen(
    judgeId,
    "You are a demanding editor. Judge which piece reads more like it was written by a skilled human and better serves its purpose. Penalise generic phrasing, filler, invented facts and anything that sounds machine-written. Answer with exactly one of: A, B, TIE.",
    `Task given to the writer:\n${t.task}\n\nPiece A:\n${x.text}\n\nPiece B:\n${y.text}\n\nWhich is better? Answer A, B or TIE.`,
  );
  const v = verdict.trim().toUpperCase().match(/\b(A|B|TIE)\b/)?.[1] ?? "TIE";
  return v === "TIE" ? "tie" : v === "A" ? x.condition : y.condition;
}

const outDir = path.join("bench", "results", new Date().toISOString().replace(/[:.]/g, "-"));
mkdirSync(outDir, { recursive: true });
const outputs: Output[] = [];
const wins: Record<string, Record<Condition, number>> = {};
const games: Record<string, number> = {};

const done: Record<string, number> = {};
let stopped = "";
outer: for (const model of models) {
  wins[model] = { raw: 0, instructions: 0, agent: 0 };
  games[model] = 0;
  done[model] = 0;
  for (const t of tasks) {
   try {
    const byCond = {} as Record<Condition, Output>;
    for (const c of CONDITIONS) {
      const o = await write(model, c, t);
      byCond[c] = { ...o, slop: checkSlop(o.text) };
      outputs.push(byCond[c]);
      console.log(`${model} ${t.id} ${c}: ${byCond[c].slop.blocking} blocking, ${byCond[c].slop.per100Words}/100w, ${o.rounds} round(s)`);
    }
    for (const [p, q] of [["raw", "instructions"], ["raw", "agent"], ["instructions", "agent"]] as [Condition, Condition][]) {
      const w = await judge(t, byCond[p], byCond[q]);
      games[model]++;
      if (w === "tie") { wins[model][p] += 0.5; wins[model][q] += 0.5; } else wins[model][w]++;
    }
    writeFileSync(path.join(outDir, "outputs.json"), JSON.stringify(outputs, null, 2));
    done[model]++;
   } catch (e) {
    // Free-tier daily quotas run out mid-run: keep finished tasks, drop the partial one, report.
    stopped = `Stopped at ${model} / ${t.id}: ${String(e).slice(0, 160)}`;
    console.error(stopped);
    for (let i = outputs.length - 1; i >= 0; i--) if (outputs[i].model === model && outputs[i].task === t.id) outputs.splice(i, 1);
    break outer;
   }
  }
}
writeFileSync(path.join(outDir, "outputs.json"), JSON.stringify(outputs, null, 2));

const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
const lines = [
  `# Writing benchmark`,
  ``,
  `Tasks completed per model: ${models.filter((m) => m in done).map((m) => `${m} ${done[m]} of ${tasks.length}`).join(", ")}. ${CONDITIONS.length} conditions. Judge: ${judgeId} (blind, pairwise, order randomised).`,
  ...(stopped ? ["", `Note: ${stopped}`] : []),
  ``,
  `| Model | Condition | AI tells per 100 words | Pieces with a blocking tell | Avg words | Judge wins (max 2 per task) |`,
  `| --- | --- | --- | --- | --- | --- |`,
];
for (const model of models.filter((m) => done[m])) {
  for (const c of CONDITIONS) {
    const os = outputs.filter((o) => o.model === model && o.condition === c);
    lines.push(`| ${model} | ${c} | ${mean(os.map((o) => o.slop.per100Words))} | ${os.filter((o) => o.slop.blocking > 0).length} of ${os.length} | ${Math.round(mean(os.map((o) => o.slop.words)))} | ${wins[model][c]} |`);
  }
}
lines.push("", "Each condition meets the other two once per task, so the most it can win is 2 per task.", "Outputs: `outputs.json`. Blind human votes: `npx tsx bench/vote.ts " + outDir + "`.");
writeFileSync(path.join(outDir, "report.md"), lines.join("\n") + "\n");
console.log("\n" + lines.join("\n"));
