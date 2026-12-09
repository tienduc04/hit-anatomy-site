// npm run code: reads source/part1_cleaning.ipynb (the whole group notebook), filters the code cells
// used by the drawers and writes src/content/code/cell-NN.py (shown verbatim) and src/content/story.json.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const NB_PATH = new URL("source/part1_cleaning.ipynb", ROOT);
const OUT = new URL("src/content/", ROOT);

// Lines never shown on screen (spec section 2, rule 2). Everything else is shown verbatim.
export const DROP = [
  /^\s*$/,                                              // blank lines
  /^\s*[!%]/,                                           // shell lines and magics
  /google\.colab|drive\.mount\(|files\.upload\(/,       // Colab-only
  /^\s*plt\.show\(\)\s*$/,                              // plt.show() noise
  /^\s*display\(.*\)\s*$/,                              // look-around display(...)
  /^\s*\w+\.(head|info|tail|describe)\(\d*\)\s*$/,      // bare df.head() / df.info()
  /^\s*print\(\s*"[^"]*"\s*\)\s*$/,                     // print of a fixed message only
];

export const src = (cell) => (Array.isArray(cell.source) ? cell.source.join("") : cell.source);
export const loadNotebook = (path = NB_PATH) => JSON.parse(readFileSync(path, "utf8"));
export const filterLines = (text) => text.split("\n").filter((l) => !DROP.some((re) => re.test(l)));
export const allSteps = (story) => story.chapters.flatMap((c) => c.drawer?.steps || []);
export function csvRows(text) { // quoted CSV → rows of fields
  const rows = [[""]];
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], row = rows[rows.length - 1];
    if (q) { if (c === '"' && text[i + 1] === '"') { row[row.length - 1] += c; i++; } else if (c === '"') q = false; else row[row.length - 1] += c; }
    else if (c === '"') q = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.filter((r) => r.length > 1);
}

function main() {
  const nb = loadNotebook();
  const code = nb.cells.map((c, index) => ({ ...c, index })).filter((c) => c.cell_type === "code");
  const story = JSON.parse(readFileSync(new URL("scripts/story.json", ROOT), "utf8"));
  const codeDir = new URL("code/", OUT);
  mkdirSync(codeDir, { recursive: true });
  for (const f of readdirSync(codeDir)) rmSync(new URL(f, codeDir)); // keep the folder: it may be open elsewhere

  for (const ch of story.chapters) {
    for (const step of ch.drawer?.steps || []) {
      step.code = step.code.map((s) => {
        const where = `${ch.id} / ${step.title}`;
        const hits = code.filter((c) => src(c).includes(s.cell));
        if (hits.length !== 1) throw new Error(`${where}: "${s.cell}" matches ${hits.length} code cells, need exactly 1`);
        const cell = hits[0];
        const lines = filterLines(src(cell));
        const name = `cell-${String(cell.index).padStart(2, "0")}`;
        writeFileSync(new URL(`${name}.py`, codeDir), lines.join("\n") + "\n");
        const start = lines.findIndex((l) => l.includes(s.from));
        if (start < 0 || start + s.count > lines.length) throw new Error(`${where}: "${s.from}" not found or range too long`);
        return { file: `src/content/code/${name}.py`, cellIndex: cell.index, active: [start + 1, start + s.count] };
      });
    }
  }
  writeFileSync(new URL("story.json", OUT), JSON.stringify(story, null, 2) + "\n");
  console.log(`Wrote ${story.chapters.length} chapters and ${allSteps(story).length} drawer steps`);
}

if (process.argv[1]?.endsWith("extract-code.mjs")) main();
