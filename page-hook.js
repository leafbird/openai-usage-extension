import {
  extractDomSnapshot,
  extractUsageSnapshot,
  findTargetByUrl,
  isRelevantResponse
} from "./extractor.js";

const target = findTargetByUrl(window.location.href);

function publish(message) {
  window.postMessage(
    {
      source: "openai-usage-inspector",
      ...message
    },
    window.location.origin
  );
}

function tryPublishParsedResponse(url, payload) {
  if (!target || !isRelevantResponse(url, target)) {
    return;
  }

  const snapshot = extractUsageSnapshot(payload, target);
  if (snapshot.matches.length > 0) {
    publish({
      kind: "usage-snapshot",
      snapshot
    });
  }
}

function patchFetch() {
  const originalFetch = window.fetch;

  window.fetch = async (...args) => {
    const response = await originalFetch(...args);

    try {
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url;
      const cloned = response.clone();
      const contentType = cloned.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await cloned.json();
        tryPublishParsedResponse(url || response.url, data);
      }
    } catch (error) {
      publish({
        kind: "debug",
        message: `fetch parse failed: ${String(error)}`
      });
    }

    return response;
  };
}

function patchXhr() {
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__usageInspectorUrl = url;
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function patchedSend(...args) {
    this.addEventListener("load", function onLoad() {
      try {
        const contentType = this.getResponseHeader("content-type") || "";
        if (!contentType.includes("application/json")) {
          return;
        }

        const payload = JSON.parse(this.responseText);
        tryPublishParsedResponse(this.__usageInspectorUrl || this.responseURL, payload);
      } catch (error) {
        publish({
          kind: "debug",
          message: `xhr parse failed: ${String(error)}`
        });
      }
    });

    return originalSend.call(this, ...args);
  };
}

function emitDomFallback(reason) {
  if (!target) {
    return;
  }

  publish({
    kind: "usage-snapshot",
    snapshot: {
      ...extractDomSnapshot(target),
      reason
    }
  });
}

patchFetch();
patchXhr();

window.addEventListener("load", () => {
  setTimeout(() => emitDomFallback("window-load"), 2500);
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    setTimeout(() => emitDomFallback("visible"), 1000);
  }
});

publish({
  kind: "page-hook-ready",
  href: window.location.href
});
