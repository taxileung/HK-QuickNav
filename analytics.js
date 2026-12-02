(() => {
  const endpoint = document.currentScript.dataset.endpoint;
  const siteOrigin = "https://taxileung.github.io";
  if (!endpoint || location.origin !== siteOrigin || !location.pathname.startsWith("/HK-QuickNav/") ||
      !globalThis.crypto?.randomUUID) {
    return;
  }

  const uuidFormat = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const browserKey = "hkquicknav-browser-id";
  let browserId = crypto.randomUUID();
  try {
    const stored = localStorage.getItem(browserKey);
    if (stored && uuidFormat.test(stored)) {
      browserId = stored;
    } else {
      localStorage.setItem(browserKey, browserId);
    }
  } catch {
    // A session ID still works if the browser blocks local storage.
  }

  let model = "";
  const modelReady = Promise.resolve().then(async () => {
    const agent = navigator.userAgentData;
    if (agent?.platform === "Android" && agent.getHighEntropyValues) {
      model = (await agent.getHighEntropyValues(["model"])).model || "";
    }
  }).catch(() => {});

  function send(event) {
    fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      referrerPolicy: "no-referrer",
      body: JSON.stringify({ ...event, browserId, model }),
    }).catch(() => {});
  }

  let submittedSearch = null;
  document.addEventListener("quicknav:search", ({ detail: { query, selected } }) => {
    const id = selected && submittedSearch?.query === query
      ? submittedSearch.id
      : crypto.randomUUID();
    submittedSearch = selected ? null : { query, id };
    send({ id, kind: "search", query, selected });
  });

  Promise.race([modelReady, new Promise((resolve) => setTimeout(resolve, 200))])
    .then(() => send({ id: crypto.randomUUID(), kind: "view" }));
})();
