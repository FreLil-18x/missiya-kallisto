"use strict";

/* ============================================================
   УРОВНИ: один шаблон, разные числа сложности.
   Уровень 1 — те же числа, что были раньше.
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

/* Общие (одинаковые для всех уровней) константы */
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
  const id = game.currentLevel;
  return LEVELS[id - 1] || LEVELS[0];
}

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */
const game = {
  screen: "setup",
  currentLevel: 1,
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
};

/* ============================================================
   ССЫЛКИ НА DOM
   ============================================================ */
const ui = {
  levelSubtitle: $("levelSubtitle"),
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
  unlockHint: $("unlockHint"),
};

const ctx = ui.canvas.getContext("2d");

/* ============================================================
   ПРОГРЕССИЯ (localStorage)
   ============================================================ */
let memoryUnlocked = 1; // запасной вариант, если localStorage недоступен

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
  updateSubtitle();
}

function updateSubtitle() {
  if (!ui.levelSubtitle) return;
  const cfg = currentConfig();
  ui.levelSubtitle.textContent = "Уровень " + cfg.id + " · " + cfg.name;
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
    btn.addEventListener("click", function () {
      if (open) {
        game.currentLevel = lv.id;
        updateSubtitle();
        showScreen("setup");
      } else {
        alert("Сначала пройдите предыдущий уровень.");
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
  // на случай, если конфиг не использовался — подавим предупреждение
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
  const remainPct =
    game.fuelStart > 0 ? (game.fuel / game.fuelStart) * 100 : 0;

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

    // Разблокируем следующий уровень, если он ещё не открыт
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
   ОТРИСОВКА
   ============================================================ */
function worldToCanvasX(x) {
  return (x / COMMON.worldW) * ui.canvas.width;
}
function worldToCanvasY(y) {
  return ui.canvas.height - (y / COMMON.worldH) * ui.canvas.height;
}

function drawArcade() {
  const C = currentConfig();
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
  void C;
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
   АДАПТАЦИЯ КАНВАСА ПОД РАЗМЕР ЭКРАНА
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
renderLevelSelect();
showScreen("setup");
