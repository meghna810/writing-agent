import { defineTool } from "eve/tools";
import { z } from "zod";
import { recordEdit } from "../lib/learn";

export default defineTool({
  description:
    "Log how the writer changed a draft (your version vs. theirs) so the agent learns what they cut. " +
    "Returns the phrases they removed and any phrase they have now cut in two or more edits (a candidate rule to offer them).",
  inputSchema: z.object({
    before: z.string().min(1).describe("The draft as you wrote it"),
    after: z.string().min(1).describe("The writer's edited version"),
    kind: z.string().default("other"),
  }),
  async execute({ before, after, kind }) {
    return recordEdit(before, after, kind);
  },
});
