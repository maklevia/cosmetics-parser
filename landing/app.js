if (!window.LANDING_CONFIG) {
  throw new Error("Landing config is missing. Load config.js before app.js.");
}

const CONFIG = {
  timeoutMs: 3000,
  ...window.LANDING_CONFIG,
};

const isLocal = ["localhost", "127.0.0.1", "::1"].includes(
  window.location.hostname,
);

if (isLocal) {
  CONFIG.appUrl = "http://localhost:5173/";
  CONFIG.healthUrl = "http://localhost:3001/health";
}

const elements = {
  card: document.querySelector("#demo-card"),
  dot: document.querySelector("#status-dot"),
  status: document.querySelector("#status-text"),
  retry: document.querySelector("#retry"),
  link: document.querySelector("#demo-link"),
  offlineNote: document.querySelector("#offline-note"),
};

const STATUS_LABELS = {
  checking: "Checking demo status…",
  online: "Demo is online",
  offline: "Demo is offline",
};

let activeCheck = 0;

function renderStatus(state) {
  const isOffline = state === "offline";

  elements.dot.dataset.state = state;
  elements.status.textContent = STATUS_LABELS[state];
  elements.offlineNote.hidden = !isOffline;
  elements.card.classList.toggle("is-offline", isOffline);
  elements.link.setAttribute("aria-disabled", String(isOffline));
  elements.link.tabIndex = isOffline ? -1 : 0;
}

async function checkDemo() {
  const checkId = ++activeCheck;

  renderStatus("checking");
  elements.retry.disabled = true;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    CONFIG.timeoutMs,
  );

  try {
    const response = await fetch(CONFIG.healthUrl, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (checkId === activeCheck) {
      renderStatus(response.ok ? "online" : "offline");
    }
  } catch {
    if (checkId === activeCheck) {
      renderStatus("offline");
    }
  } finally {
    window.clearTimeout(timeoutId);

    if (checkId === activeCheck) {
      elements.retry.disabled = false;
    }
  }
}

elements.link.href = CONFIG.appUrl;

elements.retry.addEventListener("click", checkDemo);

elements.link.addEventListener("click", (event) => {
  if (elements.link.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
  }
});

document.addEventListener("visibilitychange", () => {
  if (
    document.visibilityState === "visible" &&
    elements.dot.dataset.state === "offline"
  ) {
    checkDemo();
  }
});

if (!isLocal && CONFIG.appUrl.includes("example.com")) {
  console.warn(
    "Landing config still uses placeholder URLs. Update CONFIG in app.js.",
  );
}

checkDemo();
