# Agent DevTools

See which sessions are running, how long tools take and where tokens go. Requires Eidos Lite 0.44.0 or later with Plugin API 3.21.0. Desktop only.

In the plugin marketplace, search for **Agent DevTools**, install it and enable it in the Space you want to inspect. Open it from navigation and start an Agent task to see live activity.

Review the requested permissions before enabling. This plugin reads Agent activity, metrics and session titles, which may contain text from the first user message. It contributes an inspection tool and a chat skill. The tool returns only the selected panel name to the model. No network or file access is requested.

The standalone **Overview** follows chats in this window and Space. Select a session or waterfall row to lock its details. Choose Follow to track the selected main chat. The mounted page retains up to 12 closed, completed snapshots plus a locked one. Closing the view clears this memory.

The chart uses 30 two-second buckets. Peak concurrency counts overlapping model requests. Estimated throughput distributes output over each measured duration, with partial estimates through the latest live sample. Idle charts end at the last activity. The waterfall shows the latest 64 overlapping entries in the displayed minute. Provider and model totals use up to 128 measured requests per session. Failed or aborted requests lack completed usage and drop out of these totals.

Send `/plugin:eidos.agent-devtools:inspect Show the timeline` in a chat. Expand the result or open it in the sidebar. Right-click the sidebar tab to pin it. Open the standalone page from navigation to select among active sessions.

- **Timeline** shows overlapping calls on an elapsed-time axis when timestamps are available. Select a row for details. Reconstructed history without timestamps uses event order.
- **Tools** groups calls, failures and measured durations by tool within the selected turn.
- **Cache** shows input-token reuse for the latest 128 measured model requests on the current branch. Compare first requests, tool continuations and follow-ups. Hover over a request for token counts and available timing. The rate uses total cache reads divided by total input including cache reads and writes. Providers may report zero even when cache reporting is unsupported.
- **Usage** reports session totals across turns. Missing metrics appear as unavailable.
- **Performance** compares providers and models over the latest 128 measured requests on this branch. Expand rows for timing, tokens and cache details. Effective TPS divides total output by summed request seconds. Estimated generation TPS divides output after the first token by remaining seconds, excluding samples with no remaining time or tokens. TTFT measures the first nonempty text, reasoning or tool argument chunk. It is available only on hosts with live timing support and can disappear after reopening a session. Batching may inflate generation TPS. TTFT percentiles use nearest rank.

The result page follows its originating session. A mounted result can retain its last completed sample while the chat is closed. Reopening the app restores only the pinned page shortcut. The plugin does not save activity to disk or send it to the model.

## Build from source

Use Node.js 22.18 or later and the plugin tools from the Eidos Lite release tag. The standalone npm tools at 0.11.0 predate Agent contributions.

```sh
node --experimental-strip-types --test *.test.mjs
git clone --depth 1 --branch lite-v0.44.0 https://github.com/mayneyao/eidos.git ../eidos-044
(cd ../eidos-044 && pnpm install --frozen-lockfile && pnpm --filter @eidos.space/plugin-tools build)
tool=../eidos-044/packages/plugin-tools/bin/eidos-plugin.mjs
node "$tool" check . --target lite
node "$tool" pack . --out eidos.agent-devtools-0.4.3.eidos-plugin
```
