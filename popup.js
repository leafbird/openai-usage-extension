function formatSnapshot(snapshot) {
  if (!snapshot) {
    return "No snapshot yet.";
  }

  if (snapshot.summary) {
    return JSON.stringify(snapshot.summary, null, 2);
  }

  if (snapshot.type === "network") {
    return JSON.stringify(snapshot.matches, null, 2);
  }

  return JSON.stringify(snapshot.snippets, null, 2);
}

function render(state) {
  const app = document.getElementById("app");
  app.innerHTML = "";

  for (const target of state.targets) {
    const snapshot = state.snapshots[target.id];
    const wrapper = document.createElement("section");
    wrapper.className = "target";

    const title = document.createElement("strong");
    title.textContent = target.label;
    wrapper.appendChild(title);

    const button = document.createElement("button");
    button.textContent = "Refresh";
    button.addEventListener("click", async () => {
      await chrome.runtime.sendMessage({
        type: "REFRESH_TARGET",
        targetId: target.id
      });
      await load();
    });
    wrapper.appendChild(document.createTextNode(" "));
    wrapper.appendChild(button);

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = snapshot
      ? `${snapshot.type} snapshot at ${snapshot.extractedAt}`
      : `Target page: ${target.pageUrl}`;
    wrapper.appendChild(meta);

    const pre = document.createElement("pre");
    pre.textContent = formatSnapshot(snapshot);
    wrapper.appendChild(pre);

    app.appendChild(wrapper);
  }
}

async function load() {
  const state = await chrome.runtime.sendMessage({ type: "GET_STATE" });
  render(state);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "SNAPSHOTS_UPDATED") {
    load();
  }
});

load();
