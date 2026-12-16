/* Dam's Pointer — lojik prensipal la
   Tout kalkil fèt lokalman nan telefòn lan, san koneksyon entènèt obligatwa
   (done sèvis/satelit yo chaje soti nan fichye JSON lokal yo). */

const Re = 6378.137; // reyon tè a (km)
const Rs = 42164.17; // reyon òbit jewostasyonè (km, mezire soti nan sant tè a)
const DEG = 180 / Math.PI;
const RAD = Math.PI / 180;

const state = {
  services: [],
  satellites: [],
  service: null,
  satellite: null,
  position: null, // { lat, lon, accuracy }
  heading: null, // degre, 0 = Nò
  tilt: null, // degre elevasyon telefòn (0 = orizontal, 90 = vètikal anlè)
  watchId: null,
  orientationActive: false,
};

const $ = (sel) => document.querySelector(sel);

async function loadData() {
  const [servicesRes, satellitesRes] = await Promise.all([
    fetch("data/services.json").then((r) => r.json()),
    fetch("data/satellites.json").then((r) => r.json()),
  ]);
  state.services = servicesRes;
  state.satellites = satellitesRes;
}

/* ---------- Ekran yo ---------- */

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
  $(`#${id}`).classList.add("active");
}

function renderServiceList() {
  const list = $("#service-list");
  list.innerHTML = "";
  state.services.forEach((svc) => {
    const btn = document.createElement("button");
    btn.className = "service-card";
    btn.innerHTML = `
      <div class="service-card-icon">${svc.mode === "sky" ? "🛰️" : "📡"}</div>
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
  } else if (evt.absolute && evt.alpha !== null) {
    heading = 360 - evt.alpha;
  } else if (evt.alpha !== null) {
    heading = 360 - evt.alpha;
  }
  if (heading !== null) {
    state.heading = (heading + 360) % 360;
  }
  // beta: enklinezon devan/dèyè (-180..180), 90 = telefòn kanpe dwat
  if (evt.beta !== null) {
    state.tilt = 90 - evt.beta; // 0 = telefòn kouche plat, 90 = telefòn kanpe (vize orizon)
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

  const deltaLon = satLon - lon;
  let skew;
  if (Math.abs(lat) < 1e-6) {
    skew = deltaLon > 0 ? 90 : deltaLon < 0 ? -90 : 0;
  } else {
    skew = Math.atan(Math.sin(deltaLon) / Math.tan(lat)) * DEG;
  }

  return { azimuth, elevation, skew, visible: elevation > 0 };
}

/* ---------- Mòd Antèn Fiks (Canal+, elatriye) ---------- */

async function startDishMode() {
  $("#dish-status").textContent = "N ap chèche pozisyon GPS ou...";
  $("#dish-result").hidden = true;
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
      dot.classList.toggle("ok", azOk && elOk);
    }
  }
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

  recordSkyDirection(state.heading, clear);
}

const skySamples = new Array(36).fill(null); // 36 sektè, 10° chak

function recordSkyDirection(heading, clear) {
  const idx = Math.floor(((heading % 360) + 360) % 360 / 10);
  skySamples[idx] = clear;
  renderSkyMap();
}

function renderSkyMap() {
  const wrap = $("#sky-map");
  wrap.innerHTML = "";
  skySamples.forEach((val, i) => {
    const seg = document.createElement("div");
    seg.className =
      "sky-seg" + (val === true ? " clear" : val === false ? " blocked" : "");
    seg.style.transform = `rotate(${i * 10}deg)`;
    wrap.appendChild(seg);
  });
}

/* ---------- Idantifye Satelit nan Syèl la (scan) ---------- */

async function startScanMode() {
  $("#scan-status").textContent = "N ap chèche pozisyon GPS ou...";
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

function renderScanResult() {
  if (!state.position) return;
  const sats = visibleSatellites();

  if (state.heading !== null) {
    $("#scan-current-az").textContent = Math.round(state.heading) + "°";
  }
  if (state.tilt !== null) {
    $("#scan-current-el").textContent = Math.round(state.tilt) + "°";
  }

  const list = $("#scan-list");
  list.innerHTML = "";
  sats.forEach((s) => {
    const row = document.createElement("div");
    row.className = "scan-list-item";
    row.innerHTML = `<span class="name">${s.name}</span><span class="az-el">${s.azimuth.toFixed(
      0
    )}° Az · ${s.elevation.toFixed(0)}° El</span>`;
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
    )}° · El ${best.elevation.toFixed(0)}°`;
  } else {
    matchBox.hidden = true;
  }
}

/* ---------- Navigasyon jeneral ---------- */

document.addEventListener("click", (e) => {
  if (e.target.closest(".back-btn")) {
    stopSensors();
    showScreen("screen-home");
  }
});

function stopSensors() {
  if (state.watchId) {
    navigator.geolocation.clearWatch(state.watchId);
    state.watchId = null;
  }
}

/* ---------- Demaraj ---------- */

(async function init() {
  await loadData();
  renderServiceList();
  renderSkyMap();
  showScreen("screen-home");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
