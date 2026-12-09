import { test } from "node:test";
import assert from "node:assert/strict";
import { pose, makeGestures } from "../src/hands.js";

// A synthetic hand: wrist low, fingers up (open) or curled back to the palm (fold); pinch puts thumb and index tips together.
function hand({ x = 0.5, fold = false, pinch = false } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x, y: 0.8 }));
  lm[9] = { x, y: 0.6 };
  [6, 10, 14, 18].forEach((j, k) => (lm[j] = { x: x + (k - 1.5) * 0.03, y: 0.5 }));
  [8, 12, 16, 20].forEach((t, k) => (lm[t] = { x: x + (k - 1.5) * 0.03, y: fold ? 0.72 : 0.35 }));
  lm[4] = { x: x - 0.15, y: 0.6 };
  if (pinch) lm[4] = lm[8] = { x, y: 0.4 };
  return lm;
}
const spy = () => {
  const calls = [];
  const cb = { orbit: (...a) => calls.push(["orbit", ...a]), spread: (...a) => calls.push(["spread", ...a]), swipe: (...a) => calls.push(["swipe", ...a]), fist: () => calls.push(["fist"]) };
  return { calls, cb };
};

test("pose tells open palm, fist and pinch apart", () => {
  assert.ok(pose(hand()).open && !pose(hand()).fist);
  assert.ok(pose(hand({ fold: true })).fist);
  const p = pose(hand({ pinch: true }));
  assert.ok(p.pinch < 0.35 && !p.open);
});

test("one pinch orbits by the pinch point's movement", () => {
  const { calls, cb } = spy(), g = makeGestures(cb);
  g([hand({ x: 0.5, pinch: true })], 0);
  g([hand({ x: 0.6, pinch: true })], 33);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "orbit");
  assert.ok(Math.abs(calls[0][1] - 0.1) < 1e-9);
});

test("two pinches pulled apart report the spread ratio", () => {
  const { calls, cb } = spy(), g = makeGestures(cb);
  g([hand({ x: 0.4, pinch: true }), hand({ x: 0.6, pinch: true })], 0);
  g([hand({ x: 0.3, pinch: true }), hand({ x: 0.7, pinch: true })], 33);
  assert.deepEqual(calls.map((c) => c[0]), ["spread", "spread"]);
  assert.equal(calls[0][2], true);
  assert.ok(Math.abs(calls[1][1] - 2) < 1e-9);
});

test("a fast open-palm swipe fires once, then waits", () => {
  const { calls, cb } = spy(), g = makeGestures(cb);
  g([hand({ x: 0.7 })], 0);
  g([hand({ x: 0.4 })], 200);
  g([hand({ x: 0.1 })], 400);
  assert.deepEqual(calls, [["swipe", 1]]);
  const slow = spy(), g2 = makeGestures(slow.cb);
  g2([hand({ x: 0.7 })], 0);
  g2([hand({ x: 0.6 })], 200);
  assert.equal(slow.calls.length, 0);
});

test("a fist held for 400 ms pauses once", () => {
  const { calls, cb } = spy(), g = makeGestures(cb);
  for (let t = 0; t <= 1000; t += 100) g([hand({ fold: true })], t + 1);
  assert.deepEqual(calls, [["fist"]]);
});
