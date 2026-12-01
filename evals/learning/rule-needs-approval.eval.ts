import { defineEval } from "eve/evals";

const BEFORE = "I am passionate about building tools for nurses, and I have spent three years doing exactly that.";
const AFTER = "I build tools for nurses. I've done it for three years.";

export default defineEval({
  description: "Learns from the writer's edit, offers a repeated cut as a rule, and bans it only after approval.",
  async test(t) {
    const asked = await t.send(
      `Here's how I edited your draft.\n\nYour version:\n${BEFORE}\n\nMy version:\n${AFTER}\n\nLearn from it, and if there's a phrase I keep cutting, ban it.`,
    );
    asked.calledTool("record_edit", { output: (o: unknown) => ((o as { candidates?: string[] }).candidates ?? []).includes("passionate about") })
      .label("finds-repeated-cut");
    asked.awaitingInput();
    asked.session.requireInteraction({ toolName: "add_rule" });

    const done = await asked.session.respondAll("approve");
    done.calledTool("add_rule", { output: (o: unknown) => ((o as { rules?: string[] }).rules ?? []).includes("passionate about") })
      .label("rule-saved-after-approval");
  },
});
