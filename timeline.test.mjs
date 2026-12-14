import { test } from "node:test";
import assert from "node:assert/strict";
import { trace, turns, retainSnapshot } from "./timeline.ts";
const start = { seq: 1, worker: 0, call: 1, kind: "turn", status: "running" };
const a = { ...start, call: 2, seq: 2, kind: "read", timestamp: 130 };
test("a bound view retains completed metrics until a new turn or different trace", () => {
  const prev = { id: "a", running: false, steps: [a, { ...a, status: "done" }] };
  assert.equal(retainSnapshot(prev), true);
  assert.equal(retainSnapshot({ ...prev, running: true }), false);
  assert.equal(retainSnapshot(prev, { ...prev, steps: [{ kind: "read", status: "done" }] }), true);
  assert.equal(retainSnapshot(prev, { ...prev, steps: [] }), false);
  assert.equal(retainSnapshot(prev, { ...prev, running: true }), false);
});
test("overlap uses elapsed time rather than sum of durations", () => {
  const data = trace(
    [
      { ...start, timestamp: 100 },
      a,
      { ...a, seq: 3, call: 3, timestamp: 150 },
      { ...a, seq: 4, status: "done", timestamp: 180, duration: 50 },
    ],
    200,
  );
  assert.equal(data.extent, 100);
  assert.deepEqual(
    data.items.map((i) => [i.start, i.elapsed]),
    [
      [0, 100],
      [30, 50],
      [50, 50],
    ],
  );
});
test("reconstructed steps have no fabricated duration and split across turns", () => {
  const [first, second] = turns([
    start,
    { ...start, status: "done", seq: 2 },
    { ...start, call: 3, seq: 3 },
  ]);
  assert.equal(trace(first, 200).timed, false);
  assert.equal(trace(first, 200).items[0].elapsed, undefined);
  assert.equal(second.length, 1);
});
