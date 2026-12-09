"use strict";

/* ============================================================
   УРОВНИ
   ============================================================ */
const LEVELS = [
  { id: 1, name: "Старт с Земли", desc: "Аркада: метеоры и канистры",
    worldH: 400,
    baseSpeed: 14, fuelBurnPerSec: 3.0, meteorEverySec: 1.4,
    meteorSpeedMin: 18, meteorSpeedMax: 30, canEverySec: 3.0,
    canFuelBonus: 12, star2RemainPct: 25, star3RemainPct: 50 },
  { id: 2, name: "Межпланетный перелёт", desc: "Больше метеоров, топливо тает быстрее",
    worldH: 425,
    baseSpeed: 16, fuelBurnPerSec: 3.5, meteorEverySec: 1.1,
    meteorSpeedMin: 20, meteorSpeedMax: 34, canEverySec: 3.1,
    canFuelBonus: 11, star2RemainPct: 28, star3RemainPct: 52 },
  { id: 3, name: "Коррекции", desc: "Плотнее поток метеоров",
    worldH: 450,
    baseSpeed: 18, fuelBurnPerSec: 4.0, meteorEverySec: 0.9,
    meteorSpeedMin: 22, meteorSpeedMax: 38, canEverySec: 3.2,
    canFuelBonus: 10, star2RemainPct: 31, star3RemainPct: 54 },
  { id: 4, name: "Прибытие к Юпитеру", desc: "Метеоры чаще и быстрее",
    worldH: 475,
    baseSpeed: 20, fuelBurnPerSec: 4.6, meteorEverySec: 0.75,
    meteorSpeedMin: 24, meteorSpeedMax: 42, canEverySec: 3.4,
    canFuelBonus: 10, star2RemainPct: 34, star3RemainPct: 56 },
  { id: 5, name: "Гравитационный манёвр", desc: "Плотный поток, топливо на исходе",
    worldH: 500,
    baseSpeed: 23, fuelBurnPerSec: 5.3, meteorEverySec: 0.6,
    meteorSpeedMin: 27, meteorSpeedMax: 46, canEverySec: 3.6,
    canFuelBonus: 9, star2RemainPct: 38, star3RemainPct: 58 },
  { id: 6, name: "Переход к Каллисто", desc: "Лавировать между метеорами",
    worldH: 525,
    baseSpeed: 26, fuelBurnPerSec: 6.2, meteorEverySec: 0.48,
    meteorSpeedMin: 30, meteorSpeedMax: 50, canEverySec: 3.8,
    canFuelBonus: 8, star2RemainPct: 42, star3RemainPct: 61 },
  { id: 7, name: "Выход на орбиту", desc: "Жёстко: метеоры почти без пауз",
    worldH: 550,
    baseSpeed: 30, fuelBurnPerSec: 7.2, meteorEverySec: 0.36,
    meteorSpeedMin: 34, meteorSpeedMax: 55, canEverySec: 4.1,
    canFuelBonus: 7, star2RemainPct: 46, star3RemainPct: 64 },
  { id: 8, name: "Финальная коррекция", desc: "Финальный экзамен: максимум метеоров",
    worldH: 575,
    baseSpeed: 35, fuelBurnPerSec: 8.5, meteorEverySec: 0.25,
    meteorSpeedMin: 38, meteorSpeedMax: 62, canEverySec: 4.5,
    canFuelBonus: 6, star2RemainPct: 50, star3RemainPct: 68 },
];

const COMMON = {
  worldW: 300,
  shipStartY: 10,
  refDv: 6.0, dvMin: 3.0, dvMax: 12.0,
  angleMin: -60, angleMax: 60,
  fuelMinPct: 30, fuelMaxPct: 100, fuelToUnits: 1,
  heavyThresholdPct: 80, heavySpeedFactor: 0.95,
  meteorRadius: 3, meteorStartDelay: 2,
  canSpeedMin: 0, canSpeedMax: 0, canSize: 4, canStartDelay: 4,
  canNearShipChance: 0.7, canNearShipRange: 20,
  keySpeed: 45, edgeMargin: 8,
  cameraDeadZone: 0.2, cameraSmoothing: 0.1,
  scoreFinish: 100, scorePerFuel: 2, scorePerCan: 15,
  unlockKey: "kallisto_unlocked", bestKeyPrefix: "kallisto_best_l",
};

const TOTAL_LEVELS = LEVELS.length;
const MU_EARTH = 398600.4418;
const R_LEO = 6678;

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
  screen: "setup", currentLevel: 1,
  dv: COMMON.refDv, fuelPct: 70, angle: 0,
  running: false,
  timeSec: 0,
  shipX: COMMON.worldW / 2, shipY: COMMON.shipStartY,
  worldW: COMMON.worldW, worldH: 400, finishY: 380,
  camX: COMMON.worldW / 2, camY: 0,
  fuel: 0, fuelStart: 0, cansCollected: 0,
  meteors: [], cans: [], nextMeteorAt: 0, nextCanAt: 0,
  pointerActive: false, pointerX: null, pointerY: null,
  keys: { left: false, right: false, up: false, down: false },
  lastTs: 0, rafId: null, outcome: null, loseReason: "",
};

/* ============================================================
   DOM
   ============================================================ */
const ui = {
  levelSubtitle: $("levelSubtitle"), setupTitle: $("setupTitle"),
  levelSelect: $("levelSelect"), levelGrid: $("levelGrid"),
  setupPanel: $("setupPanel"), arcadePanel: $("arcadePanel"), resultPanel: $("resultPanel"),
  dvRange: $("dvDeparture"), dvNum: $("dvDepartureNum"), dvHint: $("dvHint"),
  fuelRange: $("fuelStart"), fuelNum: $("fuelStartNum"),
  angleRange: $("angleStart"), angleNum: $("angleStartNum"),
  anglePreview: $("anglePreview"),
  launchBtn: $("launchBtn"), toLevelsBtn: $("toLevelsBtn"),
  boundsOverlay: $("boundsOverlay"), boundsOverlayText: $("boundsOverlayText"),
  boundsResetBtn: $("boundsResetBtn"),
  arcadeResetBtn: null,
  retryBtn: $("retryBtn"), levelsBtn: $("levelsBtn"),
  canvas: $("arcadeCanvas"),
  fuelBar: $("fuelBar"), fuelVal: $("fuelVal"),
  distVal: $("distVal"),
  timerVal: $("timerVal"), canVal: $("canVal"), arcadeHint: $("arcadeHint"),
  resultTitle: $("resultTitle"), resultText: $("resultText"),
  resultStars: $("resultStars"), unlockHint: $("unlockHint"),
};

const ctx = ui.canvas.getContext("2d");
const actx = ui.anglePreview.getContext("2d");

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
  document.body.classList.toggle("arcade-active", name === "arcade");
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
    btn.innerHTML =
      '<span class="num">Уровень ' + lv.id + "</span>" +
      '<span class="name">' + lv.name + "</span>" +
      '<span class="desc">' + (open ? lv.desc : "заблокировано") + "</span>";
    btn.addEventListener("click", (function (id, isOpen) {
      return function () {
        if (isOpen) {
          game.currentLevel = id;
          updateSubtitle();
          showScreen("setup");
        } else {
          alert("Сначала пройдите предыдущий уровень.");
        }
      };
    })(lv.id, open));
    ui.levelGrid.appendChild(btn);
  }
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
  const vEsc = Math.sqrt((2 * MU_EARTH) / R_LEO) - Math.sqrt(MU_EARTH / R_LEO);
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

function setAngle(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = 0;
  v = clamp(v, COMMON.angleMin, COMMON.angleMax);
  v = Math.round(v / 5) * 5;
  game.angle = v;
  if (source !== "range") ui.angleRange.value = String(v);
  if (source !== "number") ui.angleNum.value = String(v);
  drawAnglePreview();
}

function drawAnglePreview() {
  const w = ui.anglePreview.width;
  const h = ui.anglePreview.height;
  actx.clearRect(0, 0, w, h);
  actx.fillStyle = "#060a18";
  actx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.82;
  // Стартовая точка
  actx.fillStyle = "#5aa9ff";
  actx.beginPath();
  actx.arc(cx, cy, 5, 0, Math.PI * 2);
  actx.fill();
  // Стрелка направления
  const len = Math.min(w, h) * 0.55;
  const rad = (game.angle - 90) * Math.PI / 180;
  const ex = cx + Math.cos(rad) * len;
  const ey = cy + Math.sin(rad) * len;
  actx.strokeStyle = "#7ee0a3";
  actx.lineWidth = 3;
  actx.beginPath();
  actx.moveTo(cx, cy);
  actx.lineTo(ex, ey);
  actx.stroke();
  // Наконечник
  const head = 10;
  const a = Math.atan2(ey - cy, ex - cx);
  actx.fillStyle = "#7ee0a3";
  actx.beginPath();
  actx.moveTo(ex, ey);
  actx.lineTo(ex - head * Math.cos(a - 0.4), ey - head * Math.sin(a - 0.4));
  actx.lineTo(ex - head * Math.cos(a + 0.4), ey - head * Math.sin(a + 0.4));
  actx.closePath();
  actx.fill();
  // Подпись
  actx.fillStyle = "#9aa4c7";
  actx.font = "12px system-ui, sans-serif";
  actx.fillText("угол: " + game.angle + "°", 8, 16);
}

ui.dvRange.addEventListener("input", function (e) { setDv(e.target.value, "range"); });
ui.dvNum.addEventListener("input", function (e) { setDv(e.target.value, "number"); });
ui.dvNum.addEventListener("blur", function (e) { setDv(e.target.value, "number"); });
ui.fuelRange.addEventListener("input", function (e) { setFuel(e.target.value, "range"); });
ui.fuelNum.addEventListener("input", function (e) { setFuel(e.target.value, "number"); });
ui.fuelNum.addEventListener("blur", function (e) { setFuel(e.target.value, "number"); });
ui.angleRange.addEventListener("input", function (e) { setAngle(e.target.value, "range"); });
ui.angleNum.addEventListener("input", function (e) { setAngle(e.target.value, "number"); });
ui.angleNum.addEventListener("blur", function (e) { setAngle(e.target.value, "number"); });

/* ============================================================
   КНОПКИ
   ============================================================ */
ui.launchBtn.addEventListener("click", function () { startArcade(); });
ui.toLevelsBtn.addEventListener("click", function () { renderLevelSelect(); showScreen("levels"); });
ui.levelsBtn.addEventListener("click", function () { renderLevelSelect(); showScreen("levels"); });
ui.retryBtn.addEventListener("click", function () { showScreen("setup"); });
ui.boundsResetBtn.addEventListener("click", function () { startArcade(); });

/* ============================================================
   АРКАДА
   ============================================================ */
function startArcade() {
  const C = currentConfig();
  showScreen("arcade");
  resizeCanvasBackingStore();

  game.worldW = COMMON.worldW;
  game.worldH = C.worldH;
  game.finishY = C.worldH - 20;

  game.fuelStart = game.fuelPct * COMMON.fuelToUnits;
  game.fuel = game.fuelStart;
  game.timeSec = 0;
  game.shipX = game.worldW / 2;
  game.shipY = COMMON.shipStartY;
    // Инициализируем камеру так, чтобы старт был внизу экрана
  const viewHWorld = (ui.canvas.height / ui.canvas.width) * game.worldW;
  game.camX = game.worldW / 2;
  game.camY = clamp(COMMON.shipStartY + viewHWorld / 2, viewHWorld / 2, game.worldH - viewHWorld / 2);
  game.cansCollected = 0;
  game.meteors = [];
  game.cans = [];
  game.nextMeteorAt = COMMON.meteorStartDelay;
  game.nextCanAt = COMMON.canStartDelay;
  game.pointerActive = false;
  game.pointerX = null;
  game.pointerY = null;
  game.keys.left = false;
  game.keys.right = false;
  game.keys.up = false;
  game.keys.down = false;
  game.lastTs = 0;
  game.outcome = null;
  game.loseReason = "";
  game.running = true;

  ui.boundsOverlay.hidden = true;
  ui.arcadeHint.textContent = "Веди аппарат пальцем или стрелками ←/→/↑/↓";

  updateHud();
  drawArcade();

  cancelAnimationFrame(game.rafId);
  game.rafId = requestAnimationFrame(arcadeLoop);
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

  // Управление: палец
  if (game.pointerActive && game.pointerX !== null && game.pointerY !== null) {
    game.shipX += (game.pointerX - game.shipX) * Math.min(1, dt * 12);
    game.shipY += (game.pointerY - game.shipY) * Math.min(1, dt * 12);
  } else {
    // Клавиатура
    const dirX = (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0);
    const dirY = (game.keys.up ? 1 : 0) - (game.keys.down ? 1 : 0);
    game.shipX += dirX * COMMON.keySpeed * dt;
    game.shipY += dirY * COMMON.keySpeed * dt;
  }

  // Автоматическое движение вверх по углу старта
  const spd = shipSpeedUp();
  const rad = game.angle * Math.PI / 180;
  game.shipX += Math.sin(rad) * spd * dt;
  game.shipY += Math.cos(rad) * spd * dt;

  // Границы мира по X
  if (game.shipX < COMMON.edgeMargin || game.shipX > game.worldW - COMMON.edgeMargin) {
    return endArcade("bounds", "Выход за пределы траектории.");
  }
  game.shipX = clamp(game.shipX, COMMON.edgeMargin, game.worldW - COMMON.edgeMargin);

  // Границы по Y
  game.shipY = clamp(game.shipY, COMMON.shipStartY, game.finishY);

  // Камера с мёртвой зоной
  updateCamera();

  // Топливо
  game.fuel -= C.fuelBurnPerSec * dt;
  if (game.fuel <= 0) { game.fuel = 0; return endArcade("lose", "Топливо закончилось до финиша."); }

  // Метеоры
  if (game.timeSec >= game.nextMeteorAt) {
    game.nextMeteorAt += C.meteorEverySec;
    game.meteors.push({
      x: rand(COMMON.edgeMargin, game.worldW - COMMON.edgeMargin),
      y: game.finishY + COMMON.meteorRadius,
      vy: -rand(C.meteorSpeedMin, C.meteorSpeedMax),
      r: COMMON.meteorRadius,
    });
  }

  // Канистры — стоят в мире
  if (game.timeSec >= game.nextCanAt) {
    game.nextCanAt += C.canEverySec;
    let x;
    if (Math.random() < COMMON.canNearShipChance) {
      x = clamp(game.shipX + rand(-COMMON.canNearShipRange, COMMON.canNearShipRange), COMMON.edgeMargin, game.worldW - COMMON.edgeMargin);
    } else {
      x = rand(COMMON.edgeMargin, game.worldW - COMMON.edgeMargin);
    }
    game.cans.push({
      x: x,
      y: clamp(game.shipY + rand(60, 120), COMMON.shipStartY, game.finishY - 10),
      vy: 0,
      size: COMMON.canSize,
    });
  }

  // Столкновения с метеорами
  for (const m of game.meteors) {
    m.y += m.vy * dt;
    const dx = m.x - game.shipX;
    const dy = m.y - game.shipY;
    if (dx * dx + dy * dy < (m.r + 2) * (m.r + 2)) return endArcade("lose", "Столкновение с метеором.");
  }
  game.meteors = game.meteors.filter(function (m) { return m.y > COMMON.shipStartY - 40; });

  // Подбор канистр
  for (const c of game.cans) {
    const dx = c.x - game.shipX;
    const dy = c.y - game.shipY;
    if (Math.abs(dx) < c.size + 2 && Math.abs(dy) < c.size + 2) {
      c.collected = true;
      game.fuel = Math.min(game.fuelStart, game.fuel + C.canFuelBonus);
      game.cansCollected += 1;
    }
  }
  game.cans = game.cans.filter(function (c) { return !c.collected; });

  // Финиш
  if (game.shipY >= game.finishY) return endArcade("win", "");
}

function updateCamera() {
  // Сколько мировых единиц помещается по высоте экрана при текущем масштабе
  const viewHWorld = (ui.canvas.height / ui.canvas.width) * game.worldW;
  const halfW = game.worldW / 2;
  const halfH = viewHWorld / 2;

  // Камера следует за аппаратом, но не выходит за края мира
  let targetX = game.shipX;
  let targetY = game.shipY;
  if (game.worldW > viewHWorld) {
    // по X мир шире экрана — ограничиваем
    targetX = clamp(targetX, halfW, game.worldW - halfW);
  } else {
    targetX = game.worldW / 2;
  }
  if (game.worldH > viewHWorld) {
    targetY = clamp(targetY, halfH, game.worldH - halfH);
  } else {
    targetY = game.worldH / 2;
  }

  game.camX += (targetX - game.camX) * COMMON.cameraSmoothing;
  game.camY += (targetY - game.camY) * COMMON.cameraSmoothing;

  // Страховка от NaN
  if (!Number.isFinite(game.camX)) game.camX = game.worldW / 2;
  if (!Number.isFinite(game.camY)) game.camY = game.worldH / 2;

  game.camX = clamp(game.camX, halfW, game.worldW - halfW);
  game.camY = clamp(game.camY, halfH, game.worldH - halfH);
}

function endArcade(outcome, reason) {
  game.running = false;
  game.outcome = outcome;
  game.loseReason = reason;
  cancelAnimationFrame(game.rafId);
  drawArcade();
  if (outcome === "bounds") {
    ui.boundsOverlayText.textContent = reason;
    ui.boundsOverlay.hidden = false;
    setTimeout(showResult, 1200);
  } else if (outcome === "lose") {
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
    text = C.name + ". Импульс отлёта " + game.dv.toFixed(1) + " км/с, угол " + game.angle +
      "°, запас топлива " + game.fuelPct + "%. Собрано канистр: " + game.cansCollected +
      ". Остаток топлива: " + remainPct.toFixed(0) + "%. Очки: " + score + ".";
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
    text = "Уровень " + C.id + " (" + C.name + "). " + game.loseReason + " Попробуйте другой угол, импульс или запас топлива.";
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
function worldToScreen(x, y) {
  const w = ui.canvas.width;
  const h = ui.canvas.height;
  const scale = w / game.worldW; // пикселей на мировую единицу
  const sx = (x - game.camX) * scale + w / 2;
  const sy = h - ((y - game.camY) * scale + h / 2);
  return { x: sx, y: sy };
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

  // Земля внизу мира
  const ground = worldToScreen(0, COMMON.shipStartY - 2);
  ctx.fillStyle = "#1f3a6b";
  ctx.fillRect(0, ground.y, w, h - ground.y);

  // Старт
  const startPos = worldToScreen(game.worldW / 2, COMMON.shipStartY);
  ctx.fillStyle = "#7ee0a3";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("СТАРТ", startPos.x - 30, ground.y - 6);

  // Финиш
  const finish = worldToScreen(0, game.finishY);
  ctx.strokeStyle = "#7ee0a3";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, finish.y);
  ctx.lineTo(w, finish.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#7ee0a3";
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("ФИНИШ", 8, finish.y - 6);

  // Канистры
  for (const c of game.cans) {
    const pos = worldToScreen(c.x, c.y);
    const s = (c.size / game.worldW) * w;
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(pos.x - s, pos.y - s, s * 2, s * 2);
    ctx.strokeStyle = "#a07820";
    ctx.lineWidth = 1;
    ctx.strokeRect(pos.x - s, pos.y - s, s * 2, s * 2);
  }

  // Метеоры
  for (const m of game.meteors) {
    const pos = worldToScreen(m.x, m.y);
    const r = (m.r / game.worldW) * w;
    ctx.fillStyle = "#ff7b7b";
    ctx.beginPath(); ctx.arc(pos.x, pos.y, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
  }

  // Аппарат
  const sp = worldToScreen(game.shipX, game.shipY);
  const size = (3 / game.worldW) * w;
  ctx.fillStyle = "#5aa9ff";
  ctx.beginPath();
  ctx.moveTo(sp.x, sp.y - size * 1.6);
  ctx.lineTo(sp.x - size, sp.y + size);
  ctx.lineTo(sp.x + size, sp.y + size);
  ctx.closePath();
  ctx.fill();

  // Стрелка на финиш (в правом верхнем углу)
  drawFinishArrow(w, h);
}

function drawFinishArrow(w, h) {
  const shipScreen = worldToScreen(game.shipX, game.shipY);
  const finishScreen = worldToScreen(game.worldW / 2, game.finishY);
  const dx = finishScreen.x - shipScreen.x;
  const dy = finishScreen.y - shipScreen.y;
  const ang = Math.atan2(dy, dx);
  const R = Math.min(w, h) * 0.08;
  const ax = w - R - 16;
  const ay = R + 16;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = "rgba(126, 224, 163, 0.85)";
  ctx.beginPath();
  ctx.moveTo(R * 0.6, 0);
  ctx.lineTo(-R * 0.4, R * 0.4);
  ctx.lineTo(-R * 0.4, -R * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "rgba(126, 224, 163, 0.85)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("финиш", ax - 18, ay + R + 12);
}

function updateHud() {
  const fuelPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;
  ui.fuelBar.style.width = clamp(fuelPct, 0, 100) + "%";
  ui.fuelVal.textContent = String(Math.max(0, Math.round(game.fuel)));
  const dist = Math.max(0, Math.round(game.finishY - game.shipY));
  ui.distVal.textContent = dist + " ед.";
  ui.timerVal.textContent = game.timeSec.toFixed(1) + " с";
  ui.canVal.textContent = String(game.cansCollected);
}

/* ============================================================
   ВВОД: палец + клавиатура
   ============================================================ */
function canvasPointerToWorld(clientX, clientY) {
  const rect = ui.canvas.getBoundingClientRect();
  const relX = (clientX - rect.left) / rect.width;
  const relY = (clientY - rect.top) / rect.height;
  const w = ui.canvas.width;
  const h = ui.canvas.height;
  const scale = w / game.worldW;
  const sx = relX * w;
  const sy = relY * h;
  const worldX = (sx - w / 2) / scale + game.camX;
  const worldY = (h / 2 - sy) / scale + game.camY;
  return {
    x: clamp(worldX, COMMON.edgeMargin, game.worldW - COMMON.edgeMargin),
    y: clamp(worldY, COMMON.shipStartY, game.finishY),
  };
}

ui.canvas.addEventListener("pointerdown", function (e) {
  if (!game.running) return;
  ui.canvas.setPointerCapture(e.pointerId);
  game.pointerActive = true;
  const p = canvasPointerToWorld(e.clientX, e.clientY);
  game.pointerX = p.x;
  game.pointerY = p.y;
  e.preventDefault();
});
ui.canvas.addEventListener("pointermove", function (e) {
  if (!game.running || !game.pointerActive) return;
  const p = canvasPointerToWorld(e.clientX, e.clientY);
  game.pointerX = p.x;
  game.pointerY = p.y;
  e.preventDefault();
});
function releasePointer() { game.pointerActive = false; game.pointerX = null; game.pointerY = null; }
ui.canvas.addEventListener("pointerup", releasePointer);
ui.canvas.addEventListener("pointercancel", releasePointer);
ui.canvas.addEventListener("pointerleave", releasePointer);

window.addEventListener("keydown", function (e) {
  if (e.key === "ArrowLeft") game.keys.left = true;
  if (e.key === "ArrowRight") game.keys.right = true;
  if (e.key === "ArrowUp") game.keys.up = true;
  if (e.key === "ArrowDown") game.keys.down = true;
});
window.addEventListener("keyup", function (e) {
  if (e.key === "ArrowLeft") game.keys.left = false;
  if (e.key === "ArrowRight") game.keys.right = false;
  if (e.key === "ArrowUp") game.keys.up = false;
  if (e.key === "ArrowDown") game.keys.down = false;
});

/* ============================================================
   АДАПТАЦИЯ КАНВАСА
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

window.addEventListener("resize", resizeCanvasBackingStore);
window.addEventListener("orientationchange", resizeCanvasBackingStore);

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */
game.currentLevel = getUnlocked();
setDv(ui.dvRange.value, "range");
setFuel(ui.fuelRange.value, "range");
setAngle(ui.angleRange.value, "range");
renderLevelSelect();
showScreen("setup");
