(function () {
  "use strict";


  var STORAGE_KEY = "redsegura.reports.v1";

  var CATEGORIES = [
    { type: "lleno", label: "Unidad muy llena", icon: "👥", color: "var(--warn)", hint: "Sin espacio para subir" },
    { type: "accidente", label: "Accidente", icon: "⚠️", color: "var(--danger)", hint: "Choque o incidente vial" },
    { type: "demora", label: "Demora", icon: "⏱️", color: "var(--info)", hint: "Servicio atrasado" },
    { type: "robo", label: "Robo", icon: "🚨", color: "#ff8080", hint: "Inseguridad a bordo" },
    { type: "perdido", label: "Objeto perdido", icon: "🎒", color: "var(--accent)", hint: "Perdí o encontré algo" },
    { type: "accesibilidad", label: "Accesibilidad", icon: "♿", color: "var(--success)", hint: "Rampa o ascensor fuera de servicio" }
  ];
  var LINES = ["Línea 1", "Línea 2", "Línea 3", "Metrobús Norte", "Bus 60", "Bus 152"];
  var STATIONS = ["Terminal Norte", "Plaza Central", "Av. Libertad", "Hospital Sur", "Universidad", "Mercado Viejo", "Parque Industrial"];
  var NAMES = ["Ana", "Luis", "Sofi", "Marco", "Pao", "Diego", "Vale", "Nico", "Cami", "Tomás"];

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function catOf(t) { return CATEGORIES.filter(function (c) { return c.type === t; })[0]; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function mix(color, pct) { return "color-mix(in oklab, " + color + " " + pct + "%, transparent)"; }

  function timeAgo(ts) {
    var s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return "hace " + s + "s";
    var m = Math.round(s / 60);
    if (m < 60) return "hace " + m + " min";
    var h = Math.round(m / 60);
    if (h < 24) return "hace " + h + " h";
    return "hace " + Math.round(h / 24) + " d";
  }

  function seed() {
    var now = Date.now();
    var base = [
      ["lleno", "Línea 1", "Plaza Central", "Vienen 3 unidades llenas seguidas, imposible subir.", 4, 8],
      ["robo", "Bus 60", "Mercado Viejo", "Intento de arrebato de celular en la puerta trasera.", 11, 14],
      ["demora", "Metrobús Norte", "Terminal Norte", "20 minutos sin servicio, mucha gente esperando.", 19, 6],
      ["accesibilidad", "Línea 3", "Hospital Sur", "Ascensor fuera de servicio, sin rampa alternativa.", 32, 5],
      ["perdido", "Línea 2", "Universidad", "Encontré una mochila azul, la dejé con el operador.", 46, 3],
      ["accidente", "Bus 152", "Av. Libertad", "Choque leve en la esquina, tránsito desviado.", 58, 9]
    ];
    return base.map(function (b, i) {
      return { id: "seed-" + i, type: b[0], line: b[1], station: b[2], note: b[3], createdAt: now - b[4] * 60000, confirmations: b[5], author: pick(NAMES) };
    });
  }
  /* ---------- estado ---------- */
  var reports = [];
  var filter = "todos";
  var selectedType = "lleno";
  var channel = "BroadcastChannel" in window ? new BroadcastChannel("redsegura") : null;

  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    reports = raw ? JSON.parse(raw) : seed();
  } catch (e) { reports = seed(); }

  function publish(next) {
    reports = next.slice(0, 60);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)); } catch (e) {}
    if (channel) channel.postMessage(reports);
    render();
  }

  if (channel) channel.onmessage = function (e) { reports = e.data; render(); };
  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEY && e.newValue) { reports = JSON.parse(e.newValue); render(); }
  });

  /* ---------- elementos ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var feedEl = $("feed"), filtersEl = $("filters"), typeGridEl = $("typeGrid"),
    heroChipsEl = $("heroChips"), lineEl = $("line"), stationEl = $("station"),
    noteEl = $("note"), formEl = $("reportForm"), toastEl = $("toast");

  /* ---------- construcción inicial ---------- */
  CATEGORIES.forEach(function (c) {
    var chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = c.icon + " " + c.label;
    chip.style.color = c.color;
    chip.style.borderColor = mix(c.color, 45);
    chip.style.background = mix(c.color, 12);
    chip.style.cursor = "default";
    heroChipsEl.appendChild(chip);
  });

  CATEGORIES.forEach(function (c) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "typebtn";
    b.dataset["type"] = c.type;
    b.innerHTML = '<span class="ic">' + c.icon + '</span><span class="lb"></span>';
    b.querySelector(".lb").textContent = c.label;
    b.addEventListener("click", function () { selectedType = c.type; paintTypes(); });
    typeGridEl.appendChild(b);
  });

  function paintTypes() {
    Array.prototype.forEach.call(typeGridEl.children, function (b) {
      var c = catOf(b.dataset["type"]);
      var on = c.type === selectedType;
      b.style.borderColor = on ? mix(c.color, 70) : "var(--border)";
      b.style.background = on ? mix(c.color, 16) : "var(--surface-2)";
    });
  }
  paintTypes();

  function addFilter(label, value, color) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = label;
    b.dataset["value"] = value;
    b.dataset["color"] = color || "var(--primary)";
    b.addEventListener("click", function () { filter = value; render(); });
    filtersEl.appendChild(b);
  }
  addFilter("Todos", "todos");
  CATEGORIES.forEach(function (c) { addFilter(c.icon + " " + c.label, c.type, c.color); });

  [[lineEl, LINES], [stationEl, STATIONS]].forEach(function (pair) {
    pair[1].forEach(function (v) {
      var o = document.createElement("option");
      o.textContent = v;
      pair[0].appendChild(o);
    });
  });
/* ---------- render ---------- */
  function render() {
    Array.prototype.forEach.call(filtersEl.children, function (b) {
      var on = b.dataset["value"] === filter;
      var color = b.dataset["color"];
      b.style.borderColor = on ? mix(color, 70) : "var(--border)";
      b.style.background = on ? mix(color, 18) : "transparent";
      b.style.color = on ? color : "var(--muted)";
    });

    $("total").textContent = String(reports.length);
    $("lastHour").textContent = String(reports.filter(function (r) { return Date.now() - r.createdAt < 3600000; }).length);

    var list = filter === "todos" ? reports : reports.filter(function (r) { return r.type === filter; });
    feedEl.innerHTML = "";

    if (!list.length) {
      var li = document.createElement("li");
      li.className = "glass empty";
      li.textContent = "Todavía no hay reportes de este tipo. ¡Sé el primero en avisar!";
      feedEl.appendChild(li);
      return;
    }

    list.forEach(function (r) {
      var c = catOf(r.type);
      var li = document.createElement("li");
      li.className = "glass item";
      li.style.borderLeft = "3px solid " + c.color;

      var top = document.createElement("div");
      top.className = "item-top";

      var id = document.createElement("div");
      id.className = "item-id";
      var ic = document.createElement("span");
      ic.className = "item-ic";
      ic.textContent = c.icon;
      ic.style.background = mix(c.color, 18);
      var texts = document.createElement("div");
      var t1 = document.createElement("p");
      t1.className = "item-title";
      t1.style.color = c.color;
      t1.textContent = c.label;
      var t2 = document.createElement("p");
      t2.className = "muted xs";
      t2.textContent = r.line + " · " + r.station + " · " + timeAgo(r.createdAt) + " · " + r.author;
      texts.appendChild(t1); texts.appendChild(t2);
      id.appendChild(ic); id.appendChild(texts);

      var btn = document.createElement("button");
      btn.className = "confirm";
      btn.type = "button";
      btn.textContent = "✋ Me pasó igual · " + r.confirmations;
      btn.addEventListener("click", function () {
        publish(reports.map(function (x) {
          return x.id === r.id ? Object.assign({}, x, { confirmations: x.confirmations + 1 }) : x;
        }));
      });

      top.appendChild(id); top.appendChild(btn);

      var note = document.createElement("p");
      note.className = "item-note";
      note.textContent = r.note;

      li.appendChild(top); li.appendChild(note);
      feedEl.appendChild(li);
    });
  }
  /* ---------- interacción ---------- */
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 4000);
  }

  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var c = catOf(selectedType);
    publish([{
      id: uid(),
      type: selectedType,
      line: lineEl.value,
      station: stationEl.value,
      note: (noteEl.value.trim() || c.hint).slice(0, 240),
      createdAt: Date.now(),
      confirmations: 0,
      author: "Vos"
    }].concat(reports));
    noteEl.value = "";
    toast("¡Reporte publicado! Ya lo ven los demás pasajeros.");
  });

  /* actividad simulada de la comunidad + refresco de tiempos */
  setInterval(render, 15000);
  setInterval(function () {
    var c = pick(CATEGORIES);
    publish([{
      id: uid(),
      type: c.type,
      line: pick(LINES),
      station: pick(STATIONS),
      note: c.hint + ". Reporte de la comunidad.",
      createdAt: Date.now(),
      confirmations: Math.floor(Math.random() * 4),
      author: pick(NAMES)
    }].concat(reports));
    toast("Nuevo reporte: " + c.label);
  }, 25000);

  render();
})();