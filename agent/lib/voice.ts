/**
 * Simple, explainable measures of how someone writes. Computed from the pieces marked
 * `mine: true` and compared with a draft, so "sounds like you" is checked, not assumed.
 */
export type Voice = {
  sentences: number;
  avgSentenceWords: number;
  longSentenceShare: number; // share of sentences over 30 words
  contractionsPer100: number;
  firstPersonPer100: number;
  avgParagraphSentences: number;
};

export function sentencesOf(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])["”’)]?\s+(?=[A-Z"“‘(])/)
    .map((s) => s.trim())
    .filter((s) => /[A-Za-z]/.test(s));
}

const round = (x: number) => Math.round(x * 10) / 10;

export function measureVoice(text: string): Voice {
  const paras = text.split(/\n\s*\n/).filter((p) => /[A-Za-z]/.test(p));
  const sents = sentencesOf(text);
  const words = text.match(/[A-Za-z0-9'’-]+/g) ?? [];
  const lengths = sents.map((s) => (s.match(/[A-Za-z0-9'’-]+/g) ?? []).length);
  const per100 = (n: number) => (words.length ? (n / words.length) * 100 : 0);
  return {
    sentences: sents.length,
    avgSentenceWords: round(lengths.reduce((a, b) => a + b, 0) / (lengths.length || 1)),
    longSentenceShare: round(lengths.filter((n) => n > 30).length / (lengths.length || 1)),
    contractionsPer100: round(per100(words.filter((w) => /\w['’](?:s|t|re|ve|ll|d|m)$/i.test(w)).length)),
    firstPersonPer100: round(per100(words.filter((w) => /^(?:i|me|my|mine|i['’]m|i['’]ve|i['’]d|i['’]ll)$/i.test(w)).length)),
    avgParagraphSentences: round(sents.length / (paras.length || 1)),
  };
}

/** Pools several texts into one profile (by measuring them as one text). */
export const voiceProfile = (texts: string[]) => (texts.length ? measureVoice(texts.join("\n\n")) : null);

/** Where the draft is far from the writer's profile, in plain words. */
export function compareVoice(profile: Voice, draft: Voice): string[] {
  const notes: string[] = [];
  const off = (a: number, b: number, rel: number, abs: number) => Math.abs(a - b) > Math.max(abs, rel * Math.abs(a));
  if (off(profile.avgSentenceWords, draft.avgSentenceWords, 0.3, 4))
    notes.push(`Sentences average ${draft.avgSentenceWords} words; yours average ${profile.avgSentenceWords}.`);
  if (off(profile.contractionsPer100, draft.contractionsPer100, 0.5, 1))
    notes.push(`Contractions: ${draft.contractionsPer100} per 100 words; you use ${profile.contractionsPer100}.`);
  if (off(profile.longSentenceShare, draft.longSentenceShare, 0.5, 0.15))
    notes.push(`${Math.round(draft.longSentenceShare * 100)}% of sentences run over 30 words; yours: ${Math.round(profile.longSentenceShare * 100)}%.`);
  if (off(profile.avgParagraphSentences, draft.avgParagraphSentences, 0.5, 1.5))
    notes.push(`Paragraphs average ${draft.avgParagraphSentences} sentences; yours average ${profile.avgParagraphSentences}.`);
  return notes;
}
