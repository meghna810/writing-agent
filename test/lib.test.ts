import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { addRule, candidateRules, readRules, recordEdit, removedPhrases } from "../agent/lib/learn";
import { findExamples, loadLibrary, parsePiece } from "../agent/lib/library";
import { checkSlop } from "../agent/lib/slop";
import { compareVoice, measureVoice, sentencesOf } from "../agent/lib/voice";

const rules = (text: string, extra: string[] = []) => checkSlop(text, extra).findings.map((f) => f.rule);

describe("checkSlop", () => {
  it("flags model vocabulary, filler and stock email lines as blocking", () => {
    const r = checkSlop("I hope this email finds you well. Moreover, I want to delve into the tapestry of our work.");
    expect(r.findings.map((f) => f.rule).sort()).toEqual(["filler-transition", "llm-vocabulary", "stock-opener-closer"]);
    expect(r.blocking).toBe(4);
  });

  it("catches the 'not X, but Y' rhythm in both common forms", () => {
    expect(rules("It's not about the money, it's about the mission.")).toContain("not-x-but-y");
    expect(rules("This is not just a job but a calling.")).toContain("not-x-but-y");
    expect(rules("I did not go, because it rained.")).not.toContain("not-x-but-y");
  });

  it("only flags em dashes above one per 150 words", () => {
    const short = "We shipped it — finally.";
    expect(rules(short)).not.toContain("em-dash-overuse");
    expect(rules("One — two — three.")).toContain("em-dash-overuse");
  });

  it("does not flag plain, specific prose", () => {
    const r = checkSlop("Wait time fell from 47 minutes to 18. I sat in their offices until it did.");
    expect(r.findings).toEqual([]);
    expect(r.per100Words).toBe(0);
  });

  it("enforces the writer's own banned phrases", () => {
    expect(rules("I am passionate about logistics.", ["passionate about"])).toContain("yours:passionate about");
  });

  it("finds no blocking tells in the sample library", () => {
    for (const p of loadLibrary([path.resolve("library")])) {
      expect({ id: p.id, blocking: checkSlop(p.body).blocking }).toEqual({ id: p.id, blocking: 0 });
    }
  });
});

describe("library", () => {
  it("parses frontmatter and falls back to the folder for kind", () => {
    const p = parsePiece("emails/x", "---\ntitle: T\nmine: true\nwhy: Short.\n---\nBody here.");
    expect(p).toMatchObject({ title: "T", kind: "emails", mine: true, why: "Short.", body: "Body here." });
  });

  it("ranks pieces of the requested kind and topic first", () => {
    const lib = loadLibrary([path.resolve("library")]);
    expect(findExamples(lib, "email", "ask a professor for a meeting about their paper", 1)[0].id).toBe("emails/ask-a-busy-professor");
    expect(findExamples(lib, "application", "cover letter product manager", 1)[0].id).toBe("applications/pm-cover-letter");
  });
});

describe("voice", () => {
  it("splits sentences and measures contractions", () => {
    expect(sentencesOf("I ran. It's late! Is it? Yes.")).toHaveLength(4);
    expect(measureVoice("I can't go. It's late.").contractionsPer100).toBeGreaterThan(0);
  });

  it("notes when a draft's sentences are much longer than the writer's", () => {
    const mine = measureVoice("I ran. I stopped. It rained. We left.");
    const draft = measureVoice(
      "In light of the various considerations that have been raised over the course of the many discussions that we have had about this particular matter, we have decided to proceed.",
    );
    expect(compareVoice(mine, draft).join(" ")).toMatch(/Sentences average/);
  });
});

describe("learning from edits", () => {
  beforeEach(() => {
    process.env.WRITING_MEMORY_DIR = mkdtempSync(path.join(tmpdir(), "wa-"));
  });

  it("finds the phrases the writer cut", () => {
    expect(removedPhrases("I am truly passionate about this role.", "I want this role.")).toContain("truly passionate about");
  });

  it("proposes a rule only after the same phrase is cut twice, and drops it once added", () => {
    recordEdit("I am passionate about data.", "I like data.");
    expect(candidateRules()).toEqual([]);
    recordEdit("Honestly I am passionate about cities.", "I study cities.");
    expect(candidateRules()).toContain("passionate about");
    addRule("passionate about");
    expect(readRules()).toEqual(["passionate about"]);
    expect(candidateRules()).not.toContain("passionate about");
  });
});
