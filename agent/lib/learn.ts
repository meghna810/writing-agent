import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Learning from the writer's edits. Each time they fix a draft, the phrases they cut are logged.
 * A phrase cut in two or more separate edits becomes a candidate rule; it becomes a real rule
 * (enforced by save_draft) only after the writer approves it.
 */
export const memoryDir = () => path.resolve(process.env.WRITING_MEMORY_DIR ?? "memory");
const editsFile = () => path.join(memoryDir(), "edits.jsonl");
const rulesFile = () => path.join(memoryDir(), "rules.json");

const toks = (s: string) => s.toLowerCase().match(/[a-z0-9'’]+/g) ?? [];

function ngrams(ws: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= ws.length; i++) out.add(ws.slice(i, i + n).join(" "));
  return out;
}

const STOPWORD = /^(?:the|a|an|and|or|of|to|in|on|for|with|is|it|i|you|we|that|this|be|as|at|by)$/;
/** Words trimmed from the ends of a removed phrase, so "i am passionate about" is logged as "passionate about". */
const EDGE = /^(?:the|a|an|and|or|of|to|in|on|for|with|is|it|i|you|we|that|this|be|as|at|by|am|are|was|were|been|so|very|really|just|my|our)$/;

function trimEdges(phrase: string): string {
  const ws = phrase.split(" ");
  while (ws.length && EDGE.test(ws[0])) ws.shift();
  while (ws.length && EDGE.test(ws[ws.length - 1])) ws.pop();
  return ws.join(" ");
}

/** Phrases (1-4 words) in `before` that the writer removed, keeping only the longest overlapping ones. */
export function removedPhrases(before: string, after: string): string[] {
  const b = toks(before), a = toks(after);
  const removed: string[] = [];
  for (let n = 4; n >= 1; n--) {
    const keep = ngrams(a, n);
    for (const g of ngrams(b, n)) {
      if (keep.has(g)) continue;
      if (n === 1 && STOPWORD.test(g)) continue;
      if (g.split(" ").every((w) => STOPWORD.test(w))) continue;
      const core = trimEdges(g);
      if (!core || removed.some((r) => r.includes(core))) continue;
      removed.push(core);
    }
  }
  return removed;
}

export type Edit = { at: string; kind: string; removed: string[] };

export function readEdits(): Edit[] {
  try {
    return readFileSync(editsFile(), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Edit);
  } catch {
    return [];
  }
}

export function recordEdit(before: string, after: string, kind = "other"): { removed: string[]; candidates: string[] } {
  const removed = removedPhrases(before, after);
  mkdirSync(memoryDir(), { recursive: true });
  appendFileSync(editsFile(), JSON.stringify({ at: new Date().toISOString(), kind, removed } satisfies Edit) + "\n");
  return { removed, candidates: candidateRules() };
}

/** Phrases cut in at least `min` separate edits that are not yet rules. */
export function candidateRules(min = 2): string[] {
  const counts = new Map<string, number>();
  for (const e of readEdits()) for (const p of new Set(e.removed)) counts.set(p, (counts.get(p) ?? 0) + 1);
  const have = new Set(readRules());
  return [...counts]
    .filter(([p, c]) => c >= min && !have.has(p) && p.split(" ").length >= 2)
    .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
    .map(([p]) => p);
}

export function readRules(): string[] {
  try {
    return JSON.parse(readFileSync(rulesFile(), "utf8")) as string[];
  } catch {
    return [];
  }
}

export function addRule(phrase: string): string[] {
  const rules = [...new Set([...readRules(), phrase.trim().toLowerCase()])].filter(Boolean);
  mkdirSync(memoryDir(), { recursive: true });
  writeFileSync(rulesFile(), JSON.stringify(rules, null, 2) + "\n");
  return rules;
}
