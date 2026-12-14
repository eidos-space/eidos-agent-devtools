globalThis.onmessage = (e: MessageEvent<{ input: string }>) => {
  const panel = e.data.input.trim().toLowerCase();
  postMessage({
    panel:
      panel === "performance" || panel === "tps"
        ? "Performance"
        : panel === "cache"
          ? "Cache"
          : panel === "usage"
            ? "Usage"
            : panel === "tools"
              ? "Tools"
              : "Timeline",
  });
};
export {};
