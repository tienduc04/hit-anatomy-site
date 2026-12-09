import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { startHands } from "./hands.js";

const gsap = window.gsap;
const $ = (s, el = document) => el.querySelector(s);
const T = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.01 : 1; // duration scale
const EM = new THREE.Color("#1db954");
const GAP = 0.42; // distance between exploded layers

// ---------- camera pose and scene state per chapter (everything gsap tweens lives in S)
const POSES = {
  // hero = minimal cover page: record seen from above, half below the screen edge, only the LED rim glowing
  // raw = beat 1.1: matte record with a 110° cutaway on the right (cut), no topo lines
  cover:    { dist: 3.2, pitch: 1.42, yaw: 0.0, lookY: 0, shift: 0, hero: 1, age: 0, stack: 0, sphere: 0, pull: 0, core: 0, bloom: 0.22, topo: 0, cut: 0 },
  thanks:   { dist: 3.2, pitch: 1.42, yaw: 0.0, lookY: 0, shift: 0, hero: 1, age: 0, stack: 0, sphere: 0, pull: 0, core: 0, bloom: 0.22, topo: 0, cut: 0 }, // the talk ends where it began
  raw:      { dist: 5.8, pitch: 0.78, yaw: 0.0, lookY: 0, shift: 0.012, hero: 0, age: 0, stack: 0, sphere: 0, pull: 0, core: 0, bloom: 0.45, topo: 0, cut: 1 },
  types:    { dist: 10.5, pitch: 0.8, yaw: 0.3, lookY: 0, shift: 0.05, hero: 0, age: 0, stack: 0, sphere: 0, core: 0, topo: 0, cut: 0, types: 1, pull: 0.4, bloom: 0.7, dec: 0 },
  decades:  { dist: 8.5, pitch: 0.14, yaw: 0, lookY: 0.95, shift: 0.06, hero: 0, age: 0, stack: 0, sphere: 0, core: 0, topo: 0, cut: 0, types: 1, pull: 0.4, bloom: 0.7, dec: 1 },
  models:   { dist: 6.6, pitch: 0.42, yaw: 0.5, lookY: 0, shift: 0.045, hero: 0, age: 0.35, stack: 0, sphere: 0, pull: 0, core: 0.2, bloom: 0.5, topo: 1, cut: 0 },
  assembly: { dist: 9.0, pitch: 0.34, yaw: 0.5, lookY: 0.42, shift: 0.045, hero: 0, age: 0.35, stack: 1, sphere: 0, pull: 0, core: 0.2, bloom: 0.5, topo: 1, cut: 0 },
  conclusion: { dist: 13.5, pitch: 0.32, yaw: 0.25, lookY: 0, shift: 0.045, hero: 0, age: 0.2, stack: 0, sphere: 1, pull: 1, core: 1, bloom: 1.0, topo: 1, cut: 0 },
  hits:     { dist: 12.5, pitch: 0.32, yaw: 0.25, lookY: 0, shift: 0.045, hero: 0, age: 0, stack: 0, sphere: 1, pull: 1, core: 0, topo: 0, cut: 0, bloom: 0.9 },
  hitModels: { dist: 11.5, pitch: 0.12, yaw: 0.4, lookY: 0, shift: -0.02, hero: 0, age: 0, stack: 0, sphere: 1, pull: 1, core: 0, topo: 0, cut: 0, bloom: 0.8, col: 1, plane: 1, cutY: 0.62 },
  hitTuned: { dist: 11.5, pitch: 0.12, yaw: 0.4, lookY: 0, shift: -0.02, hero: 0, age: 0, stack: 0, sphere: 1, pull: 1, core: 0, topo: 0, cut: 0, bloom: 0.8, col: 1, plane: 1, cutY: 0.42 },
};
// beats 1.1–1.3 = one run of 11 states (BEAT[n]); the talk walks the steps without "skip" in story.json (4 of 11). scan = laser lifts the 5 empty rows, expo = exposure staircase (songs per playlist count),
// merge = repeats collapse, tier = 6 genre discs float up the glass rod, genre = 0/1 lighting, seal = cut closes,
// glow = 6 even green rings on the closed record, anom = amber block leaves,
// hole = pop-0 core greys out in place (kept), dial = date dial sweep + amber 6% wedge, ridge = two hit-threshold ridges,
// group = clamp presses 3 versions into one song_group, split = 80/20 slit, bal = two same-size hit gauges + 0-overlap shield
const B0 = { pitch: 0.78, dist: 5.8, lookY: 0, scan: 0, expo: 0, merge: 0, tier: 0, genre: 0, seal: 0, glow: 0, anom: 0, hole: 0, dial: 0, ridge: 0, group: 0, split: 0, bal: 0 };
const BEAT = [
  {},
  { pitch: 0.61, scan: 1 }, // 35°
  { pitch: 0.62, lookY: 0.12, scan: 1, expo: 1 }, // 35°: low enough to read the step heights
  { pitch: 0.3, dist: 7.0, lookY: 0.78, scan: 1, merge: 1, tier: 1, genre: 1, seal: 1 },
  { pitch: 0.7, scan: 1, merge: 1, seal: 1, glow: 1, anom: 1 },
  { pitch: 0.7, scan: 1, merge: 1, seal: 1, anom: 1, hole: 1 }, // 1.2 / 01, 40°
  { pitch: 0.44, scan: 1, merge: 1, seal: 1, anom: 1, hole: 1, dial: 1 }, // 1.2 / 02, 25°; the kept pop-0 core stays grey here (1.2 / 01 is skipped)
  { pitch: 0.785, scan: 1, merge: 1, seal: 1, anom: 1, ridge: 1 }, // 1.2 / 03, 45°
  { pitch: 0.61, scan: 1, merge: 1, seal: 1, anom: 1, group: 1 }, // 1.3 / 01, 35°
  { pitch: 0.75, scan: 1, merge: 1, seal: 1, anom: 1, split: 1 }, // 1.3 / 02
  { pitch: 0.85, scan: 1, merge: 1, seal: 1, anom: 1, split: 1, bal: 1 }, // 1.3 / 03
].map((b) => ({ ...B0, ...b }));
const S = { ...POSES.cover, ...BEAT[0], heat: 0, share: 0, dragYaw: 0, dragPitch: 0, px: 0, py: 0, col: 0, plane: 0, cutY: 0.62, types: 0, dec: 0 };

// ---------- renderer, scene, bloom
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.localClippingEnabled = true; // the cutaway
const scene = new THREE.Scene();
scene.background = new THREE.Color("#0b0c10");
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const keyLight = new THREE.DirectionalLight("#ffffff", 1.4);
keyLight.position.set(2, 4, 3);
scene.add(keyLight, new THREE.AmbientLight("#ffffff", 0.1));
// cover: one narrow cone of light from above (funnel), a small bright pool on the record and black around it
const FUNNEL_Z = -0.42; // where the pool sits on the record (-z = up the screen on the cover, the visible half)
const funnel = new THREE.SpotLight("#ffffff", 0, 0, 0.2, 1, 0);
funnel.position.set(0, 3, FUNNEL_Z);
funnel.target.position.set(0, 0, FUNNEL_Z);
scene.add(funnel, funnel.target);

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), S.bloom, 0.35, 0.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const world = new THREE.Group(); // spins
scene.add(world);
const rec = new THREE.Group(); // the record: GLB + topo lines + rim
world.add(rec);
const stack = []; // 4 clones under the record for the assembly chapter

const lineMat = (opacity) => new THREE.LineBasicMaterial({ color: EM, transparent: true, opacity, toneMapped: false, depthWrite: false });
function circle(r, y, n = 160) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(new THREE.Vector3(Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r));
  return new THREE.BufferGeometry().setFromPoints(pts);
}

// ---------- topographic soundwave rings: height = average popularity of that age group (U-curve)
let story;
const RINGS = 36, SEG = 256, R0 = 0.36, R1 = 0.985;
const topoGeo = new THREE.BufferGeometry();
topoGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 2 * 3), 3));
topoGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(RINGS * SEG * 2 * 3), 3));
const topo = new THREE.LineSegments(topoGeo, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true }));
rec.add(topo);
// age: one radial slice through the grooves, side-on to the camera, so the U reads as a curve (the age callouts sit on it)
const PN = 64, PANG = -0.55; // square to the age camera (yaw 0.55): height shows straight up, new→old reads left→right like the card
const profLine = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(PN * 3), 3)),
  new THREE.LineBasicMaterial({ color: "#eaffef", toneMapped: false, transparent: true, opacity: 0 }));
const curtainGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(PN * 6), 3));
curtainGeo.setIndex(Array.from({ length: PN - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat());
const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshBasicMaterial({ color: "#1db954", toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
const profile = new THREE.Group();
profile.add(curtain, profLine);
scene.add(profile); // not in the spinning world: it must stay side-on
const HEAT = ["#2f6bff", "#1db954", "#facc15", "#ff4d4d"].map((c) => new THREE.Color(c));
const ringR = (i) => R0 + ((R1 - R0) * i) / (RINGS - 1);
function popAt(r) { // 0..1 popularity, inner rings = newest songs, outer = oldest
  const bins = story.ageBins, u = Math.min(Math.max((r - R0) / (R1 - R0), 0), 1) * (bins.length - 1);
  const k = Math.min(Math.floor(u), bins.length - 2), f = u - k;
  const means = bins.map((b) => b.mean), lo = Math.min(...means), hi = Math.max(...means);
  return (bins[k].mean * (1 - f) + bins[k + 1].mean * f - lo) / (hi - lo);
}
const topoY = (r, a, t) => 0.02 + popAt(r) * 0.24 * S.age + Math.sin(a * 7 - t * 1.4 + r * 16) * 0.006 * (1 - S.age * 0.6);
const tmpC = new THREE.Color();
function updateTopo(t) {
  const pos = topoGeo.attributes.position.array, col = topoGeo.attributes.color.array;
  let v = 0;
  for (let i = 0; i < RINGS; i++) {
    const r = ringR(i), p = popAt(r);
    const pulse = 0.45 + 0.75 * Math.max(0, Math.sin(r * 22 - t * 2.2)) ** 3;
    const h = p * 3, k = Math.min(Math.floor(h), 2);
    tmpC.copy(EM).multiplyScalar(0.35 + 0.4 * pulse + 0.35 * p * S.age);
    const heat = new THREE.Color().lerpColors(HEAT[k], HEAT[k + 1], h - k).multiplyScalar(0.6 + 0.7 * pulse);
    tmpC.lerp(heat, S.heat);
    for (let j = 0; j < SEG; j++) {
      for (const jj of [j, j + 1]) {
        const a = (jj / SEG) * Math.PI * 2;
        pos[v * 3] = Math.cos(a) * r; pos[v * 3 + 1] = topoY(r, a, t); pos[v * 3 + 2] = Math.sin(a) * r;
        col[v * 3] = tmpC.r; col[v * 3 + 1] = tmpC.g; col[v * 3 + 2] = tmpC.b;
        v++;
      }
    }
  }
  topoGeo.attributes.position.needsUpdate = true;
  topoGeo.attributes.color.needsUpdate = true;
}

// ---------- glowing core sprite
const glowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.2, "rgba(120,255,170,0.8)"); grd.addColorStop(1, "rgba(29,185,84,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
glow.position.y = 0.05;
rec.add(glow);
// soft shadow under the record, a little towards the viewer
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false,
  map: (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d"), grd = g.createRadialGradient(64, 64, 30, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,0.9)"); grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })() }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0, -0.04, 0.09);
rec.add(shadow);

// ---------- pull-back sphere: everything the model cannot see
const SR = 2.6;
const sphere = new THREE.Group();
scene.add(sphere);
{
  const pts = [];
  for (let m = 0; m < 14; m++) for (let i = 0; i < 64; i++) for (const ii of [i, i + 1]) {
    const th = (ii / 64) * Math.PI, ph = (m / 14) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.sin(th) * Math.cos(ph) * SR, Math.cos(th) * SR, Math.sin(th) * Math.sin(ph) * SR));
  }
  for (let p = 1; p < 9; p++) for (let i = 0; i < 96; i++) for (const ii of [i, i + 1]) {
    const th = (p / 9) * Math.PI, ph = (ii / 96) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.sin(th) * Math.cos(ph) * SR, Math.cos(th) * SR, Math.sin(th) * Math.sin(ph) * SR));
  }
  sphere.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat(0)));
}
// dots on the sphere: the share coloured green is the share of hits (toggle HIT ≥ 60 / ≥ 70)
const SDOTS = 1800;
const sdGeo = new THREE.BufferGeometry();
const sdRank = new Float32Array(SDOTS);
{
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const p = new Float32Array(SDOTS * 3);
  for (let i = 0; i < SDOTS; i++) {
    const y = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - y * y);
    p.set([Math.cos(a) * s * SR, y * SR, Math.sin(a) * s * SR], i * 3);
    sdRank[i] = rnd();
  }
  sdGeo.setAttribute("position", new THREE.BufferAttribute(p, 3));
  sdGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(SDOTS * 3), 3));
}
const sdots = new THREE.Points(sdGeo, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
sphere.add(sdots);
const GREY = new THREE.Color("#5b6168");
function colorSphereDots() {
  const c = sdGeo.attributes.color.array;
  for (let i = 0; i < SDOTS; i++) (sdRank[i] < S.share ? EM : GREY).toArray(c, i * 3);
  sdGeo.attributes.color.needsUpdate = true;
}
colorSphereDots();
// Part 4: the dots fall from the sphere into a column sorted by model score; the glowing plane is the decision threshold.
// Band sizes come from story.hitTuned (CV precision/recall): above T1 = default XGBoost's picks, above T2 = weighted + tuned picks.
// shortcut: one score order for both models (only the threshold moves), fine for the story; redo if the two models' rankings are shown.
const COLR = 0.75, T1 = 0.62, T2 = 0.42, colY = (s) => (s * 2 - 1) * SR * 0.72;
const sdSphere = sdGeo.attributes.position.array.slice(), sdCol = new Float32Array(SDOTS * 3);
let lastCol = 0;
const plane = new THREE.Group(), planeMat = new THREE.MeshBasicMaterial({ color: EM, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
const edgeMat = new THREE.LineBasicMaterial({ color: EM, transparent: true, opacity: 0, toneMapped: false });
plane.add(new THREE.Mesh(new THREE.CircleGeometry(COLR * 1.35, 64).rotateX(-Math.PI / 2), planeMat));
plane.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * COLR * 1.35, 0, Math.sin((i / 96) * Math.PI * 2) * COLR * 1.35))), edgeMat));
sphere.add(plane);
// Part 2: songs as dots. 2.1: six sound-type clouds around the record (dots = share of songs, green = share of hits);
// 2.2: the same dots regroup into four release-decade columns (height = median popularity, green = share of hits; same dot count per column).
// Cloud places are a sketch: the notebook keeps no per-song PCA coordinates, so where a cloud sits means nothing.
const TDOTS = 2400, tdGeo = new THREE.BufferGeometry(), tdA = new Float32Array(TDOTS * 3), tdB = new Float32Array(TDOTS * 3);
const tdColA = new Float32Array(TDOTS * 3), tdColB = new Float32Array(TDOTS * 3), typeAt = [], decAt = []; // typeAt / decAt: callout anchors
let lastDec = -1;
tdGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TDOTS * 3), 3));
tdGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(TDOTS * 3), 3));
const tdots = new THREE.Points(tdGeo, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
scene.add(tdots);
function setupTypes() {
  let seed = 23;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), bell = () => rnd() + rnd() + rnd() - 1.5;
  const fill = (groups, w, place, pos, col) => { // each group gets dots in proportion to w(group); green share = group.hits %
    const tot = groups.reduce((s, x) => s + w(x), 0);
    let i = 0;
    groups.forEach((x, k) => {
      const n = k === groups.length - 1 ? TDOTS - i : Math.round((w(x) / tot) * TDOTS);
      for (let j = 0; j < n; j++, i++) { pos.set(place(k), i * 3); (rnd() < x.hits / 100 ? EM : GREY).toArray(col, i * 3); }
    });
  };
  const T = story.soundTypes, D = story.decades;
  T.forEach((t, k) => {
    const a = (k / T.length) * Math.PI * 2 + 0.3, r = 0.15 + 0.7 * Math.sqrt(t.share / 100);
    typeAt.push({ c: new THREE.Vector3(Math.cos(a) * 1.25, 0.2 * (k % 2), Math.sin(a) * 1.25), r });
  });
  fill(T, (t) => t.share, (k) => { const { c, r } = typeAt[k]; return [c.x + bell() * r, c.y + bell() * r * 0.7, c.z + bell() * r]; }, tdA, tdColA);
  D.forEach((d, k) => decAt.push(new THREE.Vector3((k - 1.5) * 0.65, (d.median / 50) * 2.2, 0)));
  fill(D, () => 1, (k) => { const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.22; return [decAt[k].x + Math.cos(a) * rr, rnd() * decAt[k].y, Math.sin(a) * rr]; }, tdB, tdColB);
}
function updateTypes() {
  tdots.visible = S.types > 0.01;
  tdots.material.opacity = 0.95 * S.types;
  if (!tdots.visible || S.dec === lastDec) return;
  lastDec = S.dec;
  const p = tdGeo.attributes.position.array, c = tdGeo.attributes.color.array;
  for (let i = 0; i < TDOTS; i++) {
    const t = clamp01(S.dec * 1.5 - ((i * 37) % TDOTS) / TDOTS * 0.5), e = t * t * (3 - 2 * t); // dots move one after another
    for (let j = i * 3; j < i * 3 + 3; j++) { p[j] = tdA[j] + (tdB[j] - tdA[j]) * e; c[j] = tdColA[j] + (tdColB[j] - tdColA[j]) * e; }
  }
  tdGeo.attributes.position.needsUpdate = tdGeo.attributes.color.needsUpdate = true;
}
function setupColumn() {
  const share = story.hits.find((h) => h.threshold === 60).share, [p1, r1, p2, r2] = story.hitTuned.map((m) => m.pct / 100);
  const hits = [], rest = [];
  for (let i = 0; i < SDOTS; i++) (sdRank[i] < share ? hits : rest).push(i); // same green dots as colorSphereDots
  const a1 = Math.round(r1 * hits.length), a2 = Math.round(r2 * hits.length); // hits above each threshold = recall
  const b1 = Math.round((a1 * (1 - p1)) / p1), b2 = Math.round((a2 * (1 - p2)) / p2); // non-hits above it, so green / all above = precision
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const put = (list, n1, n2) => list.forEach((i, k) => {
    const s = k < n1 ? T1 + rnd() * (1 - T1) : k < n2 ? T2 + rnd() * (T1 - T2) : rnd() * T2, a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * COLR;
    sdCol.set([Math.cos(a) * r, colY(s), Math.sin(a) * r], i * 3);
  });
  put(hits, a1, a2);
  put(rest, b1, b2);
  console.assert(Math.abs(a1 / (a1 + b1) - p1) < 0.01 && Math.abs(a2 / (a2 + b2) - p2) < 0.01, "column bands match precision"); // self-check
}
function updateColumn() {
  if (S.col !== lastCol) {
    lastCol = S.col;
    const p = sdGeo.attributes.position.array;
    for (let i = 0; i < SDOTS; i++) {
      const t = clamp01(S.col * 1.5 - ((i * 37) % SDOTS) / SDOTS * 0.5), e = t * t * (3 - 2 * t); // dots leave the sphere one after another
      for (let j = i * 3; j < i * 3 + 3; j++) p[j] = sdSphere[j] + (sdCol[j] - sdSphere[j]) * e;
    }
    sdGeo.attributes.position.needsUpdate = true;
  }
  plane.visible = S.plane > 0.01;
  plane.position.y = colY(S.cutY);
  const on = S.plane * S.col * S.col * S.sphere; // the plane lands after the dots and fades with the sphere
  planeMat.opacity = 0.07 * on;
  edgeMat.opacity = 0.9 * on;
  sdots.material.size = 0.05 + 0.035 * S.col; // fewer dots on screen in the column: make each one readable
}

// ---------- assembly: axis through the exploded stack
const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.8, 0), new THREE.Vector3(0, 1.4, 0)]), lineMat(0));
world.add(axis);

// ---------- beat 1.1 cutaway: a 110° wedge cut out of the right half; inside it 6 glowing grooves carry the data ticks
const H0 = (55 * Math.PI) / 180; // half of the 110° cut
// planes are world space and move with the cut; CUT_OUT removes the wedge from the record, CUT_IN keeps only the wedge
const CUT_OUT = [new THREE.Plane(), new THREE.Plane()], CUT_IN = [new THREE.Plane(), new THREE.Plane()];
function setCutPlanes(h) {
  CUT_OUT[0].normal.set(-Math.sin(h), 0, Math.cos(h)); CUT_OUT[1].normal.set(-Math.sin(h), 0, -Math.cos(h));
  CUT_IN[0].normal.copy(CUT_OUT[0].normal).negate(); CUT_IN[1].normal.copy(CUT_OUT[1].normal).negate();
}
setCutPlanes(0);
const GR = [0.40, 0.49, 0.58, 0.68, 0.78, 0.88]; // same radii as the dark track gaps in blender/build_disc.py
const TOP = 0.016; // top face of the record
const cut = new THREE.Group(); // not in world: the cut stays on the right while the record spins under it
scene.add(cut);
const fadeMat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, depthWrite: false, ...extra });
const textSprite = (text, color, h = 0.07) => { // canvas label, h = height in world units
  const c = document.createElement("canvas"), x = c.getContext("2d");
  x.font = "600 40px Consolas, monospace";
  c.width = Math.ceil(x.measureText(text).width) + 16; c.height = 64;
  x.font = "600 40px Consolas, monospace"; x.textBaseline = "middle"; x.fillStyle = color; x.fillText(text, 8, 34);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, toneMapped: false, opacity: 0 }));
  sp.scale.set((h * c.width) / c.height, h, 1);
  return sp;
};
{
  const floor = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.99, 96, 1, -H0, 2 * H0).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: "#0a0c0f", roughness: 0.95, side: THREE.DoubleSide, clippingPlanes: CUT_IN }));
  floor.position.y = -0.013;
  cut.add(floor);
}
const arcs = GR.map((r) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0042, 6, 140, 2 * H0).rotateZ(-H0).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: EM, toneMapped: false, clippingPlanes: CUT_IN }));
  m.position.y = -0.006;
  cut.add(m);
  return m;
});
const walls = [0, 1].map(() => {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(0.965, 0.03), new THREE.MeshStandardMaterial({ color: "#14171b", roughness: 0.8, side: THREE.DoubleSide }));
  w.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.48, 0.016, 0), new THREE.Vector3(0.48, 0.016, 0)]), lineMat(0.55)));
  cut.add(w);
  return w;
});
// ticks = rows of the table, on the grooves; count per groove grows with its length
const ticks = [];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
{
  GR.forEach((r, k) => {
    const n = Math.round((26 * r) / GR[0]);
    for (let i = 0; i < n; i++) ticks.push({ k, r, u: ((i + 0.5) / n) * 2 - 1 + (rnd() - 0.5) * 0.03, lvl: 0, ph: rnd() * 6 });
  });
  const base = ticks.length, piles = new Map();
  for (let d = 0; d < Math.round(base * 0.16); d++) { // ~16% extra rows: 32,828 rows hold 28,352 songs, so songs repeat across playlists
    const t = ticks[Math.floor(rnd() * base)];
    const lvl = (piles.get(t) || 0) + 1;
    piles.set(t, lvl);
    ticks.push({ ...t, lvl, dup: true, ph: rnd() * 6 });
  }
}
const tickMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true,
  blending: THREE.AdditiveBlending, depthWrite: false, clippingPlanes: CUT_IN }), ticks.length);
cut.add(tickMesh);
// step 02: 5 empty rows (hollow grey blocks) on the solid half; a laser sweeps the diameter and lifts them away
const BLOCK_AT = [[-0.72, 0.22], [-0.45, -0.58], [-0.2, 0.62], [0.05, -0.36], [-0.05, 0.3]];
const blocks = BLOCK_AT.map(([x, z]) => {
  const geo = new THREE.BoxGeometry(0.09, 0.05, 0.09), g = new THREE.Group();
  g.add(new THREE.Mesh(geo, fadeMat("#7c838a", { opacity: 0.08 })), new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: "#7c838a", transparent: true, toneMapped: false })));
  g.position.set(x, TOP + 0.025, z);
  cut.add(g);
  return g;
});
const laser = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 1), fadeMat(new THREE.Color(EM).multiplyScalar(3)));
cut.add(laser);
// step 03: exposure staircase. Ring k holds the songs found in k playlists: its area is their share of the record,
// its height is k. A wide low plain (1 playlist) and a thin spire in the middle (up to 8). Counts come from story.json.
const STAIR_H = 0.07;
const tower = new THREE.Group();
cut.add(tower);
let stairTags = [];
function setupStairs(step) {
  const n = step.reach, total = n.reduce((a, b) => a + b, 0);
  const r = n.map((_, k) => REC_R * Math.sqrt(n.slice(k).reduce((a, b) => a + b, 0) / total)); // outer radius of ring k: area = songs in k+1 playlists or more
  const pts = [new THREE.Vector2(0, STAIR_H * n.length)];
  for (let k = n.length - 1; k >= 0; k--) pts.push(new THREE.Vector2(r[k], STAIR_H * (k + 1)), new THREE.Vector2(r[k], k ? STAIR_H * k : 0));
  tower.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 128), fadeMat(EM, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
  r.forEach((rk, k) => tower.add(new THREE.LineLoop(circle(rk, STAIR_H * (k + 1), 160), lineMat(1)))); // lit edge of every step
  const fmt = (v) => v.toLocaleString("en-US"), last = n.length - 1;
  stairTags = [ // [sprite, ring, lathe angle, radius, lift above the step]
    [textSprite(`1 PLAYLIST · ${fmt(n[0])} SONGS`, "#1db954", 0.075), 0, -0.95, (r[0] + r[1]) / 2, 0.06],
    [textSprite(`2 · ${fmt(n[1])}`, "#9be8b4", 0.06), 1, -0.35, r[1] + 0.02, 0.06],
    [textSprite(`${n.length} PLAYLISTS · ${fmt(n[last])} SONGS`, "#eaffef", 0.06), last, 0, 0, 0.2], // well above the spire, clear of the record's back rim
  ];
  stairTags.forEach(([t]) => cut.add(t));
}
// step 04: 6 solid genre discs float up a glass rod above the record (EDM on top … Rock at the bottom, like the card's readout);
// lit = 1, dark = 0. step 05: they press back into the record, which glows with 6 even rings
const TIER_Y = (k) => 0.3 + (5 - k) * 0.25, DISC_IN = 0.11, DISC_OUT = 0.48;
const discTex = (() => { // fine concentric grooves + a lighter label band round the hole
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d");
  for (let r = 256; r > 0; r -= 2) { x.beginPath(); x.arc(256, 256, r, 0, 7); x.fillStyle = r / 256 < 0.48 && r / 256 > DISC_IN / DISC_OUT ? "#f2f2f2" : r % 6 ? "#b8b8b8" : "#8a8a8a"; x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const DISC_ON = new THREE.Color("#0f6e30");
const discs = GR.map(() => {
  const g = new THREE.Group(), T2 = 0.018;
  const body = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(DISC_IN, -T2), new THREE.Vector2(DISC_OUT, -T2), new THREE.Vector2(DISC_OUT, T2), new THREE.Vector2(DISC_IN, T2), new THREE.Vector2(DISC_IN, -T2)], 96),
    new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.1, envMapIntensity: 0.4, transparent: true }));
  const top = new THREE.Mesh(new THREE.RingGeometry(DISC_IN, DISC_OUT, 96, 1).rotateX(-Math.PI / 2), // RingGeometry UVs are planar, so the canvas lands as rings
    new THREE.MeshStandardMaterial({ map: discTex, emissiveMap: discTex, roughness: 0.38, metalness: 0.1, envMapIntensity: 0.4, transparent: true }));
  top.position.y = T2 + 0.0005;
  g.add(body, top);
  cut.add(g);
  return g;
});
// glass rod through the stack; the digits running down it are this song's 6 flags, repeated
let rod = null;
const rings = GR.map(() => { // step 05
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 6, 160).rotateX(Math.PI / 2), fadeMat(EM));
  cut.add(m);
  return m;
});
const SLIT = { value: new THREE.Vector2(0, 0) }; // 1.3: x of the 80/20 slit, half its width (0 = no slit)
const holeCut = (m) => {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSlit = SLIT;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vHoleXZ;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvHoleXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vHoleXZ;\nuniform vec2 uSlit;")
      .replace("#include <clipping_planes_fragment>", "if (abs(vHoleXZ.x - uSlit.x) < uSlit.y) discard;\n#include <clipping_planes_fragment>");
  };
};
// 1.2 / 01: the inner 9.2% of the record's area (pop = 0) stays on the record, greyed and labelled "kept": hardly streamed, not errors
const ZERO_R = Math.sqrt(0.092), SLATE = new THREE.Color("#94a3b8");
const zeroDisc = new THREE.Mesh(new THREE.CircleGeometry(ZERO_R, 96).rotateX(-Math.PI / 2), fadeMat(SLATE, { side: THREE.DoubleSide }));
const zeroRim = new THREE.Mesh(new THREE.TorusGeometry(ZERO_R, 0.005, 6, 160).rotateX(Math.PI / 2), fadeMat(SLATE.clone().multiplyScalar(1.6)));
cut.add(zeroDisc, zeroRim);
let zeroTag = null;
// 1.2 / 02: the record as a date dial. green band = 94% of songs with a full date (sweeps one round),
// amber wedge = the 6% with a year only, filled with the middle of the period (mark)
const DIAL_IN = 0.6, DIAL_OUT = 0.74, AMBER = new THREE.Color("#f59e0b"), WEDGE_MID = 0.8, WEDGE = 0.06 * 2 * Math.PI;
const dial = new THREE.Group(), DSEG = 240;
const dialBand = new THREE.Mesh(new THREE.RingGeometry(DIAL_IN, DIAL_OUT, DSEG, 1, WEDGE_MID + WEDGE / 2, 2 * Math.PI - WEDGE).rotateX(-Math.PI / 2), fadeMat(EM, { side: THREE.DoubleSide }));
const dialWedge = new THREE.Mesh(new THREE.RingGeometry(DIAL_IN - 0.03, DIAL_OUT + 0.06, 32, 1, WEDGE_MID - WEDGE / 2, WEDGE).rotateX(-Math.PI / 2), fadeMat(AMBER.clone().multiplyScalar(1.5), { side: THREE.DoubleSide }));
const dialHand = new THREE.Mesh(new THREE.BoxGeometry(DIAL_OUT + 0.08, 0.006, 0.008).translate((DIAL_OUT + 0.08) / 2, 0, 0), fadeMat(new THREE.Color(EM).multiplyScalar(3)));
const dialRim = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 60 }, (_, i) => i).flatMap((i) => {
  const a = (i / 60) * 2 * Math.PI; // 60 ticks, every 5th one longer
  return [0.92, i % 5 ? 0.89 : 0.86].map((r) => new THREE.Vector3(Math.cos(a) * r, 0, -Math.sin(a) * r));
})), new THREE.LineBasicMaterial({ color: "#64748b", transparent: true, toneMapped: false }));
const markTick = new THREE.Line(new THREE.BufferGeometry().setFromPoints([0.5, 0.98].map((r) => new THREE.Vector3(Math.cos(WEDGE_MID) * r, 0, -Math.sin(WEDGE_MID) * r))),
  new THREE.LineBasicMaterial({ color: AMBER, transparent: true, toneMapped: false }));
dial.add(dialBand, dialWedge, dialHand, dialRim, markTick);
dial.position.y = TOP + 0.003;
cut.add(dial);
let dialTags = [];
function setupDial(step) { // the mark (07-01 · day 15) and the reference date come from story.json
  const at = (sp, ang, r, y) => { sp.position.set(Math.cos(ang) * r, y, -Math.sin(ang) * r); dial.add(sp); return sp; };
  dialTags = [at(textSprite(step.mark.toUpperCase(), "#f59e0b", 0.08), WEDGE_MID, 1.08, 0.04),
    at(textSprite(`AGE TO ${step.card.value}`, "#1db954", 0.08), WEDGE_MID + 1.6, 1.06, 0.04)]; // back-left, clear of the wedge label
}
// 1.2 / 03: two equalizer ridges; the area inside each ring = the share of hits (>= 60: 22.6%, >= 70: 9.3%)
const RIDGES = [{ r: Math.sqrt(0.226), n: 64, h: 0.07, c: new THREE.Color(EM).multiplyScalar(1.1) }, { r: Math.sqrt(0.093), n: 40, h: 0.13, c: new THREE.Color(EM).lerp(new THREE.Color("#ffffff"), 0.35).multiplyScalar(0.9) }];
const ridgeBars = RIDGES.flatMap((g, k) => Array.from({ length: g.n }, (_, i) => ({ k, a: (i / g.n) * 2 * Math.PI, ph: rnd() * 6 })));
const ridgeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true }), ridgeBars.length);
const ridgeRings = RIDGES.map((g) => new THREE.Mesh(new THREE.TorusGeometry(g.r, 0.003, 6, 160).rotateX(Math.PI / 2), fadeMat(g.c)));
cut.add(ridgeMesh, ...ridgeRings);
// 1.3 / 01: three raised version strips on one sector (front left, clear of the card); two green jaws close and press them into one block
const SEC = -0.55, SPAN = 0.7, VR = 0.74;
const arcBar = (w, hgt, mat) => { // a w × hgt bar bent round radius 1; scaled in x/z per frame (its width scales too, close enough here)
  const p = [[1 - w / 2, 0], [1 + w / 2, 0], [1 + w / 2, hgt], [1 - w / 2, hgt], [1 - w / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(p, 48, SEC - SPAN / 2, SPAN), mat);
  cut.add(m);
  return m;
};
const strips = [0, 1, 2].map(() => arcBar(0.07, 0.03, new THREE.MeshStandardMaterial({ color: "#3a4048", roughness: 0.5, emissive: "#64748b", emissiveIntensity: 0.35, transparent: true })));
const block = arcBar(0.29, 0.04, new THREE.MeshStandardMaterial({ color: "#0f6e30", roughness: 0.45, emissive: EM, emissiveIntensity: 0.6, transparent: true }));
const jaws = [0, 1].map(() => arcBar(0.028, 0.075, fadeMat(new THREE.Color(EM).multiplyScalar(2.2))));
const polar = (o, a, r, y) => o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); // lathe angles: 0 = +z (towards the viewer)
let versionTags = [], groupTag = null;
// 1.3 / 02: a vertical slit cuts the record where the right segment holds 20% of the area (test_size = 0.2)
const REC_R = 0.985, SPLIT_D = (() => {
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (Math.acos(m) - m * Math.sqrt(1 - m * m)) / Math.PI > 0.2 ? (lo = m) : (hi = m); }
  return lo * REC_R; // unit-circle segment area = (acos d − d√(1−d²)) / π
})(), SLIT_W = 0.03, CYAN = new THREE.Color("#38bdf8");
const halves = [[EM, -1], [CYAN, 1]].map(([col, side]) => { // side −1 = train (left), +1 = test (right)
  const a = Math.acos((SPLIT_D + side * SLIT_W) / REC_R), sh = new THREE.Shape();
  if (side < 0) sh.absarc(0, 0, REC_R, a, 2 * Math.PI - a, false); else sh.absarc(0, 0, REC_R, -a, a, false);
  sh.closePath();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh, 64).rotateX(-Math.PI / 2), fadeMat(col, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(sh.getPoints(96).map((v) => new THREE.Vector3(v.x, 0, -v.y))), new THREE.LineBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, toneMapped: false })));
  g.position.y = TOP + 0.003;
  cut.add(g);
  return g;
});
// 1.3 / 03: one gauge of the same size in each half, filled to that half's hit share (from the card): equal shares look equal
const G_R = 0.15, G_W = 0.035, GAUGE_X = [-0.6, (SPLIT_D + REC_R) / 2];
const gaugeRing = (len) => new THREE.RingGeometry(G_R - G_W, G_R, 96, 1, Math.PI / 2 - len, len).rotateX(-Math.PI / 2); // starts at 12 o'clock, runs clockwise
const hitRings = GAUGE_X.map((x, k) => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(gaugeRing(2 * Math.PI), fadeMat(k ? CYAN : EM, { side: THREE.DoubleSide })));
  g.position.set(x, TOP + 0.006, 0);
  cut.add(g);
  return g;
});
let splitTags = [], hitTags = [], shield = null;
const shieldSprite = (text) => { // green shield + padlock, the text under it
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 256; c.height = 300;
  x.strokeStyle = x.fillStyle = "#1db954"; x.lineWidth = 10;
  x.beginPath(); x.moveTo(128, 12); x.lineTo(222, 48); x.quadraticCurveTo(222, 168, 128, 226); x.quadraticCurveTo(34, 168, 34, 48); x.closePath();
  x.globalAlpha = 0.15; x.fill(); x.globalAlpha = 1; x.stroke();
  x.fillRect(98, 108, 60, 48); x.beginPath(); x.arc(128, 108, 19, Math.PI, 0); x.stroke();
  x.font = "700 40px Consolas, monospace"; x.textAlign = "center"; x.fillText(text, 128, 286);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, toneMapped: false, opacity: 0 }));
  sp.scale.set(0.34, 0.4, 1);
  return sp;
};
function setupSplit(steps) { // version names, split labels, hit rates and the shield text come from story.json
  const g = steps.find((b) => b.versions), sp = steps.find((b) => b.split), bal = steps.find((b) => b.shield);
  versionTags = g.versions.map((v) => { const t = textSprite(v.toUpperCase(), "#cbd5e1", 0.065); t.center.set(1, 0.5); cut.add(t); return t; });
  groupTag = textSprite(g.lock, "#4ade80", 0.1); cut.add(groupTag);
  polar(groupTag, SEC - 0.08, VR, TOP + 0.34);
  splitTags = sp.split.map((v, k) => { const t = textSprite(v.toUpperCase(), k ? "#38bdf8" : "#1db954", 0.09); t.position.set(k ? GAUGE_X[1] : 0.05, TOP + 0.12, k ? 0.42 : 0.6); cut.add(t); return t; });
  bal.card.rows.forEach((r, k) => { // the filled arc: "Train 22,694 · hit 22.6%" → 22.6% of the circle
    const share = parseFloat(r.text.match(/([\d.]+)%/)[1]) / 100;
    hitRings[k].add(new THREE.Mesh(gaugeRing(share * 2 * Math.PI), fadeMat((k ? CYAN : EM).clone().multiplyScalar(2.2), { side: THREE.DoubleSide })));
  });
  hitTags = bal.card.rows.map((r, k) => { const t = textSprite(r.text.replace(/ [\d,]+ ·/, "").toUpperCase(), k ? "#38bdf8" : "#1db954", 0.075); t.position.set(GAUGE_X[k] - 0.06 * k, TOP + 0.09, -G_R - 0.1); t.renderOrder = 10; cut.add(t); return t; }); // drawn last: the half's bright edge must not cover the "%"
  shield = shieldSprite(bal.shield.toUpperCase()); shield.position.set(SPLIT_D, 0.3, 0.55); cut.add(shield); // front end of the slit, clear of the hit labels
}
let genreBits = [1, 1, 1, 1, 1, 1], tierTags = [], anomaly = null, legend = null, ridgeTags = [];
function setupCut(steps) { // genre names, one real song's 0/1 flags, the anomaly's tag and the dial labels come from story.json
  const f = steps.find((b) => b.card.flags).card.flags, tag = steps.find((b) => b.tag).tag;
  setupDial(steps.find((b) => b.mark));
  setupSplit(steps);
  setupStairs(steps.find((b) => b.reach));
  zeroTag = textSprite(steps.find((b) => b.kept).kept.toUpperCase(), "#e2e8f0", 0.08);
  zeroTag.position.set(0, TOP + 0.06, -ZERO_R - 0.07); // just behind the rim: reads above it, not across it
  cut.add(zeroTag);
  genreBits = f.bits;
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 64; c.height = 1024;
  x.font = "600 34px Consolas, monospace"; x.textAlign = "center"; x.fillStyle = "#cfe9d8";
  for (let i = 0; i < 24; i++) x.fillText(String(f.bits[i % 6]), 32, 34 + i * 42);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.x = 5; // the 64 px column wraps round the rod: repeat it so a digit is not stretched round the whole circle
  rod = new THREE.Group();
  rod.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 32, 1, true), fadeMat("#9fb3a7", { side: THREE.BackSide })),
    new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 32, 1, true), fadeMat("#ffffff", { map: tex, blending: THREE.AdditiveBlending })));
  cut.add(rod);
  tierTags = f.genres.map((g, k) => {
    const sp = textSprite(`${g.toUpperCase()} ${f.bits[k]}`, f.bits[k] ? "#1db954" : "#7a8088", 0.085);
    sp.center.set(1, 0.5);
    cut.add(sp);
    return sp;
  });
  const geo = new THREE.BoxGeometry(0.07, 0.05, 0.07);
  anomaly = new THREE.Group();
  anomaly.add(new THREE.Mesh(geo, fadeMat(new THREE.Color("#ffb020").multiplyScalar(1.6))), textSprite(tag.toUpperCase(), "#ffb020", 0.06));
  anomaly.children[1].position.y = 0.15;
  cut.add(anomaly);
  legend = textSprite(steps.find((b) => b.legend).legend.toUpperCase(), "#f1f5f9", 0.065);
  legend.position.set(0.55, TOP + 0.12, 0.72);
  legend.renderOrder = 10;
  cut.add(legend);
  const hp = steps.find((b) => b.card.pills?.some((p) => p.text.includes("≥"))).card.pills; // 1.2 / 03 pills: "Pop ≥ 60 · 22.6%", "Pop ≥ 70 · 9.3%"
  ridgeTags = hp.map((p, k) => { const t = textSprite(p.text.toUpperCase(), k ? "#e2fbe9" : "#1db954", 0.075); cut.add(t); return t; });
  ridgeTags[0].position.set(0, TOP + 0.05, RIDGES[0].r + 0.13); // outer (≥ 60) in front of its ring
  ridgeTags[1].position.set(0, TOP + 0.3, -RIDGES[1].r); // inner (≥ 70) above the back of its taller ring
}
const DARK = new THREE.Color("#1c2024"), DIM = new THREE.Color("#3a4046"), WHITE = new THREE.Color("#ffffff");
const dummy = new THREE.Object3D(), tc = new THREE.Color();
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
function updateProfile(t) {
  const on = clamp01((S.age - 0.5) * 2); // age chapter only (age is 0.2-0.35 in later chapters)
  profile.visible = on > 0.01;
  if (!profile.visible) return;
  profile.position.y = rec.position.y;
  const lp = profLine.geometry.attributes.position.array, cp = curtainGeo.attributes.position.array, c = Math.cos(PANG), s = Math.sin(PANG);
  for (let i = 0; i < PN; i++) {
    const r = R0 + ((R1 - R0) * i) / (PN - 1), y = topoY(r, PANG, t) + 0.003;
    lp.set([c * r, y, s * r], i * 3);
    cp.set([c * r, 0.02, s * r, c * r, y, s * r], i * 6); // from the groove floor up to the curve
  }
  profLine.geometry.attributes.position.needsUpdate = true;
  curtainGeo.attributes.position.needsUpdate = true;
  profLine.material.opacity = on;
  curtain.material.opacity = 0.35 * on;
}
function updateCut(t) {
  const on = S.cut, h = H0 * on * (1 - S.seal); // seal closes the cut: one whole record again
  setCutPlanes(h);
  SLIT.value.set(SPLIT_D, SLIT_W * clamp01(S.split * 1.5) * (on > 0.5 ? 1 : 0));
  cut.visible = on > 0.002;
  if (!cut.visible) return;
  walls.forEach((w, i) => {
    const a = i ? h : -h;
    w.position.set(Math.cos(a) * 0.512, 0, Math.sin(a) * 0.512);
    w.rotation.y = -a;
    w.visible = h > 0.01;
  });
  const mg = clamp01(S.merge * 2), tr = clamp01(S.tier * 2 - 1); // step 04: the repeats collapse first, then the genre discs rise
  arcs.forEach((m, k) => {
    tc.copy(EM).multiplyScalar(0.75 + 0.25 * mg);
    if (k > 0) tc.lerp(DIM, S.expo); // exposure: only the inner grooves (songs in several playlists) stay lit
    m.material.color.copy(tc).multiplyScalar(1 - tr); // the grooves leave the cut when they become genre layers
  });
  ticks.forEach((tk, i) => {
    const a = tk.u * H0, flick = 0.55 + 0.45 * Math.sin(t * 6 + tk.ph * 5) ** 2;
    dummy.position.set(Math.cos(a) * tk.r, 0.002 + tk.lvl * 0.01 * (1 - mg), Math.sin(a) * tk.r);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(0.03, 0.008, 0.008);
    dummy.updateMatrix();
    tickMesh.setMatrixAt(i, dummy.matrix);
    tc.copy(EM).multiplyScalar(flick + (1 - flick) * mg);
    if (tk.k > 0) tc.lerp(DIM, S.expo);
    if (tk.dup) tc.lerp(WHITE, 0.75); // a repeat: the same song again, from another playlist
    tickMesh.setColorAt(i, tc.multiplyScalar((tk.dup ? 1 - mg : 1) * (1 - tr) * 1.4));
  });
  tickMesh.instanceMatrix.needsUpdate = true;
  tickMesh.instanceColor.needsUpdate = true;
  if (legend) legend.material.opacity = (1 - S.scan) * on; // step 01 only
  // step 02: laser runs along x across the record (its length = the chord), blocks lift once it has passed them
  const lx = -1.15 + 2.3 * S.scan;
  laser.visible = S.scan > 0.001 && S.scan < 0.999;
  laser.position.set(lx, TOP + 0.01, 0);
  laser.scale.z = 2 * Math.sqrt(Math.max(0, 1 - lx * lx)) + 0.001;
  laser.material.opacity = on;
  blocks.forEach((g, i) => {
    const lift = clamp01((lx - BLOCK_AT[i][0]) / 0.4);
    g.position.y = TOP + 0.025 + lift * 0.7;
    g.children[0].material.opacity = 0.08 * (1 - lift) * on;
    g.children[1].material.opacity = (1 - lift) * on;
    g.visible = lift < 0.999;
  });
  // step 03: the staircase rises with expo
  tower.visible = S.expo > 0.01;
  tower.scale.y = 0.001 + S.expo;
  tower.position.y = TOP;
  tower.children.forEach((m, i) => (m.material.opacity = (i ? 0.9 : 0.1) * S.expo * on));
  const tv = S.expo * on * (1 - S.tier); // labels leave when the genre discs take over (step 04)
  stairTags.forEach(([t, k, a, rad, dy]) => { polar(t, a, rad, TOP + tower.scale.y * STAIR_H * (k + 1) + dy); t.material.opacity = tv; });
  // step 04: discs rise from the record to their level; lit = this song's genre flag is 1
  discs.forEach((g, k) => {
    const v = tr * on;
    g.visible = v > 0.01;
    g.position.y = TOP + TIER_Y(k) * tr;
    g.scale.setScalar(0.6 + 0.4 * tr);
    const lit = genreBits[k] * S.genre;
    const [body, top] = g.children;
    for (const m of [body.material, top.material]) {
      m.opacity = v;
      m.color.set("#16191c").lerp(DISC_ON, lit);
      m.emissive.copy(EM).multiplyScalar(0.55 * lit); // saturated green from emission, not from washed-out reflections
    }
    const tag = tierTags[k];
    if (tag) { tag.position.set(-DISC_OUT - 0.06, g.position.y, 0); tag.material.opacity = v * S.genre; }
  });
  if (rod) {
    rod.visible = tr * on > 0.01;
    rod.scale.y = TIER_Y(0) + 0.55;
    rod.position.y = TOP + rod.scale.y / 2 - 0.02;
    rod.children[0].material.opacity = 0.12 * tr * on;
    rod.children[1].material.opacity = 0.8 * tr * on;
    rod.children[1].material.map.offset.y = t * 0.08; // digits run down the rod
  }
  // step 05: 6 even green rings on the closed record
  rings.forEach((m, k) => {
    m.visible = S.glow * on > 0.01;
    m.scale.setScalar(GR[k]);
    m.position.y = TOP + 0.004;
    m.material.opacity = S.glow * on;
  });
  // step 05: the amber block (tempo 0, 4 s) appears on the rim and is pushed off
  if (anomaly) {
    const a = S.anom, ang = 1.05; // towards the viewer, clear of the card
    const r = 0.96 + Math.max(0, a - 0.25) * 0.55;
    anomaly.position.set(Math.cos(ang) * r, TOP + 0.03, Math.sin(ang) * r);
    const f = (a < 0.25 ? a / 0.25 : 1 - (0.55 * (a - 0.25)) / 0.75) * S.glow * on; // ends dimmed off the rim: the dropped track stays in view; later steps keep anom = 1 so it never flies back
    anomaly.visible = f > 0.01;
    anomaly.children[0].material.opacity = f;
    anomaly.children[1].material.opacity = f;
  }
  // 1.2 / 01: the pop-0 core greys out in place (kept, not removed)
  const zv = S.hole * on;
  zeroDisc.visible = zeroRim.visible = zv > 0.01;
  zeroDisc.position.y = zeroRim.position.y = TOP + 0.008; // above the raised core label (top at 0.0225), which covers the same radius
  zeroDisc.material.opacity = 0.35 * zv; // muted: hardly streamed, but still part of the record
  zeroRim.material.opacity = zv;
  if (zeroTag) zeroTag.material.opacity = zv;
  // 1.2 / 02: hand sweeps the 94% band in one round, then the amber 6% lights up
  const sw = clamp01(S.dial / 0.85), am = clamp01((S.dial - 0.85) / 0.15), dv = S.dial * on;
  dial.visible = dv > 0.01;
  dialBand.geometry.setDrawRange(0, 6 * Math.round(DSEG * sw));
  dialBand.material.opacity = 0.7 * on;
  dialHand.rotation.y = WEDGE_MID + WEDGE / 2 + sw * (2 * Math.PI - WEDGE);
  dialHand.material.opacity = (sw < 0.999 ? 1 : 0.35) * dv;
  dialWedge.material.opacity = am * (0.75 + 0.25 * Math.sin(t * 3)) * on;
  dialWedge.position.y = 0.012 * am;
  dialRim.material.opacity = 0.7 * dv;
  markTick.material.opacity = am * on;
  if (dialTags.length) { dialTags[0].material.opacity = am * on; dialTags[1].material.opacity = dv; }
  // 1.2 / 03: bars rise with ridge and pulse like an equalizer
  ridgeMesh.visible = S.ridge * on > 0.01;
  ridgeBars.forEach((b, i) => {
    const g = RIDGES[b.k], hgt = g.h * S.ridge * (0.55 + 0.45 * Math.abs(Math.sin(t * 2.4 + b.ph + b.a * 3)));
    dummy.position.set(Math.cos(b.a) * g.r, TOP, -Math.sin(b.a) * g.r);
    dummy.rotation.set(0, b.a, 0);
    dummy.scale.set(0.012, hgt + 0.001, 0.022);
    dummy.updateMatrix();
    ridgeMesh.setMatrixAt(i, dummy.matrix);
    ridgeMesh.setColorAt(i, g.c);
  });
  ridgeMesh.instanceMatrix.needsUpdate = true;
  ridgeMesh.instanceColor.needsUpdate = true;
  ridgeMesh.material.opacity = S.ridge * on;
  ridgeRings.forEach((m) => { m.position.y = TOP + 0.002; m.material.opacity = S.ridge * on; m.visible = S.ridge * on > 0.01; });
  ridgeTags.forEach((t) => (t.material.opacity = S.ridge * on));
  // 1.3 / 01: strips show, then the jaws close and press them into one song_group block
  const gs = clamp01(S.group / 0.35) * on, lk = clamp01((S.group - 0.5) / 0.5), done = clamp01((lk - 0.8) / 0.2);
  strips.forEach((m, k) => {
    m.visible = gs > 0.01 && done < 0.99;
    const r = VR + (k - 1) * 0.1 * (1 - lk);
    m.scale.set(r, 1, r);
    m.position.y = TOP;
    m.material.opacity = gs * (1 - done);
    if (versionTags[k]) { polar(versionTags[k], SEC - SPAN / 2 - 0.05, r, TOP + 0.03); versionTags[k].material.opacity = gs * (1 - lk); }
  });
  const keep = Math.max(done * gs, S.split * on); // 1.3 / 02-03: the group block stays whole, on the train side of the slit
  block.visible = keep > 0.01;
  block.scale.set(VR, 1, VR);
  block.position.y = TOP;
  block.material.opacity = keep;
  jaws.forEach((m, k) => {
    const r = VR + (k ? 1 : -1) * (0.118 + 0.09 * (1 - lk));
    m.visible = gs > 0.01;
    m.scale.set(r, 1, r);
    m.position.y = TOP;
    m.material.opacity = gs * (0.35 + 0.65 * lk);
  });
  if (groupTag) groupTag.material.opacity = keep;
  // 1.3 / 02-03: the two halves light up; then equal hit rings pulse together and the shield stands over the slit
  const sv = S.split * on, bv = S.bal * on, pulse = 0.75 + 0.25 * Math.sin(t * 2.5);
  halves.forEach((g) => { g.visible = sv > 0.01; g.children[0].material.opacity = 0.16 * sv; g.children[1].material.opacity = sv; });
  splitTags.forEach((tg) => (tg.material.opacity = sv * (1 - 0.6 * bv)));
  hitRings.forEach((g) => { g.visible = bv > 0.01; g.children.forEach((m, i) => (m.material.opacity = (i ? pulse : 0.22) * bv)); g.scale.setScalar(0.3 + 0.7 * S.bal); });
  hitTags.forEach((tg) => (tg.material.opacity = bv));
  if (shield) { shield.material.opacity = bv; shield.position.y = 0.22 + 0.12 * S.bal; }
}

let ledMat = null, ghost = null;
function setupDisc(gltf) {
  const parts = ["base", "grooves", "core", "core_ring", "led"].map((n) => gltf.scene.getObjectByName(n));
  parts.forEach((p) => { p.position.set(0, 0, 0); rec.add(p); p.material.envMapIntensity = 0.35; p.material.clippingPlanes = CUT_OUT; p.material.clipIntersection = true; holeCut(p.material); });
  const top = parts[1].material.map;
  if (top) top.anisotropy = renderer.capabilities.getMaxAnisotropy(); // keeps the fine grooves crisp at a grazing angle
  const led = parts[4];
  ledMat = led.material; // brightness set per frame: 0.26 in chapters, 0.38 on the darker cover
  story.layers.slice(0, -1).forEach((l, k) => { // the lower layers sit below the record (top layer); their LED glows with their R²
    const g = new THREE.Group();
    parts.forEach((p) => g.add(p.clone()));
    const gl = g.children[4];
    gl.material = led.material.clone();
    gl.material.emissiveIntensity = 1.2 * (l.r2 / r2max()) ** 2; // squared so the climb reads through the bloom
    world.add(g);
    stack.push(g);
  });
  ghost = new THREE.Group(); // Part 2's sound types on top of the best set: same R², so a faint copy of the record
  parts.forEach((p) => { const m = p.clone(); m.material = p.material.clone(); Object.assign(m.material, { transparent: true, opacity: 0.12, depthWrite: false, emissiveIntensity: 0.15 }); ghost.add(m); }); // dim LED: no glow, it adds nothing
  world.add(ghost);
}

// ---------- frame loop
const timer = new THREE.Timer();
let playing = T === 1, clock = 0; // reduced motion: the record and its loops start paused (Space plays them)
const look = new THREE.Vector3();
const r2max = () => story.layers[story.layers.length - 1].r2;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h;
  camera.fov = w / h < 1 ? 54 : 32;
  camera.updateProjectionMatrix();
}
const pointer = { x: 0, y: 0 };
const rimTop = new THREE.Vector3();
let heroBottom = 0, heroDrop = 0; // px: bottom of the cover's title block (layout value, not read per frame)
const measureHero = () => { const l = $("#left"); heroBottom = l.offsetTop + l.offsetHeight; };
addEventListener("pointermove", (e) => {
  pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5;
  document.body.style.setProperty("--mx", e.clientX + "px"); document.body.style.setProperty("--my", e.clientY + "px");
});

function tick() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  if (playing) clock += dt;
  world.rotation.y = clock * 0.12;
  sphere.rotation.y = -clock * 0.04;
  updateTopo(clock);
  updateProfile(clock);

  // record (= top layer) and the layers under it
  const lift = GAP * S.stack;
  rec.position.y = 2 * lift;
  stack.forEach((g, k) => {
    g.visible = S.stack > 0.01;
    g.position.y = (k - stack.length + 2) * lift; // the top layer stays at 2 * lift, where the record is
  });
  if (ghost) { ghost.visible = S.stack > 0.01; ghost.position.y = 3 * lift; }
  topo.material.opacity = S.topo;
  topo.visible = S.topo > 0.01;
  updateCut(clock);
  shadow.material.opacity = 0.8 * S.hero;
  funnel.intensity = 9 * S.hero;
  if (ledMat) { // soft LED; dimmer in chapter 1 so the rim does not outshine the data; brightest as the top (best) layer of the stack
    const led0 = (0.26 + 0.12 * S.hero) * (1 - 0.6 * S.cut);
    ledMat.emissiveIntensity = led0 + (1.2 - led0) * clamp01(S.stack);
  }
  keyLight.intensity = 1.4 * (1 - 0.9 * S.hero);
  scene.environmentIntensity = 0.55 * (1 - 0.7 * S.hero);
  axis.material.opacity = 0.5 * S.stack;
  axis.visible = S.stack > 0.01;
  const gone = Math.max(S.col * Math.min(1, S.sphere * 3), Math.min(1, S.types * 3)); // the record steps aside for the Part 2 dots and the Part 4 column; it returns only once leaving dots have mostly faded
  rec.scale.setScalar((1 - 0.55 * S.pull) * (1 - 0.99 * gone));
  rec.visible = gone < 0.98;
  updateTypes();
  glow.material.opacity = S.core;
  glow.scale.setScalar(0.4 + 1.6 * S.core);
  sphere.visible = S.sphere > 0.01;
  sphere.children[0].material.opacity = 0.22 * S.sphere * (1 - S.col); // the wireframe gives way to the column
  updateColumn();
  sdots.material.opacity = 0.9 * S.sphere;
  sphere.scale.setScalar(0.7 + 0.3 * S.sphere);

  bloom.strength = S.bloom;
  bloom.threshold = 0.6 - 0.3 * S.hero; // cover scene is dark, so the dim LED still needs to reach the bloom

  S.px += (pointer.x - S.px) * 0.05; S.py += (pointer.y - S.py) * 0.05; // parallax follows the mouse, eased
  const yaw = S.yaw + S.dragYaw + S.px * 0.08, pitch = Math.min(Math.max(S.pitch + S.dragPitch - S.py * 0.05, -1.2), 1.45);
  look.set(0, S.lookY, 0);
  camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(S.dist).add(look);
  camera.lookAt(look);
  const w = innerWidth, h = innerHeight, narrow = w < 900;
  if (S.hero > 0.99) { // cover: push the record down until its far rim clears the title block (short, wide windows need more than the default)
    camera.updateMatrixWorld();
    const rimY = (-rimTop.set(0, 0.02, -1.02).project(camera).y * 0.5 + 0.5) * h + (camera.view?.offsetY ?? 0); // where the rim sits with no offset
    heroDrop = Math.max(h * (narrow ? 0.3 : 0.56), heroBottom + 32 - rimY);
  }
  camera.setViewOffset(w, h, narrow ? 0 : -w * S.shift, -(S.hero * (heroDrop || h * 0.56) + (narrow ? 0.1 * h * (1 - S.hero) : 0)), w, h); // hero: record centre below the screen
  composer.render();
  placeCallouts();
  requestAnimationFrame(tick);
}

// ---------- callouts: labels with leader lines that follow 3D anchors
let callouts = [];
const v3 = new THREE.Vector3();
function anchor(at) {
  const ang = PANG, s = 1 - 0.55 * S.pull, y0 = 2 * GAP * S.stack;
  const ringPt = (k) => { // age bin k → its groove ring
    const r = R0 + ((R1 - R0) * k) / (story.ageBins.length - 1);
    return v3.set(Math.cos(ang) * r, y0 + topoY(r, ang, clock), Math.sin(ang) * r);
  };
  const td = at.match(/^([tb])(\d)$/); // Part 2: sound-type cloud k (top) / decade column k (base)
  if (td) return td[1] === "t" ? v3.copy(typeAt[+td[2]].c).setY(typeAt[+td[2]].c.y + typeAt[+td[2]].r * 0.5) : v3.copy(decAt[+td[2]]).setY(-0.05);
  const lay = at.match(/^layer(\d)$/);
  if (lay) return v3.set(1.0, (+lay[1] - story.layers.length + 3) * GAP * S.stack, 0);
  switch (at) {
    case "cloud": return v3.set(0.9, 0.15, -2.1);
    case "rim": return v3.set(-0.5 * s, y0 + 0.02, 0.86 * s);
    case "core": return v3.set(0, y0 + 0.05, 0);
    case "inner": return ringPt(0);
    case "mid": return ringPt(4);
    case "outer": return ringPt(story.ageBins.length - 1);
    case "axis": return v3.set(0, 1.35, 0);
    case "flag": case "plane": case "miss": { // right edge of the column as seen from the camera
      const r = COLR, y = colY(at === "flag" ? S.cutY + 0.16 : at === "plane" ? S.cutY : S.cutY * 0.45);
      return v3.set(Math.cos(S.yaw) * r, y, -Math.sin(S.yaw) * r);
    }
    case "sphere": return v3.set(-0.62, 0.6, 0.5).normalize().multiplyScalar(SR * (0.7 + 0.3 * S.sphere));
  }
  return v3.set(0, 0, 0);
}
function placeCallouts() {
  const svg = $("#leaders"), w = innerWidth, h = innerHeight;
  if (!callouts.length) { if (svg.innerHTML) svg.innerHTML = ""; return; } // no layout reads on frames with nothing to place
  // keep labels off the panels and off each other: try both sides, then the other vertical offset
  const busy = [...document.querySelectorAll("#left > *, #card, #drawer, .top, .dock")].filter((el) => el && !el.hidden && getComputedStyle(el).opacity > 0.1)
    .map((el) => el.getBoundingClientRect());
  const G = 12; // breathing room: a label touching a panel reads as overlapping
  const clash = (r) => (r.l < 0 || r.r > w ? 1e9 : 0) + busy.reduce((s, b) => s + // overlap area with the padded panels
    Math.max(0, Math.min(r.r, b.right + G) - Math.max(r.l, b.left - G)) * Math.max(0, Math.min(r.b, b.bottom + G) - Math.max(r.t, b.top - G)), 0);
  let paths = "";
  for (const c of callouts) {
    const p = anchor(c.at).project(camera);
    const x = (p.x * 0.5 + 0.5) * w, y = (-p.y * 0.5 + 0.5) * h;
    if (c.side === 0) { // axis label: centred on its anchor, no leader line
      c.el.style.transform = `translate(${x}px, ${y + (c.dy || 0)}px) translate(-50%, -50%)`;
      c.el.style.visibility = p.z < 1 ? "visible" : "hidden";
      continue;
    }
    const s0 = c.side || (x > w * (0.5 + S.shift) ? 1 : -1), d0 = c.dy ?? -44, cw = c.el.offsetWidth, ch = c.el.offsetHeight;
    const place = ([side, dy]) => {
      const ex = x + side * Math.abs(dy || 20), ey = y + dy, lx = ex + side * (dy ? 46 : 24), l = side > 0 ? lx + 8 : lx - 8 - cw;
      return { side, ex, ey, lx, r: { l, r: l + cw, t: ey - ch / 2, b: ey + ch / 2 } };
    };
    const opts = [[s0, d0], [-s0, d0], [s0, -d0], [-s0, -d0], [s0, 2 * d0], [-s0, 2 * d0]].map(place);
    const { side, ex, ey, lx, r } = opts.reduce((a, o) => (clash(o.r) < clash(a.r) ? o : a)); // first clear spot, else the least crowded
    busy.push({ left: r.l, right: r.r, top: r.t, bottom: r.b });
    c.el.style.transform = `translate(${side > 0 ? lx + 8 : lx - 8}px, ${ey}px) translate(${side > 0 ? 0 : -100}%, -50%)`;
    c.el.style.visibility = p.z < 1 ? "visible" : "hidden";
    paths += `<g opacity="${c.el.style.opacity || 1}"><path d="M${x},${y} L${ex},${ey} L${lx},${ey}"/><circle cx="${x}" cy="${y}" r="2.5"/></g>`;
  }
  svg.innerHTML = paths;
}
function setCallouts(ch) {
  const list = ch.callouts.map((c) => ({ ...c }));
  if (ch.id === "assembly") [...story.layers, { ...story.clusters, note: " · no change" }].forEach((l, k) => list.push({ at: "layer" + k, side: 1, dy: 0, text: `${l.label} · ${(l.r2 * 100).toFixed(1)}% R²${l.note || ""}` }));
  const box = $("#callouts");
  box.innerHTML = "";
  callouts = list.map((c) => {
    const el = document.createElement("div");
    el.className = "co";
    el.textContent = c.text;
    el.style.opacity = 0; // set before it is in the page, or the CSS opacity transition flashes it in at 1
    box.append(el);
    return { ...c, el };
  });
  if (callouts.length) gsap.fromTo(callouts.map((c) => c.el), { opacity: 0 }, { opacity: 1, duration: 0.6 * T, delay: 1.3 * T, stagger: 0.08 }); // labels land with the camera (2 s move), not before their object
}

// ---------- HTML for the panels
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const TOKEN = /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b(def|return|import|from|as|for|in|if|else|lambda|not|and|or|True|False|None|assert)\b/g;
const highlight = (line) => {
  let out = "", last = 0;
  for (const m of line.matchAll(TOKEN)) {
    out += esc(line.slice(last, m.index)) + `<span class="${m[1] ? "c" : m[2] ? "s" : m[3] ? "n" : "k"}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(line.slice(last));
};
function codeHtml(snip, files) {
  const [a, b] = snip.active, lines = files[snip.file];
  const rows = lines.map((l, n) => `<div class="line${n + 1 >= a && n + 1 <= b ? " on" : ""}"><span class="ln">${n + 1}</span><span class="tx">${highlight(l) || " "}</span></div>`).join("");
  return `<figure class="code" data-in><figcaption><span>${snip.file.split("/").pop()}</span><span>notebook cell ${snip.cellIndex}</span></figcaption>
    <div class="win" tabindex="0" role="region" aria-label="Code, lines ${a} to ${b} highlighted">${rows}</div></figure>`;
}
// cover page: title words and sub line get their own blur-in (React Bits "blur text" style), see go()
const heroHtml = (ch) => `<h1 class="hero-title">${ch.title.split(" ").map((w) => `<span class="w" data-in="own">${esc(w)}</span>`).join(" ")}</h1>
  <p class="hero-sub">${ch.sub.split("·").map((x) => `<span data-in="own">${esc(x.trim())}</span>`).join("<i>·</i>")}</p>
  <ul class="members">${ch.members.map((m) => `<li data-in="own"><b>${esc(m.name)}</b><span>${esc(m.part)}</span></li>`).join("")}</ul>`;
// beat 1.1 left column: green pill + big step title, then the 5 steps as a dot timeline
const pad2 = (n) => String(n).padStart(2, "0");
const shownSteps = (b) => b.steps.flatMap((st, i) => (st.skip ? [] : [i])); // step indices of beat b that the talk shows
const beatPos = (ch, b, k) => { const F = flat(ch); return `${F.findIndex((f) => f.b === b && f.i === k) + 1} / ${F.length}`; }; // e.g. 9 / 11 over all beats
const beatHtml = (ch, b, k) => `<div class="phead" data-in data-beat="${esc(b.id)}"><p class="pill">${esc(b.id)} / Step ${pad2(shownSteps(b).indexOf(k) + 1)}</p>
  <p class="beatnav" aria-label="Beats">${ch.beats.map((x) => `<span class="${x === b ? "on" : ""}">${esc(x.id.replace(/^0/, ""))}</span>`).join("")}<em>${beatPos(ch, b, k)}</em></p></div><h1 class="btitle" data-in>${esc(b.steps[k].title)}</h1>
  <ol class="beat" data-in>${shownSteps(b).map((i, j) => `<li><button data-b="${i}" aria-current="${i === k}"><i></i>
    <span><b>${pad2(j + 1)} · ${esc(b.steps[i].head)}</b><small>${esc(b.steps[i].text)}</small></span></button></li>`).join("")}</ol>`;
const flat = (ch) => (ch.beats || []).flatMap((b) => b.steps.map((st, i) => ({ b, i }))).map((f, n) => ({ ...f, n })).filter((f) => !f.b.steps[f.i].skip); // shown steps of all beats as one run; n = BEAT index
const leftHtml = (ch, k) => ch.beats ? beatHtml(ch, flat(ch)[k].b, flat(ch)[k].i) : `<p class="part" data-in>${esc(ch.part)}</p>
  <h1 data-in>${esc(ch.title)}</h1>
  <div class="stat" data-in><strong>${esc(ch.stat)}</strong><span>${esc(ch.statLabel)}</span>${ch.statTag ? `<em>${esc(ch.statTag)}</em>` : ""}</div>
  <p class="text" data-in>${esc(ch.text)}</p>`;
function cardHtml(ch) {
  const c = ch.card;
  const bars = (items, max, cls = "") => `<div class="chart ${cls}" data-in>${items.map((b) =>
    `<div class="b${b.c ? " " + b.c : ""}" style="height:${(b.v / max) * 100}%"><span>${esc(b.top)}</span><i>${esc(b.bot)}</i></div>`).join("")}</div>`;
  let viz;
  if (c.kind === "age") viz = bars(story.ageBins.map((b) => ({ v: b.mean, top: b.mean, bot: b.label })), 50, "age");
  else if (c.kind === "models") viz = bars(story.models.map((m) => ({ v: m.r2 * 100, top: `${(m.r2 * 100).toFixed(1)}%`, bot: m.label })), 30);
  else if (c.kind === "auc") viz = bars(story.hitModels.map((m) => ({ v: m.auc * 100, top: m.auc.toFixed(4), bot: m.label })), 100);
  else if (c.kind === "tuned") viz = bars(story.hitTuned.map((m) => ({ v: m.pct, top: `${m.pct.toFixed(1)}%`, bot: m.label, c: m.dim ? "dim" : "" })), 100);
  else if (c.kind === "types") viz = bars(story.soundTypes.map((t) => ({ v: t.hits, top: `${t.hits}%`, bot: t.short })), 30);
  else if (c.kind === "decades") viz = bars(story.decades.map((d) => ({ v: d.median, top: d.median, bot: d.short })), 50, "age");
  else if (c.kind === "plain") viz = "";
  else if (c.kind === "test") {
    const f = story.testR2, C = 2 * Math.PI * 60; // the conclusion uses the test score
    viz = `<div class="ring" data-in><svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="60" fill="none" stroke="rgba(238,240,236,.12)" stroke-width="10"/>
      <circle cx="70" cy="70" r="60" fill="none" stroke="#1db954" stroke-width="10" stroke-dasharray="${f * C} ${C}" style="filter:drop-shadow(0 0 6px #1db954)"/></svg></div>`;
  } else viz = bars(story.layers.map((l, k) => ({ v: l.r2 * 100, top: `${(l.r2 * 100).toFixed(1)}%`, bot: l.label })), 30);
  return `<h2 data-in>${esc(c.value)}</h2><p class="label" data-in>${esc(c.label)}</p>${viz}<p class="foot" data-in>${c.foot.split(" // ").map(esc).join("<br>")}</p>`; // " // " in a foot = line break
}
function beatCardHtml(b, k) {
  const c = b.steps[k].card, f = c.flags;
  return `<p class="label" data-in>${esc(c.kicker)}</p>${c.value ? `<h2 class="${c.em ? "em" : ""}" data-in>${esc(c.value)}</h2>` : ""}
    ${c.rows ? `<ul class="rows" data-in>${c.rows.map((r) => `<li>${r.dot ? `<i class="dot ${r.dot}"></i>` : ""}${esc(r.text)}</li>`).join("")}</ul>` : ""}
    ${c.pills ? `<ul class="pills" data-in>${c.pills.map((p) => `<li class="${p.on ? "on" : ""}">${esc(p.text)}</li>`).join("")}</ul>` : ""}
    ${c.note ? `<p class="label" data-in>${esc(c.note)}</p>` : ""}${c.badge ? `<p data-in><span class="badge ${c.badgeKind || ""}">${esc(c.badge)}</span></p>` : ""}
    ${f ? `<p class="readout" data-in aria-label="Genre flags">[ ${f.bits.map((x) => `<b class="${x ? "on" : ""}">${x}</b>`).join(" ")} ]</p>
      <p class="label" data-in>${esc(f.song)} — ${esc(f.artist)}<br>${f.genres.map(esc).join(" · ")}</p>` : ""}`;
}
function drawerHtml(ch, k, files, hitT) {
  const d = ch.drawer, st = d.steps[k];
  const toggles = d.toggle ? `<div class="toggles">${story.hits.map((h) =>
    `<button data-hit="${h.threshold}" aria-pressed="${h.threshold === hitT}"><span>HIT ≥ ${h.threshold}<small>${(h.share * 100).toFixed(1)}% of songs</small></span><i class="sw"></i></button>`).join("")}</div>` : "";
  return `<div class="dhead"><div><h3>${esc(d.title)}</h3><p>${esc(d.sub)}</p></div><button class="close" data-act="close">[X] CLOSE</button></div>
    ${toggles}
    <div class="snav"><button data-act="sprev" aria-label="Previous step" ${k === 0 ? "disabled" : ""}>‹</button>
      <span>STEP ${k + 1}/${d.steps.length}${st.meter ? ` · N = ${esc(st.meter)}` : ""}</span>
      <span class="bars">${d.steps.map((_, i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</span>
      <button data-act="snext" aria-label="Next step" ${k === d.steps.length - 1 ? "disabled" : ""}>›</button></div>
    <div class="step" data-in><h4>${esc(st.title)}</h4><p>${esc(st.text)}</p>
      <ul class="chips">${st.chips.map((c) => `<li><b>${esc(c.value)}</b>${esc(c.label)}</li>`).join("")}</ul></div>
    ${st.code.map((s) => codeHtml(s, files)).join("")}
    <div class="dfoot">${esc(d.foot)}</div>`;
}

// fade old [data-in] children out, swap the HTML, stagger the new ones in
const tokens = new WeakMap(), shown = new WeakMap();
const swapping = (el) => (tokens.get(el) || 0) !== (shown.get(el) || 0);
function swapIn(el, html, after) {
  const my = (tokens.get(el) || 0) + 1;
  tokens.set(el, my);
  const go = () => {
    if (tokens.get(el) !== my) return;
    shown.set(el, my);
    el.innerHTML = html;
    after?.();
    const items = el.querySelectorAll('[data-in=""]');
    if (items.length) gsap.from(items, { opacity: 0, y: 18, duration: 0.6 * T, stagger: 0.05, ease: "power3.out" });
  };
  const old = el.querySelectorAll("[data-in]");
  if (old.length) gsap.to(old, { opacity: 0, y: -10, duration: 0.22 * T, stagger: 0.02, overwrite: true, onComplete: go });
  else go();
}

// ---------- navigation and keys
async function main() {
  story = await (await fetch("src/content/story.json", { cache: "no-cache" })).json();
  const names = [...new Set(story.chapters.flatMap((c) => (c.drawer?.steps || []).flatMap((s) => s.code.map((x) => x.file))))];
  const files = Object.fromEntries(await Promise.all(names.map(async (f) => [f, (await (await fetch(f, { cache: "no-cache" })).text()).replace(/\n$/, "").split("\n")])));
  const beatSteps = story.chapters.flatMap((c) => (c.beats || []).flatMap((b) => b.steps));
  if (beatSteps.length) setupCut(beatSteps);
  setupColumn();
  setupTypes();
  setupDisc(await new GLTFLoader().loadAsync("public/disc.glb?v=4") /* bump v after npm run disc, or browsers keep the cached record */);

  $(".cols").innerHTML = Array.from({ length: 12 }, (_, i) => `<span data-n="${String(i + 1).padStart(2, "0")}"></span>`).join("");
  const tabs = $("#tabs"), drawer = $("#drawer");
  const tabAt = story.chapters.flatMap((c, i) => (c.tab ? [i] : [])); // chapter index of each tab; a chapter without a tab belongs to the tab before it (cover: none)
  tabs.innerHTML = tabAt.map((i, n) => `<button data-i="${i}"><i>${pad2(n + 1)}</i> ${esc(story.chapters[i].tab.toUpperCase())}</button>`).join("");
  let cur = -1, step = 0, beat = 0, hitT = story.hits[0].threshold;
  function setBeat(k) { // beats 1.1 / 1.2: left column, right card and the 3D state follow step k (flat index over both beats)
    const F = flat(story.chapters[cur]);
    if (k < 0 || k >= F.length || k === beat) return;
    const same = !swapping($("#left")) && $("#left .phead")?.dataset.beat === F[k].b.id; // mid-swap: swap again, the pending HTML is stale
    beat = k;
    const { b, i } = F[k];
    if (!same) swapIn($("#left"), beatHtml(story.chapters[cur], b, i)); // new beat: its own pill, title and step list
    else {
      $("#left").querySelectorAll("[data-b]").forEach((x) => x.setAttribute("aria-current", +x.dataset.b === i));
      const pill = $("#left .pill"), title = $("#left .btitle");
      if (pill) pill.textContent = `${b.id} / Step ${pad2(shownSteps(b).indexOf(i) + 1)}`;
      const pos = $("#left .beatnav em");
      if (pos) pos.textContent = beatPos(story.chapters[cur], b, i);
      if (title) { title.textContent = b.steps[i].title; gsap.fromTo(title, { opacity: 0, y: 16, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.8 * T, ease: "expo.out" }); }
    }
    swapIn($("#card"), beatCardHtml(b, i));
    gsap.to(S, { ...BEAT[F[k].n], duration: 1.6 * T, ease: "power2.inOut", overwrite: "auto" });
    setHash();
  }

  function renderDrawer() {
    const ch = story.chapters[cur];
    swapIn(drawer, drawerHtml(ch, step, files, hitT), () => {
      for (const win of drawer.querySelectorAll(".win")) {
        const first = $(".line.on", win);
        if (first) win.scrollTop = first.offsetTop - first.offsetHeight;
      }
    });
  }
  function setStep(k) {
    const n = story.chapters[cur].drawer?.steps.length || 0;
    if (k < 0 || k >= n || k === step) return;
    step = k;
    renderDrawer();
  }
  function toggleDrawer(open = drawer.hidden) {
    if (open && !story.chapters[cur].drawer) return; // the cover has no code
    drawer.hidden = !open;
    document.body.classList.toggle("drawer-open", open);
    $('[data-key="c"]').classList.toggle("on", open);
    if (open) { drawer.innerHTML = ""; renderDrawer(); }
  }
  function go(i, k = 0, b = 0) {
    if (i < 0 || i >= story.chapters.length) return;
    if (i === cur) return setStep(k);
    const first = cur < 0;
    cur = i; step = k; beat = b;
    const ch = story.chapters[i], P = POSES[ch.id];
    if (!ch.beats) gsap.to(S, { glow: 0, anom: 0, hole: 0, dial: 0, ridge: 0, group: 0, split: 0, bal: 0, duration: 0.5 * T, ease: "power2.out" }); // beat overlays go first; the record itself morphs with S.cut
    gsap.to(S, { share: ch.drawer?.toggle ? story.hits.find((h) => h.threshold === hitT).share : ch.part?.startsWith("Part 4") ? story.hits.find((h) => h.threshold === 60).share : 0, // Part 4 models use hit ≥ 60
      duration: 0.8 * T, onUpdate: colorSphereDots });
    // leaving the Part 4 column or the Part 2 decade columns for a scene without them: the dots fade where they stand
    // instead of flying back to the sphere / the clouds (which flashed the Part 3 sphere into the Thank-you transition)
    gsap.to(S, { col: P.sphere ? 0 : S.col, plane: 0, types: 0, dec: P.types ? 0 : S.dec, ...P, ...(ch.beats ? BEAT[flat(ch)[beat].n] : {}), dragYaw: 0, dragPitch: 0, duration: 2.0 * T, ease: "power3.inOut", overwrite: "auto" }); // a beat step owns the camera too
    document.body.classList.toggle("hero", !!ch.sub);
    if (ch.sub) swapIn($("#left"), heroHtml(ch), () => {
      gsap.from("#left .w", { opacity: 0, yPercent: 70, filter: "blur(16px)", duration: 1.3 * T, stagger: 0.08, ease: "expo.out", delay: 0.15 * T });
      gsap.from("#left .hero-sub span", { opacity: 0, y: 14, filter: "blur(8px)", duration: 0.9 * T, stagger: 0.14, ease: "power3.out", delay: 0.75 * T });
      gsap.from("#left .members li", { opacity: 0, y: 18, duration: 0.9 * T, stagger: 0.1, ease: "power3.out", delay: 1.1 * T });
    });
    else swapIn($("#left"), leftHtml(ch, beat));
    $("#card").classList.toggle("beatcard", !!ch.beats);
    swapIn($("#card"), ch.card ? cardHtml(ch) : ch.beats ? beatCardHtml(flat(ch)[beat].b, flat(ch)[beat].i) : "", () => $("#card .chart") && gsap.from("#card .chart .b", { scaleY: 0, duration: 0.9 * T, stagger: 0.05, delay: 0.2 * T, ease: "power3.out" }));
    setCallouts(ch);
    if (!drawer.hidden) ch.drawer ? renderDrawer() : toggleDrawer(false);
    const own = Math.max(...tabAt.filter((t) => t <= i));
    tabs.querySelectorAll("button").forEach((b) => b.setAttribute("aria-current", +b.dataset.i === own));
    $("#prev").disabled = i === 0;
    $("#next").disabled = i === story.chapters.length - 1;
    setHash(!first);
  }
  const setHash = (push) => { // #1/9 = chapter 1, step 9; a new chapter is a history entry (Back), steps only replace it
    const h = "#" + cur + (beat ? "/" + (beat + 1) : "");
    if (h !== location.hash) history[push ? "pushState" : "replaceState"](null, "", h);
  };
  // ← →: drawer steps when the drawer is open, else beat steps (1.1), then on to the next chapter
  const move = (d) => {
    const ch = story.chapters[cur], n = ch.drawer?.steps.length || 0, nb = flat(ch).length;
    if (!drawer.hidden && step + d >= 0 && step + d < n) return setStep(step + d);
    if (drawer.hidden && beat + d >= 0 && beat + d < nb) return setBeat(beat + d);
    const prev = story.chapters[cur - 1];
    if (d < 0 && prev) return go(cur - 1, drawer.hidden ? 0 : (prev.drawer?.steps.length || 1) - 1, Math.max(flat(prev).length - 1, 0));
    go(cur + d);
  };
  function key(k) {
    if (k === "ArrowRight") move(1);
    else if (k === "ArrowLeft") move(-1);
    else if (/^[0-9]$/.test(k) && +k <= tabAt.length) go(+k ? tabAt[+k - 1] : 0); // 0 = cover, 1-4 = tabs
    else if (k === "c") toggleDrawer();
    else if (k === "Escape") toggleDrawer(false);
    else if (k === " ") { playing = !playing; $("#playlabel").textContent = playing ? "Pause" : "Play"; }
    else if (k === "h") { const on = S.heat < 0.5; gsap.to(S, { heat: on ? 1 : 0, duration: 0.8 * T }); $('[data-key="h"]').classList.toggle("on", on); }
    else if (k === "g") { const on = document.body.classList.toggle("grid-on"); $('[data-key="g"]').classList.toggle("on", on); }
    else if (k === "v") toggleHands();
    else return false;
    return true;
  }
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.(".win") && e.key.startsWith("Arrow")) return;
    if (e.key === " " && e.target.closest?.("button")) e.preventDefault(); // Space toggles play, not the focused button
    if (key(e.key.length === 1 ? e.key.toLowerCase() : e.key)) e.preventDefault();
  });
  $("#prev").onclick = () => move(-1);
  $(".skip").onclick = (e) => { e.preventDefault(); $("#left").focus(); }; // no #left in the URL: a reload must keep #chapter/step
  $("#next").onclick = () => move(1);
  $("#left").onclick = (e) => { // list buttons hold the step index inside their beat
    const x = e.target.closest("[data-b]");
    if (x) setBeat(flat(story.chapters[cur]).findIndex((f) => f.b.id === $("#left .phead")?.dataset.beat && f.i === +x.dataset.b)); // the clicked list may still be the fading old beat
  };
  tabs.onclick = (e) => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); };
  document.querySelectorAll("[data-key]").forEach((b) => (b.onclick = () => key(b.dataset.key)));
  drawer.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.act === "close") toggleDrawer(false);
    if (b.dataset.act === "sprev") setStep(step - 1);
    if (b.dataset.act === "snext") setStep(step + 1);
    if (b.dataset.hit) {
      hitT = +b.dataset.hit;
      drawer.querySelectorAll("[data-hit]").forEach((x) => x.setAttribute("aria-pressed", +x.dataset.hit === hitT));
      gsap.to(S, { share: story.hits.find((h) => h.threshold === hitT).share, duration: 0.8 * T, onUpdate: colorSphereDots });
    }
  };
  $('[data-key="g"]').classList.toggle("on", document.body.classList.contains("grid-on"));

  // hand mode (V): webcam gestures drive the same state as the mouse and keys
  const cam = $("#handcam"), status = $("#handstatus");
  let stopHands = null, starting = false, base = null;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const say = (t) => { if (status.textContent !== t) status.textContent = t; };
  const gestures = {
    orbit: (dx, dy) => { S.dragYaw -= dx * 5; S.dragPitch += dy * 3.5; },
    spread: (ratio, first) => {
      if (first) { gsap.killTweensOf(S, "stack,dist"); base = { stack: S.stack, dist: S.dist }; }
      if (story.chapters[cur].id === "assembly") S.stack = clamp(base.stack * ratio, 0, 1.8); // pull the layers apart
      else S.dist = clamp(base.dist / ratio, 2.2, 14); // zoom
    },
    swipe: (dir) => move(dir),
    fist: () => key(" "),
  };
  async function toggleHands() {
    if (starting) return;
    const btn = $('[data-key="v"]');
    if (stopHands) { stopHands(); stopHands = null; cam.hidden = true; btn.classList.remove("on"); return; }
    starting = true; cam.hidden = false; btn.classList.add("on");
    try {
      stopHands = await startHands($("#handvideo"), $("#handview"), gestures, say);
    } catch (err) {
      console.warn(err);
      say(err.name === "NotAllowedError" ? "CAMERA BLOCKED · ALLOW IT IN THE ADDRESS BAR" : err.name === "NotFoundError" ? "NO CAMERA FOUND" : "HAND MODE FAILED TO START");
      btn.classList.remove("on");
      setTimeout(() => { if (!stopHands) cam.hidden = true; }, 4000);
    }
    starting = false;
  }

  // 3D card: tilts towards the mouse, with a spotlight under the cursor (Aceternity style)
  const card = $("#card");
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty("--rx", (0.5 - y) * 10 + "deg"); card.style.setProperty("--ry", (x - 0.5) * 12 + "deg");
    card.style.setProperty("--cx", x * 100 + "%"); card.style.setProperty("--cy", y * 100 + "%");
  });
  card.addEventListener("pointerleave", () => { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });

  // drag to orbit
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    S.dragYaw -= (e.clientX - drag.x) * 0.006;
    S.dragPitch += (e.clientY - drag.y) * 0.004;
    drag = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerup", () => (drag = null));

  addEventListener("resize", () => { resize(); measureHero(); });
  new ResizeObserver(measureHero).observe($("#left"));
  resize();
  requestAnimationFrame(tick);
  $("#playlabel").textContent = playing ? "Pause" : "Play";
  const fromHash = () => { // load, Back/Forward and hand-typed hashes all land here
    const [hi, hs = 0] = location.hash.slice(1).split("/").map((x) => parseInt(x, 10) || 0), ci = Math.min(Math.max(hi, 0), story.chapters.length - 1);
    const k = Math.min(Math.max(hs - 1, 0), Math.max(flat(story.chapters[ci]).length - 1, 0));
    ci === cur ? setBeat(k) : go(ci, 0, k);
  };
  addEventListener("hashchange", fromHash);
  fromHash();
}

main().catch((err) => {
  console.error(err);
  $("#left").innerHTML = `<p class="loading">Could not load the site files. Run <code>npm run dev</code> and open it through the server.</p>`;
});
