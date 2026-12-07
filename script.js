"use strict";

/* ============================================================
   УРОВНИ
   ============================================================ */
const LEVELS = [
  {
    id: 1,
    name: "Старт с Земли",
    desc: "Аркада: метеоры и канистры",
    baseSpeed: 14,
    fuelBurnPerSec: 3.0,
    meteorEverySec: 1.4,
    meteorSpeedMin: 18,
    meteorSpeedMax: 30,
    canEverySec: 3.0,
    canFuelBonus: 12,
    star2RemainPct: 25,
    star3RemainPct: 50,
  },
  {
    id: 2,
    name: "Межпланетный перелёт",
    desc: "Больше метеоров, топливо тает быстрее",
    baseSpeed: 16,
    fuelBurnPerSec: 3.5,
    meteorEverySec: 1.1,
    meteorSpeedMin: 20,
    meteorSpeedMax: 34,
    canEverySec: 3.1,
    canFuelBonus: 11,
    star2RemainPct: 28,
    star3RemainPct: 52,
  },
  {
    id: 3,
    name: "Коррекции",
    desc: "Плотнее поток метеоров",
    baseSpeed: 18,
    fuelBurnPerSec: 4.0,
    meteorEverySec: 0.9,
    meteorSpeedMin: 22,
    meteorSpeedMax: 38,
    canEverySec: 3.2,
    canFuelBonus: 10,
    star2RemainPct: 31,
    star3RemainPct: 54,
  },
  {
    id: 4,
    name: "Прибытие к Юпитеру",
    desc: "Метеоры чаще и быстрее",
    baseSpeed: 20,
    fuelBurnPerSec: 4.6,
    meteorEverySec: 0.75,
    meteorSpeedMin: 24,
    meteorSpeedMax: 42,
    canEverySec: 3.4,
    canFuelBonus: 10,
    star2RemainPct: 34,
    star3RemainPct: 56,
  },
  {
    id: 5,
    name: "Гравитационный манёвр",
    desc: "Плотный поток, топливо на исходе",
    baseSpeed: 23,
    fuelBurnPerSec: 5.3,
    meteorEverySec: 0.6,
    meteorSpeedMin: 27,
    meteorSpeedMax: 46,
    canEverySec: 3.6,
    canFuelBonus: 9,
    star2RemainPct: 38,
    star3RemainPct: 58,
  },
  {
    id: 6,
    name: "Переход к Каллисто",
    desc: "Лавировать между метеорами",
    baseSpeed: 26,
    fuelBurnPerSec: 6.2,
    meteorEverySec: 0.48,
    meteorSpeedMin: 30,
    meteorSpeedMax: 50,
    canEverySec: 3.8,
    canFuelBonus: 8,
    star2RemainPct: 42,
    star3RemainPct: 61,
  },
  {
    id: 7,
    name: "Выход на орбиту",
    desc: "Жёстко: метеоры почти без пауз",
    baseSpeed: 30,
    fuelBurnPerSec: 7.2,
    meteorEverySec: 0.36,
    meteorSpeedMin: 34,
    meteorSpeedMax: 55,
    canEverySec: 4.1,
    canFuelBonus: 7,
    star2RemainPct: 46,
    star3RemainPct: 64,
  },
  {
    id: 8,
    name: "Финальная коррекция",
    desc: "Финальный экзамен: максимум метеоров",
    baseSpeed: 35,
    fuelBurnPerSec: 8.5,
    meteorEverySec: 0.25,
    meteorSpeedMin: 38,
    meteorSpeedMax: 62,
    canEverySec: 4.5,
    canFuelBonus: 6,
    star2RemainPct: 50,
    star3RemainPct: 68,
  },
];

const COMMON = {
  worldW: 100,
  worldH: 180,
  finishY: 170,
  shipStartY: 10,
  refDv: 6.0,
  dvMin: 3.0,
  dvMax: 12.0,
  fuelMinPct: 30,
  fuelMaxPct: 100,
  fuelToUnits: 1,
  heavyThresholdPct: 80,
  heavySpeedFactor: 0.95,
  meteorRadius: 3,
  meteorStartDelay: 2,
  canSpeedMin: 16,
  canSpeedMax: 24,
  canSize: 4,
  canStartDelay: 4,
  canNearShipChance: 0.7,
  canNearShipRange: 20,
  keySpeed: 45,
  edgeMargin: 8,
  scoreFinish: 100,
  scorePerFuel: 2,
  scorePerCan: 15,
  unlockKey: "kallisto_unlocked",
  bestKeyPrefix: "kallisto_best_l",
};

const TOTAL_LEVELS = LEVELS.length;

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
  screen: "setup",
  currentLevel: 1,
  pendingLevel: null,
  dv: COMMON.refDv,
  fuelPct: 70,
  running: false,
  timeSec: 0,
  shipX: COMMON.worldW / 2,
  shipY: COMMON.shipStartY,
  fuel: 0,
  fuelStart: 0,
  cansCollected: 0,
  meteors: [],
  cans: [],
  nextMeteorAt: 0,
  nextCanAt: 0,
  pointerActive: false,
  pointerX: null,
  keys: { left: false, right: false },
  lastTs: 0,
  rafId: null,
  outcome: null,
  loseReason: "",
  previewRafId: null,
  previewStartTs: 0,
};

/* ============================================================
   ССЫЛКИ НА DOM
   ============================================================ */
const ui = {
  levelSubtitle: $("levelSubtitle"),
  setupTitle: $("setupTitle"),
  levelSelect: $("levelSelect"),
  levelGrid: $("levelGrid"),
  previewBlock: $("previewBlock"),
  previewCanvas: $("previewCanvas"),
  previewCaption: $("previewCaption"),
  playLevelBtn: $("playLevelBtn"),
  setupPanel: $("setupPanel"),
  arcadePanel: $("arcadePanel"),
  resultPanel: $("resultPanel"),
  dvRange: $("dvDeparture"),
  dvNum: $("dvDepartureNum"),
  dvHint: $("dvHint"),
  fuelRange: $("fuelStart"),
  fuelNum: $("fuelStartNum"),
  launchBtn: $("launchBtn"),
  toLevelsBtn: $("toLevelsBtn"),
  arcadeResetBtn: $("arcadeResetBtn"),
  retryBtn: $("retryBtn"),
  levelsBtn: $("levelsBtn"),
  canvas: $("arcadeCanvas"),
  fuelBar: $("fuelBar"),
  fuelVal: $("fuelVal"),
  progressBar: $("progressBar"),
  timerVal: $("timerVal"),
  canVal: $("canVal"),
  arcadeHint: $("arcadeHint"),
  resultTitle: $("resultTitle"),
  resultText: $("resultText"),
  resultStars: $("resultStars"),
  unlockHint: $("unlockHint"),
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
  try {
    localStorage.setItem(COMMON.unlockKey, String(v));
  } catch (e) {
    /* localStorage недоступен — работаем через память */
  }
}

function bestKeyFor(levelId) {
  return COMMON.bestKeyPrefix + levelId;
}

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
  if (ui.levelSubtitle) {
    const cfg = currentConfig();
    ui.levelSubtitle.textContent = "Уровень " + cfg.id + " · " + cfg.name;
  }
  if (ui.setupTitle) {
    const cfg = currentConfig();
    ui.setupTitle.textContent = "Уровень " + cfg.id + " · " + cfg.name;
  }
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
      if (open) {
        selectLevelForPreview(lv.id);
      } else {
        alert("Сначала пройдите предыдущий уровень.");
      }
    });
    ui.levelGrid.appendChild(btn);
  }
}

function selectLevelForPreview(levelId) {
  game.pendingLevel = levelId;
  // Подсветка выбранной карточки
  const cards = ui.levelGrid.querySelectorAll(".level-card");
  cards.forEach(function (c) {
    c.classList.toggle("selected", c.dataset.levelId === String(levelId));
  });
  startPreview(levelId);
}

/* ============================================================
   ПРЕДПРОСМОТР (физические схемы, без аркады)
   ============================================================ */
const PREVIEWS = [
  {
    caption: "Старт с Земли: импульс отлёта → гипербола отхода от Земли.",
    duration: 3000,
    draw: drawPreviewEarth,
  },
  {
    caption: "Межпланетный перелёт: гелиоцентрическая коника от орбиты Земли к орбите Юпитера.",
    duration: 4000,
    draw: drawPreviewTransfer,
  },
  {
    caption: "Коррекции: короткий импульс в перелёте меняет конику.",
    duration: 4000,
    draw: drawPreviewCorrection,
  },
  {
    caption: "Прибытие к Юпитеру: смена центрального тела, переход в систему Юпитера.",
    duration: 3500,
    draw: drawPreviewJupiterArrival,
  },
  {
    caption: "Гравитационный манёвр: поворот вектора скорости в системе Юпитера без затрат топлива.",
    duration: 3500,
    draw: drawPreviewGravityAssist,
  },
  {
    caption: "Переход к Каллисто: кеплеровская дуга в системе Юпитера до орбиты Каллисто.",
    duration: 3500,
    draw: drawPreviewToCallisto,
  },
  {
    caption: "Выход на орбиту: торможение у Каллисто, скорость падает ниже убегания.",
    duration: 3500,
    draw: drawPreviewOrbitInsertion,
  },
  {
    caption: "Финальная коррекция: приводим орбиту у Каллисто в допуск.",
    duration: 3000,
    draw: drawPreviewFinalCorrection,
  },
];

function startPreview(levelId) {
  const p = PREVIEWS[levelId - 1];
  if (!p) return;
  ui.previewBlock.hidden = false;
  ui.previewCaption.textContent = p.caption;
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
  const t = (elapsed % p.duration) / p.duration; // 0..1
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
  if (p && typeof p.draw === "function") {
    p.draw(pctx, w, h, t);
  }
}

/* Общие помощники для схем */
function pvCircle(c, cx, cy, r, fill, stroke) {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1;
    c.stroke();
  }
}

function pvLabel(c, x, y, text, color) {
  c.fillStyle = color || "#9aa4c7";
  c.font = "12px system-ui, sans-serif";
  c.fillText(text, x, y);
}

function pvShip(c, x, y, angle, color) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color || "#e8ecff";
  c.beginPath();
  c.moveTo(7, 0);
  c.lineTo(-5, 4);
  c.lineTo(-5, -4);
  c.closePath();
  c.fill();
  c.restore();
}

/* Уровень 1: Земля + гипербола отхода */
function drawPreviewEarth(c, w, h, t) {
  const cx = w / 2;
  const cy = h * 0.82;
  const rEarth = Math.min(w, h) * 0.14;
  pvCircle(c, cx, cy, rEarth, "#2e5aa8", "#5aa9ff");
  pvLabel(c, cx - 20, cy + rEarth + 16, "Земля", "#9aa4c7");
  // НОО
  pvCircle(c, cx, cy, rEarth * 1.35, null, "#3d6dbb");
  // Гипербола отхода (условно): от НОО вверх
  const startY = cy - rEarth * 1.35;
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const x = cx + Math.sin(u * Math.PI) * (w * 0.28) * (0.3 + u * 0.7);
    const y = startY - u * (h * 0.7);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // Аппарат
  const u = t;
  const x = cx + Math.sin(u * Math.PI) * (w * 0.28) * (0.3 + u * 0.7);
  const y = startY - u * (h * 0.7);
  pvShip(c, x, y, -Math.PI / 2, "#e8ecff");
  pvLabel(c, 12, 22, "v∞ ≈ скорость убегания", "#7ee0a3");
}

/* Уровень 2: Солнце, орбиты Земли и Юпитера, эллипс перелёта */
function drawPreviewTransfer(c, w, h, t) {
  const cx = w / 2;
  const cy = h / 2;
  pvCircle(c, cx, cy, 10, "#ffd76a");
  pvLabel(c, cx + 14, cy - 10, "Солнце", "#ffd76a");
  const rE = Math.min(w, h) * 0.16;
  const rJ = Math.min(w, h) * 0.4;
  pvCircle(c, cx, cy, rE, null, "#3d6dbb");
  pvCircle(c, cx, cy, rJ, null, "#9c7a4a");
  pvLabel(c, cx + rE + 4, cy - 6, "Земля", "#5aa9ff");
  pvLabel(c, cx + rJ + 4, cy - 6, "Юпитер", "#e0b877");
  // Планеты на орбитах (медленно движутся)
  const aE = t * Math.PI * 2 * 0.5;
  const aJ = Math.PI * 0.75 + t * Math.PI * 2 * 0.12;
  pvCircle(c, cx + rE * Math.cos(aE), cy + rE * Math.sin(aE), 5, "#5aa9ff");
  pvCircle(c, cx + rJ * Math.cos(aJ), cy + rJ * Math.sin(aJ), 8, "#e0b877");
  // Эллипс перелёта (условный) от Земли к Юпитеру
  const startA = -Math.PI / 2;
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  const steps = 100;
  let shipPos = null;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ang = startA + u * Math.PI * 1.05;
    const r = rE + (rJ - rE) * Math.sin(u * Math.PI * 0.5);
    const x = cx + r * Math.cos(ang);
    const y = cy + r * Math.sin(ang);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
    if (Math.abs(u - t) < 1 / steps) shipPos = { x: x, y: y };
  }
  c.stroke();
  if (shipPos) pvShip(c, shipPos.x, shipPos.y, Math.atan2(shipPos.y - cy, shipPos.x - cx) + Math.PI / 2);
}

/* Уровень 3: коррекция — излом траектории */
function drawPreviewCorrection(c, w, h, t) {
  drawPreviewTransfer(c, w, h, 0.0); // фон
  const cx = w / 2;
  const cy = h / 2;
  const rE = Math.min(w, h) * 0.16;
  const rJ = Math.min(w, h) * 0.4;
  const aE = 0;
  pvCircle(c, cx + rE * Math.cos(aE), cy + rE * Math.sin(aE), 5, "#5aa9ff");
  // Две дуги: до коррекции и после
  const startA = -Math.PI / 2;
  const mid = 0.55;
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  let shipPos = null;
  let angle = 0;
  const steps = 100;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ang = startA + u * Math.PI * 1.05;
    let r = rE + (rJ - rE) * Math.sin(u * Math.PI * 0.5);
    if (u > mid) r *= 1.06;
    const x = cx + r * Math.cos(ang);
    const y = cy + r * Math.sin(ang);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
    if (Math.abs(u - t) < 1 / steps) {
      shipPos = { x: x, y: y };
      angle = Math.atan2(y - cy, x - cx) + Math.PI / 2;
    }
  }
  c.stroke();
  if (shipPos) pvShip(c, shipPos.x, shipPos.y, angle);
  // Метка коррекции
  const uMid = mid;
  const angMid = startA + uMid * Math.PI * 1.05;
  const rMid = rE + (rJ - rE) * Math.sin(uMid * Math.PI * 0.5);
  const mx = cx + rMid * Math.cos(angMid);
  const my = cy + rMid * Math.sin(angMid);
  pvCircle(c, mx, my, 6, null, "#ffd76a");
  pvLabel(c, mx + 10, my - 6, "ΔV", "#ffd76a");
}

/* Уровень 4: прибытие к Юпитеру */
function drawPreviewJupiterArrival(c, w, h, t) {
  const cx = w * 0.75;
  const cy = h * 0.55;
  const rJ = Math.min(w, h) * 0.22;
  pvCircle(c, cx, cy, rJ, "#9c7a4a", "#e0b877");
  pvLabel(c, cx - 30, cy + rJ + 18, "Юпитер", "#e0b877");
  pvCircle(c, cx, cy, rJ * 1.5, null, "#5a4a2a");
  pvLabel(c, cx - 40, cy + rJ * 1.5 + 16, "сфера Хилла", "#9aa4c7");
  // Аппарат летит слева к Юпитеру
  const startX = w * 0.08;
  const endX = cx - rJ * 0.9;
  const x = startX + (endX - startX) * t;
  const y = cy - (rJ * 0.4) * (1 - t);
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(startX, cy - rJ * 0.4);
  c.lineTo(x, y);
  c.stroke();
  pvShip(c, x, y, 0);
  pvLabel(c, 12, 22, "смена центрального тела", "#7ee0a3");
}

/* Уровень 5: гравманёвр — поворот гиперболы */
function drawPreviewGravityAssist(c, w, h, t) {
  const cx = w / 2;
  const cy = h / 2;
  const rJ = Math.min(w, h) * 0.14;
  pvCircle(c, cx, cy, rJ, "#9c7a4a", "#e0b877");
  pvLabel(c, cx - 28, cy + rJ + 16, "Юпитер", "#e0b877");
  // Гипербола: входящая прямая, поворот внизу, исходящая
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  const totalSteps = 80;
  let shipPos = null;
  let angle = 0;
  const rp = rJ * 1.4;
  for (let i = 0; i <= totalSteps; i++) {
    const u = i / totalSteps;
    // Параметризуем через угол поворота: от -60° до +60° относительно низа
    const theta = -Math.PI * 0.5 + (u - 0.5) * Math.PI * 1.2;
    const r = rp + Math.abs(u - 0.5) * rJ * 3;
    const x = cx + r * Math.cos(theta) * 1.8;
    const y = cy + r * Math.sin(theta) * 0.7;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
    if (Math.abs(u - t) < 1 / totalSteps) {
      shipPos = { x: x, y: y };
      angle = Math.atan2(y - cy, x - cx) + Math.PI / 2;
    }
  }
  c.stroke();
  // Векторы v∞ до и после
  c.strokeStyle = "#5aa9ff";
  c.beginPath();
  c.moveTo(w * 0.1, h * 0.2);
  c.lineTo(w * 0.3, h * 0.2);
  c.stroke();
  pvLabel(c, w * 0.1, h * 0.18, "v∞ до", "#5aa9ff");
  c.strokeStyle = "#ffd76a";
  c.beginPath();
  c.moveTo(w * 0.7, h * 0.2);
  c.lineTo(w * 0.9, h * 0.35);
  c.stroke();
  pvLabel(c, w * 0.7, h * 0.18, "v∞ после", "#ffd76a");
  if (shipPos) pvShip(c, shipPos.x, shipPos.y, angle);
}

/* Уровень 6: переход к Каллисто */
function drawPreviewToCallisto(c, w, h, t) {
  const cx = w * 0.3;
  const cy = h / 2;
  const rJ = Math.min(w, h) * 0.12;
  pvCircle(c, cx, cy, rJ, "#9c7a4a", "#e0b877");
  pvLabel(c, cx - 28, cy + rJ + 16, "Юпитер", "#e0b877");
  const rC = Math.min(w, h) * 0.38;
  pvCircle(c, cx, cy, rC, null, "#5a8fc7");
  pvLabel(c, cx + rC + 4, cy - 6, "Каллисто", "#9ac7ff");
  const aC = -Math.PI / 4;
  pvCircle(c, cx + rC * Math.cos(aC), cy + rC * Math.sin(aC), 7, "#9ac7ff");
  // Дуга от Юпитера к Каллисто
  const startR = rJ * 1.2;
  const endR = rC * 0.95;
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  let shipPos = null;
  let angle = 0;
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const r = startR + (endR - startR) * u;
    const a = -Math.PI / 4 + (1 - u) * Math.PI * 0.15;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
    if (Math.abs(u - t) < 1 / 80) {
      shipPos = { x: x, y: y };
      angle = Math.atan2(y - cy, x - cx) + Math.PI / 2;
    }
  }
  c.stroke();
  if (shipPos) pvShip(c, shipPos.x, shipPos.y, angle);
}

/* Уровень 7: выход на орбиту у Каллисто */
function drawPreviewOrbitInsertion(c, w, h, t) {
  const cx = w / 2;
  const cy = h / 2;
  const rC = Math.min(w, h) * 0.16;
  pvCircle(c, cx, cy, rC, "#5a8fc7", "#9ac7ff");
  pvLabel(c, cx - 26, cy + rC + 16, "Каллисто", "#9ac7ff");
  // Входящая дуга
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 2;
  c.beginPath();
  const startX = w * 0.08;
  const endX = cx - rC * 1.2;
  const xIn = startX + (endX - startX) * Math.min(1, t * 2);
  const yIn = cy - (rC * 0.6) * (1 - Math.min(1, t * 2));
  c.moveTo(startX, cy - rC * 0.6);
  c.lineTo(xIn, yIn);
  c.stroke();
  // Торможение в перицентре, потом эллипс
  if (t > 0.4) {
    const u = (t - 0.4) / 0.6;
    c.strokeStyle = "#ffd76a";
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const k = (i / 60) * Math.PI * 2 * u;
      const r = rC * 1.5;
      const x = cx + r * Math.cos(k);
      const y = cy + r * Math.sin(k);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  // Аппарат
  let shipX, shipY, angle;
  if (t <= 0.4) {
    shipX = xIn;
    shipY = yIn;
    angle = 0;
  } else {
    const k = ((t - 0.4) / 0.6) * Math.PI * 2;
    const r = rC * 1.5;
    shipX = cx + r * Math.cos(k);
    shipY = cy + r * Math.sin(k);
    angle = k + Math.PI / 2;
  }
  pvShip(c, shipX, shipY, angle);
  pvLabel(c, 12, 22, t <= 0.4 ? "тормозной импульс" : "орбита замкнулась", "#ffd76a");
}

/* Уровень 8: финальная коррекция */
function drawPreviewFinalCorrection(c, w, h, t) {
  const cx = w / 2;
  const cy = h / 2;
  const rC = Math.min(w, h) * 0.12;
  pvCircle(c, cx, cy, rC, "#5a8fc7", "#9ac7ff");
  pvLabel(c, cx - 26, cy + rC + 16, "Каллисто", "#9ac7ff");
  // Эллипс до коррекции
  const aBefore = rC * 2.2;
  const bBefore = rC * 1.4;
  c.strokeStyle = "#7ee0a3";
  c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i <= 80; i++) {
    const k = (i / 80) * Math.PI * 2;
    const x = cx + aBefore * Math.cos(k);
    const y = cy + bBefore * Math.sin(k);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // После коррекции — почти круг
  if (t > 0.5) {
    c.strokeStyle = "#ffd76a";
    c.lineWidth = 1.5;
    c.beginPath();
    const rAfter = rC * 1.8;
    for (let i = 0; i <= 80; i++) {
      const k = (i / 80) * Math.PI * 2;
      const x = cx + rAfter * Math.cos(k);
      const y = cy + rAfter * Math.sin(k);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  // Аппарат на орбите
  const k = t * Math.PI * 2;
  const r = t > 0.5 ? rC * 1.8 : rC * 2.2;
  const x = cx + r * Math.cos(k);
  const y = cy + r * Math.sin(k);
  pvShip(c, x, y, k + Math.PI / 2);
  pvLabel(c, 12, 22, t > 0.5 ? "орбита в допуске" : "эллиптическая орбита", "#ffd76a");
}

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
  const vEsc =
    Math.sqrt((2 * 398600.4418) / 6678) - Math.sqrt(398600.4418 / 6678);
  let msg =
    "Скорость убегания с НОО ≈ " +
    vEsc.toFixed(2) +
    " км/с. Опорный импульс " +
    COMMON.refDv.toFixed(1) +
    " км/с.";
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

ui.dvRange.addEventListener("input", function (e) {
  setDv(e.target.value, "range");
});
ui.dvNum.addEventListener("input", function (e) {
  setDv(e.target.value, "number");
});
ui.dvNum.addEventListener("blur", function (e) {
  setDv(e.target.value, "number");
});
ui.fuelRange.addEventListener("input", function (e) {
  setFuel(e.target.value, "range");
});
ui.fuelNum.addEventListener("input", function (e) {
  setFuel(e.target.value, "number");
});
ui.fuelNum.addEventListener("blur", function (e) {
  setFuel(e.target.value, "number");
});

/* ============================================================
   КНОПКИ
   ============================================================ */
ui.launchBtn.addEventListener("click", function () {
  startArcade();
});
ui.toLevelsBtn.addEventListener("click", function () {
  renderLevelSelect();
  showScreen("levels");
});
ui.levelsBtn.addEventListener("click", function () {
  renderLevelSelect();
  showScreen("levels");
});
ui.retryBtn.addEventListener("click", function () {
  showScreen("setup");
});
ui.arcadeResetBtn.addEventListener("click", function () {
  startArcade();
});
ui.playLevelBtn.addEventListener("click", function () {
  if (game.pendingLevel !== null) {
    game.currentLevel = game.pendingLevel;
    stopPreview();
    updateSubtitle();
    showScreen("setup");
  }
});

/* ============================================================
   ФАЗА B: АРКАДА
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

  if (game.running) {
    game.rafId = requestAnimationFrame(arcadeLoop);
  }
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
    game.shipX = clamp(
      game.shipX + dir * COMMON.keySpeed * dt,
      COMMON.edgeMargin,
      COMMON.worldW - COMMON.edgeMargin
    );
  }

  game.shipY += shipSpeedUp() * dt;

  game.fuel -= C.fuelBurnPerSec * dt;
  if (game.fuel <= 0) {
    game.fuel = 0;
    return endArcade("lose", "Топливо закончилось до финиша.");
  }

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
      x = clamp(
        game.shipX + rand(-COMMON.canNearShipRange, COMMON.canNearShipRange),
        COMMON.edgeMargin,
        COMMON.worldW - COMMON.edgeMargin
      );
    } else {
      x = rand(COMMON.edgeMargin, COMMON.worldW - COMMON.edgeMargin);
    }
    game.cans.push({
      x: x,
      y: COMMON.worldH + COMMON.canSize,
      vy: -rand(COMMON.canSpeedMin, COMMON.canSpeedMax),
      size: COMMON.canSize,
    });
  }

  for (const m of game.meteors) {
    m.y += m.vy * dt;
    const dx = m.x - game.shipX;
    const dy = m.y - game.shipY;
    if (dx * dx + dy * dy < (m.r + 2) * (m.r + 2)) {
      return endArcade("lose", "Столкновение с метеором.");
    }
  }
  game.meteors = game.meteors.filter(function (m) {
    return m.y > -m.r - 4;
  });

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
  game.cans = game.cans.filter(function (c) {
    return !c.collected && c.y > -c.size - 4;
  });

  if (game.shipY >= COMMON.finishY) {
    return endArcade("win", "");
  }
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
   ФАЗА C: РЕЗУЛЬТАТ
   ============================================================ */
function showResult() {
  const C = currentConfig();
  const win = game.outcome === "win";
  const remainPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;

  let stars = 0;
  let score = 0;
  let title = "";
  let text = "";
  let unlockMsg = "";

  if (win) {
    stars = 1;
    if (remainPct >= C.star2RemainPct) stars = 2;
    if (remainPct >= C.star3RemainPct) stars = 3;
    score =
      COMMON.scoreFinish +
      Math.round(game.fuel * COMMON.scorePerFuel) +
      game.cansCollected * COMMON.scorePerCan;
    title = "Успех: уровень " + C.id + " пройден";
    text =
      C.name +
      ". Импульс отлёта " +
      game.dv.toFixed(1) +
      " км/с, запас топлива " +
      game.fuelPct +
      "%. Собрано канистр: " +
      game.cansCollected +
      ". Остаток топлива: " +
      remainPct.toFixed(0) +
      "%. Очки: " +
      score +
      ".";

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
    text =
      "Уровень " +
      C.id +
      " (" +
      C.name +
      "). " +
      game.loseReason +
      " Попробуйте другой импульс или запас топлива.";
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
      localStorage.setItem(
        key,
        JSON.stringify({
          score: Math.max(score, prev.score),
          stars: Math.max(stars, prev.stars),
        })
      );
    }
  } catch (e) {
    /* localStorage может быть недоступен — не критично */
  }
}

/* ============================================================
   ОТРИСОВКА АРКАДЫ
   ============================================================ */
function worldToCanvasX(x) {
  return (x / COMMON.worldW) * ui.canvas.width;
}
function worldToCanvasY(y) {
  return ui.canvas.height - (y / COMMON.worldH) * ui.canvas.height;
}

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
  ctx.beginPath();
  ctx.moveTo(0, fy);
  ctx.lineTo(w, fy);
  ctx.stroke();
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
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, r), 0, Math.PI * 2);
    ctx.fill();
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
  const prog = clamp(
    (game.shipY - COMMON.shipStartY) / (COMMON.finishY - COMMON.shipStartY),
    0,
    1
  );
  ui.progressBar.style.width = prog * 100 + "%";
  ui.timerVal.textContent = game.timeSec.toFixed(1) + " с";
  ui.canVal.textContent = String(game.cansCollected);
}

/* ============================================================
   ВВОД: палец + клавиатура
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

function releasePointer() {
  game.pointerActive = false;
  game.pointerX = null;
}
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
   АДАПТАЦИЯ КАНВАСОВ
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

