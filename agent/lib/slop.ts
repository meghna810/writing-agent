/**
 * Deterministic detector for the tells that make LLM prose read as machine-written.
 * The model is asked to avoid these, but asking is not enough (they are trained in), so
 * save_draft runs this check and refuses a draft that still has a blocking tell.
 */
export type Severity = "block" | "warn";
export type Rule = { id: string; severity: Severity; why: string; test: (text: string) => Hit[] };
export type Hit = { match: string; index: number };
export type Finding = { rule: string; severity: Severity; why: string; count: number; examples: string[] };
export type SlopReport = {
  words: number;
  blocking: number;
  warnings: number;
  per100Words: number;
  findings: Finding[];
};

const wordsIn = (text: string) => text.match(/[A-Za-z0-9'’-]+/g)?.length ?? 0;

/** Every match of a regex, with its position. The regex must have the g flag. */
function hits(re: RegExp, text: string): Hit[] {
  return [...text.matchAll(re)].map((m) => ({ match: m[0].trim(), index: m.index ?? 0 }));
}

const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`, "gi");

/** Words and phrases far more common in model output than in good human prose. */
const LLM_VOCAB = [
  "delve[sd]?", "delving", "tapestry", "testament to", "realm of", "in the realm", "navigat(?:e|ing) the (?:complexities|landscape|world)",
  "ever-evolving", "ever-changing", "fast-paced world", "in today's (?:fast-paced|digital|modern)", "landscape of",
  "seamless(?:ly)?", "pivotal", "paramount", "multifaceted", "unwavering", "meticulous(?:ly)?", "intricate",
  "embark(?:ed|ing)? on", "journey of", "foster(?:s|ing)?", "underscores?", "showcas(?:e|es|ing)", "leverag(?:e|ed|ing)",
  "synerg(?:y|ies)", "holistic", "game-?changer", "cutting-edge", "unlock(?:s|ing)? (?:the|your|new)",
  "elevate[sd]?", "resonate[sd]? with", "beacon", "vibrant", "bustling", "a myriad of", "plethora",
];

const FILLER = [
  "it(?:'|’)s (?:important|worth) (?:to note|noting)", "it is (?:important|worth) (?:to note|noting)",
  "needless to say", "at the end of the day", "in conclusion", "in summary", "to sum up", "all in all",
  "ultimately(?=,)", "moreover(?=,)", "furthermore(?=,)", "additionally(?=,)", "that being said", "with that said",
];

const OPENERS_CLOSERS = [
  "i hope this (?:email|message|note) finds you well", "i hope you(?:'|’)re (?:doing )?well",
  "great question", "certainly(?=!)", "absolutely(?=!)", "i(?:'|’)d be happy to", "feel free to reach out",
  "don(?:'|’)t hesitate to (?:reach out|contact)", "i look forward to hearing from you",
  "thank you for your time and consideration",
];

export const RULES: Rule[] = [
  { id: "llm-vocabulary", severity: "block", why: "Words that mark text as model-written (delve, tapestry, seamless, leverage...).", test: (t) => hits(words(LLM_VOCAB), t) },
  { id: "filler-transition", severity: "block", why: "Throat-clearing that adds no meaning (it's worth noting, moreover, in conclusion).", test: (t) => hits(words(FILLER), t) },
  { id: "stock-opener-closer", severity: "block", why: "Stock email lines nobody reads (I hope this finds you well, don't hesitate to reach out).", test: (t) => hits(words(OPENERS_CLOSERS), t) },
  {
    id: "not-x-but-y",
    severity: "block",
    why: "The 'it's not X, it's Y' / 'not just X, but Y' construction, the most recognisable LLM rhythm.",
    test: (t) => [
      ...hits(/\b(?:it|this|that)(?:'|’)?s? (?:is )?not (?:just |only |merely )?(?:about )?[^.;:!?\n]{1,60}?[,;—–-]+\s*(?:it|this|that)(?:'|’)?s? (?:is )?/gi, t),
      ...hits(/\bnot (?:just|only|merely) [^.;:!?\n]{1,60}?,? but (?:also )?/gi, t),
    ],
  },
  {
    id: "em-dash-overuse",
    severity: "warn",
    why: "More than one em dash per 150 words. Models lean on dashes where people use commas or full stops.",
    test: (t) => {
      const dashes = hits(/—|(?<=\w) -- (?=\w)/g, t);
      return dashes.length > Math.max(1, Math.floor(wordsIn(t) / 150)) ? dashes : [];
    },
  },
  {
    id: "rule-of-three",
    severity: "warn",
    why: "Reflexive lists of three adjectives or nouns ('clear, concise, and compelling').",
    test: (t) => hits(/\b(\w+), (\w+),? and (\w+)\b(?=[.!,;])/g, t).filter((h) => !/\d/.test(h.match)),
  },
  {
    id: "colon-reveal",
    severity: "warn",
    why: "Setting up a 'reveal' with a colon or question ('The result? ...', 'Here's the thing:').",
    test: (t) => hits(/\b(?:the (?:result|answer|catch|truth|kicker|best part)\?|here(?:'|’)s the (?:thing|kicker|catch|truth):)/gi, t),
  },
  {
    id: "hedge-stack",
    severity: "warn",
    why: "Stacked hedges (could potentially, might possibly, arguably perhaps).",
    test: (t) => hits(/\b(?:could|might|may) (?:potentially|possibly|perhaps)\b|\barguably,? perhaps\b/gi, t),
  },
  {
    id: "emoji",
    severity: "block",
    why: "Emoji in prose.",
    test: (t) => hits(/\p{Extended_Pictographic}/gu, t),
  },
  {
    id: "markdown-in-prose",
    severity: "warn",
    why: "Headings or bold in what should read as plain prose (a letter, an email, an essay).",
    test: (t) => hits(/^#{1,6} .+$|\*\*[^*]+\*\*/gm, t),
  },
];

/** Extra phrases the writer has banned (learned from their edits, see learn.ts). */
export function phraseRule(phrase: string): Rule {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return {
    id: `yours:${phrase}`,
    severity: "block",
    why: `You removed "${phrase}" from drafts before.`,
    test: (t) => hits(new RegExp(`\\b${escaped}\\b`, "gi"), t),
  };
}

export function checkSlop(text: string, extraPhrases: string[] = []): SlopReport {
  const rules = [...RULES, ...extraPhrases.map(phraseRule)];
  const findings: Finding[] = [];
  for (const rule of rules) {
    const found = rule.test(text);
    if (found.length) {
      findings.push({
        rule: rule.id,
        severity: rule.severity,
        why: rule.why,
        count: found.length,
        examples: [...new Set(found.map((h) => h.match))].slice(0, 5),
      });
    }
  }
  const n = wordsIn(text);
  const total = findings.reduce((s, f) => s + f.count, 0);
  return {
    words: n,
    blocking: findings.filter((f) => f.severity === "block").reduce((s, f) => s + f.count, 0),
    warnings: findings.filter((f) => f.severity === "warn").reduce((s, f) => s + f.count, 0),
    per100Words: n ? Math.round((total / n) * 1000) / 10 : 0,
    findings,
  };
}
