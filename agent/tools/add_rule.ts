import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { addRule } from "../lib/learn";

export default defineTool({
  description: "Ban a phrase from future drafts (save_draft will reject it). Needs the writer's approval every time.",
  inputSchema: z.object({ phrase: z.string().min(2).max(80), reason: z.string().optional() }),
  approval: {
    request: always(),
    prompt: ({ input }) => `Ban "${input.phrase}" from future drafts?${input.reason ? `\n\n${input.reason}` : ""}`,
  },
  async execute({ phrase }) {
    return { rules: addRule(phrase) };
  },
});
