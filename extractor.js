export const TARGETS = [
  {
    id: "chatgpt-codex",
    label: "ChatGPT Codex Usage",
    pageUrl: "https://chatgpt.com/codex/settings/usage",
    responseUrlPatterns: [
      "/codex/settings/usage",
      "/backend-api/",
      "/api/",
      "/settings/"
    ],
    jsonHints: [
      "5h",
      "limit",
      "usage",
      "weekly",
      "remaining",
      "codex",
      "quota",
      "reset",
      "window",
      "allowance"
    ],
    domFallbackSelectors: [
      "[data-testid*='codex']",
      "[data-testid*='usage']",
      "[data-testid*='limit']",
      "main"
    ]
  },
  {
    id: "platform-usage",
    label: "Platform Usage",
    pageUrl: "https://platform.openai.com/usage",
    responseUrlPatterns: [
      "/usage",
      "/billing",
      "/dashboard/"
    ],
    jsonHints: [
      "limit",
      "usage",
      "remaining",
      "hard_limit_usd",
      "total_usage",
      "credit"
    ],
    domFallbackSelectors: [
      "[data-testid*='usage']",
      "main"
    ]
  }
];

function walk(value, visit, path = []) {
  if (value === null || value === undefined) {
    return;
  }

  visit(value, path);

  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, visit, path.concat(String(index))));
    return;
  }

  if (typeof value === "object") {
    Object.entries(value).forEach(([key, nested]) => {
      walk(nested, visit, path.concat(key));
    });
  }
}

function isInterestingKey(path, hints) {
  const joined = path.join(".").toLowerCase();
  return hints.some((hint) => joined.includes(hint));
}

function normalizePrimitive(value) {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return null;
}

export function extractUsageSnapshot(payload, target) {
  const matches = [];

  walk(payload, (value, path) => {
    if (!isInterestingKey(path, target.jsonHints)) {
      return;
    }

    const primitive = normalizePrimitive(value);
    if (primitive !== null) {
      matches.push({
        path: path.join("."),
        value: primitive
      });
    }
  });

  return {
    type: "network",
    targetId: target.id,
    label: target.label,
    extractedAt: new Date().toISOString(),
    matches,
    summary: summarizeSnapshot(payload, target)
  };
}

export function extractDomSnapshot(target) {
  const snippets = [];

  for (const selector of target.domFallbackSelectors) {
    const nodes = Array.from(document.querySelectorAll(selector)).slice(0, 10);
    for (const node of nodes) {
      const text = node.textContent?.replace(/\s+/g, " ").trim();
      if (!text) {
        continue;
      }
      if (target.jsonHints.some((hint) => text.toLowerCase().includes(hint))) {
        snippets.push({
          selector,
          text: text.slice(0, 400)
        });
      }
    }
  }

  return {
    type: "dom",
    targetId: target.id,
    label: target.label,
    extractedAt: new Date().toISOString(),
    snippets
  };
}

export function findTargetByUrl(url) {
  return TARGETS.find((target) => url.startsWith(target.pageUrl));
}

export function isRelevantResponse(url, target) {
  return target.responseUrlPatterns.some((pattern) => url.toLowerCase().includes(pattern.toLowerCase()));
}

function secondsToHuman(seconds) {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) {
    return null;
  }

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  const parts = [];
  if (days > 0) {
    parts.push(`${days}d`);
  }
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  if (minutes > 0 || parts.length === 0) {
    parts.push(`${minutes}m`);
  }
  return parts.join(" ");
}

function epochToIso(epochSeconds) {
  if (typeof epochSeconds !== "number" || Number.isNaN(epochSeconds)) {
    return null;
  }

  return new Date(epochSeconds * 1000).toISOString();
}

function summarizeWindow(windowData, label) {
  if (!windowData || typeof windowData !== "object") {
    return null;
  }

  const windowSeconds = windowData.limit_window_seconds;
  const usedPercent = windowData.used_percent;
  const resetAfterSeconds = windowData.reset_after_seconds;
  const resetAt = windowData.reset_at;

  return {
    label,
    usedPercent: typeof usedPercent === "number" ? usedPercent : null,
    remainingPercent: typeof usedPercent === "number" ? 100 - usedPercent : null,
    windowSeconds: typeof windowSeconds === "number" ? windowSeconds : null,
    windowLabel: secondsToHuman(windowSeconds),
    resetAfterSeconds: typeof resetAfterSeconds === "number" ? resetAfterSeconds : null,
    resetAfterLabel: secondsToHuman(resetAfterSeconds),
    resetAtEpoch: typeof resetAt === "number" ? resetAt : null,
    resetAtIso: epochToIso(resetAt)
  };
}

function summarizeRateLimit(rateLimit, label, windowLabels) {
  if (!rateLimit || typeof rateLimit !== "object") {
    return null;
  }

  return {
    label,
    allowed: rateLimit.allowed === true,
    limitReached: rateLimit.limit_reached === true,
    primaryWindow: summarizeWindow(rateLimit.primary_window, windowLabels.primary),
    secondaryWindow: summarizeWindow(rateLimit.secondary_window, windowLabels.secondary)
  };
}

function summarizeSnapshot(payload, target) {
  if (target.id !== "chatgpt-codex" || !payload || typeof payload !== "object") {
    return null;
  }

  return {
    codex: summarizeRateLimit(payload.rate_limit, "Codex", {
      primary: "5h window",
      secondary: "Weekly window"
    }),
    codeReview: summarizeRateLimit(payload.code_review_rate_limit, "Code review", {
      primary: "Weekly window",
      secondary: "Secondary window"
    }),
    credits: payload.credits && typeof payload.credits === "object"
      ? {
          unlimited: payload.credits.unlimited === true
        }
      : null
  };
}
