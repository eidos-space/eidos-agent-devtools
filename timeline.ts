import type { AgentStep, AgentSessionActivity } from "@eidos.space/plugin-sdk";

// A closed chat leaves the live feed. Keep one completed sample in its mounted result only.
export function retainSnapshot(previous: AgentSessionActivity, next?: AgentSessionActivity) {
  if (previous.running) return false;
  if (!next) return true;
  if (next.id !== previous.id || next.running || next.steps.some((s) => s.timestamp !== undefined))
    return false;
  if (!previous.steps.some((s) => s.timestamp !== undefined)) return false;
  const completed = (steps: AgentStep[]) =>
    steps.filter((s) => s.status !== "running").map((s) => [s.kind, s.toolName, s.status]);
  return JSON.stringify(completed(previous.steps)) === JSON.stringify(completed(next.steps));
}
export function turns(steps: AgentStep[]) {
  const rows: AgentStep[][] = [];
  for (const step of steps) {
    if (!rows.length || (step.kind === "turn" && step.status === "running")) rows.push([]);
    rows[rows.length - 1].push(step);
  }
  return rows;
}
export function trace(steps: AgentStep[], now: number) {
  const calls = new Map<number, { first: AgentStep; last: AgentStep }>();
  for (const s of steps) {
    const previous = calls.get(s.call);
    if (previous) previous.last = s;
    else calls.set(s.call, { first: s, last: s });
  }
  const timed = steps.length > 0 && steps.every((s) => s.timestamp !== undefined);
  const origin = steps[0]?.timestamp ?? 0;
  const items = Array.from(calls.values(), ({ first, last }) => {
    const elapsed =
      last.duration ??
      (last.status === "running" && first.timestamp !== undefined
        ? Math.max(0, now - first.timestamp)
        : undefined);
    const start = timed
      ? Math.max(
          0,
          (first.timestamp ?? origin) - origin - (first.status === "running" ? 0 : (elapsed ?? 0)),
        )
      : first.seq - (steps[0]?.seq ?? 0);
    return { step: last, start, elapsed, span: timed ? (elapsed ?? 0) : last.seq - first.seq + 1 };
  });
  const extent = Math.max(1, ...items.map((i) => i.start + i.span));
  return { timed, extent, items };
}
