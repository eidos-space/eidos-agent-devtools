import type { Mount, AgentSessionActivity, AgentStep } from "@eidos.space/plugin-sdk";
import { turns, trace, retainSnapshot } from "./timeline";
import { cacheStats, speedStats } from "./cache";
import { choose, concurrency, lastTime, recent } from "./overview";
const mount: Mount = async (ctx, root) => {
  const zh = ctx.i18n.locale.startsWith("zh"),
    t = (en: string, cn: string) => (zh ? cn : en);
  const binding = ctx.binding.kind === "page" ? ctx.binding.result : undefined;
  const value = binding?.value;
  const panel = value && typeof value === "object" && "panel" in value ? value.panel : null;
  let tab =
    panel === "Performance"
      ? 4
      : panel === "Cache"
        ? 3
        : panel === "Usage"
          ? 2
          : panel === "Tools"
            ? 1
            : 0;
  const expanded = new Set<string>();
  if (!binding) tab = -1;
  root.innerHTML = `<style>
 *{box-sizing:border-box}
 #app{
   display:flex;flex-direction:column;background:var(--eidos-background,Canvas);
   color:var(--eidos-foreground,CanvasText);font:12px/1.45 var(--eidos-font-family,system-ui);font-variant-numeric:tabular-nums;
   --rule:var(--eidos-border,color-mix(in srgb,currentColor 13%,transparent));
   --soft:var(--eidos-surface-hover,color-mix(in srgb,currentColor 5%,transparent));
   --signal:var(--eidos-accent,Highlight);
   --secondary:var(--eidos-neutral,var(--eidos-muted,currentColor));
   --alert:var(--eidos-danger,currentColor)
 }
 :focus-visible{outline:2px solid var(--eidos-focus,var(--signal));outline-offset:-2px}
 header,nav,footer,.axis,.datum{display:flex;align-items:center;gap:9px;padding:9px 12px}
 header{padding-bottom:1px}
 header b{font-size:13px;letter-spacing:-.02em}
 button,select{font:inherit;color:inherit;cursor:pointer;background:transparent;border:0;padding:4px;border-radius:var(--eidos-control-radius,4px)}
 select{max-width:47%;background:var(--soft);text-overflow:ellipsis}
 select:first-of-type{margin-left:auto}
 button:hover{background:var(--soft)}
 button[aria-pressed=true]{background:var(--eidos-surface-selected,var(--soft))}
 nav{border-bottom:1px solid var(--rule);gap:4px;padding-block:5px}
 nav button{padding:5px 9px;font-weight:550}
 nav button[aria-pressed=true]{color:var(--signal)}
 output{margin-left:auto;font-size:11px}
 output[data-live=true]{color:var(--signal)}
 main{min-height:0;flex:1;overflow:auto;padding:0 12px 8px}
 .axis{position:sticky;top:0;z-index:1;justify-content:space-between;background:var(--eidos-background,Canvas);font-size:10px;padding:8px 2px;letter-spacing:.04em}
 .call{width:100%;display:grid;grid-template-columns:minmax(78px,32%) 1fr 61px;align-items:center;gap:6px;padding:6px 3px;min-height:30px;text-align:left}
 .call span,footer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .call em{text-align:right;font:11px ui-monospace,monospace;font-style:normal}
 .track{height:17px;background:repeating-linear-gradient(to right,var(--rule) 0 1px,transparent 1px 25%);display:flex;align-items:center}
 i{display:block;height:9px;border-radius:2px;min-width:3px;background:var(--signal)}
 .call[data-kind=turn] i{background:var(--secondary)}
 .call[data-kind=subagent] i{background:var(--eidos-success,var(--signal))}
 .call[data-status=running] i{background:var(--eidos-warning,var(--signal))}
 .call[data-status=failed] i,.call[data-status=interrupted] i{background:var(--alert)}
 .datum{justify-content:space-between;gap:16px;border-bottom:1px solid var(--rule);padding-inline:2px;overflow-wrap:anywhere}
 .datum strong{font-weight:600;text-align:right}
 footer{border-top:1px solid var(--rule);font-size:11px;justify-content:space-between}
 footer b{white-space:nowrap;font-weight:550}
 p{padding:8px 0;margin:0}
 p,.metrics span,.session small,.axis,output{color:var(--eidos-muted,currentColor)}
 @media(max-width:370px){header b{display:none}select:first-of-type{margin:0 auto 0 0}nav,header,footer{padding-inline:7px}nav button{padding:4px 6px}main{padding-inline:7px}}
 nav{flex-wrap:wrap}
 .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 4px;padding:10px 0;border-bottom:1px solid var(--rule)}
 .metrics span{font-size:11px}
 .metrics b{display:block;font-weight:550;font-size:clamp(13px,3.7vw,18px);overflow-wrap:anywhere}
 .bars{height:56px;display:flex;gap:2px;align-items:flex-end;border-bottom:1px solid var(--rule)}
 .bars i{flex:1;min-width:0;max-width:18px;border-radius:2px 2px 0 0}
 details{border-bottom:1px solid var(--rule);padding-block:7px}
 summary{cursor:pointer;overflow-wrap:anywhere}
 summary strong{float:right;font-weight:550;color:var(--signal);margin-left:6px}
 details .datum{border:none;padding-block:3px}
 .session{display:block;width:100%;text-align:left;border-bottom:1px solid var(--rule);padding:8px 3px}
 .session b,.session small{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .session small{font-size:11px;margin-top:3px}
 .session em{float:right;color:var(--signal);font-style:normal}
 .session[data-state=failed] em{color:var(--alert)}
 .trend{height:36px;gap:2px}
 .trend i{max-width:none}
 .peak i{background:var(--secondary)}
 nav{gap:1px}nav button{padding:4px 6px}
 header select{min-width:0}
 </style>
 <header><b>DevTools</b><select aria-label="${t("Session", "会话")}"></select><select aria-label="${t("Turn", "轮次")}"></select></header>
 <nav><button>${t("Timeline", "时间线")}</button><button>${t("Tools", "工具")}</button><button>${t("Usage", "用量")}</button><button>${t("Cache", "缓存")}</button><button>${t("Performance", "性能")}</button><output></output></nav>
 <main></main><footer><span></span><b></b></footer>`;
  const [sessions, round] = Array.from(root.querySelectorAll("select"));
  const tabs = Array.from(root.querySelectorAll("nav button"));
  const overview = document.createElement("button");
  overview.textContent = t("Overview", "概览");
  if (!binding) root.querySelector("nav")!.prepend(overview);
  overview.onclick = () => {
    tab = -1;
    main.scrollTop = 0;
    render();
  };
  const main = root.querySelector("main")!,
    status = root.querySelector("output")!,
    detail = root.querySelector("footer span")!,
    summary = root.querySelector("footer b")!;
  let rows: AgentSessionActivity[] = [],
    selected = 0,
    timer = 0,
    sessionId = binding?.sessionId ?? "",
    turnId = 0;
  const format = (ms: number) => (ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(2) + " s");
  const label = (s: AgentStep) =>
    s.kind === "turn"
      ? t("Main", "主任务")
      : s.kind === "subagent"
        ? "Sub #" + s.call
        : (s.toolName?.replace(/^plugin_[a-f0-9]{16}_/, "Plugin · ") ?? s.kind);
  const names = {
    done: t("Done", "完成"),
    running: t("Running", "运行中"),
    failed: t("Failed", "失败"),
    interrupted: t("Stopped", "中断"),
  };
  function node(tag: string, text: string, host: Element = main) {
    const el = document.createElement(tag);
    el.textContent = text;
    host.append(el);
    return el;
  }
  function datum(key: string, v: string, host: Element = main) {
    const line = node("div", "", host);
    line.className = "datum";
    node("span", key, line);
    node("strong", v, line);
  }
  const name = (s: AgentSessionActivity) => s.title || t("Session ", "会话 ") + s.id.slice(-6);
  function inspect(id: string) {
    sessionId = id;
    sessions.value = id;
    tab = 0;
    selected = turnId = main.scrollTop = 0;
    render();
  }
  function renderOverview() {
    const now = Date.now();
    const ordered = rows.slice().sort((a, b) => lastTime(b) - lastTime(a));
    const running = ordered.filter((s) => s.running);
    if (!ordered.some((s) => s.running || s.steps.length || s.requests?.length)) {
      node("p", t("Start a conversation to monitor requests.", "开始对话后即可查看请求。"));
      return;
    }
    const requests = ordered.flatMap((s) => s.requests ?? []);
    const { points, spans, from, until } = concurrency(rows, now);
    const rate = (n: number | null) => (n === null ? "—" : n.toFixed(1) + " t/s");
    const pct = (n: number | null) => (n === null ? "—" : n.toFixed(1) + "%");
    const axis = (title: string) => (node("div", title).className = "axis");
    const grid = node("div", "");
    grid.className = "metrics";
    for (const [key, value] of [
      [t("Running", "运行中"), String(running.length)],
      [t("Throughput ≈", "吞吐量 ≈"), rate(spans.length ? points.at(-1)!.speed : null)],
      [t("Cache hit", "缓存命中率"), pct(cacheStats(requests).rate)],
    ]) {
      const cell = node("div", "", grid);
      node("span", key, cell);
      node("b", value, cell);
    }
    if (spans.length) {
      for (const peak of [false, true]) {
        const values = points.map((p) => (peak ? p.peak : p.speed));
        const max = Math.max(...values);
        const caption = node(
          "div",
          peak ? t("Parallel requests", "并发请求") : t("Output ≈ · 60 s", "估算吞吐量 · 60 秒"),
        );
        caption.className = "axis";
        node("span", t("Peak ", "峰值 ") + (peak ? String(max) : rate(max)), caption);
        const chart = node("div", "");
        chart.className = "bars trend" + (peak ? " peak" : "");
        values.forEach((v, i) => {
          const bar = node("i", "", chart);
          bar.style.height = v ? Math.max(4, (100 * v) / max) + "%" : "1px";
          bar.title =
            new Date(from + i * 2000).toLocaleTimeString() + " · " + (peak ? String(v) : rate(v));
        });
      }
    }
    const failed = (s: AgentSessionActivity) => !s.running && s.steps.at(-1)?.status === "failed";
    const groups = [
      running,
      ordered.filter(failed),
      ordered.filter((s) => !s.running && !failed(s) && (s.steps.length || s.requests?.length)),
    ];
    groups.forEach((group, i) => {
      if (!group.length) return;
      axis(
        [t("Running", "运行中"), t("Failed", "失败"), t("Recent", "最近会话")][i] +
          " · " +
          group.length,
      );
      for (const s of group) {
        const button = document.createElement("button");
        button.className = "session";
        main.append(button);
        const last = s.steps.at(-1),
          req = s.requests ?? [],
          stats = speedStats(req);
        const turn = s.steps
          .slice()
          .reverse()
          .find((v) => v.kind === "turn");
        const ms = s.running && turn?.timestamp ? now - turn.timestamp : turn?.duration;
        button.dataset.state = last?.status ?? "";
        button.title = name(s);
        button.onclick = () => inspect(s.id);
        node("em", s.running ? names.running : last ? names[last.status] : "", button);
        node("b", (s.selected ? "● " : "") + name(s), button);
        node(
          "small",
          [turn?.model ?? req.at(-1)?.model, ms != null ? format(Math.max(ms, 0)) : null]
            .filter(Boolean)
            .join(" · "),
          button,
        );
        const tokens = req.reduce((n, r) => n + r.input + r.cacheRead + r.cacheWrite + r.output, 0);
        const p = s.pending;
        const streaming = p && p.sampledAt > p.startedAt;
        node(
          "small",
          (p
            ? "≈ " + (tokens + p.output).toLocaleString()
            : req.length
              ? tokens.toLocaleString()
              : "—") +
            " tokens · " +
            (streaming
              ? "≈ " + rate((1000 * p.output) / (p.sampledAt - p.startedAt))
              : rate(stats.effective)) +
            " · " +
            pct(stats.cache) +
            t(" hit", " 命中"),
          button,
        );
      }
    });
    if (spans.length) {
      axis(t("Requests · Last 60 s", "请求瀑布图 · 最近 60 秒"));
      for (const span of spans.slice(0, 64)) {
        const s = rows.find((s) => s.id === span.id)!;
        const line = document.createElement("button");
        main.append(line);
        line.className = "call";
        line.onclick = () => inspect(s.id);
        line.title =
          name(s) +
          " · " +
          (span.index === null ? t("Live", "实时") : "#" + span.index) +
          " · " +
          new Date(span.start).toLocaleTimeString();
        node("span", name(s), line);
        const track = node("span", "", line);
        track.className = "track";
        const bar = node("i", "", track);
        const start = Math.max(from, span.start);
        bar.style.marginLeft = (100 * (start - from)) / 60000 + "%";
        bar.style.width = (100 * (Math.min(span.end, until) - start)) / 60000 + "%";
        if (span.index !== null) bar.style.background = "var(--secondary)";
        node("em", format(span.end - span.start), line);
      }
    }
    for (const provider of [true, false]) {
      if (!requests.length) break;
      axis(provider ? t("Providers", "供应商") : t("Models by provider", "供应商与模型"));
      const groups = new Map<string, typeof requests>();
      for (const r of requests) {
        const key = (provider ? r.model?.split("/")[0] : r.model) ?? t("Unknown", "未知");
        const group = groups.get(key) ?? [];
        group.push(r);
        groups.set(key, group);
      }
      for (const [key, group] of groups) {
        const v = speedStats(group);
        datum(key + " · " + group.length, rate(v.effective) + " · " + pct(v.cache));
      }
    }
    node(
      "p",
      t(
        "Latest 128 measured requests per chat. Throughput spreads output over each request and samples live estimates in 2 s buckets. The chart stops at the last request when idle.",
        "每个会话取最近 128 次有效请求。吞吐量按请求时长分摊输出，进行中的请求使用估算值，每 2 秒一格。空闲时停在最近一次活动。",
      ),
    );
    status.textContent = running.length ? t("● Live", "● 实时") : t("Snapshot", "快照");
    status.dataset.live = String(!!running.length);
    detail.textContent =
      rows.filter((s) => s.pending).length + t(" in flight", " 个模型请求进行中");
    summary.textContent = requests.length + t(" measured", " 次有效请求");
    if (running.length) timer = window.setTimeout(render, 1000);
  }
  let previousId = "";
  function render() {
    window.clearTimeout(timer);
    const current = choose(rows, sessionId);
    if (current?.id !== previousId) {
      selected = turnId = 0;
      previousId = current?.id ?? "";
      if (tab !== -1) main.scrollTop = 0;
    }
    overview.setAttribute("aria-pressed", String(tab === -1));
    round.hidden = tab < 0 || tab >= 2;
    sessions.hidden = !!binding;
    tabs.forEach((el, i) => el.setAttribute("aria-pressed", String(tab === i)));
    const scroll = main.scrollTop,
      focus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement.dataset.call
          : undefined;
    main.replaceChildren();
    detail.textContent = summary.textContent = status.textContent = "";
    if (!current) {
      node("p", t("Open a chat to inspect its activity.", "打开会话查看执行活动。"));
      round.replaceChildren();
      return;
    }
    if (tab === -1) {
      renderOverview();
      main.scrollTop = scroll;
      return;
    }
    const list = turns(current.steps);
    const group = list.find((g) => g[0].seq === turnId) ?? list.at(-1) ?? [];
    if (group[0]?.seq !== turnId) turnId = 0;
    const options = [
      new Option(t("Latest", "最新"), "0"),
      ...list
        .slice(0, -1)
        .reverse()
        .map((g) => new Option(t("Turn #", "轮次 #") + g[0].seq, String(g[0].seq))),
    ];
    if (round.length !== options.length || round.options[1]?.value !== options[1]?.value)
      round.replaceChildren(...options);
    round.value = String(turnId);
    round.disabled = tab >= 2 || list.length < 2;
    const { items, timed, extent } = trace(group, Date.now());
    const tools = items.filter((i) => i.step.kind !== "turn" && i.step.kind !== "subagent");
    const active = items.find((i) => i.step.call === selected) ?? items[0];
    const live = current.running && (!turnId || tab >= 2);
    status.dataset.live = String(live);
    status.textContent = live ? t("● Live", "● 实时") : t("Snapshot", "快照");
    detail.textContent = name(current) + " · " + (group[0]?.model ?? current.id.slice(-8));
    summary.textContent =
      tools.length +
      t(" calls", " 次调用") +
      " · " +
      tools.filter((i) => i.step.status === "failed").length +
      t(" failed", " 次失败");
    if (tab === 4) {
      const rows = current.requests ?? [];
      const speed = (n: number | null) =>
        n === null ? "—" : n.toLocaleString(undefined, { maximumFractionDigits: 1 }) + " t/s";
      const ms = (n: number | null | undefined) => (n == null ? "—" : format(n));
      const pct = (n: number | null) => (n === null ? "—" : n.toFixed(1) + "%");
      const effective = t("Effective", "整体速度"),
        generation = t("Generation ≈", "生成速度 ≈"),
        hit = t("Cache hit", "缓存命中率");
      const axis = (text: string) => (node("div", text).className = "axis");
      const s = speedStats(rows);
      detail.textContent = t("Current branch · Latest 128", "当前分支 · 最近 128 次");
      summary.textContent = rows.length + t(" requests", " 次请求");
      if (!rows.length) node("p", t("No measured requests yet.", "暂无可用的请求统计。"));
      else {
        const grid = node("div", "");
        grid.className = "metrics";
        for (const [key, val] of [
          [effective, speed(s.effective)],
          [generation, speed(s.generation)],
          [hit, pct(s.cache)],
          [t("Avg TTFT", "平均首包"), ms(s.avg)],
          ["TTFT P50", ms(s.p50)],
          ["TTFT P95", ms(s.p95)],
        ]) {
          const cell = node("div", "", grid);
          node("span", key, cell);
          node("b", val, cell);
        }
        node(
          "p",
          t("Timed / streamed / TTFT", "整体 / 生成 / 首包样本") +
            " · " +
            [s.timed, s.streamed, s.observed].join(" / "),
        );
        if (!s.observed)
          node(
            "p",
            t(
              "TTFT needs live stream timing. Older requests may only have total duration.",
              "首包时间需要实时采集，历史请求可能只有总耗时。",
            ),
          );
        if (s.timed) {
          axis(t("Effective speed · Oldest to newest", "整体速度 · 从旧到新"));
          const bars = node("div", "");
          bars.className = "bars";
          const points = rows.map((r) => speedStats([r]).effective);
          const max = Math.max(...points.map((n) => n ?? 0)) || 1;
          points.forEach((v, i) => {
            const bar = node("i", "", bars);
            bar.style.height = v === null ? "2px" : Math.max(2, (v / max) * 100) + "%";
            if (v === null) bar.style.background = "var(--rule)";
            bar.title = "#" + rows[i].index + " · " + speed(v);
          });
        }
        function section(id: string, name: string, badge: string) {
          const d = document.createElement("details");
          main.append(d);
          const key = current!.id + ":" + id;
          d.open = expanded.has(key);
          d.ontoggle = () => {
            if (d.isConnected) {
              if (d.open) expanded.add(key);
              else expanded.delete(key);
            }
          };
          const title = node("summary", "", d);
          node("strong", badge, title);
          node("span", name, title);
          return d;
        }
        for (const provider of [true, false]) {
          axis(provider ? t("Providers", "供应商") : t("Models by provider", "供应商与模型"));
          const groups = new Map<string, typeof rows>();
          for (const r of rows) {
            const key = (provider ? r.model?.split("/")[0] : r.model) ?? t("Unknown", "未知");
            const g = groups.get(key) ?? [];
            g.push(r);
            groups.set(key, g);
          }
          for (const [name, g] of groups) {
            const a = speedStats(g);
            const d = section(String(provider) + name, name + " · " + g.length, speed(a.effective));
            datum(generation, speed(a.generation), d);
            datum(
              "TTFT · " + t("Avg / P50 / P95", "平均 / P50 / P95"),
              [a.avg, a.p50, a.p95].map(ms).join(" / "),
              d,
            );
            datum(hit, pct(a.cache), d);
          }
        }
        axis(t("Requests · Effective / TTFT / Hit", "请求 · 整体速度 / 首包 / 命中率"));
        const triggers = {
          first: t("First", "首次"),
          follow: t("Follow-up", "追问"),
          tool: t("After tool", "工具后"),
          other: t("Other", "其他"),
        };
        for (const r of rows.slice().reverse()) {
          const a = speedStats([r]);
          const d = section(
            "#" + r.index,
            "#" +
              r.index +
              " " +
              triggers[r.trigger] +
              (r.truncated ? t(" · Output limit", " · 输出截断") : ""),
            [speed(a.effective), ms(a.avg), pct(a.cache)].join(" · "),
          );
          datum(t("Model", "模型"), r.model ?? "—", d);
          datum(generation, speed(a.generation), d);
          datum(t("Duration", "总耗时"), ms(r.durationMs), d);
          datum(t("Input / Output", "未缓存输入 / 输出"), r.input + " / " + r.output, d);
          datum(t("Cache read / write", "缓存读 / 写"), r.cacheRead + " / " + r.cacheWrite, d);
        }
        node(
          "p",
          t(
            "Effective speed includes waiting. Generation estimates tokens after the first text, reasoning or tool argument chunk. Batched chunks can inflate this estimate.",
            "整体速度包含等待。生成速度从首个文本、推理或工具参数包开始估算，批量返回可能使估值偏高。",
          ),
        );
      }
    } else if (tab === 3) {
      const requests = current.requests ?? [];
      const labels = {
        first: t("First", "首次"),
        tool: t("After tool", "工具后"),
        follow: t("Follow-up", "追问"),
        other: t("Other", "其他"),
      };
      const stats = cacheStats(requests);
      const percent = (rate: number | null) => (rate === null ? "—" : rate.toFixed(2) + "%");
      summary.textContent = requests.length + t(" requests", " 次请求");
      detail.textContent = requests.at(-1)?.model ?? "";
      if (!requests.length) node("p", t("No measured requests yet.", "暂无可用的请求统计。"));
      else {
        node(
          "p",
          t(
            "Input tokens · Latest 128 measured requests on this branch",
            "输入 Token · 当前分支最近 128 次有效请求",
          ),
        );
        datum(t("Cache hit rate", "缓存命中率"), percent(stats.rate));
        datum(
          t("Read / uncached (incl. writes)", "命中 / 未命中（含写入）"),
          stats.read.toLocaleString() + " / " + stats.fresh.toLocaleString(),
        );
        for (const trigger of Object.keys(labels) as (keyof typeof labels)[]) {
          const group = requests.filter((r) => r.trigger === trigger);
          if (group.length)
            datum(labels[trigger] + " · " + group.length, percent(cacheStats(group).rate));
        }
        node("div", t("Requests · Newest first", "请求 · 最新在前")).className = "axis";
        for (const row of requests.slice().reverse()) {
          const { rate, read, fresh } = cacheStats([row]);
          const line = node("div", "");
          line.className = "call";
          line.title = [
            row.model,
            read + t(" read", " 命中"),
            fresh + t(" uncached", " 未命中"),
            row.durationMs === undefined ? "" : format(row.durationMs),
          ]
            .filter(Boolean)
            .join(" · ");
          node(
            "span",
            "#" +
              row.index +
              " " +
              labels[row.trigger] +
              (row.truncated ? t(" · Output limit", " · 输出截断") : ""),
            line,
          );
          const track = node("span", "", line);
          track.className = "track";
          if (rate) node("i", "", track).style.width = rate + "%";
          node("em", percent(rate), line);
        }
      }
    } else if (tab === 2) {
      const { context: c, usage: u } = current;
      node("p", t("Latest session totals · all turns", "会话累计用量 · 全部轮次"));
      datum(
        t("Context", "上下文"),
        c && c.tokens !== null && c.contextWindow
          ? c.tokens.toLocaleString() + " / " + c.contextWindow.toLocaleString()
          : "—",
      );
      if (u) {
        datum(t("Input", "输入"), u.input.toLocaleString());
        datum(t("Output", "输出"), u.output.toLocaleString());
        datum(t("Cache read", "缓存读取"), u.cacheRead.toLocaleString());
        datum(t("Cache write", "缓存写入"), u.cacheWrite.toLocaleString());
        datum(t("Total", "合计"), u.total.toLocaleString());
      } else node("p", t("Session totals unavailable.", "暂无会话统计。"));
      summary.textContent = c?.compacting ? t("Compacting", "压缩中") : "Tokens";
      detail.textContent = current.steps.at(-1)?.model ?? "";
    } else if (tab === 1) {
      const stats = new Map<
        string,
        { count: number; failed: number; ms: number; known: boolean }
      >();
      for (const { step, elapsed } of tools) {
        const name = label(step),
          row = stats.get(name) ?? { count: 0, failed: 0, ms: 0, known: true };
        row.count++;
        if (step.status === "failed") row.failed++;
        row.ms += elapsed ?? 0;
        row.known &&= elapsed !== undefined;
        stats.set(name, row);
      }
      if (!stats.size) node("p", t("No tool calls this turn.", "本轮暂无工具调用。"));
      for (const [name, s] of stats)
        datum(
          name,
          s.count +
            "× · " +
            (s.known ? format(s.ms) : "—") +
            (s.failed ? " · " + s.failed + t(" failed", " 次失败") : ""),
        );
    } else {
      const axis = node("div", "");
      axis.className = "axis";
      node(
        "span",
        timed
          ? t("Elapsed", "经过时间")
          : t("Event order · timing unavailable", "事件顺序 · 无计时数据"),
        axis,
      );
      node("span", timed ? format(extent) : group.length + t(" events", " 个事件"), axis);
      for (const { step: s, start, span, elapsed } of items) {
        const b = document.createElement("button");
        b.className = "call";
        b.dataset.call = String(s.call);
        b.dataset.kind = s.kind;
        b.dataset.status = s.status;
        b.setAttribute("aria-pressed", String(active?.step.call === s.call));
        const title = (s.worker ? "↳ #" + s.worker + " " : "") + label(s);
        b.title = title + " · " + names[s.status];
        node("span", title, b);
        const track = node("div", "", b);
        track.className = "track";
        const bar = node("i", "", track);
        bar.style.marginLeft = (start / extent) * 100 + "%";
        bar.style.width = (span / extent) * 100 + "%";
        node("em", elapsed === undefined ? names[s.status] : format(elapsed), b);
        b.onclick = () => {
          selected = s.call;
          render();
        };
        main.append(b);
        if (focus === String(s.call)) b.focus({ preventScroll: true });
      }
      if (active && selected)
        detail.textContent =
          label(active.step) +
          " · " +
          names[active.step.status] +
          (active.step.timestamp !== undefined
            ? " · " + new Date(active.step.timestamp).toLocaleTimeString()
            : "");
    }
    main.scrollTop = scroll;
    if (live && tab < 2) timer = window.setTimeout(render, 500);
  }
  tabs.forEach((el, i) =>
    el.addEventListener("click", () => {
      tab = i;
      main.scrollTop = 0;
      render();
    }),
  );
  sessions.onchange = () => {
    sessionId = sessions.value;
    if (tab === -1) tab = 0;
    main.scrollTop = 0;
    turnId = selected = 0;
    render();
  };
  round.onchange = () => {
    turnId = Number(round.value);
    selected = 0;
    render();
  };
  const sub = await ctx.capabilities.agent
    ?.onActivity((next) => {
      if (binding?.sessionId && rows[0] && retainSnapshot(rows[0], next[0])) return;
      rows = binding ? next : recent(rows, next, sessionId);
      if (!binding) {
        if (sessionId && !rows.some((s) => s.id === sessionId)) sessionId = "";
        const target = choose(rows, "");
        const options = [
          ["", t("Follow", "跟随") + " · " + (target ? name(target) : "—")],
          ...rows.map((s) => [s.id, t("Lock", "锁定") + " · " + name(s)]),
        ];
        if (
          sessions.length !== options.length ||
          options.some(
            ([id, text], i) =>
              sessions.options[i]?.value !== id || sessions.options[i]?.text !== text,
          )
        )
          sessions.replaceChildren(...options.map(([id, text]) => new Option(text, id)));
        sessions.value = sessionId;
      }
      render();
    })
    .catch(() => undefined);
  if (!sub)
    node("p", t("Enable activity observation for this Space.", "请为本空间启用活动观察权限。"));
  return {
    dispose() {
      window.clearTimeout(timer);
      sub?.dispose();
    },
  };
};
export default mount;
