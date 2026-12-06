/* ForLink app: lead management, tracking, follow-ups, video requests, dashboard, goals.
   Data is stored in this browser (localStorage). Use Export on the Business page to back it up. */
(function () {
'use strict';

/* ---------- constants ---------- */
const KEY = 'forlink.app.v1';
const STATUSES = [
  { id: 'new', name: 'New', color: '#6FA8FF' },
  { id: 'contacted', name: 'Contacted', color: '#F5B544' },
  { id: 'interested', name: 'Interested', color: '#A878F0' },
  { id: 'converted', name: 'Converted', color: '#2FB37A' },
  { id: 'lost', name: 'Lost', color: '#8B9BAD' }
];
const ACTIVE = ['new', 'contacted', 'interested'];
const SOURCES = ['Promo video', 'Facebook', 'Instagram', 'TikTok', 'Referral', 'Walk-in', 'Website', 'Other'];
const CHANNELS = ['Email', 'SMS', 'Call', 'Messenger', 'WhatsApp'];
const VIDEO_STEPS = ['Requested', 'Scripting', 'Filming', 'Editing', 'Delivered'];
const PACKS = [
  { id: 'showcase', name: 'Product showcase', desc: 'Show your products or services at their best, so people see exactly what they get.' },
  { id: 'story', name: 'Brand story', desc: 'Introduce who you are and why customers can trust your business.' },
  { id: 'testimonial', name: 'Customer testimonial', desc: 'Let happy customers speak for you and build credibility.' },
  { id: 'social', name: 'Short social video', desc: 'Quick clips made for Facebook, Instagram and TikTok to reach your target audience.' },
  { id: 'promo', name: 'Promo or offer ad', desc: 'Announce a sale, launch or limited offer with a clear call to action.' }
];
const GOAL_METRICS = [
  { id: 'leads', name: 'Total leads' },
  { id: 'converted', name: 'Converted customers' },
  { id: 'revenue', name: 'Revenue won' },
  { id: 'custom', name: 'Custom (I update it)' }
];
const PAGES = {
  dashboard: 'Dashboard', leads: 'Leads', pipeline: 'Pipeline',
  followups: 'Follow-ups', videos: 'Video marketing', business: 'Business and goals'
};

/* ---------- small helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => dstr(new Date());
const toDate = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return dstr(d); };
const fmtDate = (s) => s ? toDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const fmtShort = (s) => toDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const statusOf = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];
const opts = (list, sel) => list.map((o) => {
  const v = typeof o === 'string' ? o : o.id, n = typeof o === 'string' ? o : o.name;
  return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(n) + '</option>';
}).join('');

/* ---------- state ---------- */
const DEFAULT_RULES = {
  enabled: true,
  items: {
    new: { days: 1, channel: 'Messenger', template: 'Hi {{name}}, thanks for your interest in {{business}}! We would love to help. When is a good time to chat?' },
    contacted: { days: 3, channel: 'SMS', template: 'Hi {{name}}, just following up on my earlier message about {{business}}. Do you have any questions I can answer?' },
    interested: { days: 2, channel: 'Call', template: 'Hi {{name}}, great to hear you are interested! Here is the next step to get started with {{business}}. Shall I set it up for you?' }
  }
};
function defaults() {
  return {
    v: 1,
    profile: { business: '', owner: '', industry: '', location: '', currency: '₱', stage: '', situation: '', challenges: '', audience: '', support: [], goals: [] },
    leads: [], followups: [], videos: [],
    rules: JSON.parse(JSON.stringify(DEFAULT_RULES))
  };
}
function merge(raw) {
  const d = defaults();
  const s = Object.assign(d, raw || {});
  s.profile = Object.assign(defaults().profile, (raw && raw.profile) || {});
  s.rules = Object.assign(defaults().rules, (raw && raw.rules) || {});
  s.rules.items = Object.assign(defaults().rules.items, (raw && raw.rules && raw.rules.items) || {});
  ['leads', 'followups', 'videos'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
  if (!Array.isArray(s.profile.goals)) s.profile.goals = [];
  if (!Array.isArray(s.profile.support)) s.profile.support = [];
  return s;
}
let storageOk = true;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe');
    return merge(raw ? JSON.parse(raw) : null);
  } catch (e) { storageOk = false; return merge(null); }
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { storageOk = false; }
  renderChrome();
}
const ui = { q: '', status: 'all', source: 'all', fuTab: 'due', confirmCb: null };

/* ---------- domain logic ---------- */
const leadById = (id) => state.leads.find((l) => l.id === id);
const render = (tpl, lead) => String(tpl || '')
  .replace(/\{\{name\}\}/g, lead ? lead.name.split(' ')[0] : 'there')
  .replace(/\{\{business\}\}/g, state.profile.business || 'our business')
  .replace(/\{\{owner\}\}/g, state.profile.owner || '');
const pendingFu = (leadId) => state.followups.filter((f) => f.leadId === leadId && !f.done);
const nextFu = (leadId) => pendingFu(leadId).sort((a, b) => a.due.localeCompare(b.due))[0];
function bucket(f) {
  if (f.done) return 'done';
  const t = today();
  return f.due < t ? 'overdue' : f.due === t ? 'today' : 'upcoming';
}
const dueCount = () => state.followups.filter((f) => { const b = bucket(f); return b === 'overdue' || b === 'today'; }).length;

function applyAutomation(lead) {
  const r = state.rules;
  if (!r.enabled) return null;
  const item = r.items[lead.status];
  if (!item) return null;
  const f = { id: uid(), leadId: lead.id, due: addDays(today(), Math.max(0, Number(item.days) || 0)), channel: item.channel || 'Email', message: render(item.template, lead), done: false, auto: true };
  state.followups.push(f);
  return f;
}
function addLead(data) {
  const now = new Date().toISOString();
  const lead = Object.assign({ id: uid(), createdAt: now, history: [{ status: data.status, at: now }] }, data);
  state.leads.push(lead);
  const f = applyAutomation(lead);
  return { lead, f };
}
function setStatus(id, status) {
  const lead = leadById(id);
  if (!lead || lead.status === status) return null;
  lead.status = status;
  lead.history.push({ status, at: new Date().toISOString() });
  state.followups = state.followups.filter((f) => !(f.leadId === id && f.auto && !f.done));
  return applyAutomation(lead);
}
function stats() {
  const by = {}; STATUSES.forEach((s) => { by[s.id] = state.leads.filter((l) => l.status === s.id); });
  const sum = (arr) => arr.reduce((t, l) => t + (Number(l.value) || 0), 0);
  const total = state.leads.length;
  const active = ACTIVE.reduce((t, id) => t + by[id].length, 0);
  const pipeline = sum(ACTIVE.reduce((a, id) => a.concat(by[id]), []));
  return { by, total, active, converted: by.converted.length, lost: by.lost.length, rate: total ? Math.round(by.converted.length / total * 100) : 0, pipeline, won: sum(by.converted) };
}
function weekly() {
  const t = toDate(today()), out = [];
  for (let i = 7; i >= 0; i--) { const start = new Date(t); start.setDate(t.getDate() - 7 * i - 6); out.push({ start: dstr(start), n: 0 }); }
  state.leads.forEach((l) => {
    const c = new Date(l.createdAt); const cd = new Date(c.getFullYear(), c.getMonth(), c.getDate());
    const ago = Math.round((t - cd) / 864e5);
    if (ago >= 0 && ago < 56) out[7 - Math.floor(ago / 7)].n++;
  });
  return out;
}
function goalCurrent(g) {
  const s = stats();
  return g.metric === 'leads' ? s.total : g.metric === 'converted' ? s.converted : g.metric === 'revenue' ? s.won : Number(g.current) || 0;
}
const money = (n) => (state.profile.currency || '') + Number(n || 0).toLocaleString();

/* ---------- chrome: nav, banner, footer ---------- */
function currentPage() { const h = location.hash.replace('#', ''); return PAGES[h] ? h : 'dashboard'; }
function renderChrome() {
  const cur = currentPage(), due = dueCount();
  $('#nav').innerHTML = Object.keys(PAGES).map((k) =>
    '<a href="#' + k + '"' + (k === cur ? ' class="active" aria-current="page"' : '') + '>' + esc(PAGES[k]) +
    (k === 'followups' && due ? '<span class="badge-n" aria-label="' + due + ' due">' + due + '</span>' : '') + '</a>').join('');
  $('#sideFoot').innerHTML = '<strong>' + esc(state.profile.business || 'Your business') + '</strong>' +
    (storageOk ? 'Saved in this browser' : 'Not saving: export your data');
  $('#banner').innerHTML = storageOk ? '' : '<div class="notice">This browser is blocking storage, so changes will be lost when you close the page. Use Export on the Business page to keep a copy.</div>';
  $('#pageTitle').textContent = PAGES[cur];
  document.title = PAGES[cur] + ' | ForLink';
}

/* ---------- views ---------- */
function pill(id) { return '<span class="pill s-' + id + '">' + esc(statusOf(id).name) + '</span>'; }
function fuTag(f) { const b = bucket(f); return '<span class="tag ' + b + '">' + (b === 'overdue' ? 'Overdue' : b === 'today' ? 'Today' : b === 'done' ? 'Done' : fmtShort(f.due)) + '</span>'; }

function viewDashboard() {
  const s = stats(), p = state.profile;
  let html = '';
  if (!s.total && !p.business) {
    html += '<div class="card" style="margin-bottom:18px"><h2>Welcome to ForLink</h2><p class="sub">Start with your business details, or add a lead. You can also load sample data to see how everything works.</p>' +
      '<div class="row"><a class="btn btn-blue" href="#business">Set up my business</a><button class="btn btn-line" data-action="add-lead">Add first lead</button><button class="btn btn-line" data-action="load-sample">Load sample data</button></div></div>';
  }
  const tile = (k, v, n) => '<div class="tile"><div class="k">' + k + '</div><div class="v num">' + v + '</div>' + (n ? '<div class="n">' + n + '</div>' : '') + '</div>';
  html += '<div class="grid g-tiles">' +
    tile('Total leads', s.total, 'all time') + tile('Active leads', s.active, 'new, contacted, interested') +
    tile('Converted', s.converted, 'customers won') + tile('Conversion rate', s.rate + '%', 'converted of all leads') +
    tile('Pipeline value', money(s.pipeline), 'open leads') + tile('Revenue won', money(s.won), 'converted leads') + '</div>';

  const max = Math.max(1, s.total);
  const funnel = STATUSES.map((st) => '<div class="bar-row"><span>' + st.name + '</span><div class="bar-track"><div class="bar-fill" style="width:' + (s.by[st.id].length / max * 100) + '%;background:' + st.color + '"></div></div><span class="val">' + s.by[st.id].length + '</span></div>').join('');
  const wk = weekly(), wmax = Math.max(1, ...wk.map((w) => w.n));
  const wkSummary = 'New leads per week, last 8 weeks: ' + wk.map((w) => w.n).join(', ');
  html += '<div class="grid g-2"><div class="card"><h2>Lead progress</h2><p class="sub">Where your leads are right now.</p>' + funnel + '</div>' +
    '<div class="card"><h2>New leads per week</h2><p class="sub">Last 8 weeks.</p><div class="wk" role="img" aria-label="' + esc(wkSummary) + '">' +
    wk.map((w) => '<div class="col" title="Week of ' + fmtShort(w.start) + ': ' + w.n + ' new lead' + (w.n === 1 ? '' : 's') + '"><span class="n">' + w.n + '</span><div class="b" style="height:' + (w.n / wmax * 100 * 0.78) + '%"></div></div>').join('') +
    '</div><div class="wk-lab">' + wk.map((w) => '<span>' + fmtShort(w.start) + '</span>').join('') + '</div></div></div>';

  const dueList = state.followups.filter((f) => !f.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  const dueHtml = dueList.length ? '<div class="list">' + dueList.map((f) => { const l = leadById(f.leadId); return '<div class="item"><div class="main"><div class="t">' + esc(l ? l.name : 'Deleted lead') + ' ' + fuTag(f) + '</div><div class="msg">' + esc(f.channel) + ' · ' + esc(f.message.slice(0, 90)) + (f.message.length > 90 ? '…' : '') + '</div></div><div class="acts"><button class="btn btn-sm btn-blue" data-action="fu-done" data-id="' + f.id + '">Done</button></div></div>'; }).join('') + '</div>' :
    '<div class="empty"><strong>Nothing scheduled</strong>Follow-ups appear here when leads are added or moved.</div>';
  const goals = p.goals.length ? p.goals.map((g) => { const c = goalCurrent(g), pct = g.target ? Math.min(100, Math.round(c / g.target * 100)) : 0; return '<div class="goal"><div class="top"><strong>' + esc(g.text) + '</strong><span class="num">' + (g.metric === 'revenue' ? money(c) + ' / ' + money(g.target) : c + ' / ' + g.target) + '</span></div><div class="progress' + (pct >= 100 ? ' full' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(g.text) + '"><i style="width:' + pct + '%"></i></div></div>'; }).join('') :
    '<div class="empty"><strong>No goals yet</strong><a href="#business">Add your business goals</a></div>';
  html += '<div class="grid g-2"><div class="card"><div class="row between"><h2>Follow-ups coming up</h2><a href="#followups">View all</a></div>' + dueHtml + '</div>' +
    '<div class="card"><div class="row between"><h2>Business goals</h2><a href="#business">Edit</a></div><div style="margin-top:8px">' + goals + '</div></div></div>';

  html += '<div class="grid g-2">' + standingCard(s) + recentCard() + '</div>';
  return html;
}
function standingCard(s) {
  const p = state.profile;
  const overdue = state.followups.filter((f) => bucket(f) === 'overdue').length;
  const noFu = state.leads.filter((l) => ACTIVE.includes(l.status) && !pendingFu(l.id).length).length;
  let label = 'Getting started', cls = 'upcoming';
  if (s.total) { if (overdue || noFu) { label = 'Needs attention'; cls = 'overdue'; } else { label = 'On track'; cls = 'done'; } }
  const ins = [];
  if (p.stage) ins.push('Stage: <strong>' + esc(p.stage) + '</strong>');
  ins.push('<strong>' + s.active + '</strong> active lead' + (s.active === 1 ? '' : 's') + ' worth <strong>' + money(s.pipeline) + '</strong>');
  if (overdue) ins.push('<strong>' + overdue + '</strong> overdue follow-up' + (overdue === 1 ? '' : 's') + '. <a href="#followups">Review</a>');
  if (noFu) ins.push('<strong>' + noFu + '</strong> active lead' + (noFu === 1 ? ' has' : 's have') + ' no follow-up scheduled. <a href="#leads">Review</a>');
  if (s.total) ins.push('Conversion rate is <strong>' + s.rate + '%</strong>');
  if (!state.videos.length) ins.push('No video requested yet. <a href="#videos">Browse video services</a>');
  else ins.push('<strong>' + state.videos.length + '</strong> video request' + (state.videos.length === 1 ? '' : 's') + ' in progress or delivered');
  if (p.situation) ins.push('Your note: ' + esc(p.situation.slice(0, 140)) + (p.situation.length > 140 ? '…' : ''));
  return '<div class="card"><h2>Business standing</h2><div class="standing"><span class="st">' + esc(p.business || 'Your business') + '</span><span class="tag ' + cls + '">' + label + '</span></div><ul class="insights">' + ins.map((i) => '<li>' + i + '</li>').join('') + '</ul></div>';
}
function recentCard() {
  const recent = state.leads.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  return '<div class="card"><div class="row between"><h2>Recent leads</h2><a href="#leads">View all</a></div>' + (recent.length ? '<div class="list">' + recent.map((l) =>
    '<div class="item"><div class="main"><button class="link-btn" data-action="edit-lead" data-id="' + l.id + '">' + esc(l.name) + '</button><div class="msg">' + esc(l.source) + ' · added ' + fmtDate(dstr(new Date(l.createdAt))) + '</div></div>' + pill(l.status) + '</div>').join('') + '</div>' :
    '<div class="empty"><strong>No leads yet</strong>Add your first lead to get started.</div>') + '</div>';
}

/* leads */
function filteredLeads() {
  const q = ui.q.trim().toLowerCase();
  return state.leads.filter((l) =>
    (ui.status === 'all' || l.status === ui.status) && (ui.source === 'all' || l.source === ui.source) &&
    (!q || [l.name, l.contact, l.company, l.notes].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function leadTable() {
  const rows = filteredLeads();
  if (!rows.length) return '<div class="empty card"><strong>' + (state.leads.length ? 'No leads match your filters' : 'No leads yet') + '</strong>' + (state.leads.length ? 'Try clearing the search or filters.' : 'Add a lead to start tracking potential customers.') + '</div>';
  return '<div class="tbl-wrap"><table><thead><tr><th>Lead</th><th>Contact</th><th>Source</th><th>Value</th><th>Status</th><th>Next follow-up</th><th><span class="sr">Actions</span></th></tr></thead><tbody>' + rows.map((l) => {
    const f = nextFu(l.id);
    return '<tr><td><button class="link-btn" data-action="edit-lead" data-id="' + l.id + '">' + esc(l.name) + '</button>' + (l.company ? '<div class="sub-line">' + esc(l.company) + '</div>' : '') + '</td>' +
      '<td>' + esc(l.contact) + '</td><td>' + esc(l.source) + '</td><td class="num">' + (l.value ? money(l.value) : '') + '</td>' +
      '<td><select data-change="lead-status" data-id="' + l.id + '" aria-label="Status for ' + esc(l.name) + '">' + opts(STATUSES, l.status) + '</select></td>' +
      '<td>' + (f ? fuTag(f) + ' <span class="sub-line">' + esc(f.channel) + '</span>' : '<span class="sub-line">None</span>') + '</td>' +
      '<td><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn btn-sm btn-line" data-action="schedule-fu" data-id="' + l.id + '">Follow up</button><button class="btn btn-sm btn-line" data-action="edit-lead" data-id="' + l.id + '">Edit</button><button class="btn btn-sm btn-danger" data-action="delete-lead" data-id="' + l.id + '" aria-label="Delete ' + esc(l.name) + '">Delete</button></div></td></tr>';
  }).join('') + '</tbody></table></div>';
}
function viewLeads() {
  return '<div class="toolbar"><input type="search" id="leadSearch" placeholder="Search name, contact, notes" aria-label="Search leads" value="' + esc(ui.q) + '">' +
    '<select data-change="filter-status" aria-label="Filter by status"><option value="all">All statuses</option>' + opts(STATUSES, ui.status) + '</select>' +
    '<select data-change="filter-source" aria-label="Filter by source"><option value="all">All sources</option>' + opts(SOURCES, ui.source) + '</select>' +
    '<span class="spacer"></span><button class="btn btn-blue" data-action="add-lead">+ Add lead</button></div><div id="leadTable">' + leadTable() + '</div>';
}

/* pipeline */
function viewPipeline() {
  if (!state.leads.length) return '<div class="card empty"><strong>No leads to show</strong>Add a lead and it will appear in the New column.</div>';
  return '<p class="sub" style="margin-bottom:14px;color:var(--muted)">Drag a card to another column, or use the menu on the card.</p><div class="kanban">' + STATUSES.map((st) => {
    const items = state.leads.filter((l) => l.status === st.id);
    return '<div class="kcol" data-col="' + st.id + '"><h3><span class="dot" style="background:' + st.color + '"></span>' + st.name + '<span class="c">' + items.length + '</span></h3>' + items.map((l) => {
      const f = nextFu(l.id);
      return '<div class="kcard" draggable="true" data-id="' + l.id + '"><button class="nm" data-action="edit-lead" data-id="' + l.id + '">' + esc(l.name) + '</button><div class="meta">' + esc(l.source) + (l.value ? ' · ' + money(l.value) : '') + '</div>' + (f ? '<div>' + fuTag(f) + '</div>' : '') +
        '<select data-change="lead-status" data-id="' + l.id + '" aria-label="Move ' + esc(l.name) + ' to">' + opts(STATUSES, l.status) + '</select></div>';
    }).join('') + '</div>';
  }).join('') + '</div>';
}

/* follow-ups */
function viewFollowups() {
  const all = state.followups.slice();
  const groups = { due: all.filter((f) => ['overdue', 'today'].includes(bucket(f))), upcoming: all.filter((f) => bucket(f) === 'upcoming'), done: all.filter((f) => f.done), all };
  const labels = { due: 'Due now', upcoming: 'Upcoming', done: 'Done', all: 'All' };
  let list = groups[ui.fuTab].slice().sort((a, b) => ui.fuTab === 'done' ? (b.doneAt || '').localeCompare(a.doneAt || '') : a.due.localeCompare(b.due));
  const tabs = '<div class="tabs" role="group" aria-label="Filter follow-ups">' + Object.keys(labels).map((k) => '<button class="tab" aria-pressed="' + (ui.fuTab === k) + '" data-action="fu-tab" data-v="' + k + '">' + labels[k] + ' (' + groups[k].length + ')</button>').join('') + '</div>';
  const body = list.length ? '<div class="list">' + list.map((f) => {
    const l = leadById(f.leadId);
    return '<div class="item"><div class="main"><div class="t">' + esc(l ? l.name : 'Deleted lead') + ' ' + fuTag(f) + (f.auto ? ' <span class="tag auto">Auto</span>' : '') + '</div><div class="sub-line" style="font-size:13px;color:var(--muted)">' + esc(f.channel) + ' · ' + fmtDate(f.due) + (l && l.contact ? ' · ' + esc(l.contact) : '') + '</div><div class="msg">' + esc(f.message) + '</div></div><div class="acts">' +
      (f.done ? '<button class="btn btn-sm btn-line" data-action="fu-undo" data-id="' + f.id + '">Reopen</button>' : '<button class="btn btn-sm btn-blue" data-action="fu-done" data-id="' + f.id + '">Mark done</button><button class="btn btn-sm btn-line" data-action="fu-snooze" data-id="' + f.id + '" data-days="1">Tomorrow</button><button class="btn btn-sm btn-line" data-action="fu-snooze" data-id="' + f.id + '" data-days="3">+3 days</button>') +
      '<button class="btn btn-sm btn-line" data-action="fu-copy" data-id="' + f.id + '">Copy message</button><button class="btn btn-sm btn-danger" data-action="fu-del" data-id="' + f.id + '">Delete</button></div></div>';
  }).join('') + '</div>' : '<div class="empty"><strong>Nothing here</strong>' + (ui.fuTab === 'due' ? 'You are all caught up.' : 'No follow-ups in this list.') + '</div>';
  const r = state.rules;
  const rules = '<form data-form="rules"><div class="field"><div class="checks"><label><input type="checkbox" name="enabled"' + (r.enabled ? ' checked' : '') + '> Automatically schedule a follow-up when a lead enters a status</label></div></div>' +
    ['new', 'contacted', 'interested'].map((id) => { const it = r.items[id]; return '<fieldset style="border:1px solid var(--line);border-radius:12px;margin:0 0 12px;padding:14px"><legend style="font-weight:700;padding:0 6px">When a lead becomes ' + statusOf(id).name + '</legend><div class="f-grid"><div class="field"><label for="d-' + id + '">Follow up after (days)</label><input type="number" min="0" max="60" id="d-' + id + '" name="days-' + id + '" value="' + esc(it.days) + '"></div><div class="field"><label for="c-' + id + '">Channel</label><select id="c-' + id + '" name="channel-' + id + '">' + opts(CHANNELS, it.channel) + '</select></div></div><div class="field"><label for="t-' + id + '">Message</label><textarea id="t-' + id + '" name="template-' + id + '">' + esc(it.template) + '</textarea><span class="hint">You can use {{name}}, {{business}} and {{owner}}.</span></div></fieldset>'; }).join('') +
    '<button class="btn btn-blue" type="submit">Save automation</button></form>';
  return '<div class="row between" style="margin-bottom:14px"><p style="color:var(--muted);max-width:620px">Reminders with a ready-to-send message. Copy the message, send it from your own email, SMS or chat app, then mark it done.</p><button class="btn btn-blue" data-action="schedule-fu">+ Schedule follow-up</button></div>' + tabs + '<div class="card">' + body + '</div>' +
    '<details class="card" style="margin-top:18px"' + '><summary style="cursor:pointer;font-weight:700;font-size:18px">Automated follow-up rules</summary><div style="margin-top:16px">' + rules + '</div></details>';
}

/* videos */
function viewVideos() {
  const icon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4.2-2.5z"/></svg>';
  const reqs = state.videos.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = reqs.length ? '<div class="list">' + reqs.map((v) => {
    const idx = VIDEO_STEPS.indexOf(v.status), pk = PACKS.find((p) => p.id === v.type);
    return '<div class="item"><div class="main"><div class="t">' + esc(v.title) + '</div><div class="sub-line" style="font-size:13px;color:var(--muted)">' + esc(pk ? pk.name : v.type) + ' · ' + esc(v.goal) + ' · ' + esc(v.length) + '</div>' + (v.notes ? '<div class="msg">' + esc(v.notes) + '</div>' : '') +
      '<div class="steps" aria-hidden="true">' + VIDEO_STEPS.map((s, i) => '<i class="' + (i <= idx ? 'on' : '') + '"></i>').join('') + '</div><div class="steps-lab" aria-hidden="true">' + VIDEO_STEPS.map((s) => '<span>' + s + '</span>').join('') + '</div></div>' +
      '<div class="acts"><select data-change="video-status" data-id="' + v.id + '" aria-label="Status of ' + esc(v.title) + '">' + opts(VIDEO_STEPS, v.status) + '</select><button class="btn btn-sm btn-danger" data-action="video-del" data-id="' + v.id + '">Delete</button></div></div>';
  }).join('') + '</div>' : '<div class="empty"><strong>No video requests yet</strong>Choose a video type above to send your first request.</div>';
  return '<p style="color:var(--muted);max-width:680px;margin-bottom:16px">Professional promotional videos that showcase your products and services, build credibility and attract your target audience. Pick a type and tell us what you need.</p>' +
    '<div class="packs">' + PACKS.map((p) => '<div class="pack"><div class="ic">' + icon + '</div><h3>' + p.name + '</h3><p>' + p.desc + '</p><button class="btn btn-blue" data-action="request-video" data-type="' + p.id + '">Request this video</button></div>').join('') + '</div>' +
    '<div class="card"><h2>Your video requests</h2><p class="sub">Follow each project from request to delivery. The status can be updated here as your ForLink team progresses it.</p>' + list + '</div>';
}

/* business & goals */
function viewBusiness() {
  const p = state.profile;
  const goals = p.goals.length ? p.goals.map((g) => {
    const c = goalCurrent(g), pct = g.target ? Math.min(100, Math.round(c / g.target * 100)) : 0;
    return '<div class="goal"><div class="top"><strong>' + esc(g.text) + '</strong><span class="row" style="gap:8px">' + (g.metric === 'custom' ? '<label class="sr" for="gc-' + g.id + '">Current value</label><input class="mini-in" type="number" id="gc-' + g.id + '" data-change="goal-current" data-id="' + g.id + '" value="' + esc(g.current || 0) + '"> <span>/ ' + esc(g.target) + '</span>' : '<span class="num">' + (g.metric === 'revenue' ? money(c) + ' / ' + money(g.target) : c + ' / ' + g.target) + '</span>') + '<button class="btn btn-sm btn-danger" data-action="del-goal" data-id="' + g.id + '">Remove</button></span></div>' +
      '<div class="progress' + (pct >= 100 ? ' full' : '') + '"><i style="width:' + pct + '%"></i></div><div class="sub-line" style="font-size:13px;color:var(--muted);margin-top:4px">' + esc((GOAL_METRICS.find((m) => m.id === g.metric) || {}).name) + (g.deadline ? ' · by ' + fmtDate(g.deadline) : '') + ' · ' + pct + '%</div></div>';
  }).join('') : '<div class="empty"><strong>No goals yet</strong>Add a goal such as “Convert 20 customers by March”.</div>';
  const support = ['Video marketing', 'Getting more leads', 'Follow-up automation', 'Turning leads into customers', 'Understanding my numbers'];
  return '<div class="grid g-2"><form class="card" data-form="profile"><h2>About your business</h2><p class="sub">Share your situation so ForLink can understand your needs and support you better.</p>' +
    '<div class="f-grid"><div class="field"><label for="p-business">Business name</label><input type="text" id="p-business" name="business" value="' + esc(p.business) + '"></div><div class="field"><label for="p-owner">Owner name</label><input type="text" id="p-owner" name="owner" value="' + esc(p.owner) + '"></div>' +
    '<div class="field"><label for="p-industry">Industry</label><input type="text" id="p-industry" name="industry" value="' + esc(p.industry) + '" placeholder="e.g. Restaurant, salon, retail"></div><div class="field"><label for="p-location">Location</label><input type="text" id="p-location" name="location" value="' + esc(p.location) + '"></div>' +
    '<div class="field"><label for="p-stage">Current stage</label><select id="p-stage" name="stage"><option value="">Select</option>' + opts(['Just starting', 'Growing', 'Established', 'Looking to turn around'], p.stage) + '</select></div><div class="field"><label for="p-cur">Currency symbol</label><input type="text" id="p-cur" name="currency" maxlength="4" value="' + esc(p.currency) + '"></div></div>' +
    '<div class="field"><label for="p-sit">Current situation</label><textarea id="p-sit" name="situation" placeholder="How is the business doing today?">' + esc(p.situation) + '</textarea></div>' +
    '<div class="field"><label for="p-ch">Biggest challenges</label><textarea id="p-ch" name="challenges">' + esc(p.challenges) + '</textarea></div>' +
    '<div class="field"><label for="p-aud">Target audience</label><textarea id="p-aud" name="audience" placeholder="Who are your ideal customers?">' + esc(p.audience) + '</textarea></div>' +
    '<div class="field"><span class="lab">Where do you want support?</span><div class="checks">' + support.map((s) => '<label><input type="checkbox" name="support" value="' + esc(s) + '"' + (p.support.includes(s) ? ' checked' : '') + '> ' + s + '</label>').join('') + '</div></div>' +
    '<button class="btn btn-blue" type="submit">Save business details</button></form>' +
    '<div class="card"><div class="row between"><h2>Business goals</h2><button class="btn btn-blue btn-sm" data-action="add-goal">+ Add goal</button></div><p class="sub">Progress updates automatically from your leads, or you can track your own number.</p>' + goals + '</div></div>' +
    '<div class="card"><h2>Your data</h2><p class="sub">Everything is stored in this browser. Export a backup, move it to another device, or start over.</p><div class="row"><button class="btn btn-line" data-action="export">Export backup</button><button class="btn btn-line" data-action="import">Import backup</button><button class="btn btn-line" data-action="load-sample">Load sample data</button><button class="btn btn-line" data-action="remove-sample">Remove sample data</button><button class="btn btn-danger" data-action="reset-all">Erase everything</button></div><input type="file" id="importFile" accept="application/json,.json" hidden></div>';
}

const VIEWS = { dashboard: viewDashboard, leads: viewLeads, pipeline: viewPipeline, followups: viewFollowups, videos: viewVideos, business: viewBusiness };
function show() { renderChrome(); $('#main').innerHTML = VIEWS[currentPage()](); }
function refresh() { save(); show(); }

/* ---------- modal & toast ---------- */
const modal = $('#modal');
function openModal(title, body) {
  $('#modalBody').innerHTML = '<div class="m-head"><h2 id="modalTitle">' + esc(title) + '</h2><button class="m-x" type="button" data-action="close-modal" aria-label="Close">&times;</button></div><div class="m-body">' + body + '</div>';
  if (!modal.open) { if (modal.showModal) modal.showModal(); else modal.setAttribute('open', ''); }
}
function closeModal() { if (modal.open) { if (modal.close) modal.close(); else modal.removeAttribute('open'); } }
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('#toast').textContent = ''; $('#toast').appendChild(t); setTimeout(() => t.remove(), 3600);
}
function confirmBox(msg, label, cb) {
  ui.confirmCb = cb;
  openModal('Please confirm', '<p style="margin-bottom:18px">' + esc(msg) + '</p><div class="m-foot"><button class="btn btn-line" data-action="close-modal">Cancel</button><button class="btn btn-danger" data-action="confirm-yes">' + esc(label) + '</button></div>');
}

/* ---------- forms ---------- */
function leadForm(id) {
  const l = id ? leadById(id) : { name: '', contact: '', company: '', source: 'Promo video', value: '', status: 'new', notes: '' };
  const hist = id ? '<div class="field"><span class="lab">History</span><ul class="hist">' + l.history.slice().reverse().map((h) => '<li>' + esc(statusOf(h.status).name) + ' · ' + fmtDate(dstr(new Date(h.at))) + '</li>').join('') + '</ul></div>' : '';
  openModal(id ? 'Edit lead' : 'Add lead', '<form data-form="lead" data-id="' + (id || '') + '"><div class="f-grid"><div class="field"><label for="l-name">Name</label><input type="text" id="l-name" name="name" required value="' + esc(l.name) + '"></div>' +
    '<div class="field"><label for="l-contact">Phone or email</label><input type="text" id="l-contact" name="contact" value="' + esc(l.contact) + '"></div>' +
    '<div class="field"><label for="l-company">Business or company</label><input type="text" id="l-company" name="company" value="' + esc(l.company) + '"></div>' +
    '<div class="field"><label for="l-source">Where did they find you?</label><select id="l-source" name="source">' + opts(SOURCES, l.source) + '</select></div>' +
    '<div class="field"><label for="l-value">Expected value</label><input type="number" min="0" step="any" id="l-value" name="value" value="' + esc(l.value) + '"></div>' +
    '<div class="field"><label for="l-status">Status</label><select id="l-status" name="status">' + opts(STATUSES, l.status) + '</select></div></div>' +
    '<div class="field"><label for="l-notes">Notes</label><textarea id="l-notes" name="notes">' + esc(l.notes) + '</textarea></div>' + hist +
    '<div class="m-foot"><button type="button" class="btn btn-line" data-action="close-modal">Cancel</button><button class="btn btn-blue" type="submit">' + (id ? 'Save changes' : 'Add lead') + '</button></div></form>');
  setTimeout(() => { const n = $('#l-name'); if (n) n.focus(); }, 30);
}
function fuForm(leadId) {
  if (!state.leads.length) { toast('Add a lead first.'); return; }
  const lead = leadById(leadId) || state.leads[0];
  openModal('Schedule follow-up', '<form data-form="fu"><div class="field"><label for="f-lead">Lead</label><select id="f-lead" name="leadId">' + state.leads.map((l) => '<option value="' + l.id + '"' + (l.id === lead.id ? ' selected' : '') + '>' + esc(l.name) + '</option>').join('') + '</select></div>' +
    '<div class="f-grid"><div class="field"><label for="f-due">Date</label><input type="date" id="f-due" name="due" required value="' + addDays(today(), 1) + '"></div><div class="field"><label for="f-ch">Channel</label><select id="f-ch" name="channel">' + opts(CHANNELS, 'Email') + '</select></div></div>' +
    '<div class="field"><label for="f-msg">Message</label><textarea id="f-msg" name="message">' + esc(render('Hi {{name}}, just checking in about {{business}}. Is there anything I can help you with?', lead)) + '</textarea></div>' +
    '<div class="m-foot"><button type="button" class="btn btn-line" data-action="close-modal">Cancel</button><button class="btn btn-blue" type="submit">Schedule</button></div></form>');
}
function videoForm(type) {
  openModal('Request a video', '<form data-form="video"><div class="field"><label for="v-type">Video type</label><select id="v-type" name="type">' + opts(PACKS, type) + '</select></div>' +
    '<div class="field"><label for="v-title">Project name</label><input type="text" id="v-title" name="title" required placeholder="e.g. Summer menu showcase"></div>' +
    '<div class="f-grid"><div class="field"><label for="v-goal">Main goal</label><select id="v-goal" name="goal">' + opts(['Get more leads', 'Build credibility', 'Promote an offer', 'Launch a product'], 'Get more leads') + '</select></div><div class="field"><label for="v-len">Preferred length</label><select id="v-len" name="length">' + opts(['15 seconds', '30 seconds', '60 seconds', '90 seconds or more'], '30 seconds') + '</select></div></div>' +
    '<div class="field"><label for="v-prod">Product or service to feature</label><input type="text" id="v-prod" name="product"></div>' +
    '<div class="field"><label for="v-notes">Notes</label><textarea id="v-notes" name="notes" placeholder="Style, location, anything we should know"></textarea></div>' +
    '<div class="m-foot"><button type="button" class="btn btn-line" data-action="close-modal">Cancel</button><button class="btn btn-blue" type="submit">Send request</button></div></form>');
}
function goalForm() {
  openModal('Add a goal', '<form data-form="goal"><div class="field"><label for="g-text">Goal</label><input type="text" id="g-text" name="text" required placeholder="e.g. Convert 20 new customers"></div>' +
    '<div class="f-grid"><div class="field"><label for="g-metric">Measured by</label><select id="g-metric" name="metric">' + opts(GOAL_METRICS, 'converted') + '</select></div><div class="field"><label for="g-target">Target number</label><input type="number" min="1" step="any" id="g-target" name="target" required></div>' +
    '<div class="field"><label for="g-dead">Deadline (optional)</label><input type="date" id="g-dead" name="deadline"></div></div>' +
    '<div class="m-foot"><button type="button" class="btn btn-line" data-action="close-modal">Cancel</button><button class="btn btn-blue" type="submit">Add goal</button></div></form>');
}
function exportBox() {
  const json = JSON.stringify(state, null, 2);
  openModal('Export backup', '<p class="sub">Download the file, or copy the text and keep it somewhere safe.</p><div class="field"><label for="ex" class="sr">Backup data</label><textarea id="ex" readonly style="min-height:180px;font-family:monospace;font-size:12px">' + esc(json) + '</textarea></div><div class="m-foot"><button class="btn btn-line" data-action="copy-export">Copy</button><button class="btn btn-blue" data-action="download-export">Download file</button></div>');
}
function copyText(text, okMsg) {
  const fallback = () => openModal('Copy this text', '<div class="field"><label for="cp" class="sr">Text</label><textarea id="cp" readonly style="min-height:140px">' + esc(text) + '</textarea></div><p class="hint">Select the text and copy it.</p>');
  try { navigator.clipboard.writeText(text).then(() => toast(okMsg), fallback); } catch (e) { fallback(); }
}

/* sample data */
function loadSample() {
  const names = [
    ['Maria Santos', 'Promo video', 'new', 12000, 1], ['Paolo Reyes', 'Facebook', 'new', 8000, 2], ['Ana Cruz', 'Instagram', 'contacted', 15000, 9],
    ['Luis Garcia', 'Referral', 'contacted', 6500, 12], ['Carla Mendoza', 'Promo video', 'interested', 22000, 17], ['Rico Bautista', 'Facebook', 'converted', 18000, 24],
    ['Joy Lim', 'TikTok', 'converted', 9500, 31], ['Ben Tan', 'Walk-in', 'lost', 5000, 38], ['Grace Ong', 'Website', 'interested', 14000, 5], ['Nico Valdez', 'Promo video', 'new', 7000, 0]
  ];
  names.forEach((n) => {
    const created = new Date(); created.setDate(created.getDate() - n[4]);
    const lead = { id: uid(), name: n[0], contact: n[0].split(' ')[0].toLowerCase() + '@example.com', company: '', source: n[1], value: n[3], status: n[2], notes: '', sample: true, createdAt: created.toISOString(), history: [{ status: 'new', at: created.toISOString() }] };
    if (n[2] !== 'new') lead.history.push({ status: n[2], at: new Date().toISOString() });
    state.leads.push(lead);
    const f = applyAutomation(lead);
    if (f) { f.sample = true; if (n[4] > 8) f.due = addDays(today(), -2); }
  });
  state.followups.forEach((f) => { const l = leadById(f.leadId); if (l && l.sample) f.sample = true; });
}

/* ---------- events ---------- */
const actions = {
  'add-lead': () => leadForm(),
  'edit-lead': (d) => leadForm(d.id),
  'delete-lead': (d) => { const l = leadById(d.id); confirmBox('Delete ' + l.name + ' and their follow-ups?', 'Delete', () => { state.leads = state.leads.filter((x) => x.id !== d.id); state.followups = state.followups.filter((f) => f.leadId !== d.id); closeModal(); refresh(); toast('Lead deleted'); }); },
  'schedule-fu': (d) => fuForm(d.id),
  'fu-done': (d) => { const f = state.followups.find((x) => x.id === d.id); f.done = true; f.doneAt = new Date().toISOString(); refresh(); toast('Marked done'); },
  'fu-undo': (d) => { const f = state.followups.find((x) => x.id === d.id); f.done = false; delete f.doneAt; refresh(); },
  'fu-snooze': (d) => { const f = state.followups.find((x) => x.id === d.id); f.due = addDays(today(), Number(d.days)); refresh(); toast('Moved to ' + fmtDate(f.due)); },
  'fu-del': (d) => { state.followups = state.followups.filter((f) => f.id !== d.id); refresh(); },
  'fu-copy': (d) => copyText(state.followups.find((f) => f.id === d.id).message, 'Message copied'),
  'fu-tab': (d) => { ui.fuTab = d.v; show(); },
  'request-video': (d) => videoForm(d.type),
  'video-del': (d) => { state.videos = state.videos.filter((v) => v.id !== d.id); refresh(); },
  'add-goal': () => goalForm(),
  'del-goal': (d) => { state.profile.goals = state.profile.goals.filter((g) => g.id !== d.id); refresh(); },
  'load-sample': () => { if (state.leads.some((l) => l.sample)) { toast('Sample data is already loaded'); return; } loadSample(); refresh(); toast('Sample data loaded'); },
  'remove-sample': () => { const ids = state.leads.filter((l) => l.sample).map((l) => l.id); state.leads = state.leads.filter((l) => !l.sample); state.followups = state.followups.filter((f) => !f.sample && !ids.includes(f.leadId)); refresh(); toast('Sample data removed'); },
  'reset-all': () => confirmBox('Erase all leads, follow-ups, videos and business details from this browser? Export a backup first if you may need it.', 'Erase everything', () => { state = merge(null); closeModal(); refresh(); toast('All data erased'); }),
  'export': () => exportBox(),
  'copy-export': () => copyText(JSON.stringify(state, null, 2), 'Backup copied'),
  'download-export': () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); a.download = 'forlink-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { toast('Download is blocked here. Use Copy instead.'); } },
  'import': () => { const f = $('#importFile'); if (f) f.click(); },
  'close-modal': () => closeModal(),
  'confirm-yes': () => { const cb = ui.confirmCb; ui.confirmCb = null; if (cb) cb(); }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const fn = actions[el.dataset.action]; if (fn) { e.preventDefault(); fn(el.dataset); }
});
document.addEventListener('change', (e) => {
  const el = e.target; const kind = el.dataset && el.dataset.change;
  if (el.id === 'importFile') { importFile(el.files[0]); el.value = ''; return; }
  if (!kind) return;
  if (kind === 'lead-status') { const f = setStatus(el.dataset.id, el.value); refresh(); toast('Status updated' + (f ? '. Follow-up set for ' + fmtDate(f.due) : '')); }
  else if (kind === 'filter-status') { ui.status = el.value; $('#leadTable').innerHTML = leadTable(); }
  else if (kind === 'filter-source') { ui.source = el.value; $('#leadTable').innerHTML = leadTable(); }
  else if (kind === 'video-status') { state.videos.find((v) => v.id === el.dataset.id).status = el.value; refresh(); }
  else if (kind === 'goal-current') { state.profile.goals.find((g) => g.id === el.dataset.id).current = Number(el.value) || 0; refresh(); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'leadSearch') { ui.q = e.target.value; $('#leadTable').innerHTML = leadTable(); } });
document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  const fd = new FormData(form), v = (k) => String(fd.get(k) == null ? '' : fd.get(k)).trim();
  const kind = form.dataset.form;
  if (kind === 'lead') {
    const data = { name: v('name'), contact: v('contact'), company: v('company'), source: v('source'), value: v('value') === '' ? '' : Number(v('value')), status: v('status'), notes: v('notes') };
    if (!data.name) return;
    if (form.dataset.id) {
      const l = leadById(form.dataset.id), newStatus = data.status; data.status = l.status; Object.assign(l, data);
      const f = setStatus(l.id, newStatus); closeModal(); refresh(); toast('Lead saved' + (f ? '. Follow-up set for ' + fmtDate(f.due) : ''));
    } else { const r = addLead(data); closeModal(); refresh(); toast('Lead added' + (r.f ? '. Follow-up set for ' + fmtDate(r.f.due) : '')); }
  } else if (kind === 'fu') {
    state.followups.push({ id: uid(), leadId: v('leadId'), due: v('due'), channel: v('channel'), message: v('message'), done: false, auto: false });
    closeModal(); refresh(); toast('Follow-up scheduled');
  } else if (kind === 'video') {
    state.videos.push({ id: uid(), type: v('type'), title: v('title'), product: v('product'), goal: v('goal'), length: v('length'), notes: v('notes'), status: 'Requested', createdAt: new Date().toISOString() });
    closeModal(); refresh(); toast('Video request saved');
  } else if (kind === 'goal') {
    state.profile.goals.push({ id: uid(), text: v('text'), metric: v('metric'), target: Number(v('target')), deadline: v('deadline'), current: 0 });
    closeModal(); refresh(); toast('Goal added');
  } else if (kind === 'profile') {
    const p = state.profile;
    ['business', 'owner', 'industry', 'location', 'stage', 'situation', 'challenges', 'audience'].forEach((k) => { p[k] = v(k); });
    p.currency = v('currency'); p.support = fd.getAll('support'); refresh(); toast('Business details saved');
  } else if (kind === 'rules') {
    state.rules.enabled = fd.get('enabled') === 'on';
    ['new', 'contacted', 'interested'].forEach((id) => { state.rules.items[id] = { days: Math.max(0, Number(v('days-' + id)) || 0), channel: v('channel-' + id), template: v('template-' + id) }; });
    save(); toast('Automation saved');
  }
});
function importFile(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const obj = JSON.parse(r.result);
      if (!obj || !Array.isArray(obj.leads)) throw new Error('bad');
      confirmBox('Replace everything in this browser with the backup (' + obj.leads.length + ' leads)?', 'Replace', () => { state = merge(obj); closeModal(); refresh(); toast('Backup imported'); });
    } catch (e) { toast('That file is not a ForLink backup.'); }
  };
  r.readAsText(file);
}

/* drag and drop on the pipeline */
let dragId = null;
document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('.kcard'); if (!c) return; dragId = c.dataset.id; try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (x) {} });
document.addEventListener('dragover', (e) => { const col = e.target.closest && e.target.closest('.kcol'); if (col && dragId) { e.preventDefault(); col.classList.add('over'); } });
document.addEventListener('dragleave', (e) => { const col = e.target.closest && e.target.closest('.kcol'); if (col && !col.contains(e.relatedTarget)) col.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  const col = e.target.closest && e.target.closest('.kcol'); if (!col || !dragId) return;
  e.preventDefault(); const id = dragId; dragId = null;
  const f = setStatus(id, col.dataset.col); refresh(); toast('Moved to ' + statusOf(col.dataset.col).name + (f ? '. Follow-up set for ' + fmtDate(f.due) : ''));
});
document.addEventListener('dragend', () => { dragId = null; document.querySelectorAll('.kcol.over').forEach((c) => c.classList.remove('over')); });

/* mobile menu, routing, reminders */
$('#menuBtn').addEventListener('click', () => { const o = $('#side').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', String(o)); });
$('#side').addEventListener('click', (e) => { if (e.target.closest('a')) { $('#side').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); } });
window.addEventListener('hashchange', () => { show(); window.scrollTo(0, 0); });
setInterval(renderChrome, 60000);

show();
const dueNow = dueCount();
if (dueNow) setTimeout(() => toast('You have ' + dueNow + ' follow-up' + (dueNow === 1 ? '' : 's') + ' due'), 600);
})();
