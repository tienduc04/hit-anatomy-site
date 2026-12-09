// Hand mode: webcam → MediaPipe Hand Landmarker → gestures that drive the 3D scene.
// The gesture logic (makeGestures) is pure so it can be tested in Node; MediaPipe is only loaded in startHands.

const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]]; // [tip, middle joint]
export const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

// One hand's 21 points (x, y in 0..1, already mirrored) → its pose.
export function pose(lm) {
  const size = d(lm[0], lm[9]) || 1e-6;
  const pinch = d(lm[4], lm[8]) / size;
  const folded = FINGERS.filter(([t, j]) => d(lm[t], lm[0]) < d(lm[j], lm[0])).length;
  return {
    pinch, // < 0.35 pinched, > 0.5 released (hysteresis in makeGestures)
    fist: folded === 4,
    open: folded === 0 && pinch > 0.5,
    at: { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 }, // pinch point
    palm: lm[9],
  };
}

// cb: { orbit(dx, dy), spread(ratio, first), swipe(dir), fist() }. update() returns a short status label.
export function makeGestures(cb) {
  let pinched = [false, false], last = null, spread0 = 0, fistSince = 0, fistDone = false, trail = [], swipeAt = -1e9;
  return function update(hands, t) {
    const P = hands.map(pose);
    P.forEach((p, i) => (pinched[i] = pinched[i] ? p.pinch < 0.5 : p.pinch < 0.35));
    pinched = pinched.slice(0, P.length).concat([false, false]).slice(0, 2);

    if (P.length === 2 && pinched[0] && pinched[1]) { // two pinches: pull apart / push together
      const dist = d(P[0].at, P[1].at);
      const first = !spread0;
      if (first) spread0 = dist;
      cb.spread(dist / spread0, first);
      last = null; trail = [];
      return "TWO-HAND SPREAD";
    }
    spread0 = 0;

    const i = pinched.indexOf(true);
    if (i >= 0) { // one pinch: orbit
      const at = P[i].at;
      if (last) cb.orbit(at.x - last.x, at.y - last.y);
      last = at; trail = [];
      return "PINCH · ORBIT";
    }
    last = null;

    if (P.length && P[0].fist) { // hold a fist: pause / play, once per fist
      fistSince ||= t;
      if (!fistDone && t - fistSince > 400) { fistDone = true; cb.fist(); }
      trail = [];
      return "FIST · PAUSE";
    }
    fistSince = 0; fistDone = false;

    if (P.length && P[0].open) { // open palm moved fast sideways: next / previous chapter
      trail.push({ x: P[0].palm.x, t });
      trail = trail.filter((s) => t - s.t < 300);
      const dx = trail[trail.length - 1].x - trail[0].x;
      if (Math.abs(dx) > 0.22 && t - swipeAt > 900) {
        swipeAt = t; trail = [];
        cb.swipe(dx < 0 ? 1 : -1); // hand moves left = next, like turning a page
      }
      return "OPEN PALM · SWIPE";
    }
    trail = [];
    return P.length ? "HAND" : "SHOW YOUR HAND";
  };
}

// Start the webcam and tracking. Returns stop(). onStatus(text) reports progress and errors.
export async function startHands(video, view, cb, onStatus) {
  onStatus("LOADING HAND MODEL…");
  const { FilesetResolver, HandLandmarker } = await import("../vendor/mediapipe/vision_bundle.mjs");
  const files = await FilesetResolver.forVisionTasks(new URL("vendor/mediapipe/wasm", location.href).href);
  const marker = await HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("vendor/mediapipe/hand_landmarker.task", location.href).href, delegate: "GPU" },
    runningMode: "VIDEO", numHands: 2,
  });
  onStatus("WAITING FOR CAMERA…");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false });
  video.srcObject = stream;
  await video.play();

  const update = makeGestures(cb), g = view.getContext("2d");
  let running = true, lastTime = -1;
  const loop = () => {
    if (!running) return;
    if (video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const now = performance.now();
      const hands = marker.detectForVideo(video, now).landmarks.map((lm) => lm.map((p) => ({ x: 1 - p.x, y: p.y }))); // mirror
      onStatus(update(hands, now));
      draw(g, view, video, hands);
    }
    requestAnimationFrame(loop);
  };
  loop();
  return () => {
    running = false;
    stream.getTracks().forEach((tr) => tr.stop());
    video.srcObject = null;
    marker.close();
  };
}

function draw(g, view, video, hands) {
  const w = view.width, h = view.height;
  g.save();
  g.translate(w, 0); g.scale(-1, 1); // mirrored like a mirror
  g.globalAlpha = 0.45;
  g.drawImage(video, 0, 0, w, h);
  g.restore();
  g.strokeStyle = "#1db954"; g.fillStyle = "#eafff2"; g.lineWidth = 2;
  for (const lm of hands) {
    g.beginPath();
    for (const [a, b] of BONES) { g.moveTo(lm[a].x * w, lm[a].y * h); g.lineTo(lm[b].x * w, lm[b].y * h); }
    g.stroke();
    for (const p of lm) g.fillRect(p.x * w - 1.5, p.y * h - 1.5, 3, 3);
  }
}
