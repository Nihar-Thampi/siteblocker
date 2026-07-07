const dot = document.getElementById("dot");
const statusText = document.getElementById("statusText");
const toggle = document.getElementById("toggle");

function render(blockingEnabled) {
  toggle.checked = blockingEnabled;
  dot.className = "dot " + (blockingEnabled ? "on" : "off");
  statusText.textContent = blockingEnabled ? "Blocking: ON" : "Blocking: OFF";
}

getStorage().then(({ blockingEnabled }) => render(blockingEnabled));

toggle.addEventListener("change", async () => {
  await setStorage({ blockingEnabled: toggle.checked });
  render(toggle.checked);
});

document.getElementById("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
