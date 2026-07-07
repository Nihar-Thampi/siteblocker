importScripts("common.js");

// --- declarativeNetRequest: blocks full-page navigations before they load ---

async function rebuildDeclarativeRules() {
  const { rules, blockingEnabled, unlocks } = await getStorage();
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);

  const addRules = [];
  if (blockingEnabled) {
    for (const rule of rules) {
      if (!rule.enabled) continue;
      if (rule.mode === "password" && isUnlocked(unlocks, rule.id)) continue;
      const regexFilter = buildRegexFilter(rule);
      addRules.push({
        id: rule.id,
        priority: 1,
        condition: {
          regexFilter,
          isUrlFilterCaseSensitive: false,
          resourceTypes: ["main_frame"],
        },
        action: {
          type: "redirect",
          redirect: { extensionPath: interceptExtensionPath(rule) },
        },
      });
    }
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
}

// --- webNavigation: catches SPA in-page navigation (e.g. scrolling into a
// YouTube Short from the home feed, which updates the URL via history.
// pushState without a full page load, so declarativeNetRequest never sees a
// new main_frame request to intercept). ---

chrome.webNavigation.onHistoryStateUpdated.addListener(async (details) => {
  const { rules, blockingEnabled, unlocks } = await getStorage();
  if (!blockingEnabled) return;
  for (const rule of rules) {
    if (!rule.enabled || !rule.pathContains) continue;
    if (rule.mode === "password" && isUnlocked(unlocks, rule.id)) continue;
    if (urlMatchesRule(details.url, rule)) {
      chrome.tabs.update(details.tabId, { url: interceptPageUrl(rule) });
      return;
    }
  }
});

// A rule unlocked via password.html re-locks itself once its unlock window
// expires, via an alarm scheduled at unlock time (see password.js). Storage
// changes alone wouldn't re-trigger a rebuild once the window quietly
// passes, since nothing else touches storage at that exact moment.
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith("relock-")) refreshAll();
});

// --- badge: quick visual status without opening the popup ---

async function refreshBadge() {
  const { blockingEnabled } = await getStorage();
  chrome.action.setBadgeText({ text: blockingEnabled ? "" : "OFF" });
  chrome.action.setBadgeBackgroundColor({ color: "#dc3232" });
}

// refreshAll can be triggered concurrently from several independent events
// (top-level load, onInstalled, onStartup, storage changes all firing close
// together on first install). declarativeNetRequest.updateDynamicRules()
// isn't safe to call concurrently with itself - overlapping calls each read
// the rule list before the other has written, then collide on the same IDs.
// Chaining every call onto a single queue forces them to run one at a time.
let refreshQueue = Promise.resolve();
function refreshAll() {
  refreshQueue = refreshQueue.catch(() => {}).then(async () => {
    await rebuildDeclarativeRules();
    await refreshBadge();
  });
  return refreshQueue;
}

chrome.runtime.onInstalled.addListener(refreshAll);
chrome.runtime.onStartup.addListener(refreshAll);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") refreshAll();
});

// Runs every time the service worker wakes up, keeping dynamic rules in
// sync with storage even if they ever drifted.
refreshAll();
