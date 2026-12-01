import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * The library of writing that worked: committed samples in library/, plus your own pieces in
 * private/library/ (git-ignored). Each piece is a markdown file with frontmatter:
 *
 *   ---
 *   title: Cover letter that got the PM offer
 *   kind: application        # application | email | essay (any folder name works)
 *   mine: true               # your own writing: used to learn your voice
 *   why: Opens with the problem the team has, not with me. One concrete number per claim.
 *   ---
 *   (the text)
 */
export type Piece = { id: string; title: string; kind: string; mine: boolean; why: string; source: string; body: string };

export const libraryDirs = () =>
  (process.env.WRITING_LIBRARY_DIRS ?? "library,private/library")
    .split(",")
    .map((d) => path.resolve(d.trim()))
    .filter((d) => {
      try {
        return statSync(d).isDirectory();
      } catch {
        return false;
      }
    });

export function parsePiece(id: string, raw: string): Piece {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return {
    id,
    title: meta.title ?? id,
    kind: (meta.kind ?? id.split("/")[0] ?? "other").toLowerCase(),
    mine: meta.mine === "true",
    why: meta.why ?? "",
    source: meta.source ?? "",
    body: (m ? m[2] : raw).trim(),
  };
}

function walk(dir: string, root: string, out: Piece[]) {
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, root, out);
    else if (name.endsWith(".md") && name !== "README.md" && name !== "style-guide.md") {
      out.push(parsePiece(path.relative(root, full).replace(/\.md$/, ""), readFileSync(full, "utf8")));
    }
  }
}

export function loadLibrary(dirs = libraryDirs()): Piece[] {
  const out: Piece[] = [];
  for (const d of dirs) walk(d, d, out);
  return out;
}

const STOP = new Set("a an and are as at be but by for from has have i in is it its of on or that the this to was we were with you your my our me".split(" "));
const tokens = (s: string) => (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));

/** Ranks pieces for a brief: same kind first, then word overlap (tf-idf cosine). Deterministic. */
export function findExamples(pieces: Piece[], kind: string | undefined, brief: string, k = 3) {
  const docs = pieces.map((p) => tokens(`${p.title} ${p.why} ${p.body}`));
  const df = new Map<string, number>();
  for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w: string) => Math.log(1 + pieces.length / (df.get(w) ?? 0.5));
  const vec = (ws: string[]) => {
    const v = new Map<string, number>();
    for (const w of ws) v.set(w, (v.get(w) ?? 0) + idf(w));
    return v;
  };
  const cos = (a: Map<string, number>, b: Map<string, number>) => {
    let dot = 0, na = 0, nb = 0;
    for (const [w, x] of a) { na += x * x; dot += x * (b.get(w) ?? 0); }
    for (const x of b.values()) nb += x * x;
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  };
  const q = vec(tokens(brief));
  return pieces
    .map((p, i) => ({ p, score: (kind && p.kind === kind.toLowerCase() ? 1 : 0) + cos(q, vec(docs[i])) }))
    .sort((a, b) => b.score - a.score || a.p.id.localeCompare(b.p.id))
    .slice(0, k)
    .map(({ p, score }) => ({ id: p.id, title: p.title, kind: p.kind, why: p.why, score: Math.round(score * 100) / 100, text: p.body }));
}

export function styleGuide(dirs = libraryDirs()): string {
  return dirs
    .map((d) => {
      try {
        return readFileSync(path.join(d, "style-guide.md"), "utf8").trim();
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}
