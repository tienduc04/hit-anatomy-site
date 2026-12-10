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
  if (!byId.has(id)) byId.set(id, { r, lists: new Set(), genres: new Map() });
  const e = byId.get(id), g = r[col.playlist_genre];
  e.lists.add(r[col.playlist_id]);
  e.genres.set(g, (e.genres.get(g) || 0) + 1);
}
const FEAT = ["danceability", "energy", "loudness", "speechiness", "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms"];
const songs = [...byId.values()].filter(({ r }) => +r[col.tempo] !== 0 && +r[col.duration_ms] >= 10000).map(({ r, lists, genres }) => {
  const d = r[col.track_album_release_date].trim(), full = d.length === 4 ? d + "-07-01" : d.length === 7 ? d + "-15" : d;
  const [y, m, day] = full.split("-").map(Number);
  return {
    pop: +r[col.track_popularity], pl: lists.size, year: y,
    age: Math.round(((SNAP - Date.UTC(y, m - 1, day)) / 864e5 / 365.25) * 100) / 100,
    group: r[col.track_name].toLowerCase().trim() + " || " + r[col.track_artist].toLowerCase().trim(),
    genre: [...genres].reduce((a, b) => (b[1] > a[1] ? b : a))[0], // main genre: most playlists; a tie keeps the first seen
    feat: FEAT.map((f) => +r[col[f]]),
  };
});
// self-check against the notebook's printed counts (Part 1, Steps 2, 5b and 9)
assert.equal(named.length, 32828);
assert.equal(songs.length, 28351);
assert.equal(new Set(songs.map((s) => s.group)).size, 26158);
assert.equal((songs.reduce((a, s) => a + s.pop, 0) / songs.length).toFixed(1), "39.3");

// Part 1 charts (slides 3 and 4), from all 28,351 songs: box plot per main genre and the correlation heatmap
const quant = (s, q) => { const h = (s.length - 1) * q, lo = Math.floor(h); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo); }; // numpy linear
const GEN = { pop: 4947, latin: 4228, rap: 5349, rock: 4339, "r&b": 4544, edm: 4944 }; // notebook cell 38: songs per main genre
const box = Object.keys(GEN).map((g) => {
  const v = songs.filter((s) => s.genre === g).map((s) => s.pop).sort((a, b) => a - b);
  const q1 = quant(v, 0.25), med = quant(v, 0.5), q3 = quant(v, 0.75), w = 1.5 * (q3 - q1);
  assert.equal(v.length, GEN[g], `songs in ${g}`);
  return { genre: g, q1, med, q3, lo: v.find((x) => x >= q1 - w), hi: [...v].reverse().find((x) => x <= q3 + w) }; // seaborn whiskers
});
assert.deepEqual(box.map((b) => b.med), [49, 46, 46, 44, 38, 33]); // cell 38 medians
const COLS = [...FEAT, "song_age_years", "playlist_count", "track_popularity"];
const table = songs.map((s) => [...s.feat, s.age, s.pl, s.pop]);
const corr = COLS.map((_, a) => COLS.map((_, b) => {
  const n = table.length, ma = table.reduce((t, r) => t + r[a], 0) / n, mb = table.reduce((t, r) => t + r[b], 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (const r of table) { sab += (r[a] - ma) * (r[b] - mb); saa += (r[a] - ma) ** 2; sbb += (r[b] - mb) ** 2; }
  return Math.round((sab / Math.sqrt(saa * sbb)) * 1000) / 1000;
}));
const NB47 = [-0.14, -0.125, -0.104, -0.053, -0.047, 0.004, 0.005, 0.022, 0.037, 0.046, 0.092, 0.292]; // cell 47 output, sorted
assert.deepEqual(corr[COLS.length - 1].slice(0, -1).sort((a, b) => a - b), NB47);
writeFileSync(new URL("src/content/charts.json", ROOT), JSON.stringify({ box, cols: COLS, corr }) + "\n");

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
