"use strict";

/* ============================================================
   УРОВНИ (без изменений)
   ============================================================ */
const LEVELS = [
  { id: 1, name: "Старт с Земли", desc: "Аркада: метеоры и канистры",
    baseSpeed: 14, fuelBurnPerSec: 3.0, meteorEverySec: 1.4,
    meteorSpeedMin: 18, meteorSpeedMax: 30, canEverySec: 3.0,
    canFuelBonus: 12, star2RemainPct: 25, star3RemainPct: 50 },
  { id: 2, name: "Межпланетный перелёт", desc: "Больше метеоров, топливо тает быстрее",
    baseSpeed: 16, fuelBurnPerSec: 3.5, meteorEverySec: 1.1,
    meteorSpeedMin: 20, meteorSpeedMax: 34, canEverySec: 3.1,
    canFuelBonus: 11, star2RemainPct: 28, star3RemainPct: 52 },
  { id: 3, name: "Коррекции", desc: "Плотнее поток метеоров",
    baseSpeed: 18, fuelBurnPerSec: 4.0, meteorEverySec: 0.9,
    meteorSpeedMin: 22, meteorSpeedMax: 38, canEverySec: 3.2,
    canFuelBonus: 10, star2RemainPct: 31, star3RemainPct: 54 },
  { id: 4, name: "Прибытие к Юпитеру", desc: "Метеоры чаще и быстрее",
    baseSpeed: 20, fuelBurnPerSec: 4.6, meteorEverySec: 0.75,
    meteorSpeedMin: 24, meteorSpeedMax: 42, canEverySec: 3.4,
    canFuelBonus: 10, star2RemainPct: 34, star3RemainPct: 56 },
  { id: 5, name: "Гравитационный манёвр", desc: "Плотный поток, топливо на исходе",
    baseSpeed: 23, fuelBurnPerSec: 5.3, meteorEverySec: 0.6,
    meteorSpeedMin: 27, meteorSpeedMax: 46, canEverySec: 3.6,
    canFuelBonus: 9, star2RemainPct: 38, star3RemainPct: 58 },
  { id: 6, name: "Переход к Каллисто", desc: "Лавировать между метеорами",
    baseSpeed: 26, fuelBurnPerSec: 6.2, meteorEverySec: 0.48,
    meteorSpeedMin: 30, meteorSpeedMax: 50, canEverySec: 3.8,
    canFuelBonus: 8, star2RemainPct: 42, star3RemainPct: 61 },
  { id: 7, name: "Выход на орбиту", desc: "Жёстко: метеоры почти без пауз",
    baseSpeed: 30, fuelBurnPerSec: 7.2, meteorEverySec: 0.36,
    meteorSpeedMin: 34, meteorSpeedMax: 55, canEverySec: 4.1,
    canFuelBonus: 7, star2RemainPct: 46, star3RemainPct: 64 },
  { id: 8, name: "Финальная коррекция", desc: "Финальный экзамен: максимум метеоров",
    baseSpeed: 35, fuelBurnPerSec: 8.5, meteorEverySec: 0.25,
    meteorSpeedMin: 38, meteorSpeedMax: 62, canEverySec: 4.5,
    canFuelBonus: 6, star2RemainPct: 50, star3RemainPct: 68 },
];

const COMMON = {
  worldW: 100, worldH: 180, finishY: 170, shipStartY: 10,
  refDv: 6.0, dvMin: 3.0, dvMax: 12.0,
  fuelMinPct: 30, fuelMaxPct: 100, fuelToUnits: 1,
  heavyThresholdPct: 80, heavySpeedFactor: 0.95,
  meteorRadius: 3, meteorStartDelay: 2,
  canSpeedMin: 16, canSpeedMax: 24, canSize: 4, canStartDelay: 4,
  canNearShipChance: 0.7, canNearShipRange: 20,
  keySpeed: 45, edgeMargin: 8,
  scoreFinish: 100, scorePerFuel: 2, scorePerCan: 15,
  unlockKey: "kallisto_unlocked", bestKeyPrefix: "kallisto_best_l",
};

const TOTAL_LEVELS = LEVELS.length;

/* ============================================================
   АСТРОНОМИЯ: константы и формулы (км, км/с, с)
   ============================================================ */
const ASTRO = {
  AU: 149597870.7,
  DAY: 86400,
  MU_SUN: 1.32712440018e11,
  MU_EARTH: 398600.4418,
  MU_JUPITER: 1.26686534e8,
  MU_CALLISTO: 7179.289,
  R_EARTH_ORBIT: 1.0 * 149597870.7,
  R_JUPITER_ORBIT: 5.2044 * 149597870.7,
  R_CALLISTO_ORBIT: 1.8827e6,
  R_LEO: 6678,
  R_EARTH: 6371,
  R_JUPITER: 71492,
  R_CALLISTO: 2410,
};

function visViva(r, a, mu) {
  return Math.sqrt(Math.max(0, mu * (2 / r - 1 / a)));
}

function semiMajorFromState(r, v, mu) {
  const eps = (v * v) / 2 - mu / r;
  if (Math.abs(eps) < 1e-14) return Infinity;
  return -mu / (2 * eps);
}

function solveKeplerEllipse(M, e) {
  let E = M;
  for (let i = 0; i < 30; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    const d = f / fp;
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

function solveKeplerHyperbola(M, e) {
  let H = M > 0 ? Math.log((2 * M) / e + 1.8) : 0;
  for (let i = 0; i < 40; i++) {
    const f = e * Math.sinh(H) - H - M;
    const fp = e * Math.cosh(H) - 1;
    const d = f / fp;
    H -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return H;
}

// Эллипс: t=0 в перицентре. Возвращает {x, y, vx, vy, r}
function keplerEllipseState(a, e, mu, t, omega) {
  const n = Math.sqrt(mu / (a * a * a));
  const M = n * t;
  const E = solveKeplerEllipse(M, e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const r = a * (1 - e * cosE);
  const xP = a * (cosE - e);
  const yP = a * Math.sqrt(1 - e * e) * sinE;
  const fac = Math.sqrt(mu * a) / r;
  const vxP = -fac * sinE;
  const vyP = fac * Math.sqrt(1 - e * e) * cosE;
  const co = Math.cos(omega);
  const so = Math.sin(omega);
  return {
    x: xP * co - yP * so,
    y: xP * so + yP * co,
    vx: vxP * co - vyP * so,
    vy: vxP * so + vyP * co,
    r: r,
  };
}

// Гипербола: t=0 в перицентре, aAbs — модуль большой полуоси
function keplerHyperbolaState(aAbs, e, mu, t, omega) {
  const n = Math.sqrt(mu / (aAbs * aAbs * aAbs));
  const M = n * t;
  const H = solveKeplerHyperbola(M, e);
  const coshH = Math.cosh(H);
  const sinhH = Math.sinh(H);
  const r = aAbs * (e * coshH - 1);
  const xP = aAbs * (e - coshH);
  const yP = aAbs * Math.sqrt(e * e - 1) * sinhH;
  const fac = Math.sqrt(mu * aAbs) / r;
  const vxP = -fac * sinhH;
  const vyP = fac * Math.sqrt(e * e - 1) * coshH;
  const co = Math.cos(omega);
  const so = Math.sin(omega);
  return {
    x: xP * co - yP * so,
    y: xP * so + yP * co,
    vx: vxP * co - vyP * so,
    vy: vxP * so + vyP * co,
    r: r,
  };
}

// Элементы орбиты из вектора состояния (2D). Возвращает {a, e, omega}.
function orbitFromState(rx, ry, vx, vy, mu) {
  const r = Math.hypot(rx, ry);
  const v2 = vx * vx + vy * vy;
  const eps = v2 / 2 - mu / r;
  const a = Math.abs(eps) < 1e-14 ? Infinity : -mu / (2 * eps);
  const h = rx * vy - ry * vx; // удельный момент (z)
  const ex = (vy * h) / mu - rx / r;
  const ey = (-vx * h) / mu - ry / r;
  const e = Math.hypot(ex, ey);
  const omega = Math.atan2(ey, ex);
  return { a, e, h, omega };
}

// Тело на круговой орбите вокруг центра: положение в момент t
function circularBodyPos(r, omega0, omegaRate, t) {
  const ang = omega0 + omegaRate * t;
  return {
    x: r * Math.cos(ang),
    y: r * Math.sin(ang),
    vx: -r * omegaRate * Math.sin(ang),
    vy: r * omegaRate * Math.cos(ang),
    ang,
  };
}

/* ============================================================
   УТИЛИТЫ
   ============================================================ */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const fmtStars = (n) =>
  "★".repeat(n) + '<span class="empty">' + "★".repeat(3 - n) + "</span>";

function currentConfig() {
  return LEVELS[game.currentLevel - 1] || LEVELS[0];
}

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
const game = {
  screen: "setup", currentLevel: 1, pendingLevel: null,
  dv: COMMON.refDv, fuelPct: 70, running: false,
  timeSec: 0, shipX: COMMON.worldW / 2, shipY: COMMON.shipStartY,
  fuel: 0, fuelStart: 0, cansCollected: 0,
  meteors: [], cans: [], nextMeteorAt: 0, nextCanAt: 0,
  pointerActive: false, pointerX: null,
  keys: { left: false, right: false },
  lastTs: 0, rafId: null, outcome: null, loseReason: "",
  previewRafId: null, previewStartTs: 0,
};

/* ============================================================
   DOM
   ============================================================ */
const ui = {
  levelSubtitle: $("levelSubtitle"), setupTitle: $("setupTitle"),
  levelSelect: $("levelSelect"), levelGrid: $("levelGrid"),
  previewBlock: $("previewBlock"), previewCanvas: $("previewCanvas"),
  previewCaption: $("previewCaption"), playLevelBtn: $("playLevelBtn"),
  setupPanel: $("setupPanel"), arcadePanel: $("arcadePanel"), resultPanel: $("resultPanel"),
  dvRange: $("dvDeparture"), dvNum: $("dvDepartureNum"), dvHint: $("dvHint"),
  fuelRange: $("fuelStart"), fuelNum: $("fuelStartNum"),
  launchBtn: $("launchBtn"), toLevelsBtn: $("toLevelsBtn"),
  arcadeResetBtn: $("arcadeResetBtn"), retryBtn: $("retryBtn"), levelsBtn: $("levelsBtn"),
  canvas: $("arcadeCanvas"),
  fuelBar: $("fuelBar"), fuelVal: $("fuelVal"), progressBar: $("progressBar"),
  timerVal: $("timerVal"), canVal: $("canVal"), arcadeHint: $("arcadeHint"),
  resultTitle: $("resultTitle"), resultText: $("resultText"),
  resultStars: $("resultStars"), unlockHint: $("unlockHint"),
};

const ctx = ui.canvas.getContext("2d");
const pctx = ui.previewCanvas.getContext("2d");

/* ============================================================
   ПРОГРЕССИЯ
   ============================================================ */
let memoryUnlocked = 1;

function getUnlocked() {
  try {
    const raw = localStorage.getItem(COMMON.unlockKey);
    if (raw === null) return memoryUnlocked;
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) return memoryUnlocked;
    return clamp(n, 1, TOTAL_LEVELS);
  } catch (e) {
    return memoryUnlocked;
  }
}

function setUnlocked(n) {
  const v = clamp(n, 1, TOTAL_LEVELS);
  memoryUnlocked = Math.max(memoryUnlocked, v);
  try { localStorage.setItem(COMMON.unlockKey, String(v)); } catch (e) {}
}

function bestKeyFor(levelId) { return COMMON.bestKeyPrefix + levelId; }

/* ============================================================
   ЭКРАНЫ
   ============================================================ */
function showScreen(name) {
  game.screen = name;
  ui.setupPanel.hidden = name !== "setup";
  ui.arcadePanel.hidden = name !== "arcade";
  ui.resultPanel.hidden = name !== "result";
  ui.levelSelect.hidden = name !== "levels";
  if (name !== "levels") stopPreview();
  updateSubtitle();
}

function updateSubtitle() {
  const cfg = currentConfig();
  if (ui.levelSubtitle) ui.levelSubtitle.textContent = "Уровень " + cfg.id + " · " + cfg.name;
  if (ui.setupTitle) ui.setupTitle.textContent = "Уровень " + cfg.id + " · " + cfg.name;
}

function renderLevelSelect() {
  const unlocked = getUnlocked();
  ui.levelGrid.innerHTML = "";
  for (const lv of LEVELS) {
    const open = lv.id <= unlocked;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-card" + (open ? "" : " locked");
    btn.dataset.levelId = String(lv.id);
    btn.innerHTML =
      '<span class="num">Уровень ' + lv.id + "</span>" +
      '<span class="name">' + lv.name + "</span>" +
      '<span class="desc">' + (open ? lv.desc : "заблокировано") + "</span>";
    btn.addEventListener("click", function () {
      if (open) selectLevelForPreview(lv.id);
      else alert("Сначала пройдите предыдущий уровень.");
    });
    ui.levelGrid.appendChild(btn);
  }
}

function selectLevelForPreview(levelId) {
  game.pendingLevel = levelId;
  const cards = ui.levelGrid.querySelectorAll(".level-card");
  cards.forEach(function (c) {
    c.classList.toggle("selected", c.dataset.levelId === String(levelId));
  });
  startPreview(levelId);
}

/* ============================================================
   ПРЕДПРОСМОТР: общие помощники
   ============================================================ */
function startPreview(levelId) {
  const p = PREVIEWS[levelId - 1];
  if (!p) return;
  ui.previewBlock.hidden = false;
  ui.previewCaption.textContent = p.caption();
  resizePreviewCanvas();
  cancelAnimationFrame(game.previewRafId);
  game.previewStartTs = 0;
  game.previewRafId = requestAnimationFrame(previewLoop);
}

function stopPreview() {
  cancelAnimationFrame(game.previewRafId);
  game.previewRafId = null;
  if (ui.previewBlock) ui.previewBlock.hidden = true;
}

function previewLoop(ts) {
  if (game.screen !== "levels" || game.pendingLevel === null) return;
  const p = PREVIEWS[game.pendingLevel - 1];
  if (!p) return;
  if (!game.previewStartTs) game.previewStartTs = ts;
  const elapsed = ts - game.previewStartTs;
  const t = (elapsed % p.duration) / p.duration;
  drawPreviewFrame(game.pendingLevel, t);
  game.previewRafId = requestAnimationFrame(previewLoop);
}

function resizePreviewCanvas() {
  const rect = ui.previewCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(rect.width * dpr);
  const h = Math.round(rect.height * dpr);
  if (ui.previewCanvas.width !== w || ui.previewCanvas.height !== h) {
    ui.previewCanvas.width = w;
    ui.previewCanvas.height = h;
  }
}

function drawPreviewFrame(levelId, t) {
  const w = ui.previewCanvas.width;
  const h = ui.previewCanvas.height;
  pctx.clearRect(0, 0, w, h);
  const grad = pctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0a1830");
  grad.addColorStop(1, "#060a18");
  pctx.fillStyle = grad;
  pctx.fillRect(0, 0, w, h);
  const p = PREVIEWS[levelId - 1];
  if (p && typeof p.draw === "function") p.draw(pctx, w, h, t);
}

// Помощники рисования
function pvCircle(c, cx, cy, r, fill, stroke, lw) {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
}
function pvLabel(c, x, y, text, color) {
  c.fillStyle = color || "#9aa4c7";
  c.font = "12px system-ui, sans-serif";
  c.fillText(text, x, y);
}
function pvShip(c, x, y, angle, color) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.fillStyle = color || "#e8ecff";
  c.beginPath(); c.moveTo(7, 0); c.lineTo(-5, 4); c.lineTo(-5, -4); c.closePath(); c.fill();
  c.restore();
}
function pvTrail(c, pts, color, lw) {
  if (pts.length < 2) return;
  c.strokeStyle = color; c.lineWidth = lw || 1.6;
  c.beginPath();
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
  c.stroke();
}
// Проекция мировых координат в экранные: подбираем масштаб под extent
function makeProjection(w, h, extentX, extentY, margin) {
  const m = margin || 0.08;
  const sx = (w * (1 - 2 * m)) / (2 * extentX);
  const sy = (h * (1 - 2 * m)) / (2 * extentY);
  const s = Math.min(sx, sy);
  const cx = w / 2;
  const cy = h / 2;
  return {
    s,
    toX: function (x) { return cx + x * s; },
    toY: function (y) { return cy - y * s; },
    scale: s,
  };
}

/* ============================================================
   ВОСЕМЬ ПРЕДПРОСМОТРОВ НА ФОРМУЛАХ
   ============================================================ */

/* Уровень 1: круговая НОО + гипербола отхода от Земли */
function drawPreviewEarth(c, w, h, t) {
  const R = ASTRO.R_EARTH;
  const rLEO = ASTRO.R_LEO;
  const vLEO = Math.sqrt(ASTRO.MU_EARTH / rLEO);
  // Иллюстративный импульс отлёта: Δv = 3.6 км/с сверх круговой
  const dv = 3.6;
  const vAfter = vLEO + dv;
  const vInf2 = vAfter * vAfter - (2 * ASTRO.MU_EARTH) / rLEO;
  const vInf = Math.sqrt(Math.max(1e-6, vInf2));
  const aHyp = ASTRO.MU_EARTH / (vInf * vInf); // модуль большой полуоси
  const eHyp = 1 + (rLEO * vInf * vInf) / ASTRO.MU_EARTH;

  // Масштаб: показываем окрестность Земли + хвост гиперболы
  const extent = R * 8;
  const proj = makeProjection(w, h, extent, extent, 0.06);

  // Земля
  pvCircle(c, proj.toX(0), proj.toY(0), R * proj.s, "#2e5aa8", "#5aa9ff");
  pvLabel(c, proj.toX(0) - 22, proj.toY(0) + R * proj.s + 16, "Земля", "#9aa4c7");
  // НОО
  pvCircle(c, proj.toX(0), proj.toY(0), rLEO * proj.s, null, "#3d6dbb");

  // Гипербола: параметризуем по H от -Hmax до +Hmax
  // Перицентр — на НОО; t = 0 в перицентре
  const tMax = 6 * ASTRO.DAY; // иллюстративно
  const omega = 0; // перицентр справа
  const steps = 100;
  const pts = [];
  let ship = null;
  for (let i = 0; i <= steps; i++) {
    const tt = -tMax + (2 * tMax) * (i / steps);
    const st = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_EARTH, tt, omega);
    const px = proj.toX(st.x);
    const py = proj.toY(st.y);
    pts.push({ x: px, y: py });
  }
  pvTrail(c, pts, "#7ee0a3", 1.6);

  // Аппарат: время от -tMax до +tMax по t (0..1)
  const tNow = -tMax + 2 * tMax * t;
  ship = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_EARTH, tNow, omega);
  const sx = proj.toX(ship.x);
  const sy = proj.toY(ship.y);
  const ang = Math.atan2(-(ship.vy), ship.vx);
  pvShip(c, sx, sy, ang);

  pvLabel(c, 12, 22, "v∞ ≈ " + vInf.toFixed(2) + " км/с (иллюстр.)", "#7ee0a3");
  pvLabel(c, 12, 40, "Гипербола отхода, e ≈ " + eHyp.toFixed(2), "#9aa4c7");
}

/* Уровень 2: гелиоцентрическая коника Земля → Юпитер */
function drawPreviewTransfer(c, w, h, t) {
  // Иллюстративный перелёт: v∞ = 8.8 км/с (касательно к орбите Земли)
  const vInf = 8.8;
  const rE = ASTRO.R_EARTH_ORBIT;
  const rJ = ASTRO.R_JUPITER_ORBIT;
  const vE = Math.sqrt(ASTRO.MU_SUN / rE);
  const v0 = vE + vInf;
  const a = semiMajorFromState(rE, v0, ASTRO.MU_SUN);
  const hAng = rE * v0;
  const e = Math.sqrt(Math.max(0, 1 + (2 * (v0 * v0 / 2 - ASTRO.MU_SUN / rE) * hAng * hAng) / (ASTRO.MU_SUN * ASTRO.MU_SUN)));
  // Перицентр в rE, omega = 0 (по оси X)
  const omega = 0;

  const extent = rJ * 1.15;
  const proj = makeProjection(w, h, extent, extent, 0.04);

  // Солнце
  pvCircle(c, proj.toX(0), proj.toY(0), Math.max(6, 12 * proj.s / (extent / 300)), "#ffd76a");
  pvLabel(c, proj.toX(0) + 10, proj.toY(0) - 10, "Солнце", "#ffd76a");

  // Орбиты Земли и Юпитера
  pvCircle(c, proj.toX(0), proj.toY(0), rE * proj.s, null, "#3d6dbb");
  pvCircle(c, proj.toX(0), proj.toY(0), rJ * proj.s, null, "#9c7a4a");
  pvLabel(c, proj.toX(rE) + 4, proj.toY(0), "Земля", "#5aa9ff");
  pvLabel(c, proj.toX(rJ) + 4, proj.toY(0), "Юпитер", "#e0b877");

  // Планеты на орбитах (иллюстративные скорости, чтобы было видно движение)
  const wE = 0.9; // рад/цикл
  const wJ = 0.18;
  const earthAng = -0.4 + t * wE;
  const jupAng = 0.2 + t * wJ;
  const earth = { x: rE * Math.cos(earthAng), y: rE * Math.sin(earthAng) };
  const jup = { x: rJ * Math.cos(jupAng), y: rJ * Math.sin(jupAng) };
  pvCircle(c, proj.toX(earth.x), proj.toY(earth.y), 4, "#5aa9ff");
  pvCircle(c, proj.toX(jup.x), proj.toY(jup.y), 6, "#e0b877");

  // Эллипс перелёта: t=0 в перицентре (Земля), движение к афелию (Юпитер)
  // Иллюстративно: полный перелёт занимает половину периода
  const period = 2 * Math.PI * Math.sqrt((a * a * a) / ASTRO.MU_SUN);
  const tFly = period / 2; // перицентр → афелий
  const tNow = t * tFly;
  const steps = 100;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const tt = (i / steps) * tNow;
    const st = keplerEllipseState(a, e, ASTRO.MU_SUN, tt, omega);
    pts.push({ x: proj.toX(st.x), y: proj.toY(st.y) });
  }
  pvTrail(c, pts, "#7ee0a3", 1.8);

  const st = keplerEllipseState(a, e, ASTRO.MU_SUN, tNow, omega);
  const ang = Math.atan2(-(st.vy), st.vx);
  pvShip(c, proj.toX(st.x), proj.toY(st.y), ang);

  pvLabel(c, 12, 22, "a ≈ " + (a / ASTRO.AU).toFixed(2) + " а.е., e ≈ " + e.toFixed(2) + " (иллюстр.)", "#7ee0a3");
  pvLabel(c, 12, 40, "Перелёт по гелиоцентрической конике", "#9aa4c7");
}

/* Уровень 3: та же коника + импульс в середине */
function drawPreviewCorrection(c, w, h, t) {
  const vInf = 8.8;
  const rE = ASTRO.R_EARTH_ORBIT;
  const rJ = ASTRO.R_JUPITER_ORBIT;
  const vE = Math.sqrt(ASTRO.MU_SUN / rE);
  const v0 = vE + vInf;
  const a1 = semiMajorFromState(rE, v0, ASTRO.MU_SUN);
  const hAng = rE * v0;
  const e1 = Math.sqrt(Math.max(0, 1 + (2 * (v0 * v0 / 2 - ASTRO.MU_SUN / rE) * hAng * hAng) / (ASTRO.MU_SUN * ASTRO.MU_SUN)));
  const omega1 = 0;

  const extent = rJ * 1.15;
  const proj = makeProjection(w, h, extent, extent, 0.04);

  pvCircle(c, proj.toX(0), proj.toY(0), Math.max(6, 12 * proj.s / (extent / 300)), "#ffd76a");
  pvCircle(c, proj.toX(0), proj.toY(0), rE * proj.s, null, "#3d6dbb");
  pvCircle(c, proj.toX(0), proj.toY(0), rJ * proj.s, null, "#9c7a4a");
  pvLabel(c, proj.toX(rE) + 4, proj.toY(0), "Земля", "#5aa9ff");
  pvLabel(c, proj.toX(rJ) + 4, proj.toY(0), "Юпитер", "#e0b877");
  pvLabel(c, 12, 22, "Коррекция: импульс ΔV меняет конику (иллюстр.)", "#7ee0a3");

  // Первая половина пути — по первой конике
  const period1 = 2 * Math.PI * Math.sqrt((a1 * a1 * a1) / ASTRO.MU_SUN);
  const tFly1 = period1 / 2;
  const tCorr = tFly1 * 0.45;
  const tNow = t * tFly1;

  // Точка коррекции
  const stCorr = keplerEllipseState(a1, e1, ASTRO.MU_SUN, tCorr, omega1);

  // Новая коника после импульса: добавим ΔV перпендикулярно движению
  // иллюстративно ΔV = 0.6 км/с
  const dvCorr = 0.6;
  const speedAtCorr = Math.hypot(stCorr.vx, stCorr.vy);
  const ux = stCorr.vx / speedAtCorr;
  const uy = stCorr.vy / speedAtCorr;
  const vxNew = stCorr.vx - uy * dvCorr;
  const vyNew = stCorr.vy + ux * dvCorr;
  const orb2 = orbitFromState(stCorr.x, stCorr.y, vxNew, vyNew, ASTRO.MU_SUN);

  // Траектория до коррекции
  const tEnd1 = Math.min(tNow, tCorr);
  const pts1 = [];
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const tt = (i / steps) * tEnd1;
    const s = keplerEllipseState(a1, e1, ASTRO.MU_SUN, tt, omega1);
    pts1.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
  }
  pvTrail(c, pts1, "#7ee0a3", 1.8);

  // Траектория после коррекции
  let stNow = null;
  if (tNow > tCorr) {
    const dt2 = tNow - tCorr;
    const pts2 = [];
    // Для эллипса нужно знать положение через dt2 от точки коррекции.
    // Используем приближение: параметризуем от перицентра второй коники.
    // Найдём время от перицентра до точки коррекции через Kepler.
    // Проще: считаем вторую конику как эллипс с omega2, и ищем M в точке коррекции.
    const rCorr = Math.hypot(stCorr.x, stCorr.y);
    const a2 = Math.abs(orb2.a);
    const e2 = orb2.e;
    if (isFinite(a2) && e2 < 1) {
      const cosE = (1 - rCorr / a2) / Math.max(1e-9, e2);
      const Ecorr = Math.acos(clamp(cosE, -1, 1));
      const Mcorr = Ecorr - e2 * Math.sin(Ecorr);
      const n2 = Math.sqrt(ASTRO.MU_SUN / (a2 * a2 * a2));
      const Mnow = Mcorr + n2 * dt2;
      const Enow = solveKeplerEllipse(Mnow, e2);
      // Получаем точку по второй конике: временно через keplerEllipseState от 0 до Mnow/n2
      // проще: t2 = Mnow / n2, keplerEllipseState(a2,e2,mu,t2,omega2)
      const t2 = Mnow / n2;
      const st2 = keplerEllipseState(a2, e2, ASTRO.MU_SUN, t2, orb2.omega);
      stNow = st2;
      for (let i = 0; i <= 60; i++) {
        const tt2 = (i / 60) * t2;
        const s2 = keplerEllipseState(a2, e2, ASTRO.MU_SUN, tt2, orb2.omega);
        pts2.push({ x: proj.toX(s2.x), y: proj.toY(s2.y) });
      }
      pvTrail(c, pts2, "#ffd76a", 1.6);
    }
  }

  // Метка коррекции
  pvCircle(c, proj.toX(stCorr.x), proj.toY(stCorr.y), 5, null, "#ffd76a", 2);
  pvLabel(c, proj.toX(stCorr.x) + 8, proj.toY(stCorr.y) - 6, "ΔV", "#ffd76a");

  if (!stNow) stNow = keplerEllipseState(a1, e1, ASTRO.MU_SUN, tNow, omega1);
  const ang = Math.atan2(-(stNow.vy), stNow.vx);
  pvShip(c, proj.toX(stNow.x), proj.toY(stNow.y), ang);
}

/* Уровень 4: прибытие к Юпитеру — гипербола подлёта */
function drawPreviewJupiterArrival(c, w, h, t) {
  // Смена центра: считаем скорость относительно Юпитера
  const vInfJ = 5.6; // иллюстративно
  const rp = ASTRO.R_JUPITER * 4; // перицентр (иллюстративно)
  const aHyp = ASTRO.MU_JUPITER / (vInfJ * vInfJ);
  const eHyp = 1 + (rp * vInfJ * vInfJ) / ASTRO.MU_JUPITER;

  const extent = rp * 8;
  const proj = makeProjection(w, h, extent, extent, 0.06);

  pvCircle(c, proj.toX(0), proj.toY(0), ASTRO.R_JUPITER * proj.s, "#9c7a4a", "#e0b877");
  pvLabel(c, proj.toX(0) - 30, proj.toY(0) + ASTRO.R_JUPITER * proj.s + 16, "Юпитер", "#e0b877");
  // Сфера Хилла (иллюстративный радиус)
  const rHill = rp * 5;
  pvCircle(c, proj.toX(0), proj.toY(0), rHill * proj.s, null, "#5a4a2a");
  pvLabel(c, proj.toX(0) - 40, proj.toY(0) + rHill * proj.s + 14, "сфера Хилла (иллюстр.)", "#9aa4c7");

  // Гипербола: параметр t от -Hmax до +Hmax, omega = pi (перицентр слева)
  const tMax = 4 * ASTRO.DAY;
  const omega = Math.PI;
  const steps = 100;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const tt = -tMax + 2 * tMax * (i / steps);
    const s = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_JUPITER, tt, omega);
    pts.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
  }
  pvTrail(c, pts, "#7ee0a3", 1.8);

  const tNow = -tMax + 2 * tMax * t;
  const sNow = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_JUPITER, tNow, omega);
  const ang = Math.atan2(-(sNow.vy), sNow.vx);
  pvShip(c, proj.toX(sNow.x), proj.toY(sNow.y), ang);

  pvLabel(c, 12, 22, "v∞ отн. Юпитера ≈ " + vInfJ.toFixed(1) + " км/с (иллюстр.)", "#7ee0a3");
  pvLabel(c, 12, 40, "e ≈ " + eHyp.toFixed(2) + ", гипербола подлёта", "#9aa4c7");
}

/* Уровень 5: гравманёвр — поворот v∞ */
function drawPreviewGravityAssist(c, w, h, t) {
  const vInf = 6.0; // иллюстративно
  const rp = ASTRO.R_JUPITER * 2.5;
  const aHyp = ASTRO.MU_JUPITER / (vInf * vInf);
  const eHyp = 1 + (rp * vInf * vInf) / ASTRO.MU_JUPITER;
  // Угол поворота: sin(δ/2) = 1/e
  const delta = 2 * Math.asin(1 / eHyp);

  const extent = rp * 6;
  const proj = makeProjection(w, h, extent, extent, 0.06);

  pvCircle(c, proj.toX(0), proj.toY(0), ASTRO.R_JUPITER * proj.s, "#9c7a4a", "#e0b877");
  pvLabel(c, proj.toX(0) - 30, proj.toY(0) + ASTRO.R_JUPITER * proj.s + 16, "Юпитер", "#e0b877");

  // Гипербола: omega = PI (перицентр слева)
  const tMax = 3 * ASTRO.DAY;
  const omega = Math.PI;
  const steps = 100;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const tt = -tMax + 2 * tMax * (i / steps);
    const s = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_JUPITER, tt, omega);
    pts.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
  }
  pvTrail(c, pts, "#7ee0a3", 1.8);

  const tNow = -tMax + 2 * tMax * t;
  const sNow = keplerHyperbolaState(aHyp, eHyp, ASTRO.MU_JUPITER, tNow, omega);
  const ang = Math.atan2(-(sNow.vy), sNow.vx);
  pvShip(c, proj.toX(sNow.x), proj.toY(sNow.y), ang);

  // Векторы v∞ до и после (иллюстративные, повёрнутые на δ)
  const cx = w * 0.5;
  const cy = h * 0.15;
  const L = Math.min(w, h) * 0.12;
  c.strokeStyle = "#5aa9ff"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - L, cy + L * 0.2); c.stroke();
  pvLabel(c, cx - L - 30, cy + L * 0.2 + 4, "v∞ до", "#5aa9ff");
  c.strokeStyle = "#ffd76a";
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - L * Math.cos(delta), cy + L * Math.sin(delta) + L * 0.2); c.stroke();
  pvLabel(c, cx - L * Math.cos(delta) - 30, cy + L * Math.sin(delta) + L * 0.2 + 4, "v∞ после", "#ffd76a");

  pvLabel(c, 12, 22, "δ ≈ " + (delta * 180 / Math.PI).toFixed(1) + "° (иллюстр.)", "#7ee0a3");
  pvLabel(c, 12, 40, "e ≈ " + eHyp.toFixed(2) + ", поворот вектора скорости", "#9aa4c7");
}

/* Уровень 6: от Юпитера к орбите Каллисто */
function drawPreviewToCallisto(c, w, h, t) {
  const rC = ASTRO.R_CALLISTO_ORBIT;
  const extent = rC * 1.25;
  const proj = makeProjection(w, h, extent, extent, 0.06);

  pvCircle(c, proj.toX(0), proj.toY(0), ASTRO.R_JUPITER * proj.s, "#9c7a4a", "#e0b877");
  pvLabel(c, proj.toX(0) - 30, proj.toY(0) + ASTRO.R_JUPITER * proj.s + 16, "Юпитер", "#e0b877");
  pvCircle(c, proj.toX(0), proj.toY(0), rC * proj.s, null, "#5a8fc7");
  pvLabel(c, proj.toX(rC) + 4, proj.toY(0), "Каллисто", "#9ac7ff");

  // Каллисто на орбите (движется)
  const aC = -Math.PI / 3 + t * 0.6;
  const cxC = proj.toX(rC * Math.cos(aC));
  const cyC = proj.toY(rC * Math.sin(aC));
  pvCircle(c, cxC, cyC, 5, "#9ac7ff");

  // Коника от Юпитера к Каллисто: строим эллипс с перицентром у Юпитера
  // Иллюстративно: a = rC/2 * 1.2, e = 0.7, omega = 0
  const a = rC * 0.65;
  const e = 0.68;
  const omega = 0;
  const period = 2 * Math.PI * Math.sqrt((a * a * a) / ASTRO.MU_JUPITER);
  const tFly = period / 2;
  const tNow = t * tFly;
  const steps = 100;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const tt = (i / steps) * tNow;
    const s = keplerEllipseState(a, e, ASTRO.MU_JUPITER, tt, omega);
    pts.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
  }
  pvTrail(c, pts, "#7ee0a3", 1.8);

  const sNow = keplerEllipseState(a, e, ASTRO.MU_JUPITER, tNow, omega);
  const ang = Math.atan2(-(sNow.vy), sNow.vx);
  pvShip(c, proj.toX(sNow.x), proj.toY(sNow.y), ang);

  pvLabel(c, 12, 22, "Коника в системе Юпитера (иллюстр.)", "#7ee0a3");
  pvLabel(c, 12, 40, "a ≈ " + (a / 1000).toFixed(0) + " тыс. км, e ≈ " + e.toFixed(2), "#9aa4c7");
}

/* Уровень 7: подлёт к Каллисто + торможение + замыкание */
function drawPreviewOrbitInsertion(c, w, h, t) {
  const rC = ASTRO.R_CALLISTO;
  const rOrb = ASTRO.R_CALLISTO * 4;
  const extent = rOrb * 3.2;
  const proj = makeProjection(w, h, extent, extent, 0.08);

  pvCircle(c, proj.toX(0), proj.toY(0), rC * proj.s, "#5a8fc7", "#9ac7ff");
  pvLabel(c, proj.toX(0) - 26, proj.toY(0) + rC * proj.s + 16, "Каллисто", "#9ac7ff");

  // Фаза 1: подлёт по гиперболе (0..0.5), фаза 2: эллипс (0.5..1)
  if (t < 0.5) {
    const u = t / 0.5;
    const vInf = 1.2; // иллюстративно
    const aH = ASTRO.MU_CALLISTO / (vInf * vInf);
    const eH = 1 + (rOrb * vInf * vInf) / ASTRO.MU_CALLISTO;
    const tMax = 1.5 * ASTRO.DAY;
    const omega = Math.PI;
    const steps = 80;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const tt = -tMax + 2 * tMax * (i / steps);
      const s = keplerHyperbolaState(aH, eH, ASTRO.MU_CALLISTO, tt, omega);
      if (Math.hypot(s.x, s.y) < rOrb * 3.2) pts.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
    }
    pvTrail(c, pts, "#7ee0a3", 1.8);
    const tNow = -tMax + 2 * tMax * u;
    const sNow = keplerHyperbolaState(aH, eH, ASTRO.MU_CALLISTO, tNow, omega);
    if (Math.hypot(sNow.x, sNow.y) < rOrb * 3.2) {
      const ang = Math.atan2(-(sNow.vy), sNow.vx);
      pvShip(c, proj.toX(sNow.x), proj.toY(sNow.y), ang);
    }
    pvLabel(c, 12, 22, "Подлёт к Каллисто (гипербола, иллюстр.)", "#7ee0a3");
  } else {
    // После торможения — эллипс
    const aE = rOrb;
    const eE = 0.15;
    const omega = 0;
    const period = 2 * Math.PI * Math.sqrt((aE * aE * aE) / ASTRO.MU_CALLISTO);
    const u = (t - 0.5) / 0.5;
    const tNow = u * period;
    const steps = 80;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const tt = (i / steps) * tNow;
      const s = keplerEllipseState(aE, eE, ASTRO.MU_CALLISTO, tt, omega);
      pts.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
    }
    pvTrail(c, pts, "#ffd76a", 1.8);
    const sNow = keplerEllipseState(aE, eE, ASTRO.MU_CALLISTO, tNow, omega);
    const ang = Math.atan2(-(sNow.vy), sNow.vx);
    pvShip(c, proj.toX(sNow.x), proj.toY(sNow.y), ang);
    pvLabel(c, 12, 22, "После торможения: e ≈ " + eE.toFixed(2) + " (иллюстр.)", "#ffd76a");
  }
}

/* Уровень 8: финальная коррекция — эллипс → почти круг */
function drawPreviewFinalCorrection(c, w, h, t) {
  const rC = ASTRO.R_CALLISTO;
  const aBefore = rC * 6;
  const eBefore = 0.55;
  const aAfter = rC * 5;
  const eAfter = 0.05;
  const extent = aBefore * 2.6;
  const proj = makeProjection(w, h, extent, extent, 0.08);

  pvCircle(c, proj.toX(0), proj.toY(0), rC * proj.s, "#5a8fc7", "#9ac7ff");
  pvLabel(c, proj.toX(0) - 26, proj.toY(0) + rC * proj.s + 16, "Каллисто", "#9ac7ff");

  // Эллипс до коррекции
  const omega = 0;
  const periodBefore = 2 * Math.PI * Math.sqrt((aBefore * aBefore * aBefore) / ASTRO.MU_CALLISTO);
  const tBefore = t * periodBefore;
  const steps = 100;
  const ptsBefore = [];
  for (let i = 0; i <= steps; i++) {
    const tt = (i / steps) * Math.min(tBefore, periodBefore);
    const s = keplerEllipseState(aBefore, eBefore, ASTRO.MU_CALLISTO, tt, omega);
    ptsBefore.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
  }
  pvTrail(c, ptsBefore, t > 0.5 ? "#5a8fc7" : "#7ee0a3", 1.6);

  // После коррекции — круглый эллипс
  if (t > 0.5) {
    const u = (t - 0.5) / 0.5;
    const periodAfter = 2 * Math.PI * Math.sqrt((aAfter * aAfter * aAfter) / ASTRO.MU_CALLISTO);
    const tAfter = u * periodAfter;
    const ptsAfter = [];
    for (let i = 0; i <= steps; i++) {
      const tt = (i / steps) * tAfter;
      const s = keplerEllipseState(aAfter, eAfter, ASTRO.MU_CALLISTO, tt, omega);
      ptsAfter.push({ x: proj.toX(s.x), y: proj.toY(s.y) });
    }
    pvTrail(c, ptsAfter, "#ffd76a", 1.8);
  }

  // Аппарат
  let ship = null;
  if (t <= 0.5) {
    ship = keplerEllipseState(aBefore, eBefore, ASTRO.MU_CALLISTO, tBefore, omega);
  } else {
    const u = (t - 0.5) / 0.5;
    const periodAfter = 2 * Math.PI * Math.sqrt((aAfter * aAfter * aAfter) / ASTRO.MU_CALLISTO);
    ship = keplerEllipseState(aAfter, eAfter, ASTRO.MU_CALLISTO, u * periodAfter, omega);
  }
  if (ship) {
    const ang = Math.atan2(-(ship.vy), ship.vx);
    pvShip(c, proj.toX(ship.x), proj.toY(ship.y), ang);
  }

  pvLabel(c, 12, 22, t > 0.5 ? "После коррекции: e ≈ " + eAfter.toFixed(2) : "До коррекции: e ≈ " + eBefore.toFixed(2), "#ffd76a");
  pvLabel(c, 12, 40, "Импульс в апоцентре (иллюстр.)", "#9aa4c7");
}

/* ============================================================
   МАССИВ ПРЕДПРОСМОТРОВ
   ============================================================ */
const PREVIEWS = [
  { duration: 3500, caption: function () { return "Старт с Земли: импульс отлёта → гипербола отхода от Земли. Параметры иллюстративные, физика — гипербола в поле Земли."; }, draw: drawPreviewEarth },
  { duration: 4500, caption: function () { return "Межпланетный перелёт: гелиоцентрическая коника от орбиты Земли к орбите Юпитера. Планеты — на круговых орбитах. Параметры иллюстративные."; }, draw: drawPreviewTransfer },
  { duration: 4500, caption: function () { return "Коррекции: короткий импульс в перелёте меняет конику. Показана точка коррекции и новая траектория. Иллюстрация."; }, draw: drawPreviewCorrection },
  { duration: 4000, caption: function () { return "Прибытие к Юпитеру: смена центрального тела, гипербола подлёта в системе Юпитера. Иллюстрация."; }, draw: drawPreviewJupiterArrival },
  { duration: 4000, caption: function () { return "Гравитационный манёвр: гипербола в системе Юпитера, вектор v∞ поворачивается на угол δ. Иллюстрация."; }, draw: drawPreviewGravityAssist },
  { duration: 4000, caption: function () { return "Переход к Каллисто: коника в системе Юпитера от Юпитера до орбиты Каллисто. Иллюстрация."; }, draw: drawPreviewToCallisto },
  { duration: 4000, caption: function () { return "Выход на орбиту: подлёт к Каллисто, тормозной импульс, замыкание орбиты. Иллюстрация."; }, draw: drawPreviewOrbitInsertion },
  { duration: 3500, caption: function () { return "Финальная коррекция: импульс в апоцентре приводит эллиптическую орбиту к почти круговой. Иллюстрация."; }, draw: drawPreviewFinalCorrection },
];

/* ============================================================
   ФАЗА A: НАСТРОЙКА
   ============================================================ */
function setDv(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = COMMON.refDv;
  v = clamp(v, COMMON.dvMin, COMMON.dvMax);
  v = Math.round(v * 10) / 10;
  game.dv = v;
  if (source !== "range") ui.dvRange.value = String(v);
  if (source !== "number") ui.dvNum.value = String(v);
  updateDvHint();
}

function updateDvHint() {
  const vEsc = Math.sqrt((2 * ASTRO.MU_EARTH) / ASTRO.R_LEO) - Math.sqrt(ASTRO.MU_EARTH / ASTRO.R_LEO);
  let msg = "Скорость убегания с НОО ≈ " + vEsc.toFixed(2) + " км/с. Опорный импульс " + COMMON.refDv.toFixed(1) + " км/с.";
  if (game.dv < vEsc) msg += " Меньше убегания — аппарат не покинет Землю.";
  else if (game.dv < 4.0) msg += " Слишком медленно, не хватит времени до финиша.";
  else if (game.dv > 8.0) msg += " Быстро, но уклоняться будет труднее.";
  ui.dvHint.textContent = msg;
}

function setFuel(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = 70;
  v = clamp(v, COMMON.fuelMinPct, COMMON.fuelMaxPct);
  v = Math.round(v / 5) * 5;
  game.fuelPct = v;
  if (source !== "range") ui.fuelRange.value = String(v);
  if (source !== "number") ui.fuelNum.value = String(v);
}

ui.dvRange.addEventListener("input", function (e) { setDv(e.target.value, "range"); });
ui.dvNum.addEventListener("input", function (e) { setDv(e.target.value, "number"); });
ui.dvNum.addEventListener("blur", function (e) { setDv(e.target.value, "number"); });
ui.fuelRange.addEventListener("input", function (e) { setFuel(e.target.value, "range"); });
ui.fuelNum.addEventListener("input", function (e) { setFuel(e.target.value, "number"); });
ui.fuelNum.addEventListener("blur", function (e) { setFuel(e.target.value, "number"); });

/* ============================================================
   КНОПКИ
   ============================================================ */
ui.launchBtn.addEventListener("click", function () { startArcade(); });
ui.toLevelsBtn.addEventListener("click", function () { renderLevelSelect(); showScreen("levels"); });
ui.levelsBtn.addEventListener("click", function () { renderLevelSelect(); showScreen("levels"); });
ui.retryBtn.addEventListener("click", function () { showScreen("setup"); });
ui.arcadeResetBtn.addEventListener("click", function () { startArcade(); });
ui.playLevelBtn.addEventListener("click", function () {
  if (game.pendingLevel !== null) {
    game.currentLevel = game.pendingLevel;
    stopPreview();
    updateSubtitle();
    showScreen("setup");
  }
});

/* ============================================================
   АРКАДА (без изменений)
   ============================================================ */
function startArcade() {
  const C = currentConfig();
  showScreen("arcade");
  resizeCanvasBackingStore();

  game.fuelStart = game.fuelPct * COMMON.fuelToUnits;
  game.fuel = game.fuelStart;
  game.timeSec = 0;
  game.shipX = COMMON.worldW / 2;
  game.shipY = COMMON.shipStartY;
  game.cansCollected = 0;
  game.meteors = [];
  game.cans = [];
  game.nextMeteorAt = COMMON.meteorStartDelay;
  game.nextCanAt = COMMON.canStartDelay;
  game.pointerActive = false;
  game.pointerX = null;
  game.keys.left = false;
  game.keys.right = false;
  game.lastTs = 0;
  game.outcome = null;
  game.loseReason = "";
  game.running = true;

  ui.arcadeResetBtn.hidden = true;
  ui.arcadeHint.textContent = "Веди аппарат пальцем или стрелками ←/→";

  updateHud();
  drawArcade();

  cancelAnimationFrame(game.rafId);
  game.rafId = requestAnimationFrame(arcadeLoop);
  void C;
}

function arcadeLoop(ts) {
  if (!game.running) return;
  if (!game.lastTs) game.lastTs = ts;
  const dt = Math.min(0.05, (ts - game.lastTs) / 1000);
  game.lastTs = ts;
  updateArcade(dt);
  updateHud();
  drawArcade();
  if (game.running) game.rafId = requestAnimationFrame(arcadeLoop);
}

function shipSpeedUp() {
  const C = currentConfig();
  let v = C.baseSpeed * (game.dv / COMMON.refDv);
  if (game.fuelPct > COMMON.heavyThresholdPct) v *= COMMON.heavySpeedFactor;
  return v;
}

function updateArcade(dt) {
  const C = currentConfig();
  game.timeSec += dt;

  if (game.pointerActive && game.pointerX !== null) {
    game.shipX += (game.pointerX - game.shipX) * Math.min(1, dt * 12);
    game.shipX = clamp(game.shipX, COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
  } else if (game.keys.left || game.keys.right) {
    const dir = (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0);
    game.shipX = clamp(game.shipX + dir * COMMON.keySpeed * dt, COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
  }

  game.shipY += shipSpeedUp() * dt;
  game.fuel -= C.fuelBurnPerSec * dt;
  if (game.fuel <= 0) { game.fuel = 0; return endArcade("lose", "Топливо закончилось до финиша."); }

  if (game.timeSec >= game.nextMeteorAt) {
    game.nextMeteorAt += C.meteorEverySec;
    game.meteors.push({
      x: rand(COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin),
      y: COMMON.worldH + COMMON.meteorRadius,
      vy: -rand(C.meteorSpeedMin, C.meteorSpeedMax),
      r: COMMON.meteorRadius,
    });
  }

  if (game.timeSec >= game.nextCanAt) {
    game.nextCanAt += C.canEverySec;
    let x;
    if (Math.random() < COMMON.canNearShipChance) {
      x = clamp(game.shipX + rand(-COMMON.canNearShipRange, COMMON.canNearShipRange), COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
    } else {
      x = rand(COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
    }
    game.cans.push({ x: x, y: COMMON.worldH + COMMON.canSize, vy: -rand(COMMON.canSpeedMin, COMMON.canSpeedMax), size: COMMON.canSize });
  }

  for (const m of game.meteors) {
    m.y += m.vy * dt;
    const dx = m.x - game.shipX;
    const dy = m.y - game.shipY;
    if (dx * dx + dy * dy < (m.r + 2) * (m.r + 2)) return endArcade("lose", "Столкновение с метеором.");
  }
  game.meteors = game.meteors.filter(function (m) { return m.y > -m.r - 4; });

  for (const c of game.cans) {
    c.y += c.vy * dt;
    const dx = c.x - game.shipX;
    const dy = c.y - game.shipY;
    if (Math.abs(dx) < c.size + 2 && Math.abs(dy) < c.size + 2) {
      c.collected = true;
      game.fuel = Math.min(game.fuelStart, game.fuel + C.canFuelBonus);
      game.cansCollected += 1;
    }
  }
  game.cans = game.cans.filter(function (c) { return !c.collected && c.y > -c.size - 4; });

  if (game.shipY >= COMMON.finishY) return endArcade("win", "");
}

function endArcade(outcome, reason) {
  game.running = false;
  game.outcome = outcome;
  game.loseReason = reason;
  cancelAnimationFrame(game.rafId);
  ui.arcadeResetBtn.hidden = false;
  drawArcade();
  if (outcome === "lose") {
    ui.arcadeHint.textContent = "Неудача: " + reason + " Нажмите «Заново».";
    setTimeout(showResult, 600);
  } else {
    setTimeout(showResult, 300);
  }
}

/* ============================================================
   РЕЗУЛЬТАТ
   ============================================================ */
function showResult() {
  const C = currentConfig();
  const win = game.outcome === "win";
  const remainPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;

  let stars = 0, score = 0, title = "", text = "", unlockMsg = "";

  if (win) {
    stars = 1;
    if (remainPct >= C.star2RemainPct) stars = 2;
    if (remainPct >= C.star3RemainPct) stars = 3;
    score = COMMON.scoreFinish + Math.round(game.fuel * COMMON.scorePerFuel) + game.cansCollected * COMMON.scorePerCan;
    title = "Успех: уровень " + C.id + " пройден";
    text = C.name + ". Импульс отлёта " + game.dv.toFixed(1) + " км/с, запас топлива " + game.fuelPct +
      "%. Собрано канистр: " + game.cansCollected + ". Остаток топлива: " + remainPct.toFixed(0) +
      "%. Очки: " + score + ".";
    saveBest(C.id, score, stars);
    const unlocked = getUnlocked();
    if (C.id + 1 > unlocked && C.id < TOTAL_LEVELS) {
      setUnlocked(C.id + 1);
      unlockMsg = "Открыт уровень " + (C.id + 1) + ": " + LEVELS[C.id].name;
    } else if (C.id === TOTAL_LEVELS) {
      unlockMsg = "Все уровни пройдены! Финишная черта взята.";
    }
  } else {
    title = "Неудача";
    text = "Уровень " + C.id + " (" + C.name + "). " + game.loseReason + " Попробуйте другой импульс или запас топлива.";
  }

  ui.resultTitle.textContent = title;
  ui.resultText.textContent = text;
  ui.resultStars.innerHTML = win ? fmtStars(stars) : "";
  if (ui.unlockHint) ui.unlockHint.textContent = unlockMsg;
  ui.resultPanel.classList.remove("success", "fail");
  ui.resultPanel.classList.add(win ? "success" : "fail");

  showScreen("result");
}

function saveBest(levelId, score, stars) {
  try {
    const key = bestKeyFor(levelId);
    const raw = localStorage.getItem(key);
    const prev = raw ? JSON.parse(raw) : { score: 0, stars: 0 };
    if (score > prev.score || stars > prev.stars) {
      localStorage.setItem(key, JSON.stringify({ score: Math.max(score, prev.score), stars: Math.max(stars, prev.stars) }));
    }
  } catch (e) {}
}

/* ============================================================
   ОТРИСОВКА АРКАДЫ
   ============================================================ */
function worldToCanvasX(x) { return (x / COMMON.worldW) * ui.canvas.width; }
function worldToCanvasY(y) { return ui.canvas.height - (y / COMMON.worldH) * ui.canvas.height; }

function drawArcade() {
  const w = ui.canvas.width;
  const h = ui.canvas.height;
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0a1830");
  grad.addColorStop(1, "#060a18");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#1f3a6b";
  ctx.fillRect(0, worldToCanvasY(COMMON.shipStartY - 2), w, h);

  const fy = worldToCanvasY(COMMON.finishY);
  ctx.strokeStyle = "#7ee0a3";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#7ee0a3";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText("Финиш", 8, fy - 6);

  for (const c of game.cans) {
    const cx = worldToCanvasX(c.x);
    const cy = worldToCanvasY(c.y);
    const s = (c.size / COMMON.worldW) * w;
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(cx - s, cy - s, s * 2, s * 2);
    ctx.strokeStyle = "#a07820";
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - s, cy - s, s * 2, s * 2);
  }
  for (const m of game.meteors) {
    const cx = worldToCanvasX(m.x);
    const cy = worldToCanvasY(m.y);
    const r = (m.r / COMMON.worldW) * w;
    ctx.fillStyle = "#ff7b7b";
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
  }
  const sx = worldToCanvasX(game.shipX);
  const sy = worldToCanvasY(game.shipY);
  const size = (2 / COMMON.worldW) * w;
  ctx.fillStyle = "#5aa9ff";
  ctx.beginPath();
  ctx.moveTo(sx, sy - size * 1.6);
  ctx.lineTo(sx - size, sy + size);
  ctx.lineTo(sx + size, sy + size);
  ctx.closePath();
  ctx.fill();
}

function updateHud() {
  const fuelPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;
  ui.fuelBar.style.width = clamp(fuelPct, 0, 100) + "%";
  ui.fuelVal.textContent = String(Math.max(0, Math.round(game.fuel)));
  const prog = clamp((game.shipY - COMMON.shipStartY) / (COMMON.finishY - COMMON.shipStartY), 0, 1);
  ui.progressBar.style.width = prog * 100 + "%";
  ui.timerVal.textContent = game.timeSec.toFixed(1) + " с";
  ui.canVal.textContent = String(game.cansCollected);
}

/* ============================================================
   ВВОД
   ============================================================ */
function canvasPointerToWorldX(clientX) {
  const rect = ui.canvas.getBoundingClientRect();
  const rel = (clientX - rect.left) / rect.width;
  const x = rel * COMMON.worldW;
  return clamp(x, COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
}
ui.canvas.addEventListener("pointerdown", function (e) {
  if (!game.running) return;
  ui.canvas.setPointerCapture(e.pointerId);
  game.pointerActive = true;
  game.pointerX = canvasPointerToWorldX(e.clientX);
  e.preventDefault();
});
ui.canvas.addEventListener("pointermove", function (e) {
  if (!game.running || !game.pointerActive) return;
  game.pointerX = canvasPointerToWorldX(e.clientX);
  e.preventDefault();
});
function releasePointer() { game.pointerActive = false; game.pointerX = null; }
ui.canvas.addEventListener("pointerup", releasePointer);
ui.canvas.addEventListener("pointercancel", releasePointer);
ui.canvas.addEventListener("pointerleave", releasePointer);

window.addEventListener("keydown", function (e) {
  if (e.key === "ArrowLeft") game.keys.left = true;
  if (e.key === "ArrowRight") game.keys.right = true;
});
window.addEventListener("keyup", function (e) {
  if (e.key === "ArrowLeft") game.keys.left = false;
  if (e.key === "ArrowRight") game.keys.right = false;
});

/* ============================================================
   АДАПТАЦИЯ
   ============================================================ */
function resizeCanvasBackingStore() {
  const rect = ui.canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(rect.width * dpr);
  const targetH = Math.round(rect.height * dpr);
  if (ui.canvas.width !== targetW || ui.canvas.height !== targetH) {
    ui.canvas.width = targetW;
    ui.canvas.height = targetH;
    if (game.running) drawArcade();
  }
}

window.addEventListener("resize", function () {
  resizeCanvasBackingStore();
  if (game.screen === "levels") resizePreviewCanvas();
});
window.addEventListener("orientationchange", function () {
  resizeCanvasBackingStore();
  if (game.screen === "levels") resizePreviewCanvas();
});

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
game.currentLevel = getUnlocked();
setDv(ui.dvRange.value, "range");
setFuel(ui.fuelRange.value, "range");
renderLevelSelect();
showScreen("setup");
