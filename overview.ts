import type { AgentSessionActivity as Session } from "@eidos.space/plugin-sdk";

export function lastTime(s: Session) {
  const r = s.requests?.at(-1);
  return Math.max(
    s.steps.at(-1)?.timestamp ?? 0,
    r?.startedAt ? r.startedAt + (r.durationMs ?? 0) : 0,
  );
}

// A worker can be reused for another chat. Retain only bounded, terminal snapshots.
export function recent(previous: Session[], next: Session[], lock: string) {
  const live = new Map(next.map((s) => [s.id, s]));
  const closed = previous
    .filter((s) => !live.has(s.id) && !s.running && (s.steps.length || s.requests?.length))
    .sort((a, b) => lastTime(b) - lastTime(a))
    .filter((s, i) => i < 12 || s.id === lock)
    .map((s) => ({ ...s, selected: false }));
  return [...live.values(), ...closed];
}

export function choose(rows: Session[], lock: string) {
  return (
    rows.find((s) => s.id === lock) ??
    rows.find((s) => s.selected) ??
    rows.find((s) => s.running) ??
    rows[0]
  );
}

export function concurrency(sessions: Session[], now: number) {
  const end = Math.max(...sessions.map(lastTime), 0);
  const until = sessions.some((s) => s.running) || !end ? now : Math.min(end, now);
  const from = until - 60000;
  const spans: {
    id: string;
    index: number | null;
    start: number;
    end: number;
    sampledAt?: number;
    rate: number;
  }[] = [];
  for (const s of sessions) {
    for (const r of s.requests ?? []) {
      if (!r.startedAt || !r.durationMs || r.durationMs <= 0) continue;
      const stop = r.startedAt + r.durationMs;
      if (stop > from && r.startedAt < until)
        spans.push({
          id: s.id,
          index: r.index,
          start: r.startedAt,
          end: stop,
          rate: (r.output * 1000) / r.durationMs,
        });
    }
    if (s.pending && s.pending.startedAt < until) {
      const { startedAt, output, sampledAt } = s.pending;
      spans.push({
        id: s.id,
        index: null,
        start: startedAt,
        sampledAt,
        end: until,
        rate: sampledAt > startedAt ? (output * 1000) / (sampledAt - startedAt) : 0,
      });
    }
  }
  const points = Array.from({ length: 30 }, (_, i) => {
    const left = from + i * 2000,
      right = left + 2000;
    let speed = 0;
    const edges: [number, number][] = [];
    for (const span of spans) {
      const a = Math.max(span.start, left),
        b = Math.min(span.end, right);
      if (b <= a) continue;
      speed += (span.rate * Math.max(0, Math.min(span.sampledAt ?? b, b) - a)) / 2000;
      edges.push([a, 1], [b, -1]);
    }
    let peak = 0,
      count = 0;
    for (const [, delta] of edges.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      count += delta;
      peak = Math.max(peak, count);
    }
    return { speed, peak };
  });
  return { from, until, points, spans: spans.sort((a, b) => b.start - a.start) };
}
