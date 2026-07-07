const params = new URLSearchParams(location.search);
const ruleId = Number(params.get("id"));

const ruleNameEl = document.getElementById("ruleName");
const ruleSubEl = document.getElementById("ruleSub");
const passwordInput = document.getElementById("passwordInput");
const errorEl = document.getElementById("error");
const unlockBtn = document.getElementById("unlockBtn");
const cancelBtn = document.getElementById("cancelBtn");

let currentRule = null;

getStorage().then(({ rules }) => {
  currentRule = rules.find((r) => r.id === ruleId) || null;
  if (!currentRule) {
    ruleNameEl.textContent = "Rule not found";
    ruleSubEl.textContent = "It may have been deleted.";
    passwordInput.disabled = true;
    unlockBtn.disabled = true;
    return;
  }
  ruleNameEl.textContent = currentRule.name;
  if (!currentRule.passwordHash) {
    ruleSubEl.textContent = "No password has been set for this rule yet - set one in the options page.";
    unlockBtn.disabled = true;
  } else {
    ruleSubEl.textContent = `Enter the password to unlock this for ${currentRule.unlockMinutes || 15} minutes.`;
  }
});

async function attemptUnlock() {
  if (!currentRule) return;
  const entered = passwordInput.value;
  if (!currentRule.passwordHash) {
    errorEl.textContent = "No password has been set for this rule yet - set one in the options page.";
    return;
  }
  const hash = await sha256Hex(entered);
  if (hash !== currentRule.passwordHash) {
    errorEl.textContent = "Incorrect password.";
    passwordInput.value = "";
    passwordInput.focus();
    return;
  }

  const unlockedUntil = Date.now() + (currentRule.unlockMinutes || 15) * 60000;
  const { unlocks } = await getStorage();
  await setStorage({ unlocks: { ...unlocks, [currentRule.id]: unlockedUntil } });
  chrome.alarms.create(`relock-${currentRule.id}`, { when: unlockedUntil });

  location.href = `https://${currentRule.host}/`;
}

unlockBtn.addEventListener("click", attemptUnlock);
passwordInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") attemptUnlock();
});
cancelBtn.addEventListener("click", () => {
  location.href = "https://www.google.com";
});
