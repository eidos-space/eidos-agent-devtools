import { test } from "node:test";
import assert from "node:assert/strict";
import { recent, choose, concurrency } from "./overview.ts";
const row = (id) => ({
  id,
  steps: [],
  requests: [{ index: 1, startedAt: 90000, durationMs: 10000, output: 500 }],
});
test("silent streams remain in flight without inventing output", () => {
  const pending = { startedAt: 50000, sampledAt: 52000, output: 30 };
  const { points } = concurrency([{ id: "slow", steps: [], running: true, pending }], 55000);
  assert.deepEqual(points.at(-1), { speed: 0, peak: 1 });
});
test("concurrent tokens share wall time instead of summing request seconds", () => {
  const data = concurrency(["a", "b", "c"].map(row), 110000);
  assert.equal(data.until, 100000);
  assert.equal(data.spans.length, 3);
  assert.deepEqual(data.points.slice(-5), Array(5).fill({ speed: 150, peak: 3 }));
});
test("touching requests never overlap and in-flight work uses sampled output", () => {
  const a = row("a");
  a.requests[0].durationMs = 1000;
  const b = {
    id: "b",
    running: true,
    steps: [],
    pending: { startedAt: 91000, sampledAt: 92000, output: 50 },
  };
  assert.deepEqual(concurrency([a, b], 92000).points.at(-1), { speed: 275, peak: 1 });
});
test("follow, lock, close, bound and replace snapshots without duplicates", () => {
  const a = { ...row("a"), selected: true },
    b = { ...row("b"), running: true };
  assert.equal(choose([b, a], "").id, "a");
  assert.equal(choose([b, a], "b").id, "b");
  const rows = recent([a, b], [], "");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].selected, false);
  assert.deepEqual(recent(rows, [a], ""), [a]);
  assert.equal(
    recent(
      Array.from({ length: 20 }, (_, i) => row(String(i))),
      [],
      "",
    ).length,
    12,
  );
});
