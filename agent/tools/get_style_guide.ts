import { defineTool } from "eve/tools";
import { z } from "zod";
import { readRules } from "../lib/learn";
import { styleGuide } from "../lib/library";
import { RULES } from "../lib/slop";

export default defineTool({
  description: "The writer's style guide, the AI tells that save_draft rejects, and phrases the writer has banned. Read it before drafting or editing.",
  inputSchema: z.object({}),
  async execute() {
    return {
      styleGuide: styleGuide() || "(no style guide yet)",
      checkedInCode: RULES.map((r) => ({ id: r.id, severity: r.severity, why: r.why })),
      bannedPhrases: readRules(),
    };
  },
});
