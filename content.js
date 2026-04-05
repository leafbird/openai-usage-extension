const HOOK_ID = "openai-usage-inspector-hook";

function injectPageHook() {
  if (document.getElementById(HOOK_ID)) {
    return;
  }

  const script = document.createElement("script");
  script.id = HOOK_ID;
  script.type = "module";
  script.src = chrome.runtime.getURL("page-hook.js");
  (document.head || document.documentElement).appendChild(script);
}

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== window.location.origin) {
    return;
  }

  if (event.data?.source !== "openai-usage-inspector") {
    return;
  }

  chrome.runtime.sendMessage({
    type: "PAGE_EVENT",
    payload: event.data
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING") {
    sendResponse({
      ok: true,
      href: window.location.href
    });
    return;
  }

  if (message?.type === "SCRAPE_NOW") {
    window.dispatchEvent(new Event("visibilitychange"));
    sendResponse({ ok: true });
  }
});

injectPageHook();
