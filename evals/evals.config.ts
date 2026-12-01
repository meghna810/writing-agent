import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { google } from "@ai-sdk/google";
import { defineEvalConfig } from "eve/evals";
import { judgeModelId, useGemini } from "../agent/model";

export default defineEvalConfig({
  timeoutMs: 300_000,
  maxConcurrency: 1, // stay under free-tier per-minute limits
  ...(useGemini ? { judge: { model: google.decisionModel(judgeModelId) } } : {}),
  async setup() {
    // Eval drafts and memory stay in .eve/ (git-ignored), never in your real outbox or memory.
    process.env.WRITING_OUTBOX_DIR = ".eve/eval-outbox";
    const memory = path.resolve(".eve/eval-memory");
    rmSync(memory, { recursive: true, force: true });
    mkdirSync(memory, { recursive: true });
    // One earlier edit where the writer cut "passionate about", so a second cut makes it a candidate rule.
    writeFileSync(
      path.join(memory, "edits.jsonl"),
      JSON.stringify({ at: "2026-11-01T00:00:00.000Z", kind: "application", removed: ["passionate about"] }) + "\n",
    );
    process.env.WRITING_MEMORY_DIR = memory;
  },
});
