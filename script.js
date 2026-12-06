"use strict";

/* ============================================================
   Константы и единицы: км, км/с, сутки.
   ============================================================ */
const AU = 149597870.7;          // км
const DAY = 86400;               // с
const G0 = 0.00980665;           // км/с² (9.80665 м/с²)

const MU_SUN = 1.32712440018e11; // км³/с²
const MU_EARTH = 398600.4418;    // км³/с²

const R_EARTH_ORBIT = 1.0 * AU;  // круговая орбита Земли
const R_JUPITER_ORBIT = 5.2044 * AU;
const R_LEO = 6678;              // радиус НОО, км

// Корабль: бюджет топлива по Циолковскому
const ISP = 320;                 // с
const M0 = 6000;                 // кг
const MF = 1800;                 // кг (сухая масса)
const DV_BUDGET = ISP * G0 * Math.log(M0 / MF); // км/с

// Допуск «окна» у Юпитера: по расстоянию до Юпитера в момент пересечения орбиты
const JUPITER_CAPTURE_TOLERANCE = 0.35 * AU; // «окно» — мягкий допуск для v1

const PLANET_ANGLES_0 = {
  earth: 0,
  jupiter: Math.PI * 0.75, // стартовая фаза Юпитера
};

const OMEGA_EARTH = Math.sqrt(MU_SUN / Math.pow(R_EARTH_ORBIT, 3));   // рад/с
const OMEGA_JUPITER = Math.sqrt(MU_SUN / Math.pow(R_JUPITER_ORBIT, 3)); // рад/с

/* ============================================================
   Физическое ядро (чистые функции)
   ============================================================ */
function visViva(r, a, mu) {
  return Math.sqrt(mu * (2 / r - 1 / a));
}

function energyToSemiMajor(r, v, mu) {
  const eps = v * v / 2 - mu / r;
  if (Math.abs(eps) < 1e-12) return Infinity;
  return -mu / (2 * eps);
}

function keplerE(M, e) {
  let E = M;
  for (let i = 0; i < 20; i++) {
    const f = E - e * Math.sin(E) - M;
    const fp = 1 - e * Math.cos(E);
    const d = f / fp;
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

// Положение/скорость на конике в момент t (t=0 — перицентр), 2D
function keplerState(a, e, mu, t) {
  const n = Math.sqrt(mu / Math.pow(a, 3)); // среднее движение
  const M = n * t;
  const E = keplerE(((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const r = a * (1 - e * cosE);
  const x = a * (cosE - e);
  const y = a * Math.sqrt(1 - e * e) * sinE;
  const fac = Math.sqrt(mu * a) / r;
  const vx = -fac * sinE;
  const vy = fac * Math.sqrt(1 - e * e) * cosE;
  return { x, y, vx, vy, r };
}

/* ============================================================
   Построение траектории перелёта Земля → Юпитер.
   Возвращает массив точек и итоговые метрики.
   ============================================================ */
function computeTransfer(dvDeparture) {
  const r0 = R_EARTH_ORBIT;

  // Скорость на НОО и после импульса
  const vLEO = Math.sqrt(MU_EARTH / R_LEO);
  const vAfter = vLEO + dvDeparture;
  const vEsc2 = 2 * MU_EARTH / R_LEO;
  const vInf2 = vAfter * vAfter - vEsc2;
  const vInf = vInf2 > 0 ? Math.sqrt(vInf2) : 0;

  // Покидаем сферу Земли примерно со скоростью Земли + vInf (касательно, упрощённо)
  const vEarthOrbit = Math.sqrt(MU_SUN / r0);
  const vHelio0 = vEarthOrbit + vInf;

  // Гелиоцентрическая коника
  const a = energyToSemiMajor(r0, vHelio0, MU_SUN);
  const eps = vHelio0 * vHelio0 / 2 - MU_SUN / r0;
  // e из vis-viva и угла (касательный старт => перицентр в r0)
  const h = r0 * vHelio0; // удельный момент (касательный старт)
  const e = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (MU_SUN * MU_SUN)));

  // Афелий/перигелий
  const rPeri = a * (1 - e);
  const rApo = a * (1 + e);

  // Есть ли пересечение с орбитой Юпитера?
  const reachesJupiter = (e >= 1) ? true : (rApo >= R_JUPITER_ORBIT);

  // Время до пересечения орбиты Юпитера
  let tArrive = null; // сек
  let arriveAngle = null;
  if (reachesJupiter) {
    // Решаем r(t) = R_JUPITER_ORBIT через уравнение Кеплера
    // cosE = (1 - r/a) / e
    if (e > 1e-9) {
      const cosE = (1 - R_JUPITER_ORBIT / a) / e;
      if (cosE >= -1 && cosE <= 1) {
        const E = Math.acos(cosE);
        const M = E - e * Math.sin(E);
        const n = Math.sqrt(MU_SUN / Math.pow(a, 3));
        tArrive = M / n;
        arriveAngle = 2 * Math.atan2(
          Math.sqrt(1 + e) * Math.sin(E / 2),
          Math.sqrt(1 - e) * Math.cos(E / 2)
        );
      }
    }
    if (tArrive === null && e >= 1) {
      // Гипербола: грубая оценка через численный поиск
      // Используем связь r = a(1 - e cosh H)
      const aAbs = Math.abs(a);
      const coshH = (R_JUPITER_ORBIT / aAbs + 1) / e;
      if (coshH >= 1) {
        const H = Math.acosh(coshH);
        const M = e * Math.sinh(H) - H;
        const n = Math.sqrt(MU_SUN / Math.pow(aAbs, 3));
        tArrive = M / n;
        arriveAngle = 2 * Math.atan2(
          Math.sqrt(e + 1) * Math.sinh(H / 2),
          Math.sqrt(e - 1) * Math.cosh(H / 2)
        );
      }
    }
  }

  // Положение Юпитера в момент прибытия
  let jupiterAngle = null;
  let missDistance = null;
  let hitWindow = false;
  if (tArrive !== null && arriveAngle !== null) {
    jupiterAngle = PLANET_ANGLES_0.jupiter + OMEGA_JUPITER * tArrive;
    // Расстояние между точкой прибытия и Юпитером (по хорде)
    const xS = R_JUPITER_ORBIT * Math.cos(arriveAngle);
    const yS = R_JUPITER_ORBIT * Math.sin(arriveAngle);
    const xJ = R_JUPITER_ORBIT * Math.cos(jupiterAngle);
    const yJ = R_JUPITER_ORBIT * Math.sin(jupiterAngle);
    missDistance = Math.hypot(xS - xJ, yS - yJ);
    hitWindow = missDistance <= JUPITER_CAPTURE_TOLERANCE;
  }

  // Траектория для отрисовки: сэмплируем конику до tArrive (или до разумного предела)
  const tEnd = tArrive !== null ? tArrive : estimateFallbackTime(a, e);
  const samples = 220;
  const points = [];
  for (let i = 0; i <= samples; i++) {
    const tt = (tEnd * i) / samples;
    const s = sampleConic(a, e, MU_SUN, tt);
    if (s) points.push(s);
    if (tArrive !== null && tt >= tArrive) break;
  }

  // Скорость в момент прибытия
  let vArrive = null;
  if (tArrive !== null) {
    vArrive = visViva(R_JUPITER_ORBIT, a, MU_SUN);
  }

  return {
    dvDeparture,
    vInf,
    a,
    e,
    rApo,
    rPeri,
    reachesJupiter,
    tArrive,
    vArrive,
    jupiterAngle,
    arriveAngle,
    missDistance,
    hitWindow,
    points,
  };
}

function sampleConic(a, e, mu, t) {
  if (e < 1) {
    if (a <= 0) return null;
    return keplerState(a, e, mu, t);
  }
  // Гипербола: параметризация через H
  const aAbs = Math.abs(a);
  const n = Math.sqrt(mu / Math.pow(aAbs, 3));
  const M = n * t;
  // Решаем e*sinh(H) - H = M методом Ньютона
  let H = M > 0 ? Math.log(2 * M / e + 1.8) : 0;
  for (let i = 0; i < 40; i++) {
    const f = e * Math.sinh(H) - H - M;
    const fp = e * Math.cosh(H) - 1;
    const d = f / fp;
    H -= d;
    if (Math.abs(d) < 1e-10) break;
  }
  const coshH = Math.cosh(H);
  const sinhH = Math.sinh(H);
  const r = aAbs * (e * coshH - 1);
  const x = aAbs * (e - coshH);
  const y = aAbs * Math.sqrt(e * e - 1) * sinhH;
  const fac = Math.sqrt(mu * aAbs) / r;
  const vx = -fac * sinhH;
  const vy = fac * Math.sqrt(e * e - 1) * coshH;
  return { x, y, vx, vy, r };
}

function estimateFallbackTime(a, e) {
  // Если Юпитер не достижим, показываем кусок траектории фиксированной длительности
  const aAbs = Math.abs(a) || R_EARTH_ORBIT;
  const n = Math.sqrt(MU_SUN / Math.pow(aAbs, 3));
  return (2 * Math.PI / n) * 0.5;
}

/* ============================================================
   Состояние игры и UI
   ============================================================ */
const state = {
  dvDeparture: 6.0,
  running: false,
  result: null, // 'success' | 'fail'
  transfer: null,
  simTimeSec: 0,
  animationId: null,
  lastTs: 0,
};

const $ = (id) => document.getElementById(id);

const els = {
  setupPanel: $("setupPanel"),
  simPanel: $("simPanel"),
  resultPanel: $("resultPanel"),
  dvRange: $("dvDeparture"),
  dvNum: $("dvDepartureNum"),
  dvHint: $("dvHint"),
  launchBtn: $("launchBtn"),
  resetBtn: $("resetBtn"),
  resetBtn2: $("resetBtn2"),
  retryBtn: $("retryBtn"),
  canvas: $("canvas"),
  tTime: $("tTime"),
  tSpeed: $("tSpeed"),
  tDv: $("tDv"),
  tFuel: $("tFuel"),
  log: $("log"),
  resultTitle: $("resultTitle"),
  resultText: $("resultText"),
  stageEarth: $("stageEarth"),
  stageCruise: $("stageCruise"),
  stageCorrections: $("stageCorrections"),
  stageJupiter: $("stageJupiter"),
};

const ctx = els.canvas.getContext("2d");

/* ============================================================
   Ввод параметров
   ============================================================ */
function setDvFromInputs(value, source) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = 6.0;
  v = Math.max(3.0, Math.min(12.0, v));
  v = Math.round(v * 10) / 10;
  state.dvDeparture = v;
  if (source !== "range") els.dvRange.value = String(v);
  if (source !== "number") els.dvNum.value = String(v);
  updateDvHint();
}

function updateDvHint() {
  const dv = state.dvDeparture;
  const vEsc = Math.sqrt(2 * MU_EARTH / R_LEO) - Math.sqrt(MU_EARTH / R_LEO);
  let msg = `Скорость убегания с НОО ≈ ${vEsc.toFixed(2)} км/с. Гомановский ΔV к Юпитеру ≈ 6.3 км/с.`;
  if (dv < vEsc) msg += " Меньше убегания — аппарат не покинет Землю.";
  else if (dv < 5.5) msg += " Слишком мало для Юпитера.";
  else if (dv > 7.5) msg += " С избытком — возможен пролёт мимо окна.";
  els.dvHint.textContent = msg;
}

els.dvRange.addEventListener("input", (e) => setDvFromInputs(e.target.value, "range"));
els.dvNum.addEventListener("input", (e) => setDvFromInputs(e.target.value, "number"));
els.dvNum.addEventListener("blur", (e) => setDvFromInputs(e.target.value, "number"));

/* ============================================================
   Запуск моделирования
   ============================================================ */
function startSimulation() {
  const transfer = computeTransfer(state.dvDeparture);
  state.transfer = transfer;
  state.result = null;
  state.running = true;
  state.simTimeSec = 0;
  state.lastTs = 0;

  // Этапы: подсветка
  els.stageEarth.classList.remove("active");
  els.stageEarth.classList.add("done");
  els.stageCruise.classList.add("active");

  // Показать панель симуляции, скрыть настройку и результат
  els.setupPanel.hidden = true;
  els.resultPanel.hidden = true;
  els.simPanel.hidden = false;
  els.resetBtn.hidden = false;

  // Лог
  els.log.innerHTML = "";
  addLog(`Импульс отлёта: ${transfer.dvDeparture.toFixed(1)} км/с`);
  addLog(`v∞ после отхода от Земли ≈ ${transfer.vInf.toFixed(2)} км/с`);
  addLog(`Гелиоцентрическая коника: a ≈ ${fmtAU(transfer.a)}, e ≈ ${transfer.e.toFixed(3)}`);
  if (!transfer.reachesJupiter) {
    addLog("Траектория не достигает орбиты Юпитера — афелий слишком мал.");
  } else if (transfer.tArrive !== null) {
    addLog(`Пересечение орбиты Юпитера через ≈ ${(transfer.tArrive / DAY).toFixed(0)} сут`);
  }

  updateTelemetry(0, transfer);
  drawScene(0);

  requestAnimationFrame(loop);
}

const SIM_SPEED = 12; // игровых секунд за реальную секунду

function loop(ts) {
  if (!state.running) return;
  if (!state.lastTs) state.lastTs = ts;
  const dtReal = Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;

  state.simTimeSec += dtReal * SIM_SPEED * 1000 * 60 * 60 * 24 / 1000; // ускоряем: 12 сут/сек эквивалентно
  // Проще: SIM_SPEED интерпретируем как «суток за реальную секунду»
  // (пересчитаем ниже — оставляем простую арифметику)
  state.simTimeSec = state.simTimeSec; // уже в секундах

  const total = getTotalDurationSec();
  if (state.simTimeSec >= total) {
    state.simTimeSec = total;
    finishSimulation();
    return;
  }

  updateTelemetry(state.simTimeSec, state.transfer);
  drawScene(state.simTimeSec);
  state.animationId = requestAnimationFrame(loop);
}

// Переопределим движение проще и понятнее: суток за реальную секунду
const DAYS_PER_REAL_SECOND = 12;
function loopFixed(ts) {
  if (!state.running) return;
  if (!state.lastTs) state.lastTs = ts;
  const dtReal = Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;
  state.simTimeSec += dtReal * DAYS_PER_REAL_SECOND * DAY;

  const total = getTotalDurationSec();
  if (state.simTimeSec >= total) {
    state.simTimeSec = total;
    updateTelemetry(state.simTimeSec, state.transfer);
    drawScene(state.simTimeSec);
    finishSimulation();
    return;
  }
  updateTelemetry(state.simTimeSec, state.transfer);
  drawScene(state.simTimeSec);
  state.animationId = requestAnimationFrame(loopFixed);
}

function getTotalDurationSec() {
  const tr = state.transfer;
  if (!tr) return 0;
  if (tr.tArrive !== null) return tr.tArrive;
  return estimateFallbackTime(tr.a, tr.e);
}

/* ============================================================
   Телеметрия и лог
   ============================================================ */
function updateTelemetry(tSec, tr) {
  els.tTime.textContent = `${(tSec / DAY).toFixed(0)} сут`;
  const pos = positionAtTime(tSec, tr);
  if (pos) {
    els.tSpeed.textContent = `${Math.hypot(pos.vx, pos.vy).toFixed(2)} км/с`;
  } else {
    els.tSpeed.textContent = "—";
  }
  els.tDv.textContent = `${tr.dvDeparture.toFixed(1)} км/с`;
  const fuelUsed = M0 * (1 - Math.exp(-tr.dvDeparture / (ISP * G0)));
  const fuelPct = Math.max(0, 100 * (1 - fuelUsed / (M0 - MF)));
  els.tFuel.textContent = `${fuelPct.toFixed(0)}%`;
}

function positionAtTime(tSec, tr) {
  if (!tr) return null;
  return sampleConic(tr.a, tr.e, MU_SUN, tSec);
}

function addLog(text) {
  const p = document.createElement("p");
  p.textContent = text;
  els.log.appendChild(p);
  els.log.scrollTop = els.log.scrollHeight;
}

function fmtAU(km) {
  if (!Number.isFinite(km)) return "∞";
  return `${(km / AU).toFixed(2)} а.е.`;
}

/* ============================================================
   Отрисовка
   ============================================================ */
const VIEW = {
  // Показываем область от Солнца до орбиты Юпитера с запасом
  maxR: R_JUPITER_ORBIT * 1.35,
};

function worldToCanvas(x, y) {
  const w = els.canvas.width;
  const h = els.canvas.height;
  const scale = Math.min(w, h) / (2 * VIEW.maxR);
  return {
    cx: w / 2 + x * scale,
    cy: h / 2 - y * scale,
  };
}

function drawScene(tSec) {
  const w = els.canvas.width;
  const h = els.canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Солнце
  const sun = worldToCanvas(0, 0);
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath();
  ctx.arc(sun.cx, sun.cy, 8, 0, Math.PI * 2);
  ctx.fill();

  // Орбиты планет (круговые)
  drawCircleOrbit(R_EARTH_ORBIT, "#3d6dbb", 1.5);
  drawCircleOrbit(R_JUPITER_ORBIT, "#9c7a4a", 1.5);

  // Земля и Юпитер в момент t
  const earthAngle = PLANET_ANGLES_0.earth + OMEGA_EARTH * tSec;
  const jupAngle = PLANET_ANGLES_0.jupiter + OMEGA_JUPITER * tSec;
  drawPlanet(R_EARTH_ORBIT, earthAngle, "#5aa9ff", 6, "Земля");
  drawPlanet(R_JUPITER_ORBIT, jupAngle, "#e0b877", 8, "Юпитер");

  // Траектория корабля — рисуем уже пройденную часть
  const tr = state.transfer;
  if (!tr) return;
  ctx.strokeStyle = "#7ee0a3";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  let started = false;
  for (const pt of tr.points) {
    // Определим «время» точки через параметризацию — для простоты
    // перерисуем точки до текущего положения
    if (!isPointBeforeTime(pt, tSec, tr)) break;
    const c = worldToCanvas(pt.x, pt.y);
    if (!started) {
      ctx.moveTo(c.cx, c.cy);
      started = true;
    } else {
      ctx.lineTo(c.cx, c.cy);
    }
  }
  ctx.stroke();

  // Корабль
  const pos = positionAtTime(tSec, tr);
  if (pos) {
    const c = worldToCanvas(pos.x, pos.y);
    ctx.fillStyle = "#e8ecff";
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Точка прибытия (если известно)
  if (tr.arriveAngle !== null) {
    const ap = {
      x: R_JUPITER_ORBIT * Math.cos(tr.arriveAngle),
      y: R_JUPITER_ORBIT * Math.sin(tr.arriveAngle),
    };
    const c = worldToCanvas(ap.x, ap.y);
    ctx.strokeStyle = tr.hitWindow ? "#7ee0a3" : "#ff7b7b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function isPointBeforeTime(pt, tSec, tr) {
  // Грубая проверка: используем пройденный радиус-вектор для монотонной части
  // Более надёжно: пересэмплируем по времени
  // Для v1: сравниваем радиус — траектория от Земли к Юпитеру монотонна по r
  const rNow = sampleConic(tr.a, tr.e, MU_SUN, tSec);
  if (!rNow) return false;
  return pt.r <= rNow.r + 1e3 || tSec >= getTotalDurationSec();
}

function drawCircleOrbit(r, color, lw) {
  const c = worldToCanvas(0, 0);
  const scale = Math.min(els.canvas.width, els.canvas.height) / (2 * VIEW.maxR);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(c.cx, c.cy, r * scale, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlanet(r, angle, color, radiusPx, label) {
  const x = r * Math.cos(angle);
  const y = r * Math.sin(angle);
  const c = worldToCanvas(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c.cx, c.cy, radiusPx, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9aa4c7";
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillText(label, c.cx + radiusPx + 4, c.cy - radiusPx - 2);
}

/* ============================================================
   Завершение миссии
   ============================================================ */
function finishSimulation() {
  state.running = false;
  cancelAnimationFrame(state.animationId);

  const tr = state.transfer;
  els.stageCruise.classList.remove("active");
  els.stageCruise.classList.add("done");

  let success = false;
  let title = "";
  let text = "";

  if (!tr.reachesJupiter) {
    title = "Неудача";
    text = `Траектория не достигает орбиты Юпитера. Афелий ${fmtAU(tr.rApo)}, ` +
      `нужно ≥ ${fmtAU(R_JUPITER_ORBIT)}. Увеличьте импульс отлёта.`;
    addLog(text);
  } else if (tr.tArrive === null) {
    title = "Неудача";
    text = "Не удалось рассчитать момент прибытия к орбите Юпитера. Попробуйте другой импульс.";
    addLog(text);
  } else if (tr.hitWindow) {
    success = true;
    title = "Успех: окно у Юпитера";
    text = `Аппарат пересёк орбиту Юпитера на расстоянии ${(tr.missDistance / AU).toFixed(2)} а.е. ` +
      `от планеты — в пределах окна ${(JUPITER_CAPTURE_TOLERANCE / AU).toFixed(2)} а.е. ` +
      `Время перелёта ≈ ${(tr.tArrive / DAY).toFixed(0)} сут, скорость ≈ ${tr.vArrive.toFixed(2)} км/с. ` +
      `Суммарный ΔV: ${tr.dvDeparture.toFixed(1)} км/с из бюджета ${DV_BUDGET.toFixed(1)} км/с.`;
    addLog(text);
  } else {
    title = "Неудача: промах мимо окна";
    text = `Аппарат пересёк орбиту Юпитера на расстоянии ${(tr.missDistance / AU).toFixed(2)} а.е. ` +
      `от планеты при допуске ${(JUPITER_CAPTURE_TOLERANCE / AU).toFixed(2)} а.е. ` +
      `Время перелёта ≈ ${(tr.tArrive / DAY).toFixed(0)} сут. Подберите импульс отлёта или добавьте коррекцию.`;
    addLog(text);
  }

  state.result = success ? "success" : "fail";

  els.resultTitle.textContent = title;
  els.resultText.textContent = text;
  els.resultPanel.classList.remove("success", "fail");
  els.resultPanel.classList.add(success ? "success" : "fail");
  els.resultPanel.hidden = false;

  updateTelemetry(state.simTimeSec, tr);
  drawScene(state.simTimeSec);

  els.stageJupiter.classList.add(success ? "active" : "done");
}

/* ============================================================
   Сброс
   ============================================================ */
function resetGame() {
  state.running = false;
  state.result = null;
  state.transfer = null;
  state.simTimeSec = 0;
  state.lastTs = 0;
  cancelAnimationFrame(state.animationId);

  els.simPanel.hidden = true;
  els.resultPanel.hidden = true;
  els.setupPanel.hidden = false;
  els.resultPanel.classList.remove("success", "fail");

  els.stageEarth.classList.add("active");
  els.stageEarth.classList.remove("done");
  els.stageCruise.classList.remove("active", "done");
  els.stageJupiter.classList.remove("active", "done");

  els.log.innerHTML = "";
  updateDvHint();
}

/* ============================================================
   Обработчики
   ============================================================ */
els.launchBtn.addEventListener("click", startSimulation);
els.resetBtn.addEventListener("click", resetGame);
els.resetBtn2.addEventListener("click", resetGame);
els.retryBtn.addEventListener("click", resetGame);

// Используем исправленный цикл анимации
window.requestAnimationFrame = window.requestAnimationFrame || ((cb) => setTimeout(() => cb(performance.now()), 16));
// Заменяем ссылку в loop на loopFixed
state.animationId = null;
// Переопределим startSimulation, чтобы запускал loopFixed
const _origStart = startSimulation;
startSimulation = function () {
  _origStart();
  cancelAnimationFrame(state.animationId);
  state.lastTs = 0;
  state.animationId = requestAnimationFrame(loopFixed);
};

// Инициализация
setDvFromInputs(els.dvRange.value, "range");
drawScene(0);
