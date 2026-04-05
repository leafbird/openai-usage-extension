import { TARGETS } from "./extractor.js";

const SNAPSHOT_KEY = "latestSnapshots";

async function getSnapshots() {
  const data = await chrome.storage.local.get(SNAPSHOT_KEY);
  return data[SNAPSHOT_KEY] || {};
}

async function setSnapshot(snapshot) {
  const current = await getSnapshots();
  current[snapshot.targetId] = snapshot;
  await chrome.storage.local.set({ [SNAPSHOT_KEY]: current });
  return current;
}

async function ensureTargetTab(target) {
  const tabs = await chrome.tabs.query({ url: `${target.pageUrl}*` });
  if (tabs.length > 0) {
    return tabs[0];
  }

  return chrome.tabs.create({
    url: target.pageUrl,
    active: false
  });
}

async function refreshTarget(targetId) {
  const target = TARGETS.find((item) => item.id === targetId);
  if (!target) {
    throw new Error(`Unknown target: ${targetId}`);
  }

  const tab = await ensureTargetTab(target);

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "SCRAPE_NOW" });
  } catch (_error) {
    await chrome.tabs.reload(tab.id);
  }

  return { ok: true, tabId: tab.id, target };
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.local.set({
    [SNAPSHOT_KEY]: {}
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PAGE_EVENT") {
    const payload = message.payload;
    if (payload?.kind === "usage-snapshot") {
      setSnapshot(payload.snapshot).then((snapshots) => {
        chrome.runtime.sendMessage({
          type: "SNAPSHOTS_UPDATED",
          payload: snapshots
        });
      });
    }
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === "GET_STATE") {
    getSnapshots().then((snapshots) => {
      sendResponse({
        ok: true,
        targets: TARGETS,
        snapshots
      });
    });
    return true;
  }

  if (message?.type === "REFRESH_TARGET") {
    refreshTarget(message.targetId)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
});
