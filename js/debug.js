/* Debug-Overlay (Blau): Version, Tasten, Audio-Events, Lifecycle-Log, Fehler.
 * Remote-DevTools gibt es am TV nicht – das hier ist das wichtigste Werkzeug.
 * Der Lifecycle-Log wird im localStorage gespeichert, damit man nach einem
 * Neustart sieht, ob die Seite pausiert oder beendet wurde. */
var RK = window.RK || {};
window.RK = RK;

RK.debug = (function () {
  const cfg = RK.config;
  const logs = { key: [], audio: [], api: [], title: [], err: [] };
  let visible = false;
  let panel = null;
  let renderTimer = null;

  function ts(d) {
    d = d || new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  function log(cat, msg) {
    const arr = logs[cat] || (logs[cat] = []);
    arr.push(ts() + " " + msg);
    while (arr.length > cfg.DEBUG_LOG_SIZE) arr.shift();
    if (visible) scheduleRender();
  }

  function key(ev, action) {
    log("key", "keyCode=" + ev.keyCode + " key=" + (ev.key || "?") + " → " + (action || "–"));
  }

  function lifecycle(type, extra) {
    const entry = {
      t: Date.now(),
      type: type,
      vis: document.visibilityState || "?",
      player: RK.player ? RK.player.state : "?",
      v: cfg.VERSION
    };
    if (extra) entry.x = extra;
    RK.storage.pushLifecycle(entry, cfg.LIFECYCLE_LOG_SIZE);
    if (visible) scheduleRender();
  }

  function bindLifecycle() {
    ["visibilitychange", "pagehide", "pageshow", "freeze", "resume", "beforeunload"].forEach(function (type) {
      document.addEventListener(type, function () { lifecycle(type); }, true);
      if (type !== "visibilitychange" && type !== "freeze" && type !== "resume") {
        window.addEventListener(type, function () { lifecycle(type); });
      }
    });
    window.addEventListener("blur", function () { lifecycle("blur"); });
    window.addEventListener("focus", function () { lifecycle("focus"); });
  }

  function bindErrors() {
    window.addEventListener("error", function (ev) {
      log("err", (ev.message || "Fehler") + " @ " + (ev.filename || "").split("/").pop() + ":" + (ev.lineno || "?"));
    });
    window.addEventListener("unhandledrejection", function (ev) {
      const r = ev.reason;
      log("err", "Promise: " + (r && r.message ? r.message : String(r)));
    });
  }

  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(function () { renderTimer = null; render(); }, 100);
  }

  function section(title, lines, cls) {
    const box = document.createElement("div");
    box.className = "dbg-section" + (cls ? " " + cls : "");
    const h = document.createElement("h3");
    h.textContent = title;
    box.appendChild(h);
    const pre = document.createElement("pre");
    pre.textContent = lines.length ? lines.join("\n") : "–";
    box.appendChild(pre);
    return box;
  }

  function fmtLifecycle(e) {
    const d = new Date(e.t);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + ". " + ts(d) + " " + e.type +
      " [" + e.vis + ", " + e.player + "]" + (e.x ? " " + e.x : "");
  }

  function render() {
    if (!panel || !visible) return;
    const a = document.getElementById("audio");
    const p = RK.player;
    const settings = RK.storage.getSettings();
    const info = [
      "Version: " + cfg.VERSION,
      "UA: " + navigator.userAgent,
      "Fenster: " + window.innerWidth + "×" + window.innerHeight + " @" + (window.devicePixelRatio || 1) +
        " · Screen " + screen.width + "×" + screen.height,
      "Online: " + navigator.onLine + " · localStorage: " + (RK.storage.isAvailable() ? "ok" : "FEHLER"),
      "API-Server: " + (RK.api ? RK.api.currentServer() : "?"),
      "Player: " + p.state + (p.detail ? " (" + p.detail + ")" : "") + " · " + (p.station ? p.station.name : "–"),
      "Audio: readyState=" + a.readyState + " networkState=" + a.networkState +
        " t=" + (a.currentTime || 0).toFixed(1) + (a.error ? " error=" + a.error.code : ""),
      "Stream: " + (a.getAttribute("src") || "–"),
      "Titel: " + (RK.nowPlaying && RK.nowPlaying.source() ?
        "ORF " + RK.nowPlaying.source() + " · " + (RK.nowPlaying.text() || "(leer)") : "–"),
      "Autoplay beim Start: " + (settings.autoplayOnStart ? "an" : "aus") +
        " · mediaSession: " + (navigator.mediaSession ? "ja" : "nein"),
      "Debug-Tasten: 9 = Autoplay an/aus · 0 = Liste zurücksetzen"
    ];
    const life = RK.storage.getLifecycle().slice(-8).reverse().map(fmtLifecycle);

    panel.innerHTML = "";
    const head = document.createElement("div");
    head.className = "dbg-head";
    head.textContent = "Debug · Blau/4 schließt";
    head.onclick = toggle;
    panel.appendChild(head);
    panel.appendChild(section("Info", info, "dbg-info"));
    panel.appendChild(section("Fehler", logs.err.slice().reverse()));
    // Weit oben, weil das Overlay unten abschneidet (kein Scrollen am TV)
    panel.appendChild(section("Titel (ORF)", logs.title.slice(-2).reverse()));
    panel.appendChild(section("Tasten", logs.key.slice(-5).reverse()));
    panel.appendChild(section("Audio", logs.audio.slice(-8).reverse()));
    panel.appendChild(section("Lifecycle (gespeichert)", life));
    panel.appendChild(section("API", logs.api.slice(-4).reverse()));
  }

  let tick = null;
  function toggle() {
    visible = !visible;
    panel.classList.toggle("hidden", !visible);
    if (visible) {
      render();
      tick = setInterval(render, 1000);
    } else if (tick) {
      clearInterval(tick);
      tick = null;
    }
  }

  return {
    init: function () {
      panel = document.getElementById("debug");
      bindErrors();
      bindLifecycle();
      lifecycle("start");
      // Fehler, die vor dem Laden dieses Skripts aufgetreten sind
      const early = window.RK_EARLY_ERRORS || [];
      early.forEach(function (m) { log("err", m); });
    },
    log: log,
    key: key,
    lifecycle: lifecycle,
    toggle: toggle,
    isVisible: function () { return visible; }
  };
})();
