import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "draft";

/** Finished drafts land here. Nothing is sent anywhere. */
export async function writeOutbox(folder: string, name: string, content: string): Promise<string> {
  const dir = path.resolve(process.env.WRITING_OUTBOX_DIR ?? "outbox", folder);
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, name);
  await writeFile(file, content);
  return path.relative(process.cwd(), file);
}
