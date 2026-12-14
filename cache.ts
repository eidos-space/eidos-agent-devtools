import type { AgentRequestUsage } from "@eidos.space/plugin-sdk";
export function speedStats(rows: readonly AgentRequestUsage[]) {
  let tokens = 0,
    elapsed = 0,
    generated = 0,
    decoding = 0,
    timed = 0,
    streamed = 0;
  const latency: number[] = [];
  for (const { durationMs: ms, ttftMs: first, output } of rows) {
    if (
      first !== undefined &&
      Number.isFinite(first) &&
      first >= 0 &&
      (ms === undefined || first <= ms)
    ) {
      latency.push(first);
      if (ms !== undefined && ms > first && output > 1) {
        generated += output - 1;
        decoding += ms - first;
        streamed++;
      }
    }
    if (ms !== undefined && Number.isFinite(ms) && ms > 0) {
      tokens += output;
      elapsed += ms;
      timed++;
    }
  }
  latency.sort((a, b) => a - b);
  return {
    effective: elapsed ? (1000 * tokens) / elapsed : null,
    generation: decoding ? (1000 * generated) / decoding : null,
    timed,
    streamed,
    observed: latency.length,
    avg: latency.length ? Math.round(latency.reduce((a, b) => a + b, 0) / latency.length) : null,
    p50: latency[Math.ceil(0.5 * latency.length) - 1] ?? null,
    p95: latency[Math.ceil(0.95 * latency.length) - 1] ?? null,
    cache: cacheStats(rows).rate,
  };
}
export function cacheStats(rows: readonly AgentRequestUsage[]) {
  let read = 0,
    fresh = 0;
  for (const row of rows) {
    read += row.cacheRead;
    fresh += row.input + row.cacheWrite;
  }
  return { read, fresh, rate: read + fresh ? (100 * read) / (read + fresh) : null };
}
