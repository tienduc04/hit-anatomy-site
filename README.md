# Hit Anatomy site

One 3D record: an intro cover, then four chapters. Tabs on top, a glass dock of controls at the bottom; the 12-column grid is off until you press `G`.

0. **Cover** (no tab): centred title, "28,351 songs · 471 playlists · 6 genres" and the four members, over the matte record seen from above with a soft green LED rim (`led` node in the GLB). 471 and 6 are counted from `source/spotify_songs.csv` by `npm test`, since the notebook never prints them. No code drawer here.
0b. **Context** (own tab, before Part 1): why we did this (the record label's business problem, from the notebook's first cell) and the two questions, with the part that answers each; the songs sit on the record, hits green.
1. **Data preparation** (Part 1 · Srujana, 5 slides = the 5 pages of Srujana's PDF): slides 1, 2 and 5 are record scenes whose list walks Srujana's steps (`←` `→`), slides 3 and 4 are song dots.
   - 1/5 *The data and a first look* (Steps 1–4): raw rows on the record's cutaway grooves (white = same song, another playlist), the 5 incomplete rows dropped (32,828 left), and the playlist staircase (90% of songs in 1 playlist).
   - 2/5 *Cleaning: one row per song* (Steps 5, 5b, 6): one row per song with 0/1 genre flags (28,352), the quality checks (invalid song pushed off the rim, 28,351 left), and the release-date dial with the popularity-0 core kept.
   - 3/5 *Genre and song age* (7a, 7b) and 4/5 *Playlists and sound features* (7c, 7d) are chart boards laid out like Srujana's PDF (`board` in `story.json`, drawn as SVG in `CHARTS` in `main.js`): box plot by main genre + average popularity by song age; average popularity by playlist count + correlation heatmap with the exact popularity column beside it. Box shapes and the heatmap colours come from `src/content/charts.json`, which `npm run songs` computes from the CSV and checks against the notebook (songs and medians per genre, the popularity correlations); every printed number comes from `story.json`.
   - 5/5 *Ready for modelling* (Steps 8, 9, 10): the songs go back into the record: hit thresholds, song groups, the group-locked 80/20 split.
   In `story.json` a slide made of record steps is a beat (`raw` holds slides 1–2, `p1ready` slide 5; each beat has `part`, `pill`, `title`); `BEAT` in `main.js` holds one 3D state per step across both chapters, in story order. Steps marked `"skip": true` keep their 3D data but are not shown.
2. **Clusters** (Part 2 · Rachel, 5 slides, following Rachel's PDF): `p2q` scaled audio features as one cloud, 4 steps to k = 6; `types` six clouds, size = share of songs, green = hit share (27.1% happy & danceable … 6.4% instrumental); `p2small` the clouds overlap, 1.8% explained, H = 545.1; `decades` real songs by release decade, ticks at the medians 49 / 42 / 34 / 43 and the within-decade correlations; `p2take` three takeaways. The type of a dot is drawn to match each type's share and hit rate, since the notebook keeps no per-song clusters.
3. **Regression** (Part 3 · Ryan, 6 slides): `p3cv` input checks and 5 GroupKFold folds + the locked cyan test set; `models` song age (log) × popularity with a mean line, a straight line and a depth-3 tree fitted in the browser on age alone, card: the 7 baselines by CV R²; `p3curve` the random forest's validation curve (`valCurve`, train vs CV R²); `assembly` one dot bar per feature set (`layers` + `clusters`); `p3zero` keep vs drop the popularity-0 songs; `conclusion` the sphere with the 29.4% cap lit.
4. **Hits** (Part 4 · Joschka, 6 slides): `hits` the sphere with hits green (HIT toggle in the drawer recolours at ≥ 70); `hitModels` the score column and the default threshold, 5 classifiers by ROC-AUC; `p4matrix` a confusion matrix whose block sizes follow the CV precision 68.80% / recall 31.91%; `hitTuned` the threshold drops to 0.5466; `p4test` the same matrix for test songs only (`hitTest`: 51.83% / 63.80%); `p4use` back on the record, the flagged songs light up.
5. **Thank you** (last slide): same layout and record view as the cover, so the talk ends where it began: "Thank you. Questions?", the one-line answer ("Sound matters least · context more · the rest is outside the data", combined from the parts' findings; the notebook has no whole-project conclusion) and the four names.

Keys: `0` cover, `1`–`4` chapters, `←` `→` previous/next (drawer steps first when the drawer is open, else the beat steps), `C` code drawer, `Space` pause, drag to orbit, `G` grid, `Esc` close drawer. `#2` in the URL opens chapter 2 (`#0` or no hash = cover); `#1/9` opens chapter 1 at step 9 (the hash follows the step; each chapter is a browser history entry, so Back/Forward and typing a hash move the story). With reduced motion on, the record and its loops start paused (`Space` plays them).

Hand mode (`V`): the webcam tracks your hands with MediaPipe Hand Landmarker (runs locally on the GPU, video never leaves the machine; vendored in `vendor/mediapipe/`). Pinch thumb + index and move = orbit; pinch with both hands and pull apart = split the layers (Assembly) or zoom (other chapters); open palm swiped fast left/right = next/previous chapter; fist held ~0.5 s = pause. Gesture logic is in `src/hands.js`, tested by `scripts/hands.test.mjs`. Mouse and keys keep working. Needs good front light.

- `npm run dev`: serve at http://localhost:5173 (open in Chrome; the app's built-in preview pane renders WebGL very slowly)
- `npm run songs`: rebuild `src/content/songs.json` (the dots) from `source/spotify_songs.csv` with Part 1's cleaning rules; it checks 32,828 rows, 28,351 songs, 26,158 groups and mean popularity 39.3 against the notebook
- `npm run code`: read `source/part1_cleaning.ipynb`, write the code shown in the drawers (`src/content/code/`) and `src/content/story.json`
- `npm test`: every displayed line appears in the notebook char for char, the code files are current, highlights are 1–6 lines, and every number on the page appears in the notebook (code, stored outputs or result tables)
- `npm run disc`: rebuild `public/disc.glb` in Blender from `blender/build_disc.py` (Blender path is hard-coded to `D:/Tools/blender-5.3.0-windows-x64`); then bump `?v=` on `disc.glb` in `src/main.js` so browsers drop the cached record

Where things live:
- Wording, card values, callouts, drawer steps and highlighted lines: `scripts/story.json`
- Camera and scene state per chapter: `POSES` at the top of `src/main.js`
- three.js 0.187 and gsap 3.15 are vendored in `vendor/` (copied from `C:\Users\ZinCruise\slides3d`), no npm install needed

New notebook from Colab: download it as `.ipynb`, save over `source/part1_cleaning.ipynb`, run `npm run code` and `npm test`. The current source is the group's "Project 2.ipynb" (139 cells: Part 1 = 0–60, Part 2 Rachel = 61–92, Part 3 Ryan = 93–126, Part 4 Joschka = 127–138; downloaded 2026-12-09).

The dev server (python http.server) sends no cache headers, so after editing files press Ctrl+F5 in Chrome to reload everything.
