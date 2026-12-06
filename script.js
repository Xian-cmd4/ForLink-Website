// ForLink site scripts: lead board, mobile menu, nav highlight, preview animation

// ---------- Lead board (sample data) ----------
const STAGES = [
  { id: 'new', name: 'New', color: '#6FA8FF' },
  { id: 'contacted', name: 'Contacted', color: '#FFC24B' },
  { id: 'interested', name: 'Interested', color: '#C79BFF' },
  { id: 'converted', name: 'Converted', color: '#5FD3A0' },
  { id: 'lost', name: 'Lost', color: '#8B9BAD' }
];

const INITIAL_LEADS = [
  { id: 1, name: 'Maria Santos', note: 'Watched the promo video', stage: 'new' },
  { id: 2, name: 'Paolo Reyes', note: 'Sent an inquiry', stage: 'new' },
  { id: 3, name: 'Ana Cruz', note: 'Follow-up message sent', stage: 'contacted' },
  { id: 4, name: 'Luis Garcia', note: 'Reminder due tomorrow', stage: 'contacted' },
  { id: 5, name: 'Carla Mendoza', note: 'Asked about pricing', stage: 'interested' },
  { id: 6, name: 'Rico Bautista', note: 'Became a customer', stage: 'converted' },
  { id: 7, name: 'Joy Lim', note: 'Became a customer', stage: 'converted' },
  { id: 8, name: 'Ben Tan', note: 'No response', stage: 'lost' }
];

// Where "Move forward" sends a lead. Converted has no next step; Lost can be reopened.
const NEXT_STAGE = { new: 'contacted', contacted: 'interested', interested: 'converted', lost: 'new' };

let leads = INITIAL_LEADS.map((l) => ({ ...l }));
const boardEl = document.getElementById('board');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderBoard() {
  boardEl.textContent = '';
  STAGES.forEach((stage) => {
    const items = leads.filter((l) => l.stage === stage.id);
    const col = el('div', 'col');

    const head = el('div', 'col-head');
    const dot = el('span', 'dot');
    dot.style.setProperty('--c', stage.color);
    head.append(dot, el('span', 'name', stage.name), el('span', 'count', String(items.length)));
    col.append(head);

    if (!items.length) col.append(el('p', 'col-empty', 'No leads here yet'));

    items.forEach((lead) => {
      const card = el('div', 'lead-card');
      card.append(el('strong', '', lead.name), el('span', '', lead.note));
      const next = NEXT_STAGE[lead.stage];
      if (next) {
        const nextName = STAGES.find((s) => s.id === next).name;
        const btn = el('button', lead.stage === 'lost' ? 'ghost' : '', lead.stage === 'lost' ? 'Reopen' : 'Move to ' + nextName);
        btn.type = 'button';
        btn.setAttribute('aria-label', (lead.stage === 'lost' ? 'Reopen ' : 'Move ') + lead.name + ' to ' + nextName);
        btn.addEventListener('click', () => {
          lead.stage = next;
          renderBoard();
        });
        card.append(btn);
      }
      col.append(card);
    });

    boardEl.append(col);
  });
}

document.getElementById('boardReset').addEventListener('click', () => {
  leads = INITIAL_LEADS.map((l) => ({ ...l }));
  renderBoard();
});

renderBoard();

// ---------- Mobile menu ----------
const toggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
toggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
navLinks.addEventListener('click', (e) => {
  if (e.target.closest('a')) {
    navLinks.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }
});

// ---------- Highlight the nav link for the section in view ----------
const sectionLinks = ['features', 'how'].map((id) => ({
  id,
  section: document.getElementById(id),
  link: navLinks.querySelector('a[href="#' + id + '"]')
}));
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const match = sectionLinks.find((s) => s.section === entry.target);
        if (match) match.link.classList.toggle('active', entry.isIntersecting);
      });
    },
    { rootMargin: '-40% 0px -50% 0px' }
  );
  sectionLinks.forEach((s) => s.section && io.observe(s.section));
}

// ---------- Video preview: the play button animates the progress bar ----------
const playBtn = document.getElementById('playBtn');
const fill = document.getElementById('progressFill');
let timer = null;
let pct = 38;
playBtn.addEventListener('click', () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
    playBtn.setAttribute('aria-label', 'Play preview animation');
    return;
  }
  playBtn.setAttribute('aria-label', 'Pause preview animation');
  timer = setInterval(() => {
    pct = pct >= 100 ? 0 : pct + 1;
    fill.style.width = pct + '%';
  }, 80);
});

// ---------- Footer year ----------
document.getElementById('year').textContent = new Date().getFullYear();
