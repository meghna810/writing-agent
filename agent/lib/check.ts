import { readRules } from "./learn";
import { loadLibrary } from "./library";
import { checkSlop } from "./slop";
import { compareVoice, measureVoice, voiceProfile } from "./voice";

/** The full check run by check_draft and save_draft: AI tells, your banned phrases, your voice. */
export function checkDraft(text: string) {
  const slop = checkSlop(text, readRules());
  const profile = voiceProfile(loadLibrary().filter((p) => p.mine).map((p) => p.body));
  const voiceNotes = profile ? compareVoice(profile, measureVoice(text)) : [];
  return {
    passes: slop.blocking === 0,
    ...slop,
    voice: profile ? { notes: voiceNotes } : { notes: [], note: "No pieces marked `mine: true` yet, so there is no voice profile." },
  };
}
