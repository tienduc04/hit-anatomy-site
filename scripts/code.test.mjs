import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { loadNotebook, src, filterLines, allSteps, csvRows } from "./extract-code.mjs";

const root = new URL("../", import.meta.url);
const nb = loadNotebook();
const story = JSON.parse(readFileSync(new URL("src/content/story.json", root), "utf8"));
const snippets = allSteps(story).flatMap((s) => s.code);
const notebookLines = new Set(nb.cells.filter((c) => c.cell_type === "code").flatMap((c) => src(c).split("\n")));

test("every displayed line appears in a notebook code cell, character for character", () => {
  const dir = new URL("src/content/code/", root);
  for (const f of readdirSync(dir)) {
    for (const line of readFileSync(new URL(f, dir), "utf8").replace(/\n$/, "").split("\n")) {
      assert.ok(notebookLines.has(line), `${f}: line not in notebook: ${JSON.stringify(line)}`);
    }
  }
});

test("code files are up to date with the notebook (run `npm run code`)", () => {
  for (const s of snippets) {
    assert.equal(readFileSync(new URL(s.file, root), "utf8"), filterLines(src(nb.cells[s.cellIndex])).join("\n") + "\n", s.file);
  }
});

test("highlighted ranges are 1-6 lines inside the file", () => {
  for (const s of snippets) {
    const n = readFileSync(new URL(s.file, root), "utf8").trim().split("\n").length;
    const [a, b] = s.active;
    assert.ok(a >= 1 && b <= n && b - a < 6, `${s.file}: active ${a}-${b} of ${n}`);
  }
});

// Never invent a number: every number on screen must appear in the notebook (code, stored outputs or the
// team's result tables), possibly as a percentage (0.282 → 28.2%) or its complement (0.282 → 71.8% unexplained).
const nums = (t) => (String(t ?? "").match(/\d[\d,]*(?:\.\d+)?/g) || []).map((x) => parseFloat(x.replace(/,/g, "")));
const cellText = (c) => src(c) + "\n" + (c.outputs || []).map((o) => [].concat(o.text || o.data?.["text/plain"] || []).join("")).join("\n");
const known = nb.cells.flatMap((c) => nums(cellText(c)));
const near = (a, b) => Math.abs(a - b) < 1e-9;
// Dataset facts the notebook never prints (cover page): counted here straight from the raw CSV.
const [head, ...rows] = csvRows(readFileSync(new URL("source/spotify_songs.csv", root), "utf8"));
const distinct = (col) => new Set(rows.map((r) => r[head.indexOf(col)])).size;
const facts = [distinct("playlist_id"), distinct("playlist_genre")];
test("dataset facts are counted from the CSV", () => {
  assert.equal(rows.length, 32833); // same row count as the notebook's df.shape
  assert.deepEqual(facts, [471, 6]);
});
const allowed = (n) => facts.includes(n) || known.some((k) => near(k, n) || near(k * 100, n) || near(100 - k * 100, n));

test("every number shown on the page comes from the notebook", () => {
  const shown = [];
  for (const ch of story.chapters) {
    const d = ch.drawer || { steps: [] }; // the cover has no drawer and no card
    shown.push([ch.id, [ch.title, ch.sub, ch.stat, ch.statLabel, ch.statTag, ch.text, ch.card?.value, ch.card?.label, ch.card?.foot, ...(ch.card?.rows || []).flatMap((r) => [r.k, r.v]),
      ...(ch.members || []).flatMap((m) => [m.name, m.part]), ...ch.callouts.map((c) => c.text), d.title, d.foot]]);
    for (const x of ch.beats || []) shown.push([`${ch.id} / ${x.title}`, [x.part, x.pill, x.title]]);
    for (const b of (ch.beats || []).flatMap((x) => x.steps)) shown.push([`${ch.id} / ${b.head}`, [b.title, b.head, b.text, b.tag, b.mark, b.card.kicker, b.card.value, b.card.note, b.card.badge, ...(b.card.pills || []).map((p) => p.text), ...(b.card.rows || []).map((r) => r.text), ...(b.versions || []), ...(b.split || []), ...(b.reach || []), b.kept, b.legend, b.lock, b.shield]]);
    for (const s of d.steps) shown.push([`${ch.id} / ${s.title}`, [s.title, s.text, s.meter, ...s.chips.flatMap((c) => [c.label, c.value])]]);
  }
  for (const ch of story.chapters) for (const p of ch.board?.panels || []) shown.push([`${ch.id} / ${p.title}`, [ch.board.pill, p.title, ...p.bullets]]);
  shown.push(["popCorr", story.popCorr.flatMap((p) => [p.label, p.r])]);
  shown.push(["ageBins", story.ageBins.flatMap((b) => [b.label, b.mean, b.n])]);
  shown.push(["genres", story.genres.flatMap((g) => [g.label, g.median, g.n])]);
  shown.push(["popularity", [story.popularity.mean, story.popularity.median]]);
  shown.push(["playlists", story.playlists.flatMap((p) => [p.label, p.mean, p.n])]);
  shown.push(["valCurve", story.valCurve.flatMap((v) => [v.depth, v.train, v.cv])]);
  shown.push(["hitTest", Object.values(story.hitTest)]);
  shown.push(["layers", [...story.layers.flatMap((l) => [l.r2, l.label]), story.testR2, story.clusters.r2]]);
  shown.push(["models", story.models.map((m) => m.r2)]);
  shown.push(["soundTypes", story.soundTypes.flatMap((t) => [t.short, t.share, t.hits])]);
  shown.push(["decades", story.decades.flatMap((d) => [d.short, d.median, d.hits, d.n])]);
  shown.push(["hitModels", story.hitModels.map((m) => m.auc)]);
  shown.push(["hitTuned", story.hitTuned.map((m) => m.pct)]);
  shown.push(["hits", story.hits.flatMap((h) => [h.threshold, h.share])]);
  for (const [where, texts] of shown) {
    for (const n of nums(texts.flat().join(" "))) assert.ok(allowed(n), `${where}: ${n} is not in the notebook`);
  }
});

test("the genre-flag example on the page matches the CSV", () => {
  const ex = story.chapters.flatMap((c) => (c.beats || []).flatMap((x) => x.steps)).map((b) => b.card.flags).filter(Boolean);
  assert.ok(ex.length > 0);
  const col = (n) => head.indexOf(n), genres = [...new Set(rows.map((r) => r[col("playlist_genre")]))].sort(); // get_dummies order
  for (const f of ex) {
    const mine = rows.filter((r) => r[col("track_id")] === f.track_id);
    assert.equal(mine[0][col("track_name")], f.song);
    assert.equal(mine[0][col("track_artist")], f.artist);
    assert.deepEqual(f.genres.map((g) => g.toLowerCase()), genres);
    assert.deepEqual(f.bits, genres.map((g) => +mine.some((r) => r[col("playlist_genre")] === g)));
  }
});
