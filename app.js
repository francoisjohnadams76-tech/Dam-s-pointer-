/* Dam's Tech — lojik prensipal la
   Tout kalkil fèt lokalman nan telefòn lan, san koneksyon entènèt obligatwa
   (done sèvis/satelit yo chaje soti nan fichye JSON lokal yo). */

const Re = 6378.137; // reyon tè a (km)
const Rs = 42164.17; // reyon òbit jewostasyonè (km, mezire soti nan sant tè a)
const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

/* Deklinezon mayetik apwoksimatif pou Ayiti (~18-20°N, 72°W), WMM 2025: anviwon
   -4° a -6° (Lwès). Valè sa a chanje tou dousman chak ane — itilizatè a ka
   ajiste l si yo gen yon valè pi presi pou zòn yo. */
const DEFAULT_DECLINATION_HT = -5.0;

function loadDeclination() {
  try {
    const v = parseFloat(localStorage.getItem("dp_declination"));
    if (!Number.isNaN(v)) return v;
  } catch (e) {}
  return DEFAULT_DECLINATION_HT;
}

function saveDeclination(v) {
  state.declination = v;
  try {
    localStorage.setItem("dp_declination", String(v));
  } catch (e) {}
}

/* Mwayèn sikilè ak yon ti lisaj (filtraj) pou bousòl la pa tranble twòp. */
function smoothHeading(prev, next, alpha) {
  if (prev === null) return next;
  const prevRad = prev * RAD;
  const nextRad = next * RAD;
  const x = Math.cos(prevRad) * (1 - alpha) + Math.cos(nextRad) * alpha;
  const y = Math.sin(prevRad) * (1 - alpha) + Math.sin(nextRad) * alpha;
  let deg = Math.atan2(y, x) * DEG;
  if (deg < 0) deg += 360;
  return deg;
}

function smoothLinear(prev, next, alpha) {
  if (prev === null) return next;
  return prev * (1 - alpha) + next * alpha;
}

const state = {
  services: [],
  satellites: [],
  academy: { modules: [] },
  devices: { categories: [] },
  service: null,
  satellite: null,
  position: null, // { lat, lon, accuracy }
  heading: null, // degre LISE/filtre, 0 = Nò (deja korije ak deklinezon)
  tilt: null, // degre elevasyon telefòn (0 = orizontal, 90 = vètikal anlè), lise
  rawHeading: null, // dènye lekti brit bousòl la (anvan filtraj ak deklinezon)
  rawTilt: null,
  watchId: null,
  orientationActive: false,
  declination: loadDeclination(), // deklinezon mayetik (degre, lès pozitif) pou konvèti bousòl -> Nò vrè
};

const $ = (sel) => document.querySelector(sel);

async function loadData() {
  const [servicesRes, satellitesRes, academyRes, devicesRes] = await Promise.all([
    fetch("data/services.json").then((r) => r.json()),
    fetch("data/satellites.json").then((r) => r.json()),
    fetch("data/academy.json").then((r) => r.json()),
    fetch("data/devices.json").then((r) => r.json()),
  ]);
  state.services = servicesRes;
  state.satellites = satellitesRes;
  state.academy = academyRes;
  state.devices = devicesRes;
}

/* ---------- Ekran yo ---------- */

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  $(`#${id}`).classList.add("active");
}

/* ---------- Meni prensipal (dashboard) ---------- */

const MAIN_CATEGORIES = [
  {
    id: "satellite-explorer",
    icon: "🛰️",
    title: "Satellite Explorer",
    desc: "Idantifye satelit (jewostasyonè) ki vizib nan syèl la apati kote w ye a.",
    action: "scan",
  },
  {
    id: "install-device-center",
    icon: "🛠️",
    title: "Installation & Device Center",
    desc: "Pwente Starlink, Canal+ ak lòt antèn fiks.",
    action: "install-menu",
  },
  {
    id: "device-knowledge",
    icon: "📱",
    title: "Device Knowledge Center",
    desc: "Katalòg 100 aparèy enfòmatik — non, kategori, fonksyon ak egzanp itilizasyon.",
    action: "device-catalog",
  },
  {
    id: "component-knowledge",
    icon: "⚙️",
    title: "Component Knowledge Center",
    desc: "Konprann pyès ak kòmpozan ekipman rezo/satelit yo.",
    action: "placeholder",
    planned: ["Katalòg pyès ak eksplikasyon chak youn", "Konbinezon pyès ak aparèy"],
  },
  {
    id: "smart-tech-diagnosis",
    icon: "🔍",
    title: "Smart Tech Diagnosis",
    desc: "Dyagnostik pwoblèm aparèy ak koneksyon.",
    action: "placeholder",
    planned: ["Dyagnostik pwoblèm aparèy", "Tès koneksyon pa-a-pa", "Rekòmandasyon repare"],
  },
  {
    id: "computer-software",
    icon: "💻",
    title: "Computer & Software Center",
    desc: "Aprann enfòmatik ak lojisyèl debaz.",
    action: "placeholder",
    planned: ["Kou enfòmatik konplè (Computer Academy)", "Gid lojisyèl debaz"],
  },
  {
    id: "network-center",
    icon: "🌐",
    title: "Network Center",
    desc: "Ekipman rezo, wifi ak koneksyon entènèt.",
    action: "placeholder",
    planned: ["Konfigirasyon routeur/wifi", "Dyagnostik rezo lakay/biznis"],
  },
  {
    id: "cybersecurity-center",
    icon: "🛡️",
    title: "Cybersecurity Center",
    desc: "Pwoteksyon kont pirataj ak bon pratik sekirite.",
    action: "placeholder",
    planned: ["Konsèy sekirite debaz", "Deteksyon risk kouran"],
  },
  {
    id: "tech-academy",
    icon: "🎓",
    title: "Tech Academy",
    desc: "Aprann enfòmatik ak teknoloji, modil pa modil.",
    action: "academy",
  },
  {
    id: "technical-support",
    icon: "🎧",
    title: "Technical Support",
    desc: "Jwenn èd ak yon teknisyen oswa asistan.",
    action: "placeholder",
    planned: ["Chatbot asistans (AI Assistant)", "Kontak dirèk ak teknisyen"],
  },
  {
    id: "more-services",
    icon: "➕",
    title: "More Services",
    desc: "Lòt sèvis k ap vini pita.",
    action: "placeholder",
    planned: ["Nouvo sèvis ap ajoute isit la"],
  },
];

function renderMainMenu() {
  const wrap = $("#main-menu");
  wrap.innerHTML = "";
  MAIN_CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "menu-card";
    btn.innerHTML = `
      <div class="menu-card-icon">${cat.icon}</div>
      <div class="menu-card-title">${cat.title}</div>
    `;
    btn.addEventListener("click", () => openCategory(cat));
    wrap.appendChild(btn);
  });
}

function openCategory(cat) {
  if (cat.action === "scan") {
    showScreen("screen-scan");
    startScanMode();
  } else if (cat.action === "install-menu") {
    showScreen("screen-install-menu");
  } else if (cat.action === "academy") {
    showScreen("screen-academy");
    renderAcademyHome();
  } else if (cat.action === "device-catalog") {
    showScreen("screen-devices");
    renderDeviceCategoryList();
  } else {
    openPlaceholder(cat);
  }
}

function openPlaceholder(cat) {
  $("#placeholder-title").textContent = `${cat.icon} ${cat.title}`;
  $("#placeholder-desc").textContent = cat.desc;
  const list = $("#placeholder-list");
  list.innerHTML = "";
  (cat.planned || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  });
  showScreen("screen-placeholder");
}

/* ---------- Device Knowledge Center (katalòg 100 aparèy) ---------- */

let devicesCurrentCategoryId = null;

function renderDeviceCategoryList() {
  const wrap = $("#device-category-list");
  wrap.innerHTML = "";
  $("#device-search").value = "";
  $("#device-search").oninput = (e) => renderDeviceCategoryList2(e.target.value.trim().toLowerCase());
  renderDeviceCategoryList2("");
}

function renderDeviceCategoryList2(searchTerm) {
  const wrap = $("#device-category-list");
  wrap.innerHTML = "";
  (state.devices.categories || []).forEach((cat) => {
    const matchesCat = cat.name.toLowerCase().includes(searchTerm);
    const matchingDevices = cat.devices.filter((d) => d.name.toLowerCase().includes(searchTerm));
    if (searchTerm && !matchesCat && matchingDevices.length === 0) return;

    const readyCount = cat.devices.filter((d) => d.ready).length;
    const btn = document.createElement("button");
    btn.className = "academy-module-card";
    btn.innerHTML = `
      <div class="academy-module-number">${cat.icon}</div>
      <div class="academy-module-body">
        <div class="academy-module-title">${cat.name}</div>
        <div class="academy-module-sub">${cat.devices.length} aparèy${readyCount ? ` · ${readyCount} pare` : ""}</div>
      </div>
      <div class="service-card-arrow">›</div>
    `;
    btn.addEventListener("click", () => openDeviceCategory(cat.id));
    wrap.appendChild(btn);
  });

  if (!wrap.children.length) {
    const empty = document.createElement("p");
    empty.className = "lead";
    empty.textContent = "Pa gen kategori ki matche rechèch la.";
    wrap.appendChild(empty);
  }
}

function openDeviceCategory(categoryId) {
  devicesCurrentCategoryId = categoryId;
  const cat = state.devices.categories.find((c) => c.id === categoryId);
  if (!cat) return;
  $("#device-category-title").textContent = `${cat.icon} ${cat.name}`;
  const readyCount = cat.devices.filter((d) => d.ready).length;
  $("#device-category-progress").textContent = `${readyCount}/${cat.devices.length} fich pare`;

  const list = $("#device-list");
  list.innerHTML = "";
  cat.devices.forEach((dev) => {
    const row = document.createElement("button");
    row.className = "academy-lesson-row" + (dev.ready ? "" : " notready");
    row.innerHTML = `
      <span class="academy-lesson-check">📦</span>
      <div class="academy-lesson-body">
        <div class="academy-lesson-title-row">${dev.name}</div>
      </div>
      ${dev.ready ? "" : '<span class="academy-badge-soon">Vini talè</span>'}
    `;
    row.addEventListener("click", () => openDeviceDetail(categoryId, dev.number));
    list.appendChild(row);
  });

  showScreen("screen-devices-category");
}

function openDeviceDetail(categoryId, deviceNumber) {
  const cat = state.devices.categories.find((c) => c.id === categoryId);
  if (!cat) return;
  const idx = cat.devices.findIndex((d) => d.number === deviceNumber);
  if (idx === -1) return;
  const dev = cat.devices[idx];
  devicesCurrentCategoryId = categoryId;

  $("#device-detail-kicker").textContent = cat.name;
  $("#device-detail-title").textContent = dev.name;

  const ready = dev.ready;
  $("#device-detail-ready").hidden = !ready;
  $("#device-detail-notready").hidden = ready;

  if (ready) {
    $("#device-detail-icon").textContent = dev.icon || "📦";
    $("#device-detail-function").textContent = dev.function || "";
    $("#device-detail-explanation").textContent = dev.explanation || "";
    $("#device-detail-example").textContent = dev.example || "";
  } else {
    $("#device-detail-icon").textContent = "🔒";
  }

  const prevDevice = cat.devices[idx - 1];
  const nextDevice = cat.devices[idx + 1];
  const prevBtn = $("#device-prev-btn");
  const nextBtn = $("#device-next-btn");
  prevBtn.disabled = !prevDevice;
  nextBtn.disabled = !nextDevice;
  prevBtn.onclick = () => prevDevice && openDeviceDetail(categoryId, prevDevice.number);
  nextBtn.onclick = () => nextDevice && openDeviceDetail(categoryId, nextDevice.number);

  showScreen("screen-device-detail");
}

/* ---------- Tech Academy ---------- */

const ACADEMY_ICONS = {
  computer: "💻",
  history: "🕰️",
  parts: "🧩",
  "hardware-software": "⚙️",
  peripherals: "⌨️",
  os: "🖥️",
  windows: "🪟",
  linux: "🐧",
  android: "🤖",
  files: "📁",
  word: "📝",
  excel: "📊",
  chart: "📈",
  powerpoint: "📽️",
  maintenance: "🧰",
  troubleshoot: "🔧",
  printer: "🖨️",
  safety: "🛟",
  network: "🔗",
  lanwifi: "📶",
  router: "📡",
  fiber: "💡",
  satnet: "🛰️",
  code: "💾",
  html: "🏗️",
  css: "🎨",
  javascript: "⚡",
  appmake: "🧪",
  firmware: "🔩",
  update: "⬇️",
  compat: "🧮",
  docs: "📋",
  ai: "🧠",
  chatbot: "💬",
  career: "🚀",
  phone: "📱",
  touch: "👆",
  battery: "🔋",
  usb: "🔌",
  storage: "💽",
  gps: "📍",
  bluetooth: "🩵",
  camera: "📷",
  backup: "☁️",
  cpu: "🧠",
  ram: "🗄️",
  motherboard: "🔲",
  gpu: "🎮",
  power: "🔋",
  cooling: "🌬️",
  display: "🖼️",
  adapter: "🔗",
  choose: "🛒",
  internet: "🌐",
  browser: "🧭",
  domain: "🏷️",
  hosting: "🗃️",
  sitemap: "🗺️",
  email: "📧",
  "cloud-docs": "📄",
  cloud: "☁️",
  videocall: "📹",
  ecommerce: "🛍️",
  design: "🎨",
  color: "🌈",
  typography: "🔤",
  logo: "🏵️",
  flyer: "📰",
  social: "📱",
  presentation: "🖼️",
  fileformat: "🗂️",
  banner: "🏳️",
  uiux: "🧩",
  photo: "📸",
  resolution: "🔳",
  lighting: "💡",
  mic: "🎙️",
  "video-edit": "🎬",
  subtitle: "💬",
  "ad-video": "📢",
  project: "📦",
  data: "🔢",
  database: "🗄️",
  table: "📋",
  sql: "🗃️",
  "app-data": "📲",
  files: "📁",
  catalog: "📒",
  stats: "📊",
  dashboard: "📈",
  mobileapp: "📱",
  frontend: "🖼️",
  api: "🔌",
  "ui-logic": "🧠",
  login: "🔐",
  pwa: "📲",
  offline: "📴",
  notification: "🔔",
  test: "✅",
  electronics: "⚡",
  voltage: "🔋",
  circuit: "🔀",
  resistor: "🎛️",
  led: "💡",
  sensor: "📡",
  "smart-device": "🏠",
  iot: "🌐",
  "smart-home": "🏡",
  robotics: "🤖",
  school: "🏫",
  business: "🏢",
  office: "🗄️",
  inventory: "📦",
  hr: "🧑‍💼",
  schedule: "🗓️",
  crm: "🤝",
  kpi: "📊",
  "project-mgmt": "🧭",
  decision: "🧠",
  cv: "📄",
  portfolio: "🖇️",
  entrepreneur: "💼",
  service: "🛎️",
  license: "📜",
  accessibility: "♿",
  pdf: "📕",
  ebook: "📱",
  ip: "🔢",
  mac: "🏷️",
  dns: "📇",
  dhcp: "🪪",
  ethernet: "🔌",
  connector: "🔗",
  wifiap: "📶",
  speed: "⏱️",
  clientserver: "🖥️",
  mobiledata: "📲",
  networkdesign: "🗺️",
  printer3d: "🖨️",
  ar: "🕶️",
  vr: "🥽",
  drone: "🛸",
  solar: "☀️",
  "smart-city": "🏙️",
};

let academyCurrentModuleId = null;
let academyCurrentLessonNumber = null;

function loadAcademyProgress() {
  try {
    const raw = localStorage.getItem("dp_academy_progress");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveAcademyProgress(progress) {
  try {
    localStorage.setItem("dp_academy_progress", JSON.stringify(progress));
  } catch (e) {}
}

function lessonKey(moduleId, lessonNumber) {
  return `${moduleId}:${lessonNumber}`;
}

function isLessonDone(moduleId, lessonNumber) {
  const progress = loadAcademyProgress();
  return !!progress[lessonKey(moduleId, lessonNumber)];
}

function setLessonDone(moduleId, lessonNumber, done) {
  const progress = loadAcademyProgress();
  const key = lessonKey(moduleId, lessonNumber);
  if (done) progress[key] = true;
  else delete progress[key];
  saveAcademyProgress(progress);
}

function saveAcademyLast(moduleId, lessonNumber) {
  try {
    localStorage.setItem("dp_academy_last", JSON.stringify({ moduleId, lessonNumber }));
  } catch (e) {}
}

function loadAcademyLast() {
  try {
    const raw = localStorage.getItem("dp_academy_last");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function loadAcademyFavorites() {
  try {
    const raw = localStorage.getItem("dp_academy_favorites");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function isLessonFavorite(moduleId, lessonNumber) {
  return loadAcademyFavorites().includes(lessonKey(moduleId, lessonNumber));
}

function toggleLessonFavorite(moduleId, lessonNumber) {
  const favs = loadAcademyFavorites();
  const key = lessonKey(moduleId, lessonNumber);
  const idx = favs.indexOf(key);
  if (idx === -1) favs.push(key);
  else favs.splice(idx, 1);
  try {
    localStorage.setItem("dp_academy_favorites", JSON.stringify(favs));
  } catch (e) {}
  return idx === -1;
}

function renderAcademyHome() {
  const last = loadAcademyLast();
  const continueLine = $("#academy-continue");
  if (last) {
    const mod = state.academy.modules.find((m) => m.id === last.moduleId);
    const lesson = mod && mod.lessons.find((l) => l.number === last.lessonNumber);
    if (mod && lesson) {
      continueLine.hidden = false;
      continueLine.innerHTML = `▶️ Kontinye: <b>${lesson.title}</b> (Modil ${mod.number})`;
      continueLine.onclick = () => openAcademyLesson(mod.id, lesson.number);
      continueLine.style.cursor = "pointer";
    } else {
      continueLine.hidden = true;
    }
  } else {
    continueLine.hidden = true;
  }
  renderAcademyModuleList("");
  $("#academy-search").value = "";
  $("#academy-search").oninput = (e) => renderAcademyModuleList(e.target.value.trim().toLowerCase());
}

function renderAcademyModuleList(searchTerm) {
  const wrap = $("#academy-module-list");
  wrap.innerHTML = "";
  const progress = loadAcademyProgress();

  state.academy.modules.forEach((mod) => {
    const matchesModule = mod.title.toLowerCase().includes(searchTerm);
    const matchingLessons = mod.lessons.filter((l) => l.title.toLowerCase().includes(searchTerm));
    if (searchTerm && !matchesModule && matchingLessons.length === 0) return;

    const doneCount = mod.lessons.filter((l) => progress[lessonKey(mod.id, l.number)]).length;
    const readyCount = mod.lessons.filter((l) => l.ready).length;

    const btn = document.createElement("button");
    btn.className = "academy-module-card";
    btn.innerHTML = `
      <div class="academy-module-number">${mod.number}</div>
      <div class="academy-module-body">
        <div class="academy-module-title">${mod.title}</div>
        <div class="academy-module-sub">${mod.lessons.length} leson${readyCount ? ` · ${readyCount} pare` : ""}${doneCount ? ` · ${doneCount} fini` : ""}</div>
      </div>
      <div class="service-card-arrow">›</div>
    `;
    btn.addEventListener("click", () => openAcademyModule(mod.id));
    wrap.appendChild(btn);
  });

  if (!wrap.children.length) {
    const empty = document.createElement("p");
    empty.className = "lead";
    empty.textContent = "Pa gen modil ki matche rechèch la.";
    wrap.appendChild(empty);
  }
}

function openAcademyModule(moduleId) {
  academyCurrentModuleId = moduleId;
  const mod = state.academy.modules.find((m) => m.id === moduleId);
  if (!mod) return;
  $("#academy-module-title").textContent = `Modil ${mod.number} — ${mod.title}`;
  const progress = loadAcademyProgress();
  const doneCount = mod.lessons.filter((l) => progress[lessonKey(mod.id, l.number)]).length;
  $("#academy-module-progress").textContent = `${doneCount}/${mod.lessons.length} leson fini`;

  const list = $("#academy-lesson-list");
  list.innerHTML = "";
  mod.lessons.forEach((lesson) => {
    const done = !!progress[lessonKey(mod.id, lesson.number)];
    const row = document.createElement("button");
    row.className = "academy-lesson-row" + (done ? " done" : "") + (lesson.ready ? "" : " notready");
    row.innerHTML = `
      <span class="academy-lesson-check">${done ? "✅" : "⬜"}</span>
      <div class="academy-lesson-body">
        <div class="academy-lesson-title-row">${lesson.number}. ${lesson.title}</div>
      </div>
      ${lesson.ready ? "" : '<span class="academy-badge-soon">Vini talè</span>'}
    `;
    row.addEventListener("click", () => openAcademyLesson(mod.id, lesson.number));
    list.appendChild(row);
  });

  showScreen("screen-academy-module");
}

function openAcademyLesson(moduleId, lessonNumber) {
  const mod = state.academy.modules.find((m) => m.id === moduleId);
  if (!mod) return;
  const idx = mod.lessons.findIndex((l) => l.number === lessonNumber);
  if (idx === -1) return;
  const lesson = mod.lessons[idx];

  academyCurrentModuleId = moduleId;
  academyCurrentLessonNumber = lessonNumber;
  saveAcademyLast(moduleId, lessonNumber);

  $("#academy-lesson-kicker").textContent = `Modil ${mod.number} · Leson ${lesson.number}`;
  $("#academy-lesson-title").textContent = lesson.title;

  const ready = lesson.ready && lesson.content;
  $("#academy-lesson-ready").hidden = !ready;
  $("#academy-lesson-notready").hidden = ready;

  if (ready) {
    const c = lesson.content;
    $("#academy-lesson-icon").textContent = ACADEMY_ICONS[c.icon] || "📘";
    $("#academy-lesson-intro").textContent = c.intro || "";
    $("#academy-lesson-example").textContent = c.example || "";
    $("#academy-lesson-summary").textContent = c.summary || "";

    const termsList = $("#academy-lesson-terms");
    termsList.innerHTML = "";
    (c.terms || []).forEach((t) => {
      const li = document.createElement("li");
      li.innerHTML = `<b>${t.term}</b> — ${t.def}`;
      termsList.appendChild(li);
    });

    const theoryWrap = $("#academy-lesson-theory");
    theoryWrap.innerHTML = "";
    (Array.isArray(c.theory) ? c.theory : c.theory ? [c.theory] : []).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      theoryWrap.appendChild(p);
    });

    const stepsWrap = $("#academy-lesson-steps-wrap");
    const stepsList = $("#academy-lesson-steps");
    stepsList.innerHTML = "";
    if (c.steps && c.steps.length) {
      c.steps.forEach((s) => {
        const li = document.createElement("li");
        li.textContent = s;
        stepsList.appendChild(li);
      });
      stepsWrap.hidden = false;
    } else {
      stepsWrap.hidden = true;
    }

    const pitfallsWrap = $("#academy-lesson-pitfalls-wrap");
    const pitfallsList = $("#academy-lesson-pitfalls");
    pitfallsList.innerHTML = "";
    if (c.pitfalls && c.pitfalls.length) {
      c.pitfalls.forEach((p) => {
        const li = document.createElement("li");
        li.textContent = p;
        pitfallsList.appendChild(li);
      });
      pitfallsWrap.hidden = false;
    } else {
      pitfallsWrap.hidden = true;
    }

    const diagramWrap = $("#academy-lesson-diagram-wrap");
    if (c.diagramSvg) {
      $("#academy-lesson-diagram").innerHTML = c.diagramSvg;
      diagramWrap.hidden = false;
    } else {
      $("#academy-lesson-diagram").innerHTML = "";
      diagramWrap.hidden = true;
    }
  } else {
    $("#academy-lesson-icon").textContent = "🔒";
  }

  const done = isLessonDone(moduleId, lessonNumber);
  const doneBtn = $("#academy-done-btn");
  doneBtn.textContent = done ? "✅ Fini" : "Make kòm fini";
  doneBtn.onclick = () => {
    setLessonDone(moduleId, lessonNumber, !done);
    openAcademyLesson(moduleId, lessonNumber);
  };

  const prevLesson = mod.lessons[idx - 1];
  const nextLesson = mod.lessons[idx + 1];
  const prevBtn = $("#academy-prev-btn");
  const nextBtn = $("#academy-next-btn");
  prevBtn.disabled = !prevLesson;
  nextBtn.disabled = !nextLesson;
  prevBtn.onclick = () => prevLesson && openAcademyLesson(moduleId, prevLesson.number);
  nextBtn.onclick = () => nextLesson && openAcademyLesson(moduleId, nextLesson.number);

  showScreen("screen-academy-lesson");
}

const SERVICE_ICONS = {
  sky: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.5 2.5M16.5 16.5L19 19M19 5l-2.5 2.5M7.5 16.5L5 19"/><circle cx="12" cy="12" r="4"/></svg>`,
  dish: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15a9 9 0 0 1 9-9"/><path d="M3 15l7 7"/><path d="M8 15a4 4 0 0 1 4-4"/><circle cx="3" cy="15" r="1.4" fill="currentColor" stroke="none"/><path d="M12 11l6 6"/><path d="M18 17v4M16 19h4"/></svg>`,
  scan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><path d="M12 3v2M12 19v2M21 12h-2M5 12H3"/></svg>`,
};

function renderServiceList() {
  const list = $("#service-list");
  list.innerHTML = "";
  state.services.forEach((svc) => {
    const btn = document.createElement("button");
    btn.className = "service-card";
    const icon = SERVICE_ICONS[svc.mode] || SERVICE_ICONS.dish;
    btn.innerHTML = `
      <div class="service-card-icon">${icon}</div>
      <div class="service-card-body">
        <div class="service-card-name">${svc.name}</div>
        <div class="service-card-desc">${svc.desc}</div>
      </div>
      <div class="service-card-arrow">›</div>
    `;
    btn.addEventListener("click", () => selectService(svc));
    list.appendChild(btn);
  });
}

function selectService(svc) {
  state.service = svc;
  if (svc.mode === "dish") {
    state.satellite =
      state.satellites.find((s) => s.id === svc.satelliteId) || state.satellites[0];
    showScreen("screen-satellite");
    renderSatellitePicker();
  } else if (svc.mode === "scan") {
    showScreen("screen-scan");
    startScanMode();
  } else {
    showScreen("screen-sky");
    startSkyMode();
  }
}

/* ---------- Chwa satelit (pou mòd antèn fiks) ---------- */

function renderSatellitePicker() {
  $("#satellite-title").textContent = state.service.name;
  const list = $("#satellite-list");
  list.innerHTML = "";
  state.satellites.forEach((sat) => {
    const btn = document.createElement("button");
    btn.className = "sat-option" + (sat.id === state.satellite.id ? " selected" : "");
    btn.innerHTML = `<div class="sat-name">${sat.name}</div><div class="sat-lon">${sat.longitude}°</div>`;
    btn.addEventListener("click", () => {
      state.satellite = { ...sat };
      if (sat.id === "custom") {
        $("#custom-lon-wrap").hidden = false;
        $("#custom-lon-input").focus();
      } else {
        $("#custom-lon-wrap").hidden = true;
        proceedToDish();
      }
      renderSatellitePicker();
    });
    list.appendChild(btn);
  });
  $("#custom-lon-wrap").hidden = state.satellite.id !== "custom";
}

$("#custom-lon-confirm").addEventListener("click", () => {
  const val = parseFloat($("#custom-lon-input").value);
  if (Number.isNaN(val)) {
    $("#custom-lon-error").hidden = false;
    return;
  }
  $("#custom-lon-error").hidden = true;
  state.satellite.longitude = val;
  state.satellite.name = `Pozisyon manyèl (${val}°)`;
  proceedToDish();
});

function proceedToDish() {
  showScreen("screen-dish");
  startDishMode();
}

/* ---------- Pozisyon GPS ---------- */

function requestLocation() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Telefòn/navigatè sa a pa gen GPS disponib."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  });
}

function watchLocation(onUpdate) {
  if (!("geolocation" in navigator)) return null;
  return navigator.geolocation.watchPosition(
    (pos) => onUpdate(pos.coords),
    () => {},
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
}

/* ---------- Bousòl / oryantasyon telefòn ---------- */

async function enableOrientation() {
  if (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof DeviceOrientationEvent.requestPermission === "function"
  ) {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== "granted") throw new Error("Pèmisyon bousòl la refize.");
    } catch (e) {
      throw e;
    }
  }
  window.addEventListener("deviceorientation", handleOrientation, true);
  state.orientationActive = true;
}

function handleOrientation(evt) {
  let heading = null;
  if (typeof evt.webkitCompassHeading === "number") {
    // iOS: deja mezire soti nan Nò mayetik
    heading = evt.webkitCompassHeading;
  } else if (evt.alpha !== null) {
    // Android: 'alpha' mezire kont Nò MAYETIK (konpas), menm lè 'absolute' true —
    // li PA konvèti pou deklinezon otomatikman sou pifò aparèy.
    heading = 360 - evt.alpha;
  }
  if (heading !== null) {
    const magHeading = (heading + 360) % 360;
    state.rawHeading = magHeading;
    // Korije ak deklinezon pou jwenn Nò VRE (menm referans ak Azimit kalkile a)
    const trueHeading = (magHeading + state.declination + 360) % 360;
    state.heading = smoothHeading(state.heading, trueHeading, 0.25);
  }
  // beta: enklinezon devan/dèyè (-180..180), 90 = telefòn kanpe dwat
  if (evt.beta !== null) {
    const tilt = 90 - evt.beta; // 0 = telefòn kouche plat, 90 = telefòn kanpe (vize orizon)
    state.rawTilt = tilt;
    state.tilt = smoothLinear(state.tilt, tilt, 0.3);
  }
  onOrientationTick();
}

/* ---------- Kalkil Azimit / Elevasyon / Skew (vektè ECEF -> ENU) ---------- */

function calcLookAngles(siteLatDeg, siteLonDeg, satLonDeg) {
  const lat = siteLatDeg * RAD;
  const lon = siteLonDeg * RAD;
  const satLon = satLonDeg * RAD;

  const satX = Rs * Math.cos(satLon);
  const satY = Rs * Math.sin(satLon);
  const satZ = 0;

  const obsX = Re * Math.cos(lat) * Math.cos(lon);
  const obsY = Re * Math.cos(lat) * Math.sin(lon);
  const obsZ = Re * Math.sin(lat);

  const dx = satX - obsX;
  const dy = satY - obsY;
  const dz = satZ - obsZ;

  const east = -Math.sin(lon) * dx + Math.cos(lon) * dy;
  const north =
    -Math.sin(lat) * Math.cos(lon) * dx -
    Math.sin(lat) * Math.sin(lon) * dy +
    Math.cos(lat) * dz;
  const up =
    Math.cos(lat) * Math.cos(lon) * dx +
    Math.cos(lat) * Math.sin(lon) * dy +
    Math.sin(lat) * dz;

  const horiz = Math.sqrt(east * east + north * north);
  const elevation = Math.atan2(up, horiz) * DEG;
  let azimuth = Math.atan2(east, north) * DEG;
  if (azimuth < 0) azimuth += 360;

  const range = Math.sqrt(dx * dx + dy * dy + dz * dz); // distans nan km

  const deltaLon = satLon - lon;
  let skew;
  if (Math.abs(lat) < 1e-6) {
    skew = deltaLon > 0 ? 90 : deltaLon < 0 ? -90 : 0;
  } else {
    skew = Math.atan(Math.sin(deltaLon) / Math.tan(lat)) * DEG;
  }

  return { azimuth, elevation, skew, range, visible: elevation > 0 };
}

/* Pou satelit jewostasyonè (GEO), altitid ak vitès òbital se menm valè pou
   tout satelit — se definisyon fizik òbit la, pa yon done espesifik satelit. */
const GEO_ALTITUDE_KM = Rs - Re; // ~35 786 km
const GEO_SPEED_KMS = 3.07; // km/s, apwoksimasyon estanda pou òbit jewostasyonè

/* ---------- Mòd Antèn Fiks (Canal+, elatriye) ---------- */

async function startDishMode() {
  $("#dish-status").innerHTML = `<span class="spinner"></span> N ap chèche pozisyon GPS ou...`;
  $("#dish-result").hidden = true;
  wasAligned = false;
  try {
    const coords = await requestLocation();
    state.position = coords;
    $("#dish-status").textContent = `Pozisyon jwenn (presizyon ~${Math.round(
      coords.accuracy
    )}m). N ap swiv bousòl la kounye a.`;
    $("#dish-result").hidden = false;
    renderDishResult();
    if (state.watchId) navigator.geolocation.clearWatch(state.watchId);
    state.watchId = watchLocation((c) => {
      state.position = c;
      renderDishResult();
    });
    await enableOrientation();
  } catch (err) {
    $("#dish-status").textContent =
      "Pa ka jwenn GPS/bousòl: " + (err.message || err) + ". Tcheke pèmisyon lokalizasyon nan paramèt navigatè a.";
  }
}

function onOrientationTick() {
  if ($("#screen-dish").classList.contains("active")) renderDishResult();
  if ($("#screen-sky").classList.contains("active")) renderSkyResult();
  if ($("#screen-scan").classList.contains("active")) renderScanResult();
}

/* Degre erè pa pwojte sou plan 2D (sib/bullseye), limite a yon reyon maks. */
function placeBullseye(dotEl, azDiffSigned, elDiffSigned, maxDeg, faceSize) {
  const r = faceSize / 2 - 10; // mete yon ti maj pou pwen an pa soti deyò
  const nx = Math.max(-1, Math.min(1, azDiffSigned / maxDeg));
  const ny = Math.max(-1, Math.min(1, -elDiffSigned / maxDeg));
  const x = faceSize / 2 + nx * r;
  const y = faceSize / 2 + ny * r;
  dotEl.style.left = x + "px";
  dotEl.style.top = y + "px";
}

const GPS_ACCURACY_WARN_M = 20;

function renderDishResult() {
  if (!state.position || !state.satellite) return;
  const { azimuth, elevation, skew, visible } = calcLookAngles(
    state.position.latitude,
    state.position.longitude,
    state.satellite.longitude
  );

  $("#dish-sat-name").textContent = state.satellite.name;
  $("#az-target").textContent = azimuth.toFixed(1) + "°";
  $("#el-target").textContent = elevation.toFixed(1) + "°";
  $("#skew-target").textContent = (skew >= 0 ? "+" : "") + skew.toFixed(1) + "°";

  const needle = $("#skew-needle");
  if (needle) needle.style.transform = `rotate(${skew}deg)`;

  if (!visible) {
    $("#dish-visibility-warning").hidden = false;
  } else {
    $("#dish-visibility-warning").hidden = true;
  }

  if (typeof state.position.accuracy === "number") {
    const accTxt = Math.round(state.position.accuracy) + "m";
    const accEl1 = $("#dish-accuracy-value");
    const accEl2 = $("#dish-accuracy-value2");
    if (accEl1) accEl1.textContent = accTxt;
    if (accEl2) accEl2.textContent = accTxt;
    const warn = $("#dish-accuracy-warning");
    if (warn) warn.hidden = state.position.accuracy <= GPS_ACCURACY_WARN_M;
  }

  let azOk = false;
  let elOk = false;

  if (state.heading !== null) {
    $("#heading-current").textContent = Math.round(state.heading) + "°";
    let diff = ((azimuth - state.heading + 540) % 360) - 180; // -180..180
    azOk = Math.abs(diff) <= 3;
    $("#az-diff").textContent = Math.round(Math.abs(diff)) + "°";
    setAligned("#az-align", azOk);

    if (state.tilt !== null) {
      $("#tilt-current").textContent = Math.round(state.tilt) + "°";
      let elDiff = state.tilt - elevation;
      elOk = Math.abs(elDiff) <= 2;
      $("#el-diff").textContent = Math.round(Math.abs(elDiff)) + "°";
      setAligned("#el-align", elOk);

      const dot = $("#target-dot");
      placeBullseye(dot, diff, elDiff, 25, 200);
      const nowAligned = azOk && elOk;
      dot.classList.toggle("ok", nowAligned);
      notifyAlignment(nowAligned);
    }
  }
}

let wasAligned = false;
function notifyAlignment(nowAligned) {
  if (nowAligned && !wasAligned && "vibrate" in navigator) {
    try {
      navigator.vibrate([40, 40, 80]);
    } catch (e) {}
  }
  wasAligned = nowAligned;
}

function setAligned(sel, ok) {
  const el = $(sel);
  el.textContent = ok ? "Aliyen ✓" : "Ajiste";
  el.classList.toggle("ok", ok);
  el.classList.toggle("pending", !ok);
}

/* ---------- Mòd Syèl Louvri (Starlink, elatriye) ---------- */

async function startSkyMode() {
  $("#sky-service-name").textContent = state.service.name;
  $("#sky-min-el").textContent = state.service.minElevation;
  resetSkyScan();
  try {
    await enableOrientation();
    $("#sky-status").textContent = "Vire telefòn ou dousman nan tout direksyon pou verifye syèl la.";
  } catch (err) {
    $("#sky-status").textContent =
      "Pa ka aktive bousòl la: " + (err.message || err) + ".";
  }
}

function renderSkyResult() {
  if (state.heading === null || state.tilt === null) return;
  $("#sky-heading").textContent = Math.round(state.heading) + "°";
  $("#sky-tilt").textContent = Math.round(state.tilt) + "°";

  const minEl = state.service.minElevation;
  const clear = state.tilt >= minEl;
  const badge = $("#sky-badge");
  badge.textContent = clear ? "Syèl louvri ✓" : "Twò ba — chèche pi wo";
  badge.classList.toggle("ok", clear);
  badge.classList.toggle("warn", !clear);

  const arc = $("#sky-arc-fill");
  const pct = Math.max(0, Math.min(100, (state.tilt / 90) * 100));
  arc.style.height = pct + "%";

  recordSkyDirection(state.heading, state.tilt, minEl);
}

/* Chak sektè (10°) kenbe pi ba ang kote itilizatè a te jwenn syèl LOUVRI
   (openFrom) ak si yo janm jwenn yon ang BLOKE (tanp. pi ba pase minEl). Sa
   bay yon apwoksimasyon "orizon obstak" pou chak direksyon, pa jis yon mak
   vèt/wouj sou yon sèl lekti. Deteksyon obstak otomatik pa kamera rete pou
   yon vèsyon pita (gade README). */
const SKY_SECTORS = 36; // 10° chak
let skySamples = makeEmptySkySamples();

function makeEmptySkySamples() {
  return new Array(SKY_SECTORS).fill(null).map(() => ({
    openFrom: null, // pi ba ang (elevasyon) ki te montre syèl louvri
    sawBlocked: false, // yo janm jwenn yon ang ki anba minEl nan direksyon sa a
    samples: 0,
  }));
}

function recordSkyDirection(heading, tilt, minEl) {
  const idx = Math.floor((((heading % 360) + 360) % 360) / (360 / SKY_SECTORS));
  const sector = skySamples[idx];
  sector.samples++;
  if (tilt >= minEl) {
    sector.openFrom = sector.openFrom === null ? tilt : Math.min(sector.openFrom, tilt);
  } else {
    sector.sawBlocked = true;
  }
  renderSkyMap(minEl);
}

function sectorStatus(sector) {
  if (sector.samples === 0) return "unscanned";
  if (sector.openFrom !== null) return "clear";
  if (sector.sawBlocked) return "blocked";
  return "unscanned";
}

function renderSkyMap(minEl) {
  const wrap = $("#sky-map");
  wrap.innerHTML = "";
  skySamples.forEach((sector, i) => {
    const status = sectorStatus(sector);
    const seg = document.createElement("div");
    seg.className = "sky-seg" + (status === "clear" ? " clear" : status === "blocked" ? " blocked" : "");
    seg.style.transform = `rotate(${i * (360 / SKY_SECTORS)}deg)`;
    // Longè ba a montre maj la: pi ba 'openFrom' konpare ak minEl, pi gran maj la.
    if (status === "clear" && typeof minEl === "number") {
      const margin = Math.max(0, 90 - sector.openFrom) / Math.max(1, 90 - minEl);
      seg.style.height = Math.max(0.22, Math.min(1, margin)) * 48 + "%";
    }
    wrap.appendChild(seg);
  });

  const total = skySamples.filter((s) => s.samples > 0).length;
  const clearCount = skySamples.filter((s) => sectorStatus(s) === "clear").length;
  const blockedCount = skySamples.filter((s) => sectorStatus(s) === "blocked").length;
  const summary = $("#sky-summary");
  if (summary) {
    summary.textContent =
      total === 0
        ? "Poko gen direksyon eskane — vire kò w dousman pou kòmanse."
        : `${clearCount}/${SKY_SECTORS} direksyon louvri · ${blockedCount} bloke · ${
            SKY_SECTORS - total
          } poko tcheke`;
  }
}

function resetSkyScan() {
  skySamples = makeEmptySkySamples();
  renderSkyMap(state.service ? state.service.minElevation : undefined);
}

/* ---------- Idantifye Satelit nan Syèl la (scan) ---------- */

async function startScanMode() {
  $("#scan-status").innerHTML = `<span class="spinner"></span> N ap chèche pozisyon GPS ou...`;
  $("#scan-result").hidden = true;
  try {
    const coords = await requestLocation();
    state.position = coords;
    $("#scan-status").textContent =
      "Pozisyon jwenn. Vire telefòn ou nan syèl la pou idantifye pozisyon yo.";
    $("#scan-result").hidden = false;
    if (state.watchId) navigator.geolocation.clearWatch(state.watchId);
    state.watchId = watchLocation((c) => {
      state.position = c;
      renderScanResult();
    });
    await enableOrientation();
    renderScanResult();
  } catch (err) {
    $("#scan-status").textContent =
      "Pa ka jwenn GPS/bousòl: " + (err.message || err) + ".";
  }
}

function visibleSatellites() {
  if (!state.position) return [];
  return state.satellites
    .filter((s) => s.id !== "custom")
    .map((s) => ({
      ...s,
      ...calcLookAngles(state.position.latitude, state.position.longitude, s.longitude),
    }))
    .filter((s) => s.visible)
    .sort((a, b) => a.azimuth - b.azimuth);
}

let scanSearchTerm = "";

function renderScanResult() {
  if (!state.position) return;
  const sats = visibleSatellites();
  state.lastScanSats = sats; // kenbe pou detay/klik

  if (state.heading !== null) {
    $("#scan-current-az").textContent = Math.round(state.heading) + "°";
  }
  if (state.tilt !== null) {
    $("#scan-current-el").textContent = Math.round(state.tilt) + "°";
  }

  const term = scanSearchTerm.trim().toLowerCase();
  const filtered = term
    ? sats.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          String(s.longitude).includes(term) ||
          (s.operator || "").toLowerCase().includes(term)
      )
    : sats;

  const list = $("#scan-list");
  list.innerHTML = "";
  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "lead";
    empty.textContent = "Pa gen pozisyon ki koresponn ak rechèch la.";
    list.appendChild(empty);
  }
  filtered.forEach((s) => {
    const row = document.createElement("div");
    row.className = "scan-list-item";
    row.innerHTML = `<span class="name">${s.name}</span><span class="az-el">${s.azimuth.toFixed(
      0
    )}° Az · ${s.elevation.toFixed(0)}° El</span>`;
    row.addEventListener("click", () => openSatelliteDetail(s));
    list.appendChild(row);
  });

  if (state.heading === null || state.tilt === null) return;

  let best = null;
  let bestDist = Infinity;
  sats.forEach((s) => {
    const azDiff = Math.abs(((s.azimuth - state.heading + 540) % 360) - 180);
    const elDiff = Math.abs(s.elevation - state.tilt);
    const dist = Math.hypot(azDiff, elDiff);
    if (dist < bestDist) {
      bestDist = dist;
      best = s;
    }
  });

  const matchBox = $("#scan-match");
  if (best && bestDist <= 6) {
    matchBox.hidden = false;
    $("#scan-match-name").textContent = best.name;
    $("#scan-match-sub").textContent = `${best.longitude}° · Az ${best.azimuth.toFixed(
      0
    )}° · El ${best.elevation.toFixed(0)}° · Tape pou plis detay`;
    matchBox.onclick = () => openSatelliteDetail(best);
  } else {
    matchBox.hidden = true;
  }
}

/* ---------- Satellite Explorer: paj detay ---------- */

function satelliteIconSVG() {
  return `
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="27" y="26" width="10" height="12" rx="2" fill="var(--accent)" />
      <rect x="2" y="24" width="18" height="16" rx="2" fill="none" stroke="var(--accent-2)" stroke-width="2" />
      <line x1="20" y1="32" x2="27" y2="32" stroke="var(--accent-2)" stroke-width="2" />
      <rect x="44" y="24" width="18" height="16" rx="2" fill="none" stroke="var(--accent-2)" stroke-width="2" />
      <line x1="37" y1="32" x2="44" y2="32" stroke="var(--accent-2)" stroke-width="2" />
      <line x1="32" y1="26" x2="32" y2="14" stroke="var(--fg-dim)" stroke-width="2" />
      <circle cx="32" cy="12" r="3" fill="var(--ok)" />
    </svg>
  `;
}

function openSatelliteDetail(sat) {
  $("#sat-detail-icon").innerHTML = satelliteIconSVG();
  $("#sat-detail-name").textContent = sat.name;
  $("#sat-detail-note").textContent = sat.note || "";
  $("#sat-detail-operator").textContent = sat.operator || "Pa konfime";
  $("#sat-detail-orbit").textContent = sat.orbit || "—";
  $("#sat-detail-altitude").textContent =
    sat.orbit === "GEO" ? Math.round(GEO_ALTITUDE_KM).toLocaleString("fr-FR") + " km" : "—";
  $("#sat-detail-speed").textContent = sat.orbit === "GEO" ? GEO_SPEED_KMS + " km/s" : "—";
  $("#sat-detail-az").textContent = sat.azimuth.toFixed(1) + "°";
  $("#sat-detail-el").textContent = sat.elevation.toFixed(1) + "°";
  $("#sat-detail-range").textContent = Math.round(sat.range).toLocaleString("fr-FR") + " km";
  $("#sat-detail-updated").textContent = new Date().toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  $("#sat-detail").hidden = false;
}

$("#sat-detail-close").addEventListener("click", () => {
  $("#sat-detail").hidden = true;
});
$("#sat-detail").addEventListener("click", (e) => {
  if (e.target.id === "sat-detail") $("#sat-detail").hidden = true;
});

const scanSearchInput = $("#scan-search");
if (scanSearchInput) {
  scanSearchInput.addEventListener("input", (e) => {
    scanSearchTerm = e.target.value;
    renderScanResult();
  });
}

/* ---------- Navigasyon jeneral ---------- */

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".back-btn");
  if (btn) {
    stopSensors();
    const target = btn.dataset.back || "screen-home";
    showScreen(target);
    // Reta sou yon ekran Academy ap afekte pa done ki chanje pandan n
    // te sou yon lòt ekran (pwogrè, "kontinye kote w te rete") — rafrechi
    // kontni an pou l pa rete ak vye valè.
    if (target === "screen-academy") renderAcademyHome();
    else if (target === "screen-academy-module" && academyCurrentModuleId) {
      openAcademyModule(academyCurrentModuleId);
    } else if (target === "screen-devices") renderDeviceCategoryList();
    else if (target === "screen-devices-category" && devicesCurrentCategoryId) {
      openDeviceCategory(devicesCurrentCategoryId);
    }
  }
});

function stopSensors() {
  if (state.watchId) {
    navigator.geolocation.clearWatch(state.watchId);
    state.watchId = null;
  }
}

/* ---------- Paramèt (deklinezon mayetik) ---------- */

$("#settings-btn").addEventListener("click", () => {
  const panel = $("#settings-panel");
  panel.hidden = !panel.hidden;
  if (!panel.hidden) $("#declination-input").value = state.declination;
});

const skyResetBtn = $("#sky-reset-btn");
if (skyResetBtn) skyResetBtn.addEventListener("click", resetSkyScan);

$("#declination-save").addEventListener("click", () => {
  const val = parseFloat($("#declination-input").value);
  if (!Number.isNaN(val)) {
    saveDeclination(val);
    $("#settings-panel").hidden = true;
  }
});

/* ---------- Demaraj ---------- */

(async function init() {
  await loadData();
  renderMainMenu();
  renderServiceList();
  renderSkyMap();
  showScreen("screen-home");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
