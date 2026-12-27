/* Start und Verdrahtung: Senderliste, Tastenverteilung, Inaktivität, Uhr. */
var RK = window.RK || {};
window.RK = RK;

RK.app = (function () {
  const A = RK.keys.A;
  const cfg = RK.config;

  const app = {
    stations: [],

    indexOfStation: function (s) {
      if (!s) return -1;
      for (let i = 0; i < app.stations.length; i++) {
        const x = app.stations[i];
        if (x.id === s.id || x.streamUrl === s.streamUrl) return i;
      }
      return -1;
    },

    saveStations: function () {
      if (!RK.storage.saveStations(app.stations)) {
        RK.ui.toast("Speichern fehlgeschlagen (localStorage)");
      }
    },

    playStation: function (s) {
      if (!s) return;
      RK.player.play(s);
      if (app.indexOfStation(s) !== -1) RK.storage.setLastStationId(s.id);
      if (s.source === "radiobrowser") RK.api.countClick(s.id);
    },

    // OK auf einem Sender: anderer Sender → abspielen, gleicher → Pause/Fortsetzen
    activate: function (s) {
      const p = RK.player;
      if (p.station && p.station.id === s.id && p.state !== "idle") {
        if (p.state === "blocked") p.resume();
        else p.toggle();
      } else {
        app.playStation(s);
      }
    },

    // Nächster/vorheriger Sender der Liste
    step: function (dir) {
      const list = app.stations;
      if (!list.length) return;
      let i = app.indexOfStation(RK.player.station);
      if (i === -1) i = dir > 0 ? -1 : list.length;
      const next = (i + dir + list.length) % list.length;
      RK.main.setIndex(next);
      app.playStation(list[next]);
    },

    addStation: function (s) {
      if (app.indexOfStation(s) !== -1) return false;
      app.stations.push(RK.storage.slim(s));
      RK.storage.unmarkDeleted(s.id);
      app.saveStations();
      RK.main.renderList();
      return true;
    },

    removeStation: function (s) {
      const i = app.indexOfStation(s);
      if (i === -1) return;
      const removed = app.stations.splice(i, 1)[0];
      if (removed.source === "default") RK.storage.markDeleted(removed.id);
      if (RK.storage.getLastStationId() === removed.id) RK.storage.setLastStationId(null);
      app.saveStations();
      RK.main.renderList();
      RK.main.renderNow();
    },

    moveStation: function (from, to) {
      const list = app.stations;
      if (from < 0 || from >= list.length || to < 0 || to >= list.length) return;
      const s = list.splice(from, 1)[0];
      list.splice(to, 0, s);
    },

    exit: function () {
      RK.player.stop();
      RK.debug.lifecycle("exit");
      try { window.close(); } catch (e) { /* egal */ }
      setTimeout(function () {
        RK.ui.toast("Beenden nicht möglich – bitte Home- oder Exit-Taste verwenden");
      }, 700);
    },

    resetToDefaults: function () {
      RK.storage.resetAll();
      window.location.reload();
    }
  };

  /* ---------- Globale Tasten ---------- */

  function isMedia(action) {
    return action === A.PLAY || action === A.PAUSE || action === A.PLAYPAUSE ||
      action === A.STOP || action === A.NEXT || action === A.PREV;
  }

  function globalKey(action) {
    const p = RK.player;
    switch (action) {
      case A.PLAY:
        if (p.station && !p.isActive()) p.resume();
        else if (!p.station && RK.main.focusedStation()) app.playStation(RK.main.focusedStation());
        return;
      case A.PAUSE:
        p.pause();
        return;
      case A.PLAYPAUSE:
        if (p.station && p.state !== "idle") p.toggle();
        else if (RK.main.focusedStation()) app.playStation(RK.main.focusedStation());
        return;
      case A.STOP:
        p.stop();
        return;
      case A.NEXT:
        app.step(1);
        return;
      case A.PREV:
        app.step(-1);
        return;
      case A.BLUE:
        RK.debug.toggle();
        return;
    }
  }

  // Debug-Zusatztasten (nur bei offenem Debug-Overlay): 9 = Autoplay, 0 = Reset
  function debugKey(code) {
    if (!RK.debug.isVisible()) return false;
    if (code === 57 || code === 105) {
      const s = RK.storage.getSettings();
      s.autoplayOnStart = !s.autoplayOnStart;
      RK.storage.saveSettings(s);
      RK.ui.toast("Autoplay beim Start: " + (s.autoplayOnStart ? "an" : "aus"));
      return true;
    }
    if (code === 48 || code === 96) {
      RK.ui.confirm({
        title: "Liste zurücksetzen?",
        text: "Alle eigenen Sender und Einstellungen werden gelöscht.",
        okLabel: "Zurücksetzen",
        danger: true
      }).then(function (ok) { if (ok) app.resetToDefaults(); });
      return true;
    }
    return false;
  }

  function onKeyDown(ev) {
    const action = RK.keys.actionFor(ev);
    RK.debug.key(ev, action);

    // Erster Tastendruck nach Inaktivität weckt nur auf (Medientasten wirken trotzdem)
    if (idle.wake() && !isMedia(action)) {
      if (action) ev.preventDefault();
      return;
    }

    if (!action) {
      if (debugKey(ev.keyCode)) ev.preventDefault();
      return;
    }
    ev.preventDefault();
    if (RK.focus.dispatch(action, ev)) return;
    globalKey(action);
  }

  /* ---------- Inaktivität: abdunkeln und leicht wandern ---------- */

  const idle = (function () {
    let timer = null;
    let drift = null;
    let dimmed = false;

    function moveSaver() {
      const s = document.getElementById("idle-saver");
      const x = Math.round(Math.random() * 50);
      const y = Math.round(Math.random() * 60);
      s.style.left = (5 + x) + "vw";
      s.style.top = (8 + y) + "vh";
    }

    function dim() {
      dimmed = true;
      document.body.classList.add("idle");
      RK.main.renderNow();
      moveSaver();
      drift = setInterval(moveSaver, cfg.IDLE_DRIFT_MS);
    }

    function arm() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(dim, cfg.IDLE_AFTER_MS);
    }

    return {
      arm: arm,
      // true, wenn der Bildschirm abgedunkelt war
      wake: function () {
        const was = dimmed;
        if (dimmed) {
          dimmed = false;
          document.body.classList.remove("idle");
          if (drift) { clearInterval(drift); drift = null; }
        }
        arm();
        return was;
      }
    };
  })();

  /* ---------- Uhr, Online-Status ---------- */

  function startClock() {
    const c = document.getElementById("clock");
    function tick() {
      const d = new Date();
      c.textContent = (d.getHours() < 10 ? "0" : "") + d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes();
    }
    tick();
    setInterval(tick, 10000);
  }

  function bindOnline() {
    const banner = document.getElementById("offline");
    function update() {
      const off = navigator.onLine === false;
      banner.classList.toggle("hidden", !off);
      if (RK.debug) RK.debug.log("api", off ? "offline" : "online");
    }
    window.addEventListener("online", function () {
      update();
      // Nach Verbindungsabbruch den Sender neu verbinden
      const p = RK.player;
      if (p.station && p.state === "error") p.resume();
    });
    window.addEventListener("offline", update);
    update();
  }

  /* ---------- Start ---------- */

  async function loadDefaults() {
    try {
      const res = await fetch(cfg.DEFAULT_STATIONS_URL + "?v=" + cfg.VERSION, { credentials: "same-origin" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (e) {
      RK.debug.log("err", "Default-Sender nicht geladen: " + e.message);
      return [];
    }
  }

  async function start() {
    RK.debug.init();
    document.getElementById("version").textContent = "v" + cfg.VERSION;

    RK.player.init(document.getElementById("audio"));
    // Vor dem UI-Listener, damit ein veralteter Titel schon geleert ist
    RK.nowPlaying.init();
    RK.nowPlaying.onChange(function () {
      RK.main.renderNow();
      RK.player.updateMediaSession();
    });
    RK.player.onChange(function () {
      RK.main.updateCurrent();
      RK.main.renderNow();
      RK.search.refresh();
    });

    document.addEventListener("keydown", onKeyDown, false);
    document.addEventListener("mousemove", function () { idle.wake(); }, { passive: true });
    document.addEventListener("click", function () { idle.wake(); }, true);

    startClock();
    bindOnline();
    idle.arm();

    const defaults = await loadDefaults();
    app.stations = RK.storage.loadStations(defaults);
    RK.main.init();

    // Letzten Sender fokussieren und ggf. sofort weiterspielen
    const lastId = RK.storage.getLastStationId();
    let last = null;
    for (let i = 0; i < app.stations.length; i++) {
      if (app.stations[i].id === lastId) { last = app.stations[i]; RK.main.setIndex(i); break; }
    }
    if (last && RK.storage.getSettings().autoplayOnStart) {
      app.playStation(last);
    }

    document.body.classList.remove("loading");

    // API-Server schon im Hintergrund wählen, damit die Suche schneller startet
    setTimeout(function () { RK.api.init(); }, 3000);
  }

  app.start = start;
  return app;
})();

(function () {
  function go() {
    RK.app.start().catch(function (e) {
      if (window.RK_FATAL) window.RK_FATAL("Start fehlgeschlagen: " + (e && e.message ? e.message : e));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();
})();
