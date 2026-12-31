const STORAGE_KEY = "solastack-outreach-v1";

const STATUS_LABEL = {
  not_contacted: "Not contacted yet",
  reached_out: "I reached out",
  waiting: "Waiting to hear back",
  in_conversation: "In conversation",
  demo_set: "Demo set",
  not_interested: "Not interested",
  signed: "Signed",
};

const TOUCH_LABEL = {
  called: "I called",
  emailed: "I emailed",
  they_called: "They called me",
  they_emailed: "They emailed me",
  visit: "I visited",
  demo: "Demo",
  note: "Note",
};

const SEED = [
  {
    school: "Caritas Academy",
    city: "Chandler",
    contact: "Tabitha Branscome",
    role: "Director of Administration",
    phone: "(480) 808-0557",
    email: "info@caritasacademyaz.org",
    notes: "From the sales kit. Start here in the second week of January. Put “For Tabitha Branscome” in the email subject. Then Kathy Troyer, Head of School.",
    nextDate: "2027-01-12",
  },
  {
    school: "Redeemer Christian School",
    city: "Mesa",
    contact: "Dr. Denise Monroe",
    role: "Head, from an older listing — confirm",
    phone: "(480) 962-5003",
    email: "",
    notes: "From the sales kit. Uses Sycamore for grades and Smart Tuition for payments. Ask what falls between the two systems.",
    nextDate: "2027-01-14",
  },
  {
    school: "Veritas Academy of Tucson",
    city: "Tucson",
    contact: "Thad Hardeman",
    role: "Head of School",
    phone: "(520) 576-0427",
    email: "office@vatucson.com",
    notes: "From the sales kit. Uses FACTS. Ask for last year’s full FACTS bill. Propose spring prep and an August switch.",
    nextDate: "2027-01-15",
  },
  {
    school: "Logos Christian Academy",
    city: "Casa Grande",
    contact: "",
    role: "Confirm the head",
    phone: "(520) 421-1220",
    email: "office@logosclassical.org",
    notes: "From the sales kit. Head of school was not confirmed. Most families use scholarships — ask how the office matches those payments to each bill.",
    nextDate: "2027-01-16",
  },
  {
    school: "Excelsior Classical Christian Academy",
    city: "Scottsdale",
    contact: "",
    role: "Confirm the head",
    phone: "",
    email: "",
    notes: "From the sales kit. Confirm the head through excelsiorclassical.com. Size is not published. Enrollment fee rises through the summer.",
    nextDate: "2027-01-19",
  },
];

const state = {
  clients: [],
  filter: "all",
  query: "",
  editingId: null,
};

const els = {
  rows: document.getElementById("rows"),
  empty: document.getElementById("empty"),
  search: document.getElementById("search"),
  filters: document.getElementById("filters"),
  dueList: document.getElementById("due-list"),
  todayCopy: document.getElementById("today-copy"),
  printMeta: document.getElementById("print-meta"),
  editor: document.getElementById("editor"),
  form: document.getElementById("editor-form"),
  editorTitle: document.getElementById("editor-title"),
  deleteBtn: document.getElementById("delete-btn"),
  logBlock: document.getElementById("log-block"),
  touchList: document.getElementById("touch-list"),
  touchDate: document.getElementById("touch-date"),
  touchKind: document.getElementById("touch-kind"),
  touchNote: document.getElementById("touch-note"),
};

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function blankClient(partial = {}) {
  return {
    id: uid(),
    school: "",
    city: "",
    contact: "",
    role: "",
    phone: "",
    email: "",
    called: false,
    emailed: false,
    theyReachedOut: false,
    wantsFollowUp: false,
    wantsDemo: false,
    nextDate: "",
    status: "not_contacted",
    notes: "",
    touches: [],
    ...partial,
  };
}

function seedClients() {
  return SEED.map((row) => blankClient({ ...row, status: "not_contacted" }));
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      state.clients = seedClients();
      save();
      return;
    }
    const parsed = JSON.parse(raw);
    state.clients = Array.isArray(parsed.clients) ? parsed.clients.map((c) => blankClient(c)) : seedClients();
  } catch {
    state.clients = seedClients();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ clients: state.clients, savedAt: new Date().toISOString() }));
}

function isDue(client, today) {
  if (!client.nextDate) return false;
  if (client.status === "not_interested" || client.status === "signed") return false;
  return client.nextDate <= today;
}

function visibleClients() {
  const today = todayISO();
  const q = state.query.trim().toLowerCase();
  return state.clients
    .filter((client) => {
      if (state.filter === "due" && !isDue(client, today)) return false;
      if (state.filter === "follow" && !client.wantsFollowUp) return false;
      if (state.filter === "demo" && !client.wantsDemo) return false;
      if (state.filter === "inbound" && !client.theyReachedOut) return false;
      if (state.filter === "waiting" && client.status !== "waiting" && client.status !== "reached_out") return false;
      if (!q) return true;
      const hay = [client.school, client.city, client.contact, client.role, client.phone, client.email, client.notes, STATUS_LABEL[client.status]]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => {
      const aDue = a.nextDate || "9999-99-99";
      const bDue = b.nextDate || "9999-99-99";
      if (aDue !== bDue) return aDue.localeCompare(bDue);
      return a.school.localeCompare(b.school);
    });
}

function mark(yes, yesLabel = "Yes") {
  return yes
    ? `<span class="mark mark-yes">${yesLabel}</span>`
    : `<span class="mark mark-no">No</span>`;
}

function dateClass(iso, today) {
  if (!iso) return "";
  if (iso < today) return "date-overdue";
  if (iso === today) return "date-today";
  return "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

function renderDue() {
  const today = todayISO();
  const horizon = addDays(today, 30);
  const due = state.clients
    .filter((client) => client.nextDate && client.status !== "not_interested" && client.status !== "signed" && client.nextDate <= horizon)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate) || a.school.localeCompare(b.school));

  els.dueList.innerHTML = "";
  if (due.length === 0) {
    els.todayCopy.textContent = "Nothing is due in the next 30 days. Set a reach-out date on a school when you know the next step.";
    return;
  }

  const overdue = due.filter((c) => c.nextDate < today).length;
  const todayCount = due.filter((c) => c.nextDate === today).length;
  const later = due.length - overdue - todayCount;
  const parts = [];
  if (overdue) parts.push(`${overdue} overdue`);
  if (todayCount) parts.push(`${todayCount} today`);
  if (later) parts.push(`${later} in the next 30 days`);
  els.todayCopy.textContent = parts.join(" · ");

  for (const client of due) {
    const li = document.createElement("li");
    li.className = client.nextDate < today ? "is-overdue" : client.nextDate === today ? "is-today" : "";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${client.school} · ${formatDate(client.nextDate)}`;
    btn.addEventListener("click", () => openEditor(client.id));
    li.append(btn);
    els.dueList.append(li);
  }
}

function renderTable() {
  const today = todayISO();
  const rows = visibleClients();
  els.rows.innerHTML = "";
  els.empty.hidden = rows.length > 0;

  for (const client of rows) {
    const tr = document.createElement("tr");
    const contactBits = [client.contact, client.role, client.city].filter(Boolean).join(" · ");
    const lastTouch = lastTouchLine(client);
    tr.innerHTML = `
      <td class="school-cell">
        <strong>${escapeHtml(client.school)}</strong>
        ${contactBits ? `<span>${escapeHtml(contactBits)}</span>` : ""}
        <span>${escapeHtml(STATUS_LABEL[client.status] || "")}</span>
      </td>
      <td class="note-cell" data-label="What I did">
        ${escapeHtml(client.notes || "—")}
        ${lastTouch ? `<span class="touch-summary">${escapeHtml(lastTouch)}</span>` : ""}
      </td>
      <td data-label="Called">${mark(client.called)}</td>
      <td data-label="Emailed">${mark(client.emailed)}</td>
      <td data-label="They reached out">${mark(client.theyReachedOut)}</td>
      <td data-label="Follow-up">${client.wantsFollowUp ? `<span class="mark mark-want">Yes</span>` : mark(false)}</td>
      <td data-label="Demo">${client.wantsDemo ? `<span class="mark mark-want">Yes</span>` : mark(false)}</td>
      <td class="${dateClass(client.nextDate, today)}" data-label="Reach out on">${escapeHtml(formatDate(client.nextDate))}</td>
      <td class="no-print"><button type="button" class="row-open">Open</button></td>
    `;
    tr.querySelector(".row-open")?.addEventListener("click", () => openEditor(client.id));
    els.rows.append(tr);
  }

  els.printMeta.textContent = `SolaStack outreach log · printed ${formatDate(today)} · ${state.clients.length} schools`;
}

function render() {
  renderDue();
  renderTable();
}

function field(name) {
  return els.form.elements.namedItem(name);
}

function fillForm(client) {
  field("school").value = client.school;
  field("city").value = client.city;
  field("contact").value = client.contact;
  field("role").value = client.role;
  field("phone").value = client.phone;
  field("email").value = client.email;
  field("called").checked = client.called;
  field("emailed").checked = client.emailed;
  field("theyReachedOut").checked = client.theyReachedOut;
  field("wantsFollowUp").checked = client.wantsFollowUp;
  field("wantsDemo").checked = client.wantsDemo;
  field("nextDate").value = client.nextDate || "";
  field("status").value = client.status || "not_contacted";
  field("notes").value = client.notes || "";
}

function syncStatus(client) {
  if (client.status === "not_interested" || client.status === "signed" || client.status === "demo_set") {
    return client.status;
  }
  if (client.theyReachedOut) return "in_conversation";
  if (client.called || client.emailed) {
    return client.status === "waiting" || client.status === "in_conversation" ? client.status : "reached_out";
  }
  return client.status || "not_contacted";
}

function lastTouchLine(client) {
  const touches = [...(client.touches || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const last = touches[0];
  if (!last) return "";
  return `${formatDate(last.date)} · ${TOUCH_LABEL[last.kind] || last.kind}${last.note ? ` — ${last.note}` : ""}`;
}

function readForm(base) {
  const next = {
    ...base,
    school: field("school").value.trim(),
    city: field("city").value.trim(),
    contact: field("contact").value.trim(),
    role: field("role").value.trim(),
    phone: field("phone").value.trim(),
    email: field("email").value.trim(),
    called: field("called").checked,
    emailed: field("emailed").checked,
    theyReachedOut: field("theyReachedOut").checked,
    wantsFollowUp: field("wantsFollowUp").checked,
    wantsDemo: field("wantsDemo").checked,
    nextDate: field("nextDate").value,
    status: field("status").value,
    notes: field("notes").value.trim(),
  };
  next.status = syncStatus(next);
  return next;
}

function renderTouches(client) {
  els.touchList.innerHTML = "";
  const touches = [...(client.touches || [])].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (touches.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No touches logged yet.";
    els.touchList.append(li);
    return;
  }
  for (const touch of touches) {
    const li = document.createElement("li");
    li.innerHTML = `<time>${escapeHtml(formatDate(touch.date))}</time><strong>${escapeHtml(TOUCH_LABEL[touch.kind] || touch.kind)}</strong>${touch.note ? ` — ${escapeHtml(touch.note)}` : ""}`;
    els.touchList.append(li);
  }
}

function openEditor(id) {
  state.editingId = id;
  const client = id ? state.clients.find((c) => c.id === id) : blankClient();
  if (!client) return;
  els.editorTitle.textContent = id ? client.school || "Edit school" : "Add a school";
  els.deleteBtn.hidden = !id;
  els.logBlock.hidden = !id;
  fillForm(client);
  if (id) renderTouches(client);
  els.touchDate.value = todayISO();
  els.touchNote.value = "";
  els.editor.showModal();
  field("school").focus();
}

function closeEditor() {
  state.editingId = null;
  els.editor.close();
}

function applyTouchFlags(client, kind) {
  if (kind === "called") client.called = true;
  if (kind === "emailed") client.emailed = true;
  if (kind === "they_called" || kind === "they_emailed") client.theyReachedOut = true;
  if (kind === "demo") client.wantsDemo = true;
  if (client.status === "not_contacted" && (kind === "called" || kind === "emailed" || kind === "visit")) {
    client.status = "reached_out";
  }
}

document.getElementById("add-btn").addEventListener("click", () => openEditor(null));
document.getElementById("close-editor").addEventListener("click", closeEditor);
document.getElementById("cancel-btn").addEventListener("click", closeEditor);

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const school = field("school").value.trim();
  if (!school) {
    field("school").focus();
    return;
  }
  if (state.editingId) {
    const index = state.clients.findIndex((c) => c.id === state.editingId);
    if (index >= 0) state.clients[index] = readForm(state.clients[index]);
  } else {
    state.clients.push(readForm(blankClient()));
  }
  save();
  closeEditor();
  render();
});

document.getElementById("add-touch").addEventListener("click", () => {
  if (!state.editingId) return;
  const client = state.clients.find((c) => c.id === state.editingId);
  if (!client) return;
  const kind = els.touchKind.value;
  const date = els.touchDate.value || todayISO();
  const note = els.touchNote.value.trim();
  client.touches = client.touches || [];
  client.touches.push({ id: uid(), date, kind, note });
  applyTouchFlags(client, kind);
  const updated = readForm(client);
  updated.touches = client.touches;
  updated.called = client.called || updated.called;
  updated.emailed = client.emailed || updated.emailed;
  updated.theyReachedOut = client.theyReachedOut || updated.theyReachedOut;
  updated.wantsDemo = client.wantsDemo || updated.wantsDemo;
  updated.status = syncStatus(updated);
  const index = state.clients.findIndex((c) => c.id === client.id);
  state.clients[index] = updated;
  save();
  fillForm(updated);
  renderTouches(updated);
  els.touchNote.value = "";
  render();
});

els.deleteBtn.addEventListener("click", () => {
  if (!state.editingId) return;
  const client = state.clients.find((c) => c.id === state.editingId);
  if (!client) return;
  if (!confirm(`Remove ${client.school} from the log?`)) return;
  state.clients = state.clients.filter((c) => c.id !== state.editingId);
  save();
  closeEditor();
  render();
});

els.search.addEventListener("input", () => {
  state.query = els.search.value;
  renderTable();
});

els.filters.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-filter]");
  if (!btn) return;
  state.filter = btn.dataset.filter;
  for (const chip of els.filters.querySelectorAll(".chip")) {
    chip.classList.toggle("is-on", chip === btn);
  }
  renderTable();
});

document.getElementById("print-btn").addEventListener("click", () => window.print());

document.getElementById("export-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ clients: state.clients }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `solastack-outreach-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-input").addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.clients)) throw new Error("missing clients");
    if (!confirm("Replace the current log with this backup?")) return;
    state.clients = parsed.clients.map((c) => blankClient(c));
    save();
    render();
  } catch {
    alert("That file is not a SolaStack outreach backup.");
  }
});

load();
render();
