// Shared storage schema + helpers used by background.js, options.js, popup.js.

// mode: "block" always blocks. "password" blocks until the correct password
// is entered on password.html, which then allows access for unlockMinutes.
const DEFAULT_RULES = [
  {
    id: 1,
    name: "YouTube Shorts",
    host: "youtube.com",
    pathContains: "/shorts/",
    enabled: true,
    mode: "block",
    passwordHash: null,
    unlockMinutes: 15,
  },
  {
    id: 2,
    name: "Facebook (example - disabled)",
    host: "facebook.com",
    pathContains: "",
    enabled: false,
    mode: "block",
    passwordHash: null,
    unlockMinutes: 15,
  },
  {
    id: 3,
    name: "Instagram (example - disabled)",
    host: "instagram.com",
    pathContains: "",
    enabled: false,
    mode: "block",
    passwordHash: null,
    unlockMinutes: 15,
  },
];

function getStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(
      { rules: null, blockingEnabled: true, nextId: 4, unlocks: {} },
      (data) => {
        if (data.rules === null) {
          data.rules = DEFAULT_RULES;
        }
        resolve(data);
      }
    );
  });
}

// unlocks maps rule id -> ms-since-epoch timestamp the unlock expires at.
function isUnlocked(unlocks, ruleId) {
  const until = unlocks && unlocks[ruleId];
  return typeof until === "number" && until > Date.now();
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function setStorage(values) {
  return new Promise((resolve) => {
    chrome.storage.local.set(values, resolve);
  });
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// True if `url` matches a rule's host + (optional) path-substring condition.
function urlMatchesRule(url, rule) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  const ruleHost = (rule.host || "").toLowerCase();
  if (ruleHost && host !== ruleHost && !host.endsWith("." + ruleHost)) {
    return false;
  }
  if (rule.pathContains) {
    const target = parsed.pathname + parsed.search;
    if (!target.includes(rule.pathContains)) return false;
  }
  return true;
}

function blockedPageUrl(ruleId) {
  return chrome.runtime.getURL(`blocked.html?id=${ruleId}`);
}

function passwordPageUrl(ruleId) {
  return chrome.runtime.getURL(`password.html?id=${ruleId}`);
}

// Extension-relative path (for declarativeNetRequest's redirect.extensionPath)
// of the page a locked rule should redirect to.
function interceptExtensionPath(rule) {
  const page = rule.mode === "password" ? "password.html" : "blocked.html";
  return `/${page}?id=${rule.id}`;
}

// Full chrome-extension:// URL (for chrome.tabs.update) of the same page.
function interceptPageUrl(rule) {
  return rule.mode === "password"
    ? passwordPageUrl(rule.id)
    : blockedPageUrl(rule.id);
}

// Builds a declarativeNetRequest regexFilter (RE2 syntax - no lookaround, no
// backreferences) that matches `rule.host` (and subdomains) with a real host
// boundary, so e.g. a rule for "youtube.com" never matches "notyoutube.com"
// or "youtube.com.evil.com".
//
// For path-based rules, two alternatives are needed: pathContains often
// starts with "/" (e.g. "/shorts/"), and the very first path segment
// immediately follows the host's own boundary slash - so the boundary slash
// and pathContains's leading slash are the *same* character. The first
// alternative handles pathContains appearing deeper in the path (its own
// leading slash is still available); the second handles it starting right
// at the boundary (leading slash already consumed by the boundary itself).
function buildRegexFilter(rule) {
  const hostEsc = escapeRegex(rule.host.toLowerCase());
  if (!rule.pathContains) {
    return `^https?://([a-zA-Z0-9-]+\\.)*${hostEsc}(/|$|[:?#])`;
  }
  const pathEsc = escapeRegex(rule.pathContains);
  if (rule.pathContains.startsWith("/")) {
    const strippedEsc = escapeRegex(rule.pathContains.slice(1));
    return `^https?://([a-zA-Z0-9-]+\\.)*${hostEsc}(:[0-9]+)?(?:/[^\\s]*${pathEsc}|/${strippedEsc}[^\\s]*)`;
  }
  return `^https?://([a-zA-Z0-9-]+\\.)*${hostEsc}(:[0-9]+)?/[^\\s]*${pathEsc}`;
}
