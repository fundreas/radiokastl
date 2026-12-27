/* Ein einziges <audio>-Element, ohne crossorigin. Streams nur über audio.src,
 * niemals per fetch/XHR, kein Web Audio API.
 *
 * Zustände: idle | connecting | playing | paused | stopped | blocked | error */
var RK = window.RK || {};
window.RK = RK;

RK.player = (function () {
  const cfg = RK.config;

  const P = {
    audio: null,
    station: null,
    state: "idle",
    detail: "",
    retry: 0
  };

  let token = 0;            // erhöht sich bei jedem Start/Stop, alte Timer/Promises ignorieren
  let connectTimer = null;
  let retryTimer = null;
  let stallTimer = null;
  let stallAt = 0;
  let listeners = [];

  function log(msg) {
    if (RK.debug) RK.debug.log("audio", msg);
  }

  function setState(state, detail) {
    P.state = state;
    P.detail = detail || "";
    updateMediaSession();
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](P); } catch (e) { if (RK.debug) RK.debug.log("err", e.message); }
    }
  }

  function clearTimers() {
    if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
  }

  // Stream freigeben (laut VIDAA-Doku: pause, src entfernen, load)
  function release() {
    const a = P.audio;
    try {
      a.pause();
      if (a.getAttribute("src") !== null) {
        a.removeAttribute("src");
        a.load();
      }
    } catch (e) {
      log("release: " + e.message);
    }
  }

  function hasSrc() {
    return P.audio.getAttribute("src") !== null;
  }

  function isActive() {
    return P.state === "connecting" || P.state === "playing";
  }

  function unplayableReason(url) {
    if (!/^https:\/\//i.test(url)) return "Nicht abspielbar (kein HTTPS-Stream)";
    if (/\.(m3u8|m3u|pls)(\?|#|$)/i.test(url)) return "Nicht abspielbar (Playlist/HLS)";
    return "";
  }

  function start(station, isRetry) {
    clearTimers();
    token++;
    const my = token;
    release();
    P.station = station;
    if (!isRetry) P.retry = 0;

    const reason = unplayableReason(station.streamUrl);
    if (reason) {
      log("abgelehnt: " + station.streamUrl);
      setState("error", reason);
      return;
    }

    setState("connecting", P.retry ? "Wiederholung " + P.retry + " von " + cfg.RETRY_DELAYS_MS.length : "");
    log("start " + station.name + (P.retry ? " (Wdh. " + P.retry + ")" : ""));

    P.audio.src = station.streamUrl;
    connectTimer = setTimeout(function () {
      if (my === token) fail("kein Ton nach " + cfg.CONNECT_TIMEOUT_MS / 1000 + " s");
    }, cfg.CONNECT_TIMEOUT_MS);

    let p;
    try {
      p = P.audio.play();
    } catch (e) {
      fail("play() Ausnahme: " + e.message);
      return;
    }
    if (p && typeof p.then === "function") {
      p.catch(function (err) {
        if (my !== token) return;
        const name = err && err.name ? err.name : String(err);
        log("play() abgelehnt: " + name);
        if (name === "NotAllowedError") {
          clearTimers();
          setState("blocked", "OK drücken zum Abspielen");
        } else if (name !== "AbortError") {
          fail(name);
        }
      });
    }
  }

  function fail(reason) {
    if (!isActive() || retryTimer) return;
    clearTimers();
    log("Fehler: " + reason);
    release();
    if (P.retry < cfg.RETRY_DELAYS_MS.length) {
      const delay = cfg.RETRY_DELAYS_MS[P.retry];
      P.retry++;
      const my = ++token;
      setState("connecting", "Neuer Versuch in " + delay / 1000 + " s (" + P.retry + "/" + cfg.RETRY_DELAYS_MS.length + ")");
      retryTimer = setTimeout(function () {
        if (my === token && P.station) start(P.station, true);
      }, delay);
    } else {
      setState("error", "Sender nicht erreichbar");
    }
  }

  function armStallWatch() {
    if (stallTimer || P.state !== "playing") return;
    const my = token;
    stallAt = P.audio.currentTime;
    stallTimer = setTimeout(function () {
      stallTimer = null;
      if (my !== token || P.state !== "playing") return;
      if (P.audio.currentTime <= stallAt + 0.5) fail("Stream hängt");
    }, cfg.STALL_TIMEOUT_MS);
  }

  function bindEvents() {
    const a = P.audio;
    const logged = ["loadstart", "loadedmetadata", "canplay", "playing", "waiting", "stalled",
      "pause", "ended", "error", "emptied", "abort", "suspend"];
    logged.forEach(function (type) {
      a.addEventListener(type, function () {
        let extra = "";
        if (type === "error" && a.error) extra = " code=" + a.error.code;
        log("event " + type + extra);
      });
    });

    a.addEventListener("playing", function () {
      if (!hasSrc()) return;
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
      if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
      P.retry = 0;
      if (P.state !== "playing") setState("playing", "");
    });

    a.addEventListener("timeupdate", function () {
      if (stallTimer && a.currentTime > stallAt + 0.5) {
        clearTimeout(stallTimer);
        stallTimer = null;
      }
    });

    a.addEventListener("waiting", armStallWatch);
    a.addEventListener("stalled", armStallWatch);

    a.addEventListener("error", function () {
      if (!hasSrc()) return;
      const code = a.error ? a.error.code : "?";
      fail("Medienfehler " + code);
    });

    a.addEventListener("ended", function () {
      if (hasSrc()) fail("Stream beendet");
    });

    // Pause von außen (z. B. System/MediaSession) im Status abbilden
    a.addEventListener("pause", function () {
      if (hasSrc() && P.state === "playing") {
        clearTimers();
        setState("paused", "");
      }
    });
  }

  function updateMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms) return;
    try {
      if (P.station && typeof window.MediaMetadata === "function") {
        const song = RK.nowPlaying ? RK.nowPlaying.text() : "";
        const meta = song ?
          { title: song, artist: P.station.name, album: "Radiokastl" } :
          { title: P.station.name, artist: "Radiokastl", album: "" };
        if (P.station.logo && /^https:/i.test(P.station.logo)) {
          meta.artwork = [{ src: P.station.logo, sizes: "512x512" }];
        }
        ms.metadata = new window.MediaMetadata(meta);
      }
      ms.playbackState = P.state === "playing" ? "playing" : (P.state === "paused" ? "paused" : "none");
    } catch (e) {
      // ältere Engines: ignorieren
    }
  }

  function bindMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms || typeof ms.setActionHandler !== "function") return;
    const handlers = {
      play: function () { api.resume(); },
      pause: function () { api.pause(); },
      stop: function () { api.stop(); },
      nexttrack: function () { if (RK.app) RK.app.step(1); },
      previoustrack: function () { if (RK.app) RK.app.step(-1); }
    };
    Object.keys(handlers).forEach(function (k) {
      try { ms.setActionHandler(k, handlers[k]); } catch (e) { /* nicht unterstützt */ }
    });
  }

  const api = {
    get station() { return P.station; },
    get state() { return P.state; },
    get detail() { return P.detail; },

    init: function (audioEl) {
      P.audio = audioEl;
      bindEvents();
      bindMediaSession();
    },

    onChange: function (fn) { listeners.push(fn); },

    play: function (station) {
      if (!station) return;
      start(station, false);
    },

    pause: function () {
      if (!P.station || !isActive()) return;
      clearTimers();
      token++;
      try { P.audio.pause(); } catch (e) { log("pause: " + e.message); }
      setState("paused", "");
    },

    // Beim Fortsetzen neu laden, damit man wieder live ist
    resume: function () {
      if (!P.station) return;
      start(P.station, false);
    },

    toggle: function () {
      if (!P.station) return;
      if (isActive()) api.pause(); else api.resume();
    },

    stop: function () {
      clearTimers();
      token++;
      release();
      if (P.station) setState("stopped", "");
      else setState("idle", "");
    },

    isActive: isActive,
    unplayableReason: unplayableReason,
    updateMediaSession: updateMediaSession
  };

  return api;
})();
