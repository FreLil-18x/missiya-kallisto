"use strict";

/* ============================================================
   КОНСТАНТЫ УРОВНЯ 1 (все числа в одном месте)
   ============================================================ */
const LEVEL1_CONFIG = {
  worldW: 100,
  worldH: 180,
  finishY: 170,          // мировая Y финиша (старт снизу)
  shipStartY: 10,        // мировая Y старта
  baseSpeed: 40,         // ед/с при импульсе 6.0
  refDv: 6.0,            // опорный импульс
  dvMin: 3.0,
  dvMax: 12.0,
  fuelMinPct: 30,
  fuelMaxPct: 100,
  fuelToUnits: 1,        // 1% => 1 ед.
  fuelBurnPerSec: 8,
  heavyThresholdPct: 80,
  heavySpeedFactor: 0.95,
  meteorSpeedMin: 25,
  meteorSpeedMax: 40,
  meteorRadius: 3,
  meteorEverySec: 1.2,
  meteorStartDelay: 2,
  canSpeedMin: 20,
  canSpeedMax: 30,
  canSize: 4,
  canEverySec: 3,
  canStartDelay: 4,
  canFuelBonus: 12,
  canNearShipChance: 0.7,
  canNearShipRange: 20,
  keySpeed: 60,
  edgeMargin: 8,
  star2RemainPct: 25,
  star3RemainPct: 50,
  scoreFinish: 100,
  scorePerFuel: 2,
  scorePerCan: 15,
  storageKey: "kallisto_l1_best",
};

/* ============================================================
   УТИЛИТЫ
   ============================================================ */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const fmtStars = (n) =>
  "★".repeat(n) + `<span class="empty">${"★".repeat(3 - n)}</span>`;

/* ============================================================
   СОСТОЯНИЕ ИГРЫ
   ============================================================ */
const game = {
  screen: "setup", // setup | arcade | result | levels
  dv: 6.0,
  fuelPct: 70,
  // аркада
  running: false,
  timeSec: 0,
  shipX: 50,
  shipY: LEVEL1_CONFIG.shipStartY,
  shipVX: 0,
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
  outcome: null, // 'win' | 'lose'
  loseReason: "",
};

/* ============================================================
   UI-ССЫЛКИ
   ============================================================ */
const ui = {
  levelSelect: $("levelSelect"),
  levelGrid: $("levelGrid"),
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
};

const ctx = ui.canvas.getContext("2d");

/* ============================================================
   ЭКРАНЫ
   ============================================================ */
function showScreen(name) {
  game.screen = name;
  ui.setupPanel.hidden = name !== "setup";
  ui.arcadePanel.hidden = name !== "arcade";
  ui.resultPanel.hidden = name !== "result";
  ui.levelSelect.hidden = name !== "levels";
}

function renderLevelSelect() {
  const levels = [
    { id: 1, name: "Старт с Земли", desc: "Аркада: метеоры и канистры", open: true },
    { id: 2, name: "Межпланетный перелёт", desc: "в разработке", open: false },
    { id: 3, name: "Коррекции", desc: "в разработке", open: false },
    { id: 4, name: "Прибытие к Юпитеру", desc: "в разработке", open: false },
    { id: 5, name: "Гравитационный манёвр", desc: "в разработке", open: false },
    { id: 6, name: "Переход к Каллисто", desc: "в разработке", open: false },
    { id: 7, name: "Выход на орбиту", desc: "в разработке", open: false },
    { id: 8, name: "Финальная коррекция", desc: "в разработке", open: false },
  ];
  ui.levelGrid.innerHTML = "";
  for (const lv of levels) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-card" + (lv.open ? "" : " locked");
    btn.innerHTML = `<span class="num">Уровень ${lv.id}</span>
      <span class="name">${lv.name}</span>
      <span class="desc">${lv.desc}</span>`;
    btn.addEventListener("click", () => {
      if (lv.open) {
        showScreen("setup");
      } else {
        alert("Этот уровень пока в разработке.");
      }
    });
    ui.levelGrid.appendChild(btn);
  }
}

/* ============================================================
   ФАЗА A: НАСТРОЙКА
   ============================================================ */
function setDv(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = LEVEL1_CONFIG.refDv;
  v = clamp(v, LEVEL1_CONFIG.dvMin, LEVEL1_CONFIG.dvMax);
  v = Math.round(v * 10) / 10;
  game.dv = v;
  if (source !== "range") ui.dvRange.value = String(v);
  if (source !== "number") ui.dvNum.value = String(v);
  updateDvHint();
}

function updateDvHint() {
  const vEsc = Math.sqrt(2 * 398600.4418 / 6678) - Math.sqrt(398600.4418 / 6678);
  let msg = `Скорость убегания с НОО ≈ ${vEsc.toFixed(2)} км/с. Опорный импульс 6.0 км/с.`;
  if (game.dv < vEsc) msg += " Меньше убегания — аппарат не покинет Землю.";
  else if (game.dv < 4.0) msg += " Слишком медленно, не хватит времени до финиша.";
  else if (game.dv > 8.0) msg += " Быстро, но уклоняться будет труднее.";
  ui.dvHint.textContent = msg;
}

function setFuel(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = 70;
  v = clamp(v, LEVEL1_CONFIG.fuelMinPct, LEVEL1_CONFIG.fuelMaxPct);
  v = Math.round(v / 5) * 5;
  game.fuelPct = v;
  if (source !== "range") ui.fuelRange.value = String(v);
  if (source !== "number") ui.fuelNum.value = String(v);
}

ui.dvRange.addEventListener("input", (e) => setDv(e.target.value, "range"));
ui.dvNum.addEventListener("input", (e) => setDv(e.target.value, "number"));
ui.dvNum.addEventListener("blur", (e) => setDv(e.target.value, "number"));
ui.fuelRange.addEventListener("input", (e) => setFuel(e.target.value, "range"));
ui.fuelNum.addEventListener("input", (e) => setFuel(e.target.value, "number"));
ui.fuelNum.addEventListener("blur", (e) => setFuel(e.target.value, "number"));

/* ============================================================
   ФАЗА B: АРКАДА — старт/сброс
   ============================================================ */
function startArcade() {
  const C = LEVEL1_CONFIG;
  game.fuelStart = game.fuelPct * C.fuelToUnits;
  game.fuel = game.fuelStart;
  game.timeSec = 0;
  game.shipX = C.worldW / 2;
  game.shipY = C.shipStartY;
  game.shipVX = 0;
  game.cansCollected = 0;
  game.meteors = [];
  game.cans = [];
  game.nextMeteorAt = C.meteorStartDelay;
  game.nextCanAt = C.canStartDelay;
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

  showScreen("arcade");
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

  if (game.running) {
    game.rafId = requestAnimationFrame(arcadeLoop);
  }
}

/* ============================================================
   ФАЗА B: АРКАДА — обновление
   ============================================================ */
function shipSpeedUp() {
  const C = LEVEL1_CONFIG;
  let v = C.baseSpeed * (game.dv / C.refDv);
  if (game.fuelPct > C.heavyThresholdPct) v *= C.heavySpeedFactor;
  return v;
}

function updateArcade(dt) {
  const C = LEVEL1_CONFIG;
  game.timeSec += dt;

  // Ввод по X
  let targetX = null;
  if (game.pointerActive && game.pointerX !== null) {
    targetX = game.pointerX;
  } else if (game.keys.left || game.keys.right) {
    const dir = (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0);
    game.shipX = clamp(game.shipX + dir * C.keySpeed * dt, C.edgeMargin, C.worldW - C.edgeMargin);
  }
  if (targetX !== null) {
    // Плавное следование за пальцем
    game.shipX += (targetX - game.shipX) * Math.min(1, dt * 12);
    game.shipX = clamp(game.shipX, C.edgeMargin, C.worldW - C.edgeMargin);
  }

  // Движение вверх
  game.shipY += shipSpeedUp() * dt;

  // Расход топлива
  game.fuel -= C.fuelBurnPerSec * dt;
  if (game.fuel <= 0) {
    game.fuel = 0;
    return endArcade("lose", "Топливо закончилось до финиша.");
  }

  // Спавн метеоров
  if (game.timeSec >= game.nextMeteorAt) {
    game.nextMeteorAt += C.meteorEverySec;
    game.meteors.push({
      x: rand(C.edgeMargin, C.worldW - C.edgeMargin),
      y: C.worldH + C.meteorRadius,
      vy: -rand(C.meteorSpeedMin, C.meteorSpeedMax),
      r: C.meteorRadius,
    });
  }

  // Спавн канистр
  if (game.timeSec >= game.nextCanAt) {
    game.nextCanAt += C.canEverySec;
    let x;
    if (Math.random() < C.canNearShipChance) {
      x = clamp(game.shipX + rand(-C.canNearShipRange, C.canNearShipRange),
        C.edgeMargin, C.worldW - C.edgeMargin);
    } else {
      x = rand(C.edgeMargin, C.worldW - C.edgeMargin);
    }
    game.cans.push({
      x,
      y: C.worldH + C.canSize,
      vy: -rand(C.canSpeedMin, C.canSpeedMax),
      size: C.canSize,
    });
  }

  // Движение метеоров + столкновения
  for (const m of game.meteors) {
    m.y += m.vy * dt;
    const dx = m.x - game.shipX;
    const dy = m.y - game.shipY;
    if (dx * dx + dy * dy < (m.r + 2) * (m.r + 2)) {
      return endArcade("lose", "Столкновение с метеором.");
    }
  }
  game.meteors = game.meteors.filter((m) => m.y > -m.r - 4);

  // Движение канистр + подбор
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
  game.cans = game.cans.filter((c) => !c.collected && c.y > -c.size - 4);

  // Финиш
  if (game.shipY >= C.finishY) {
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
    // Короткая пауза и переход к результату
    setTimeout(() => showResult(), 600);
  } else {
    setTimeout(() => showResult(), 300);
  }
}

/* ============================================================
   ФАЗА C: РЕЗУЛЬТАТ
   ============================================================ */
function showResult() {
  const C = LEVEL1_CONFIG;
  const win = game.outcome === "win";
  const remainPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;

  let stars = 0;
  let score = 0;
  let title = "";
  let text = "";

  if (win) {
    stars = 1;
    if (remainPct >= C.star2RemainPct) stars = 2;
    if (remainPct >= C.star3RemainPct) stars = 3;
    score = C.scoreFinish
      + Math.round(game.fuel * C.scorePerFuel)
      + game.cansCollected * C.scorePerCan;
    title = "Успех: финиш достигнут";
    text = `Импульс отлёта ${game.dv.toFixed(1)} км/с, запас топлива ${game.fuelPct}%. `
      + `Собрано канистр: ${game.cansCollected}. Остаток топлива: ${remainPct.toFixed(0)}%. `
      + `Очки: ${score}.`;
    saveBest(score, stars);
  } else {
    title = "Неудача";
    text = `${game.loseReason} Попробуйте другой импульс или запас топлива.`;
  }

  ui.resultTitle.textContent = title;
  ui.resultText.textContent = text;
  ui.resultStars.innerHTML = win ? fmtStars(stars) : "";
  ui.resultPanel.classList.remove("success", "fail");
  ui.resultPanel.classList.add(win ? "success" : "fail");

  showScreen("result");
}

function saveBest(score, stars) {
  try {
    const raw = localStorage.getItem(LEVEL1_CONFIG.storageKey);
    const prev = raw ? JSON.parse(raw) : { score: 0, stars: 0 };
    if (score > prev.score || stars > prev.stars) {
      localStorage.setItem(LEVEL1_CONFIG.storageKey, JSON.stringify({
        score: Math.max(score, prev.score),
        stars: Math.max(stars, prev.stars),
      }));
    }
  } catch (e) {
    // localStorage может быть недоступен — не критично
  }
}

/* ============================================================
   ФАЗА B: АРКАДА — отрисовка
   ============================================================ */
function worldToCanvasX(x) {
  const w = ui.canvas.width;
  return (x / LEVEL1_CONFIG.worldW) * w;
}
function worldToCanvasY(y) {
  const h = ui.canvas.height;
  return h - (y / LEVEL1_CONFIG.worldH) * h;
}

function drawArcade() {
  const C = LEVEL1_CONFIG;
  const w = ui.canvas.width;
  const h = ui.canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Фон — градиент
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0a1830");
  grad.addColorStop(1, "#060a18");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Земля внизу (полоса)
  ctx.fillStyle = "#1f3a6b";
  ctx.fillRect(0, worldToCanvasY(C.shipStartY - 2), w, h);

  // Финишная линия
  const fy = worldToCanvasY(C.finishY);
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

  // Канистры
  for (const c of game.cans) {
    const cx = worldToCanvasX(c.x);
    const cy = worldToCanvasY(c.y);
    const s = (c.size / C.worldW) * w;
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(cx - s, cy - s, s * 2, s * 2);
    ctx.strokeStyle = "#a07820";
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - s, cy - s, s * 2, s * 2);
  }

  // Метеоры
  for (const m of game.meteors) {
    const cx = worldToCanvasX(m.x);
    const cy = worldToCanvasY(m.y);
    const r = (m.r / C.worldW) * w;
    ctx.fillStyle = "#ff7b7b";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, r), 0, Math.PI * 2);
    ctx.fill();
  }

  // Аппарат — треугольник
  const sx = worldToCanvasX(game.shipX);
  const sy = worldToCanvasY(game.shipY);
  const size = (3 / C.worldW) * w;
  ctx.fillStyle = "#5aa9ff";
  ctx.beginPath();
  ctx.moveTo(sx, sy - size * 1.6);
  ctx.lineTo(sx - size, sy + size);
  ctx.lineTo(sx + size, sy + size);
  ctx.closePath();
  ctx.fill();
}

function updateHud() {
  const C = LEVEL1_CONFIG;
  const fuelPct = game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;
  ui.fuelBar.style.width = clamp(fuelPct, 0, 100) + "%";
  ui.fuelVal.textContent = Math.max(0, Math.round(game.fuel));
  const prog = clamp((game.shipY - C.shipStartY) / (C.finishY - C.shipStartY), 0, 1);
  ui.progressBar.style.width = (prog * 100).to

// Инициализация
setDvFromInputs(els.dvRange.value, "range");
drawScene(0);
