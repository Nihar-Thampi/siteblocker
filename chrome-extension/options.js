const rulesContainer = document.getElementById("rulesContainer");
const addForm = document.getElementById("addForm");

async function render() {
  const { rules } = await getStorage();
  rulesContainer.innerHTML = "";

  if (rules.length === 0) {
    const p = document.createElement("p");
    p.className = "empty-hint";
    p.textContent = "No rules yet - add one below.";
    rulesContainer.appendChild(p);
    return;
  }

  for (const rule of rules) {
    rulesContainer.appendChild(buildRuleCard(rule));
  }
}

function buildRuleCard(rule) {
  const card = document.createElement("div");
  card.className = "rule-card";

  const row = document.createElement("div");
  row.className = "rule-row";

  const enabledCell = document.createElement("div");
  enabledCell.className = "checkbox-cell";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = rule.enabled;
  checkbox.title = "Enabled";
  checkbox.addEventListener("change", () => updateRule(rule.id, { enabled: checkbox.checked }));
  enabledCell.appendChild(checkbox);

  const nameCell = labeledField("Name", textInput(rule.name, (v) => updateRule(rule.id, { name: v })));
  const hostCell = labeledField("Host", textInput(rule.host, (v) => updateRule(rule.id, { host: v })));
  const pathCell = labeledField(
    "Path contains",
    textInput(rule.pathContains, (v) => updateRule(rule.id, { pathContains: v }))
  );

  const delBtn = document.createElement("button");
  delBtn.textContent = "Delete";
  delBtn.className = "danger";
  delBtn.addEventListener("click", () => deleteRule(rule.id));

  row.append(enabledCell, nameCell, hostCell, pathCell, delBtn);
  card.appendChild(row);
  card.appendChild(buildPasswordRow(rule));
  return card;
}

function buildPasswordRow(rule) {
  const row = document.createElement("div");
  row.className = "password-row";

  const modeSelect = document.createElement("select");
  for (const [value, label] of [["block", "Block"], ["password", "Password protected"]]) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    if ((rule.mode || "block") === value) opt.selected = true;
    modeSelect.appendChild(opt);
  }
  modeSelect.addEventListener("change", () => updateRule(rule.id, { mode: modeSelect.value }));

  const passwordInput = document.createElement("input");
  passwordInput.type = "password";
  passwordInput.placeholder = rule.passwordHash ? "Change password" : "Set password";
  passwordInput.disabled = (rule.mode || "block") !== "password";
  passwordInput.addEventListener("change", async () => {
    if (!passwordInput.value) return;
    const hash = await sha256Hex(passwordInput.value);
    await updateRule(rule.id, { passwordHash: hash });
    passwordInput.value = "";
    passwordInput.placeholder = "Change password";
  });

  const minutesInput = document.createElement("input");
  minutesInput.type = "number";
  minutesInput.min = "1";
  minutesInput.value = rule.unlockMinutes || 15;
  minutesInput.disabled = (rule.mode || "block") !== "password";
  minutesInput.addEventListener("change", () => {
    const minutes = Math.max(1, Number(minutesInput.value) || 15);
    updateRule(rule.id, { unlockMinutes: minutes });
  });

  row.append(
    labeledField("Mode", modeSelect),
    labeledField("Password", passwordInput),
    labeledField("Unlock minutes", minutesInput)
  );

  if ((rule.mode || "block") === "password" && !rule.passwordHash) {
    const status = document.createElement("div");
    status.className = "password-status";
    status.textContent = "No password set yet - this rule will stay locked until you set one.";
    row.appendChild(status);
  }

  return row;
}

function labeledField(labelText, inputEl) {
  const wrap = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = labelText;
  wrap.append(label, inputEl);
  return wrap;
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
    mode: "block",
    passwordHash: null,
    unlockMinutes: 15,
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
