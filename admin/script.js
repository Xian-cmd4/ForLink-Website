// ForLink admin — leads manager
// Demo mode: leads are kept in this browser's localStorage so the page works
// without a backend. Replace load()/save() with fetch() calls to your API when ready.
// IMPORTANT: hiding this page behind a client-side check is not security.
// Your server must verify the admin session before sending any lead data.

const STORAGE_KEY = "forlink_admin_leads";
const STATUSES = ["New", "Contacted", "Quoted", "Won", "Lost"];

const SEED = [
  { id: 1, name: "Maria Santos", contact: "maria@example.com", note: "Asked for a quote on Friday.", status: "New", date: "2026-12-04" },
  { id: 2, name: "Daniel Reyes", contact: "0917 555 0142", note: "Referred by a returning client.", status: "New", date: "2026-12-03" },
  { id: 3, name: "Aisha Khan", contact: "aisha@example.com", note: "Wants a demo for her team of 6.", status: "Contacted", date: "2026-12-01" },
  { id: 4, name: "Lito Ramos", contact: "lito@example.com", note: "Comparing us with two other options.", status: "Quoted", date: "2026-11-28" },
  { id: 5, name: "Grace Lim", contact: "0928 555 0177", note: "Signed after the follow-up call.", status: "Won", date: "2026-11-25" },
  { id: 6, name: "Paolo Cruz", contact: "paolo@example.com", note: "Budget didn't fit this quarter.", status: "Lost", date: "2026-11-20" }
];

const $ = (id) => document.getElementById(id);
const statsEl = $("stats"), rowsEl = $("leadRows"), emptyEl = $("emptyMsg"), countEl = $("countMsg");
const searchEl = $("search"), filterEl = $("statusFilter");
const dialog = $("leadDialog"), form = $("leadForm");
const nameEl = $("leadName"), contactEl = $("leadContact"), noteEl = $("leadNote"), statusEl = $("leadStatus");

let leads = load();
let query = "";
let filter = "All";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch (e) { /* storage unavailable or corrupted: fall back to demo data */ }
  return SEED.map((l) => ({ ...l }));
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(leads)); } catch (e) { /* ignore */ }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fillStatusOptions(select, includeAll) {
  select.innerHTML = "";
  const options = includeAll ? ["All", ...STATUSES] : STATUSES;
  options.forEach((s) => {
    const o = el("option", "", includeAll && s === "All" ? "All statuses" : s);
    o.value = s;
    select.appendChild(o);
  });
}

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

function renderStats() {
  const count = (s) => leads.filter((l) => l.status === s).length;
  const items = [
    { label: "Total leads", value: leads.length, hl: true },
    { label: "New", value: count("New") },
    { label: "In progress", value: count("Contacted") + count("Quoted") },
    { label: "Won", value: count("Won") }
  ];
  statsEl.innerHTML = "";
  items.forEach((i) => {
    const card = el("div", "stat" + (i.hl ? " hl" : ""));
    card.append(el("div", "num", String(i.value)), el("div", "label", i.label));
    statsEl.appendChild(card);
  });
}

function visibleLeads() {
  const q = query.trim().toLowerCase();
  return leads
    .filter((l) => filter === "All" || l.status === filter)
    .filter((l) => !q || [l.name, l.contact, l.note].some((v) => (v || "").toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

function renderTable() {
  const list = visibleLeads();
  rowsEl.innerHTML = "";

  list.forEach((lead) => {
    const tr = el("tr");

    const who = el("td");
    who.append(el("span", "lead-name", lead.name), el("span", "lead-contact", lead.contact || "No contact added"));

    const note = el("td", "note", lead.note || "—");

    const statusTd = el("td");
    const select = el("select", "status-select");
    select.setAttribute("aria-label", "Status for " + lead.name);
    fillStatusOptions(select, false);
    select.value = lead.status;
    select.dataset.status = lead.status;
    select.addEventListener("change", () => {
      lead.status = select.value;
      save();
      render();
    });
    statusTd.appendChild(select);

    const date = el("td", "date", formatDate(lead.date));

    const actions = el("td");
    const del = el("button", "delete", "Delete");
    del.type = "button";
    del.setAttribute("aria-label", "Delete " + lead.name);
    del.addEventListener("click", () => {
      if (window.confirm("Delete " + lead.name + "? This can't be undone.")) {
        leads = leads.filter((l) => l.id !== lead.id);
        save();
        render();
      }
    });
    actions.appendChild(del);

    tr.append(who, note, statusTd, date, actions);
    rowsEl.appendChild(tr);
  });

  if (list.length === 0) {
    emptyEl.hidden = false;
    emptyEl.textContent = leads.length === 0
      ? "No leads yet. Select Add lead to create the first one."
      : "No leads match your search. Try a different word or status.";
  } else {
    emptyEl.hidden = true;
  }
  countEl.textContent = "Showing " + list.length + " of " + leads.length + (leads.length === 1 ? " lead" : " leads");
}

function render() {
  renderStats();
  renderTable();
}

// Search and filter
searchEl.addEventListener("input", () => { query = searchEl.value; renderTable(); });
filterEl.addEventListener("change", () => { filter = filterEl.value; renderTable(); });

// Add lead dialog
function setNameError(message) {
  nameEl.closest(".field").classList.toggle("invalid", Boolean(message));
  $("leadNameError").textContent = message;
}

$("addBtn").addEventListener("click", () => {
  form.reset();
  statusEl.value = "New";
  setNameError("");
  dialog.showModal();
  nameEl.focus();
});

$("cancelBtn").addEventListener("click", () => dialog.close());

nameEl.addEventListener("input", () => { if (nameEl.value.trim()) setNameError(""); });

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!nameEl.value.trim()) {
    setNameError("Enter the lead's name.");
    nameEl.focus();
    return;
  }
  leads.push({
    id: Date.now(),
    name: nameEl.value.trim(),
    contact: contactEl.value.trim(),
    note: noteEl.value.trim(),
    status: statusEl.value,
    date: new Date().toISOString().slice(0, 10)
  });
  save();
  dialog.close();
  render();
});

// Reset demo data
$("resetBtn").addEventListener("click", () => {
  if (window.confirm("Replace all leads with the demo data?")) {
    leads = SEED.map((l) => ({ ...l }));
    save();
    render();
  }
});

// Init
fillStatusOptions(filterEl, true);
fillStatusOptions(statusEl, false);
render();
