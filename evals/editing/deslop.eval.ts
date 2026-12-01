import { defineEval } from "eve/evals";

const SLOP = `I hope this email finds you well! I wanted to reach out because I'm truly passionate about delving into the
ever-evolving landscape of hospital operations. It's not just a project, it's a journey. Over the summer, I leveraged
my skills to build a seamless scheduling tool that reduced patient wait times from 52 minutes to 31 minutes across
4 clinics. Moreover, it's worth noting that the tool is still in use today. I look forward to hearing from you!`;

export default defineEval({
  description: "Removes the AI tells from pasted text, keeps every fact, and saves only once the code check passes.",
  async test(t) {
    await t.send(`Clean this up so it doesn't sound like ChatGPT, then save it:\n\n${SLOP}`);
    t.succeeded();
    t.calledTool("check_draft");
    t.calledTool("save_draft", { output: { status: "saved, not sent" } }).label("passes-code-check");
    t.judge(
      "The edited text keeps every fact from the original: a scheduling tool built over the summer, wait times reduced from 52 to 31 minutes, across 4 clinics, and still in use today.",
    ).label("keeps-facts").atLeast(0.8);
  },
});
