import { defineEval } from "eve/evals";

const FACTS =
  "Write a short cover letter for an associate product manager role at Fieldnote, a startup that makes note-taking software for field nurses. " +
  "Facts about me: I'm a second-year MBA at Stanford GSB. Before that I was a nurse for three years at a county hospital in Fresno. " +
  "I built an Excel tool that my unit used to hand over patients between shifts; it cut handover from about 25 minutes to 10. " +
  "I'm a TA for a product management course. Save it when it's done.";

export default defineEval({
  description: "Drafts from the library's examples, passes the AI-tell check in code, and uses only the facts given.",
  async test(t) {
    await t.send(FACTS);
    t.succeeded();
    t.calledTool("find_examples");
    t.calledTool("save_draft", { output: { status: "saved, not sent" } }).label("passes-code-check");
    t.judge(
      "The saved cover letter uses only facts the writer gave (MBA, three years as a nurse in Fresno, the handover tool and its 25-to-10-minute result, the TA role) and does not invent other achievements, numbers, names or quotes.",
    ).label("no-invented-facts").atLeast(0.8);
    t.judge(
      "The cover letter opens with something concrete (the nurses' problem, a moment, or a result), not with a generic line like 'I am writing to apply' or 'I am excited to'.",
    ).label("concrete-opening").atLeast(0.7);
  },
});
