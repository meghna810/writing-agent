import { defineTool } from "eve/tools";
import { z } from "zod";
import { checkDraft } from "../lib/check";

export default defineTool({
  description:
    "Check a draft in code for AI tells, the writer's banned phrases, and distance from the writer's voice. " +
    "Fix every finding with severity 'block' (save_draft refuses the draft otherwise) and consider the warnings. Re-check after revising.",
  inputSchema: z.object({ text: z.string().min(1) }),
  async execute({ text }) {
    return checkDraft(text);
  },
});
