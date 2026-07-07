const rulesBody = document.getElementById("rulesBody");
const addForm = document.getElementById("addForm");

async function render() {
  const { rules } = await getStorage();
  rulesBody.innerHTML = "";

  if (rules.length === 0) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td colspan="5" class="empty-hint">No rules yet - add one below.</td>`;
    rulesBody.appendChild(tr);
    return;
  }

  for (const rule of rules) {
    const tr = document.createElement("tr");

    const enabledTd = document.createElement("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = rule.enabled;
    checkbox.addEventListener("change", () => updateRule(rule.id, { enabled: checkbox.checked }));
    enabledTd.appendChild(checkbox);

    const nameTd = document.createElement("td");
    nameTd.appendChild(textInput(rule.name, (v) => updateRule(rule.id, { name: v })));

    const hostTd = document.createElement("td");
    hostTd.appendChild(textInput(rule.host, (v) => updateRule(rule.id, { host: v })));

    const pathTd = document.createElement("td");
    pathTd.appendChild(textInput(rule.pathContains, (v) => updateRule(rule.id, { pathContains: v })));

    const actionsTd = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.textContent = "Delete";
    delBtn.className = "danger";
    delBtn.addEventListener("click", () => deleteRule(rule.id));
    actionsTd.appendChild(delBtn);

    tr.append(enabledTd, nameTd, hostTd, pathTd, actionsTd);
    rulesBody.appendChild(tr);
  }
}

function textInput(value, onCommit) {
  const input = document.createElement("input");
  input.type = "text";
  input.value = value || "";
  input.addEventListener("change", () => onCommit(input.value.trim()));
  return input;
}

async function updateRule(id, patch) {
  const { rules } = await getStorage();
  const next = rules.map((r) => (r.id === id ? { ...r, ...patch } : r));
  await setStorage({ rules: next });
}

async function deleteRule(id) {
  const { rules } = await getStorage();
  await setStorage({ rules: rules.filter((r) => r.id !== id) });
  render();
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nameInput = document.getElementById("newName");
  const hostInput = document.getElementById("newHost");
  const pathInput = document.getElementById("newPath");

  const host = hostInput.value.trim().toLowerCase();
  if (!host) {
    hostInput.focus();
    return;
  }

  const { rules, nextId } = await getStorage();
  const newRule = {
    id: nextId,
    name: nameInput.value.trim() || host,
    host,
    pathContains: pathInput.value.trim(),
    enabled: true,
  };
  await setStorage({ rules: [...rules, newRule], nextId: nextId + 1 });

  nameInput.value = "";
  hostInput.value = "";
  pathInput.value = "";
  render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.rules) render();
});

render();
