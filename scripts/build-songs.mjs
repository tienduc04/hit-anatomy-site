// npm run songs: the dots on the site are real songs. Repeats Part 1's cleaning on the raw CSV (drop rows without a
// name, one row per track_id, drop tempo 0 / < 10 s, dates filled to 1 July / the 15th, age to 2020-01-29, song_group
// = lower-cased name + artist), checks the counts against the notebook, then keeps a seeded sample of N songs.
// Train/test and the CV folds of the sample are an illustration: a hash of song_group, not the notebook's split.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { csvRows } from "./extract-code.mjs";

const ROOT = new URL("../", import.meta.url), N = 2400, SNAP = Date.UTC(2020, 0, 29);
const [head, ...rows] = csvRows(readFileSync(new URL("source/spotify_songs.csv", ROOT), "utf8"));
const col = Object.fromEntries(head.map((h, i) => [h, i]));
const named = rows.filter((r) => ![col.track_name, col.track_artist, col.track_album_name].some((k) => ["", "NA"].includes(r[k]))); // pandas reads "NA" as missing
const byId = new Map();
for (const r of named) {
  const id = r[col.track_id];
  if (!byId.has(id)) byId.set(id, { r, lists: new Set() });
  byId.get(id).lists.add(r[col.playlist_id]);
}
const songs = [...byId.values()].filter(({ r }) => +r[col.tempo] !== 0 && +r[col.duration_ms] >= 10000).map(({ r, lists }) => {
  const d = r[col.track_album_release_date].trim(), full = d.length === 4 ? d + "-07-01" : d.length === 7 ? d + "-15" : d;
  const [y, m, day] = full.split("-").map(Number);
  return {
    pop: +r[col.track_popularity], pl: lists.size, year: y,
    age: Math.round(((SNAP - Date.UTC(y, m - 1, day)) / 864e5 / 365.25) * 100) / 100,
    group: r[col.track_name].toLowerCase().trim() + " || " + r[col.track_artist].toLowerCase().trim(),
  };
});
// self-check against the notebook's printed counts (Part 1, Steps 2, 5b and 9)
assert.equal(named.length, 32828);
assert.equal(songs.length, 28351);
assert.equal(new Set(songs.map((s) => s.group)).size, 26158);
assert.equal((songs.reduce((a, s) => a + s.pop, 0) / songs.length).toFixed(1), "39.3");

let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const pick = songs.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).slice(0, N).map(([, s]) => s);
const out = { n: N, pop: [], age: [], pl: [], year: [], test: [], fold: [] };
for (const s of pick) {
  const h = hash(s.group);
  out.pop.push(s.pop); out.age.push(s.age); out.pl.push(s.pl); out.year.push(s.year);
  out.test.push(+(h % 100 < 20)); out.fold.push((h >>> 8) % 5);
}
writeFileSync(new URL("src/content/songs.json", ROOT), JSON.stringify(out) + "\n");
console.log(`Wrote ${N} of ${songs.length} songs · hits ≥ 60 in the sample: ${((out.pop.filter((p) => p >= 60).length / N) * 100).toFixed(1)}%`);
