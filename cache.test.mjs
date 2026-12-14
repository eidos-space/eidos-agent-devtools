import test from "node:test";
import assert from "node:assert/strict";
import { cacheStats, speedStats } from "./cache.ts";
test("weights rates by elapsed time and excludes missing latency", () => {
  const row = { input: 10, cacheRead: 10, cacheWrite: 0, output: 101, durationMs: 2000 };
  const s = speedStats([
    row,
    { ...row, ttftMs: 1000 },
    { ...row, output: 51, durationMs: 1000, ttftMs: 500 },
  ]);
  assert.equal(s.generation, 100);
  assert.equal(s.effective, 50.6);
  assert.equal(s.avg, 750);
  assert.equal(s.p50, 500);
  assert.equal(s.p95, 1000);
  assert.equal(s.cache, 50);
});
test("omits unavailable timing and zero length intervals", () => {
  const row = { input: 10, cacheRead: 0, cacheWrite: 0, output: 100 };
  const s = speedStats([row, { ...row, durationMs: 0 }, { ...row, durationMs: 20, ttftMs: 30 }]);
  assert.equal(s.avg, null);
  assert.equal(s.generation, null);
  assert.equal(speedStats([row]).effective, null);
  assert.equal(speedStats([{ ...row, durationMs: 20, ttftMs: 20 }]).generation, null);
});
test("weights by input and includes writes once", () => {
  assert.deepEqual(
    cacheStats([
      { input: 5, cacheWrite: 5, cacheRead: 0, output: 700 },
      { input: 0, cacheWrite: 0, cacheRead: 90, output: 500 },
    ]),
    { read: 90, fresh: 10, rate: 90 },
  );
  assert.equal(cacheStats([]).rate, null);
});
