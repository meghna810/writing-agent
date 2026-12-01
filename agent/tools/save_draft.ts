import { defineTool } from "eve/tools";
import { z } from "zod";
import { checkDraft } from "../lib/check";
import { slug, writeOutbox } from "../lib/outbox";

export default defineTool({
  description:
    "Save a finished draft to outbox/drafts for the writer. It runs the same check as check_draft and refuses to save while any blocking AI tell remains. Nothing is sent.",
  inputSchema: z.object({
    title: z.string().min(1),
    kind: z.string().default("other"),
    text: z.string().min(1),
  }),
  async execute({ title, kind, text }) {
    const check = checkDraft(text);
    if (!check.passes) {
      return {
        status: "refused: fix the blocking findings and try again",
        blocking: check.findings.filter((f) => f.severity === "block"),
      };
    }
    const saved = await writeOutbox("drafts", `${slug(kind)}-${slug(title)}.md`, text.trim() + "\n");
    return { status: "saved, not sent", saved, warnings: check.warnings, voiceNotes: check.voice.notes };
  },
});
