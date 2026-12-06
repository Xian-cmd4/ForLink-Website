// ForLink landing page

// ---------- Mobile menu ----------
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");

navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(open));
});
navLinks.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    navLinks.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  }
});

// ---------- Interactive lead board (demo only: nothing is saved) ----------
const STAGES = [
  { name: "New", color: "#8db8f5" },
  { name: "Contacted", color: "#1769e0" },
  { name: "Interested", color: "#fdb022" },
  { name: "Converted", color: "#32d583" },
  { name: "Lost", color: "#f97066" }
];
const STAGE_INDEX = Object.fromEntries(STAGES.map((s, i) => [s.name, i]));

const SAMPLE = [
  { id: 1, name: "Sample Lead A", note: "Asked for a quote on Friday.", stage: "New" },
  { id: 2, name: "Sample Lead B", note: "Referred by a returning client.", stage: "New" },
  { id: 3, name: "Sample Lead C", note: "Wants a video for a new product.", stage: "Contacted" }
];

let leads = SAMPLE.map((l) => ({ ...l }));
const colsEl = document.getElementById("boardCols");
const noteEl = document.getElementById("boardNote");
const DEFAULT_NOTE = noteEl.textContent;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function actionButton(label, lead, target, ghost) {
  const btn = el("button", ghost ? "ghost" : "", label);
  btn.type = "button";
  btn.addEventListener("click", () => moveLead(lead.id, target));
  return btn;
}

function renderBoard(focusId) {
  colsEl.innerHTML = "";
  STAGES.forEach((stage, i) => {
    const col = el("div", "col");
    const inStage = leads.filter((l) => l.stage === stage.name);

    const head = el("div", "col-head");
    const dot = el("span", "dot");
    dot.style.setProperty("--c", stage.color);
    head.append(dot, el("span", "name", stage.name), el("span", "count", String(inStage.length)));
    col.appendChild(head);

    if (inStage.length === 0) col.appendChild(el("p", "col-empty", "No leads here."));

    inStage.forEach((lead) => {
      const card = el("div", "lead-card");
      card.dataset.id = lead.id;
      card.append(el("strong", "", lead.name), el("span", "", lead.note));
      if (stage.name === "Converted" || stage.name === "Lost") {
        card.appendChild(actionButton("Back to New", lead, "New", true));
      } else {
        card.appendChild(actionButton("Move to " + STAGES[i + 1].name, lead, STAGES[i + 1].name, false));
        if (stage.name === "Interested") card.appendChild(actionButton("Mark as lost", lead, "Lost", true));
      }
      col.appendChild(card);
    });
    colsEl.appendChild(col);
  });

  if (focusId) {
    const btn = colsEl.querySelector('[data-id="' + focusId + '"] button');
    if (btn) btn.focus();
  }
}

function moveLead(id, stage) {
  const lead = leads.find((l) => l.id === id);
  lead.stage = stage;
  noteEl.textContent = lead.name + " moved to " + stage + ".";
  renderBoard(id);
}

document.getElementById("boardReset").addEventListener("click", () => {
  leads = SAMPLE.map((l) => ({ ...l }));
  noteEl.textContent = DEFAULT_NOTE;
  renderBoard();
});

renderBoard();

// ---------- Sample video ----------
// Put your video file or URL in the data-video-src attribute of #videoFrame in index.html
// (for example data-video-src="videos/intro.mp4"). Until then, a short message shows.
const frame = document.getElementById("videoFrame");
const videoMsg = document.getElementById("videoMsg");

document.getElementById("playBtn").addEventListener("click", () => {
  const src = frame.dataset.videoSrc;
  if (!src) {
    videoMsg.hidden = false;
    return;
  }
  const video = document.createElement("video");
  video.src = src;
  video.controls = true;
  video.autoplay = true;
  video.playsInline = true;
  video.style.cssText = "width:100%;height:100%;object-fit:cover;";
  frame.innerHTML = "";
  frame.appendChild(video);
  video.play().catch(() => {});
});
