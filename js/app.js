/**
 * MateCalc — Lógica principal (JavaScript vanilla)
 * - Operaciones aritméticas
 * - Áreas y perímetros (Math.PI)
 * - Historial y tema en localStorage
 */

(function () {
  "use strict";

  /** @const Número máximo de entradas en el historial */
  const HISTORY_LIMIT = 25;

  /** @const Clave localStorage para el tema */
  const STORAGE_THEME = "matecalc-theme";

  /** @const Clave localStorage para el historial */
  const STORAGE_HISTORY = "matecalc-history";

  /** Utilidad: formatea número con 2 decimales */
  function format2(n) {
    return Number(n).toLocaleString("es-ES", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  /** Utilidad: hora legible para el historial */
  function nowLabel() {
    return new Date().toLocaleString("es-ES", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  /** Lee un input number; devuelve null si vacío o no finito */
  function readNumber(el) {
    if (!el) return null;
    const v = el.value.trim();
    if (v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /** Valida que el valor no sea negativo (geometría) */
  function validateNonNegative(n, name) {
    if (n === null) return "Por favor, rellena todos los campos numéricos.";
    if (n < 0) return "Los valores de " + name + " no pueden ser negativos. ¡Usa números positivos o cero!";
    return null;
  }

  /** Valida estrictamente positivo (dimensiones con sentido físico) */
  function validatePositive(n, name) {
    const m = validateNonNegative(n, name);
    if (m) return m;
    if (n === 0) return "Para " + name + " necesitamos un valor mayor que cero. ¡Inténtalo de nuevo!";
    return null;
  }

  // ---------- Referencias DOM ----------
  const themeToggle = document.getElementById("themeToggle");
  const tabButtons = document.querySelectorAll(".tabs__btn");
  const panels = {
    math: document.getElementById("panel-math"),
    geo: document.getElementById("panel-geo"),
    history: document.getElementById("panel-history"),
  };

  const mathA = document.getElementById("mathA");
  const mathB = document.getElementById("mathB");
  const mathMessage = document.getElementById("mathMessage");
  const mathResult = document.getElementById("mathResult");
  const mathResultValue = document.getElementById("mathResultValue");
  const clearMath = document.getElementById("clearMath");

  const historyList = document.getElementById("historyList");
  const historyEmpty = document.getElementById("historyEmpty");
  const historyNotice = document.getElementById("historyNotice");
  const clearHistory = document.getElementById("clearHistory");

  /** Estado en memoria del historial */
  let history = [];

  // ---------- Tema claro / oscuro ----------
  function applyTheme(theme) {
    const t = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem(STORAGE_THEME, t);
    } catch (_) {
      /* ignorar si localStorage no disponible */
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_THEME);
    } catch (_) {}
    if (saved === "dark" || saved === "light") {
      applyTheme(saved);
      return;
    }
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }

  // ---------- Pestañas ----------
  function activateTab(panelKey) {
    tabButtons.forEach(function (btn) {
      const isActive = btn.dataset.panel === panelKey;
      btn.classList.toggle("tabs__btn--active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    Object.keys(panels).forEach(function (key) {
      const p = panels[key];
      if (!p) return;
      if (key === panelKey) {
        p.hidden = false;
        p.classList.add("panel--active");
      } else {
        p.hidden = true;
        p.classList.remove("panel--active");
      }
    });
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const key = btn.dataset.panel;
      if (key) activateTab(key);
    });
  });

  // ---------- Mensajes UI ----------
  function showMessage(el, text, type) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove("message--hidden", "message--error", "message--success", "message--info");
    el.classList.add("message--" + (type || "info"));
  }

  function hideMessage(el) {
    if (!el) return;
    el.classList.add("message--hidden");
    el.textContent = "";
  }

  function showShapeMessage(shapeKey, text, type) {
    var el = document.querySelector('[data-msg="' + shapeKey + '"]');
    showMessage(el, text, type);
  }

  function hideShapeMessage(shapeKey) {
    var el = document.querySelector('[data-msg="' + shapeKey + '"]');
    hideMessage(el);
  }

  function showResultBox(box, show) {
    if (!box) return;
    if (show) {
      box.classList.remove("result--hidden");
      void box.offsetWidth;
    } else {
      box.classList.add("result--hidden");
    }
  }

  // ---------- Historial ----------
  function loadHistory() {
    try {
      var raw = localStorage.getItem(STORAGE_HISTORY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) history = parsed.slice(0, HISTORY_LIMIT);
      }
    } catch (_) {
      history = [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_HISTORY, JSON.stringify(history.slice(0, HISTORY_LIMIT)));
    } catch (_) {}
  }

  function addHistoryEntry(text) {
    history.unshift({ t: Date.now(), text: text });
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (!historyList || !historyEmpty) return;
    historyList.innerHTML = "";
    if (history.length === 0) {
      historyEmpty.classList.remove("empty-state--hidden");
      return;
    }
    historyEmpty.classList.add("empty-state--hidden");
    history.forEach(function (item) {
      var li = document.createElement("li");
      var timeEl = document.createElement("time");
      timeEl.dateTime = new Date(item.t).toISOString();
      timeEl.textContent = new Date(item.t).toLocaleString("es-ES", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      li.appendChild(timeEl);
      li.appendChild(document.createTextNode(item.text));
      historyList.appendChild(li);
    });
  }

  if (clearHistory) {
    clearHistory.addEventListener("click", function () {
      history = [];
      saveHistory();
      renderHistory();
      showMessage(historyNotice, "Historial vaciado. ¡Listo para nuevos cálculos!", "success");
      setTimeout(function () {
        hideMessage(historyNotice);
      }, 2800);
    });
  }

  // ---------- Operaciones matemáticas ----------
  function runMath(op) {
    hideMessage(mathMessage);
    showResultBox(mathResult, false);

    var a = readNumber(mathA);
    var b = readNumber(mathB);

    if (a === null || b === null) {
      showMessage(mathMessage, "Necesito ambos números para calcular. ¡Rellena los dos campos!", "error");
      return;
    }

    var result;
    var label;
    switch (op) {
      case "add":
        result = a + b;
        label = "suma";
        break;
      case "sub":
        result = a - b;
        label = "resta";
        break;
      case "mul":
        result = a * b;
        label = "multiplicación";
        break;
      case "div":
        if (b === 0) {
          showMessage(
            mathMessage,
            "Ups, no podemos dividir entre cero — en matemáticas eso no tiene sentido. Prueba con otro divisor.",
            "error"
          );
          return;
        }
        result = a / b;
        label = "división";
        break;
      default:
        return;
    }

    var display = format2(result);
    mathResultValue.textContent = display;
    showResultBox(mathResult, true);
    showMessage(mathMessage, "¡Genial! Aquí tienes el resultado de la " + label + ".", "success");
    addHistoryEntry("Operación (" + label + "): " + a + " y " + b + " → " + display);
  }

  document.querySelectorAll("[data-op]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      runMath(btn.getAttribute("data-op"));
    });
  });

  if (clearMath) {
    clearMath.addEventListener("click", function () {
      if (mathA) mathA.value = "";
      if (mathB) mathB.value = "";
      hideMessage(mathMessage);
      showResultBox(mathResult, false);
      showMessage(mathMessage, "Campos limpiados. ¡Empezamos de cero!", "info");
      setTimeout(function () {
        hideMessage(mathMessage);
      }, 2000);
    });
  }

  // ---------- Geometría: desigualdad triangular ----------
  function isValidTriangle(x, y, z) {
    return x + y > z && x + z > y && y + z > x;
  }

  function computeCircle() {
    var r = readNumber(document.getElementById("circleR"));
    var err = validatePositive(r, "el radio");
    if (err) return { error: err };

    var area = Math.PI * r * r;
    var perimeter = 2 * Math.PI * r;
    return { area: area, perimeter: perimeter, summary: "Círculo r=" + r };
  }

  function computeSquare() {
    var s = readNumber(document.getElementById("squareSide"));
    var err = validatePositive(s, "el lado");
    if (err) return { error: err };

    var area = s * s;
    var perimeter = 4 * s;
    return { area: area, perimeter: perimeter, summary: "Cuadrado lado=" + s };
  }

  function computeRectangle() {
    var b = readNumber(document.getElementById("rectB"));
    var h = readNumber(document.getElementById("rectH"));
    var e1 = validatePositive(b, "la base");
    if (e1) return { error: e1 };
    var e2 = validatePositive(h, "la altura");
    if (e2) return { error: e2 };

    var area = b * h;
    var perimeter = 2 * (b + h);
    return { area: area, perimeter: perimeter, summary: "Rectángulo " + b + "×" + h };
  }

  function computeTriangle() {
    var base = readNumber(document.getElementById("triBase"));
    var height = readNumber(document.getElementById("triHeight"));
    var a = readNumber(document.getElementById("triA"));
    var b = readNumber(document.getElementById("triB"));
    var c = readNumber(document.getElementById("triC"));

    var eA = validatePositive(base, "la base (área)");
    if (eA) return { error: eA };
    var eH = validatePositive(height, "la altura (área)");
    if (eH) return { error: eH };

    var e1 = validatePositive(a, "el lado a");
    if (e1) return { error: e1 };
    var e2 = validatePositive(b, "el lado b");
    if (e2) return { error: e2 };
    var e3 = validatePositive(c, "el lado c");
    if (e3) return { error: e3 };

    if (!isValidTriangle(a, b, c)) {
      return {
        error:
          "Esos tres lados no forman un triángulo válido (no cumplen la desigualdad triangular). Revisa los valores.",
      };
    }

    var area = (base * height) / 2;
    var perimeter = a + b + c;
    return {
      area: area,
      perimeter: perimeter,
      summary: "Triángulo área base=" + base + " h=" + height + "; lados " + a + "," + b + "," + c,
    };
  }

  function displayShapeResult(shapeKey, data) {
    var resultBox = document.querySelector('[data-result="' + shapeKey + '"]');
    var areaEl = document.querySelector('[data-area="' + shapeKey + '"]');
    var perEl = document.querySelector('[data-perimeter="' + shapeKey + '"]');

    hideShapeMessage(shapeKey);

    if (data.error) {
      showShapeMessage(shapeKey, data.error, "error");
      showResultBox(resultBox, false);
      return;
    }

    if (areaEl) areaEl.textContent = format2(data.area) + " u²";
    if (perEl) perEl.textContent = format2(data.perimeter) + " u";
    showResultBox(resultBox, true);
    showShapeMessage(shapeKey, "¡Listo! Área y perímetro calculados con dos decimales (π = Math.PI).", "success");
    addHistoryEntry(data.summary + " → Área " + format2(data.area) + ", Perímetro " + format2(data.perimeter));
  }

  var shapeHandlers = {
    circle: computeCircle,
    square: computeSquare,
    rectangle: computeRectangle,
    triangle: computeTriangle,
  };

  document.querySelectorAll("[data-shape]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-shape");
      var fn = shapeHandlers[key];
      if (!fn) return;
      displayShapeResult(key, fn());
    });
  });

  // ---------- Inicialización ----------
  initTheme();
  loadHistory();
  renderHistory();
  activateTab("math");
})();
