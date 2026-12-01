import { google } from "@ai-sdk/google";
import { defineAgent } from "eve";
import { geminiModelId, useGemini } from "./model";

export default defineAgent({
  model: useGemini ? google(geminiModelId) : "anthropic/claude-opus-5.5",
  // No shell, file or web tools: drafts are saved only through save_draft, which runs the
  // AI-tell check in code and refuses a draft that fails it.
  defaultTools: false,
});
