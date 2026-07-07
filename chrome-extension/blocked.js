const params = new URLSearchParams(location.search);
const ruleId = Number(params.get("id"));

getStorage().then(({ rules }) => {
  const rule = rules.find((r) => r.id === ruleId);
  document.getElementById("ruleName").textContent = rule ? rule.name : "";
});

document.getElementById("manageBtn").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
