/**
 * Blind human votes on a benchmark run: shows two outputs for the same task, labels hidden and
 * order shuffled, and asks which is better. Votes go to votes.jsonl next to the run's outputs,
 * and the tally (by condition) prints at the end.
 *
 *   npx tsx bench/vote.ts bench/results/<run>
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";

type Output = { task: string; model: string; condition: string; text: string };
const dir = process.argv[2];
if (!dir) throw new Error("usage: npx tsx bench/vote.ts bench/results/<run>");
const outputs = JSON.parse(readFileSync(path.join(dir, "outputs.json"), "utf8")) as Output[];
const votesFile = path.join(dir, "votes.jsonl");

const pairs: [Output, Output][] = [];
const groups = new Map<string, Output[]>();
for (const o of outputs) groups.set(`${o.model}|${o.task}`, [...(groups.get(`${o.model}|${o.task}`) ?? []), o]);
for (const g of groups.values()) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) pairs.push([g[i], g[j]]);
pairs.sort(() => Math.random() - 0.5);

const rl = createInterface({ input: process.stdin, output: process.stdout });
console.log(`${pairs.length} pairs. Answer a, b, t (tie) or q (quit).\n`);
for (const [p, q] of pairs) {
  const [a, b] = Math.random() < 0.5 ? [p, q] : [q, p];
  console.log(`\n=== ${a.task} ===\n\n--- A ---\n${a.text}\n\n--- B ---\n${b.text}\n`);
  const ans = (await rl.question("Better? [a/b/t/q] ")).trim().toLowerCase();
  if (ans === "q") break;
  const winner = ans === "a" ? a.condition : ans === "b" ? b.condition : "tie";
  appendFileSync(votesFile, JSON.stringify({ task: a.task, model: a.model, a: a.condition, b: b.condition, winner }) + "\n");
}
rl.close();

if (existsSync(votesFile)) {
  const tally: Record<string, number> = {};
  for (const v of readFileSync(votesFile, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))) {
    if (v.winner === "tie") { tally[v.a] = (tally[v.a] ?? 0) + 0.5; tally[v.b] = (tally[v.b] ?? 0) + 0.5; }
    else tally[v.winner] = (tally[v.winner] ?? 0) + 1;
  }
  console.log("\nYour blind votes, wins by condition:", tally);
}
