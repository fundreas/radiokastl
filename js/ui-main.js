/* Hauptscreen: links Senderliste, rechts „Läuft gerade“ mit Aktionsknöpfen. */
var RK = window.RK || {};
window.RK = RK;

RK.icons = {
  prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M10 3a7 7 0 0 1 5.6 11.2l5 5-1.4 1.4-5-5A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>',
  move: '<svg viewBox="0 0 24 24"><path d="M12 2l5 6h-4v8h4l-5 6-5-6h4V8H7z"/></svg>',
  remove: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z"/></svg>'
};

RK.main = (function () {
  const A = RK.keys.A;

  const STATUS_TEXT = {
    idle: "Bereit",
    connecting: "Verbinde …",
    playing: "Läuft",
    paused: "Pausiert",
    stopped: "Gestoppt",
    blocked: "Bereit",
    error: "Fehler"
  };

  // Aktionsknöpfe als Raster (Zeilen)
  const ACTIONS = [
    [
      { id: "prev", label: "Zurück", icon: "prev" },
      { id: "toggle", label: "Play", icon: "play" },
      { id: "stop", label: "Stopp", icon: "stop" },
      { id: "next", label: "Weiter", icon: "next" }
    ],
    [
      { id: "search", label: "Suchen", icon: "search", color: "green" },
      { id: "move", label: "Verschieben", icon: "move", color: "yellow" },
      { id: "remove", label: "Entfernen", icon: "remove", color: "red" }
    ]
  ];

  const M = {
    index: 0,          // Fokus in der Senderliste
    zone: "list",      // "list" | "actions"
    aRow: 0,
    aCol: 1,
    moveMode: false
  };

  let listEl, actionsEl, actionNodes = [];

  function stations() { return RK.app.stations; }

  function focusedStation() {
    return stations()[M.index] || null;
  }

  /* ---------- Rendering ---------- */

  function renderList() {
    const list = stations();
    listEl.innerHTML = "";
    if (!list.length) {
      const empty = RK.ui.el("div", "list-empty");
      empty.appendChild(RK.ui.el("p", "", "Keine Sender in der Liste."));
      empty.appendChild(RK.ui.el("p", "", "Grüne Taste: Sender suchen und hinzufügen."));
      listEl.appendChild(empty);
      if (M.zone === "list") { M.zone = "actions"; M.aRow = 1; M.aCol = 0; }
      renderFocus();
      return;
    }
    M.index = RK.focus.clamp(M.index, list.length);
    list.forEach(function (s, i) {
      const row = RK.ui.el("div", "station");
      row.setAttribute("data-index", String(i));
      row.appendChild(RK.ui.logo(s, "logo-sm"));
      const text = RK.ui.el("div", "station-text");
      text.appendChild(RK.ui.el("div", "station-name", s.name));
      text.appendChild(RK.ui.el("div", "station-meta", RK.ui.meta(s)));
      row.appendChild(text);
      row.appendChild(eqBars());
      listEl.appendChild(row);
    });
    updateCurrent();
    renderFocus();
  }

  function eqBars() {
    const eq = RK.ui.el("div", "eq");
    for (let i = 0; i < 3; i++) eq.appendChild(RK.ui.el("span"));
    return eq;
  }

  // Markierung des aktuellen Senders ohne Neuaufbau der Liste
  function updateCurrent() {
    const cur = RK.player.station;
    const st = RK.player.state;
    const rows = listEl.querySelectorAll(".station");
    for (let i = 0; i < rows.length; i++) {
      const s = stations()[i];
      const on = !!(cur && s && cur.id === s.id);
      rows[i].classList.toggle("current", on);
      rows[i].classList.toggle("is-active", on && RK.player.isActive());
      rows[i].classList.toggle("is-playing", on && st === "playing");
    }
  }

  function renderActions() {
    actionsEl.innerHTML = "";
    actionNodes = [];
    ACTIONS.forEach(function (rowDef, r) {
      const row = RK.ui.el("div", "action-row");
      actionNodes[r] = [];
      rowDef.forEach(function (a, c) {
        const b = RK.ui.el("div", "action" + (a.color ? " action-" + a.color : ""));
        b.setAttribute("data-r", String(r));
        b.setAttribute("data-c", String(c));
        const ic = RK.ui.el("span", "action-icon");
        ic.innerHTML = RK.icons[a.icon];
        b.appendChild(ic);
        b.appendChild(RK.ui.el("span", "action-label", a.label));
        row.appendChild(b);
        actionNodes[r][c] = b;
      });
      actionsEl.appendChild(row);
    });
    updateToggleButton();
  }

  function updateToggleButton() {
    const b = actionNodes[0] && actionNodes[0][1];
    if (!b) return;
    const active = RK.player.isActive();
    b.querySelector(".action-icon").innerHTML = active ? RK.icons.pause : RK.icons.play;
    b.querySelector(".action-label").textContent = active ? "Pause" : "Play";
  }

  function renderFocus() {
    const root = document.getElementById("main-screen");
    let target = null;
    if (M.zone === "list") {
      target = listEl.querySelector('[data-index="' + M.index + '"]');
    } else {
      M.aRow = RK.focus.clamp(M.aRow, ACTIONS.length);
      M.aCol = RK.focus.clamp(M.aCol, ACTIONS[M.aRow].length);
      target = actionNodes[M.aRow][M.aCol];
    }
    RK.focus.mark(root, target);
    // Fokussierter Sender bleibt in der Liste sichtbar markiert
    const rows = listEl.querySelectorAll(".station");
    for (let i = 0; i < rows.length; i++) {
      rows[i].classList.toggle("selected", i === M.index && M.zone !== "list");
      rows[i].classList.toggle("moving", i === M.index && M.moveMode);
    }
    document.getElementById("main-screen").classList.toggle("move-mode", M.moveMode);
  }

  function renderNow() {
    const p = RK.player;
    const s = p.station;
    const logoBox = document.getElementById("now-logo");
    const nameEl = document.getElementById("now-name");
    const titleEl = document.getElementById("now-title");
    const metaEl = document.getElementById("now-meta");
    const statusEl = document.getElementById("now-status");
    const detailEl = document.getElementById("now-detail");
    const dot = document.getElementById("now-dot");
    const now = document.getElementById("now");

    const key = s ? s.id + "|" + s.logo : "";
    if (logoBox.getAttribute("data-key") !== key) {
      logoBox.innerHTML = "";
      logoBox.setAttribute("data-key", key);
      if (s) logoBox.appendChild(RK.ui.logo(s, "logo-lg"));
      else {
        const ph = RK.ui.el("div", "logo logo-lg logo-placeholder");
        ph.innerHTML = '<img src="assets/icon.svg" alt="">';
        logoBox.appendChild(ph);
      }
    }

    nameEl.textContent = s ? s.name : "Kein Sender aktiv";
    titleEl.textContent = s ? RK.nowPlaying.text() : "";
    metaEl.textContent = s ? RK.ui.meta(s) : "";
    let state = p.state;
    statusEl.textContent = STATUS_TEXT[state] || state;
    let detail = p.detail;
    if (!s && state === "idle") detail = stations().length ? "Sender wählen und OK drücken" : "";
    if (s && state === "stopped") detail = "OK oder Play zum Abspielen";
    if (s && !isInList(s) && p.isActive()) detail = (detail ? detail + " · " : "") + "Probehören";
    detailEl.textContent = detail;
    dot.className = "dot dot-" + state;
    now.className = "now now-" + state;
    updateToggleButton();
    renderSaver();
  }

  function renderSaver() {
    const saver = document.getElementById("idle-saver");
    if (!saver) return;
    const s = RK.player.station;
    saver.querySelector(".saver-name").textContent = s ? s.name : "Radiokastl";
    saver.querySelector(".saver-status").textContent = STATUS_TEXT[RK.player.state] || "";
  }

  function isInList(s) {
    return RK.app.indexOfStation(s) !== -1;
  }

  /* ---------- Aktionen ---------- */

  function runAction(id) {
    const p = RK.player;
    switch (id) {
      case "prev": RK.app.step(-1); break;
      case "next": RK.app.step(1); break;
      case "toggle":
        if (p.station && p.state !== "idle") p.toggle();
        else if (focusedStation()) RK.app.playStation(focusedStation());
        break;
      case "stop": p.stop(); break;
      case "search": RK.search.open(); break;
      case "move": startMove(); break;
      case "remove": askRemove(); break;
    }
  }

  function startMove() {
    if (stations().length < 2) { RK.ui.toast("Zum Verschieben braucht es mindestens zwei Sender"); return; }
    M.moveMode = true;
    M.zone = "list";
    renderFocus();
    RK.ui.toast("Hoch/Runter verschiebt · OK oder Gelb beendet");
  }

  function endMove() {
    M.moveMode = false;
    RK.app.saveStations();
    renderFocus();
    RK.ui.toast("Reihenfolge gespeichert");
  }

  function askRemove() {
    const s = focusedStation();
    if (!s) return;
    RK.ui.confirm({
      title: "Sender entfernen?",
      text: "„" + s.name + "“ wird aus der Liste entfernt.",
      okLabel: "Entfernen",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      RK.app.removeStation(s);
      RK.ui.toast("„" + s.name + "“ entfernt");
    });
  }

  function askExit() {
    RK.ui.confirm({
      title: "Radiokastl beenden?",
      okLabel: "Beenden"
    }).then(function (ok) {
      if (ok) RK.app.exit();
    });
  }

  /* ---------- Tasten ---------- */

  function onKeyMove(action) {
    const n = stations().length;
    if (action === A.UP || action === A.DOWN) {
      const to = M.index + (action === A.UP ? -1 : 1);
      if (to >= 0 && to < n) {
        RK.app.moveStation(M.index, to);
        M.index = to;
        renderList();
      }
      return true;
    }
    if (action === A.OK || action === A.YELLOW || action === A.BACK) {
      endMove();
      return true;
    }
    return !(action === A.PLAY || action === A.PAUSE || action === A.PLAYPAUSE ||
      action === A.STOP || action === A.BLUE);
  }

  function onKey(action) {
    if (M.moveMode) return onKeyMove(action);
    const n = stations().length;

    switch (action) {
      case A.GREEN: RK.search.open(); return true;
      case A.RED: askRemove(); return true;
      case A.YELLOW: startMove(); return true;
    }

    if (M.zone === "list") {
      switch (action) {
        case A.UP:
          if (n) { M.index = (M.index - 1 + n) % n; renderFocus(); }
          return true;
        case A.DOWN:
          if (n) { M.index = (M.index + 1) % n; renderFocus(); }
          return true;
        case A.RIGHT:
          M.zone = "actions";
          renderFocus();
          return true;
        case A.LEFT:
          return true;
        case A.OK:
          if (focusedStation()) RK.app.activate(focusedStation());
          return true;
        case A.BACK:
          askExit();
          return true;
      }
      return false;
    }

    // Zone Aktionen
    switch (action) {
      case A.LEFT:
        if (M.aCol > 0) M.aCol--;
        else if (n) M.zone = "list";
        renderFocus();
        return true;
      case A.RIGHT:
        if (M.aCol < ACTIONS[M.aRow].length - 1) M.aCol++;
        renderFocus();
        return true;
      case A.UP:
        if (M.aRow > 0) M.aRow--;
        renderFocus();
        return true;
      case A.DOWN:
        if (M.aRow < ACTIONS.length - 1) M.aRow++;
        renderFocus();
        return true;
      case A.OK:
        runAction(ACTIONS[M.aRow][M.aCol].id);
        return true;
      case A.BACK:
        if (n) { M.zone = "list"; renderFocus(); } else askExit();
        return true;
    }
    return false;
  }

  /* ---------- Maus/Zeiger (Lesezeichen-Modus) ---------- */

  function bindPointer() {
    listEl.addEventListener("click", function (ev) {
      const row = ev.target.closest ? ev.target.closest(".station") : null;
      if (!row) return;
      const i = Number(row.getAttribute("data-index"));
      if (M.moveMode) return;
      M.index = i;
      M.zone = "list";
      renderFocus();
      RK.app.activate(stations()[i]);
    });
    listEl.addEventListener("mouseover", function (ev) {
      const row = ev.target.closest ? ev.target.closest(".station") : null;
      if (!row || M.moveMode || RK.focus.top() !== layer) return;
      M.index = Number(row.getAttribute("data-index"));
      M.zone = "list";
      renderFocus();
    });
    actionsEl.addEventListener("click", function (ev) {
      const b = ev.target.closest ? ev.target.closest(".action") : null;
      if (!b) return;
      M.aRow = Number(b.getAttribute("data-r"));
      M.aCol = Number(b.getAttribute("data-c"));
      if (M.moveMode) { endMove(); return; }
      runAction(ACTIONS[M.aRow][M.aCol].id);
    });
    actionsEl.addEventListener("mouseover", function (ev) {
      const b = ev.target.closest ? ev.target.closest(".action") : null;
      if (!b || M.moveMode || RK.focus.top() !== layer) return;
      M.zone = "actions";
      M.aRow = Number(b.getAttribute("data-r"));
      M.aCol = Number(b.getAttribute("data-c"));
      renderFocus();
    });
    const legend = document.getElementById("legend");
    legend.addEventListener("click", function (ev) {
      const k = ev.target.closest ? ev.target.closest("[data-legend]") : null;
      if (!k || RK.focus.top() !== layer) return;
      const what = k.getAttribute("data-legend");
      if (what === "debug") RK.debug.toggle();
      else runAction(what);
    });
  }

  const layer = {
    name: "main",
    onKey: onKey,
    onResume: function () { renderList(); renderNow(); }
  };

  return {
    layer: layer,
    init: function () {
      listEl = document.getElementById("station-list");
      actionsEl = document.getElementById("actions");
      renderActions();
      bindPointer();
      RK.focus.push(layer);
      renderList();
      renderNow();
    },
    renderList: renderList,
    renderNow: renderNow,
    updateCurrent: updateCurrent,
    focusedStation: focusedStation,
    setIndex: function (i) {
      M.index = RK.focus.clamp(i, stations().length);
      if (!stations().length) M.zone = "actions";
      renderFocus();
    },
    getIndex: function () { return M.index; }
  };
})();
