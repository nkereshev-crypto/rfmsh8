const SUBJECTS = [
  { id: "math", name: "Математика", icon: "📐", topics: MATH_TOPICS },
  { id: "physics", name: "Физика", icon: "⚛️", topics: PHYSICS_TOPICS }
];

const STORAGE_KEY = "rfmsh8_progress";
function loadProgress() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { return {}; }
}
function saveProgress(p) { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); }
let progress = loadProgress();

let state = { subjectId: null, topic: null, order: [], index: 0, score: 0, review: [], answered: false };

function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function shuffledIndexes(n) {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------- Subjects screen ----------
function renderSubjects() {
  const grid = document.getElementById("subjectGrid");
  grid.innerHTML = "";
  SUBJECTS.forEach(sub => {
    const totalTopics = sub.topics.length;
    const doneTopics = sub.topics.filter(t => (progress[t.id]?.best ?? 0) >= t.problems.length).length;
    const card = document.createElement("div");
    card.className = "subject-card";
    card.innerHTML = `<div class="icon">${sub.icon}</div><div class="name">${sub.name}</div><div class="progress-mini">${doneTopics}/${totalTopics} тақырып 100%-ға меңгерілді</div>`;
    card.onclick = () => openSubject(sub.id);
    grid.appendChild(card);
  });
}

function openSubject(subjectId) {
  state.subjectId = subjectId;
  const sub = SUBJECTS.find(s => s.id === subjectId);
  document.getElementById("subjectChip").textContent = sub.icon + " " + sub.name;
  document.getElementById("topicsTitle").textContent = sub.name + " — тақырыптар";
  renderTopics();
  show("screen-topics");
}

function renderTopics() {
  const sub = SUBJECTS.find(s => s.id === state.subjectId);
  const list = document.getElementById("topicList");
  list.innerHTML = "";
  sub.topics.forEach(t => {
    const rec = progress[t.id];
    const item = document.createElement("div");
    item.className = "topic-item";
    const badgeText = rec ? `${rec.best}/${t.problems.length}` : `${t.problems.length} есеп`;
    const done = rec && rec.best >= t.problems.length;
    item.innerHTML = `<div class="t-name">${t.title}</div><div class="t-badge ${done ? "done" : ""}">${done ? "✓ " : ""}${badgeText}</div>`;
    item.onclick = () => startTest(t);
    list.appendChild(item);
  });
}

// ---------- Test session ----------
function startTest(topic) {
  state.topic = topic;
  state.order = shuffledIndexes(topic.problems.length);
  state.index = 0;
  state.score = 0;
  state.review = [];
  state.answered = false;
  show("screen-test");
  renderQuestion();
}

function renderQuestion() {
  const topic = state.topic;
  const problem = topic.problems[state.order[state.index]];
  document.getElementById("progressBarFill").style.width = (state.index / topic.problems.length * 100) + "%";
  document.getElementById("testProgress").textContent = `${state.index + 1}-сұрақ / ${topic.problems.length} · ${topic.title}`;
  document.getElementById("questionText").textContent = problem.q;
  document.getElementById("explainBox").style.display = "none";
  document.getElementById("btnNext").style.display = "none";
  state.answered = false;

  const optsWrap = document.getElementById("optionsList");
  optsWrap.innerHTML = "";
  problem.options.forEach((opt, i) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = opt;
    btn.onclick = () => selectAnswer(i, problem, btn);
    optsWrap.appendChild(btn);
  });
}

function selectAnswer(i, problem, btnEl) {
  if (state.answered) return;
  state.answered = true;
  const correct = i === problem.correct;
  if (correct) state.score++;
  state.review.push({ q: problem.q, correct });

  document.querySelectorAll(".option-btn").forEach((b, idx) => {
    b.classList.add("disabled");
    if (idx === problem.correct) b.classList.add("correct");
    else if (idx === i) b.classList.add("wrong");
  });

  const box = document.getElementById("explainBox");
  box.style.display = "block";
  box.innerHTML = (correct ? "✅ <b>Дұрыс!</b> " : "❌ <b>Қате.</b> Дұрыс жауап: " + problem.options[problem.correct] + ". ") + problem.explain;

  document.getElementById("btnNext").style.display = "block";
}

document.getElementById("btnNext").onclick = () => {
  state.index++;
  if (state.index >= state.topic.problems.length) {
    finishTest();
  } else {
    renderQuestion();
  }
};

function finishTest() {
  const topic = state.topic;
  const rec = progress[topic.id] || { best: 0, attempts: 0 };
  rec.best = Math.max(rec.best, state.score);
  rec.attempts = (rec.attempts || 0) + 1;
  progress[topic.id] = rec;
  saveProgress(progress);

  document.getElementById("progressBarFill").style.width = "100%";
  const total = topic.problems.length;
  document.getElementById("resultScore").textContent = `${state.score} / ${total}`;
  const pct = Math.round(state.score / total * 100);

  const messages = pct === 100
    ? ["Тамаша! Барлық есеп дұрыс шешілді 🏆", "Керемет жұмыс, бұл тақырыпты өте жақсы білесің!"]
    : pct >= 80
    ? ["Өте жақсы! Сен бәрін дерлік білесің 💪", "Мінсіздікке аз-ақ қалды — солай жалғастыр!"]
    : pct >= 50
    ? ["Жақсы нәтиже, бірақ өсуге орын бар 📈", "Жарты жол өтілді — тақырыпты қайталап, тағы байқап көр"]
    : ["Қапаланба — бұл жаттығу, емтихан емес", "Тақырыпты қайталап, қайтадан байқап көр, сенде бәрі шығады!"];
  document.getElementById("resultMessage").textContent = messages[Math.floor(Math.random() * messages.length)];

  const reviewWrap = document.getElementById("resultReview");
  reviewWrap.innerHTML = "";
  state.review.forEach(r => {
    const row = document.createElement("div");
    row.className = "review-item";
    row.innerHTML = `<span class="mark">${r.correct ? "✅" : "❌"}</span><span>${r.q}</span>`;
    reviewWrap.appendChild(row);
  });

  show("screen-results");
}

document.getElementById("btnRetry").onclick = () => startTest(state.topic);
document.getElementById("btnToTopics").onclick = () => { renderTopics(); show("screen-topics"); };
document.getElementById("btnBackSubjects").onclick = () => { renderSubjects(); show("screen-subjects"); };
document.getElementById("btnBackTest").onclick = () => { renderTopics(); show("screen-topics"); };

// ---------- Notifications ----------
const NOTIF_KEY = "rfmsh8_notif_slots";
function loadSlots() { try { return JSON.parse(localStorage.getItem(NOTIF_KEY)) || []; } catch (e) { return []; } }
function saveSlots(s) { localStorage.setItem(NOTIF_KEY, JSON.stringify(s)); }
let slots = loadSlots();
let firedToday = {};

function renderSlots() {
  const wrap = document.getElementById("slotList");
  wrap.innerHTML = "";
  if (slots.length === 0) {
    wrap.innerHTML = '<div class="hint-text">Әзірге уақыт жоқ — төменде қосыңыз.</div>';
  }
  slots.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "slot-row";
    row.innerHTML = `<span>${s}</span><button data-i="${i}">Жою</button>`;
    row.querySelector("button").onclick = () => { slots.splice(i, 1); saveSlots(slots); renderSlots(); };
    wrap.appendChild(row);
  });
}

document.getElementById("fabNotif").onclick = () => { renderSlots(); show("screen-notif"); };
document.getElementById("btnBackFromNotif").onclick = () => { renderSubjects(); show("screen-subjects"); };

document.getElementById("btnRequestPerm").onclick = async () => {
  if (!("Notification" in window)) { alert("Бұл браузерде хабарландырулар қолдау таппайды"); return; }
  const res = await Notification.requestPermission();
  alert(res === "granted" ? "Рұқсат алынды!" : "Хабарландыруларға рұқсат етілмеді");
};

document.getElementById("btnTestNotif").onclick = () => {
  if (Notification.permission !== "granted") { alert("Алдымен хабарландыруларға рұқсат беріңіз"); return; }
  new Notification("РФМШ 8 сынып", { body: "Сынақ еске салғыш — жаттығу уақыты келді!", icon: "icon.svg" });
};

document.getElementById("btnAddSlot").onclick = () => {
  const input = document.getElementById("newSlotInput");
  const v = input.value.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) { alert("Уақытты СС:ММ форматында енгізіңіз"); return; }
  if (!slots.includes(v)) { slots.push(v); slots.sort(); saveSlots(slots); renderSlots(); }
  input.value = "";
};

function checkReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const cur = `${hh}:${mm}`;
  const today = now.toDateString();
  slots.forEach(s => {
    const key = s + "_" + today;
    if (s === cur && !firedToday[key]) {
      firedToday[key] = true;
      new Notification("РФМШ 8 сынып", { body: "Математика немесе физикамен айналысу уақыты келді!", icon: "icon.svg" });
    }
  });
}
setInterval(checkReminders, 20000);

// ---------- Service worker ----------
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("service-worker.js").catch(() => {}));
}

renderSubjects();
