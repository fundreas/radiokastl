/* Titelanzeige „Was läuft gerade?“ (Plan Abschnitt 15, Stufe A).
 * Quelle ist nur die ORF-Audio-API (audioapi.orf.at), einfacher GET ohne eigene Header.
 * Der Stream selbst wird niemals per fetch geöffnet – die Wiedergabe bleibt allein
 * beim <audio>-Element. Fehler landen nur im Debug-Overlay, die Zeile bleibt dann leer. */
var RK = window.RK || {};
window.RK = RK;

RK.nowPlaying = (function () {
  const cfg = RK.config;

  // z. B. https://orf-live.ors-shoutcast.at/oe3-q2a oder https://ors-sn03.ors-shoutcast.at/fm4-q1a
  const ORF_STREAM = /^https:\/\/[a-z0-9-]+\.ors-shoutcast\.at\/([a-z0-9]+)-q/i;

  let text = "";
  let source = "";       // ORF-Sendercode, für den gerade abgefragt wird
  let gen = 0;           // erhöht sich bei jedem Start/Stop, alte Antworten verwerfen
  let timer = null;
  let ticks = 0;
  let loading = false;
  let data = null;       // letzte Antwort der API
  let skew = 0;          // Serverzeit minus TV-Uhr (ms), aus dem Date-Header
  let listeners = [];

  function log(msg) {
    if (RK.debug) RK.debug.log("title", msg);
  }

  // ORF-Sendercode für einen Sender, sonst ""
  function sourceFor(s) {
    if (!s) return "";
    const allowed = cfg.NOWPLAYING_ORF_STATIONS;
    const np = s.nowPlaying;
    if (np && np.type === "orf" && allowed.indexOf(np.station) !== -1) return np.station;
    const m = ORF_STREAM.exec(String(s.streamUrl || ""));
    const code = m ? m[1].toLowerCase() : "";
    return allowed.indexOf(code) !== -1 ? code : "";
  }

  function setText(t) {
    if (t === text) return;
    text = t;
    if (t) log(source + ": " + t);
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](text); } catch (e) { log("Anzeige: " + e.message); }
    }
  }

  function clean(v) {
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  }

  function within(o, now) {
    return Number(o.start) <= now && now <= Number(o.end);
  }

  // Sendung mit start ≤ jetzt ≤ end, darin der laufende Musiktitel (type "M").
  // Läuft keine Musik (Moderation, Nachrichten, Werbung): Sendungstitel.
  function pick(list, now) {
    if (!Array.isArray(list)) return "";
    let show = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i] && within(list[i], now)) show = list[i];
    }
    if (!show) return "";
    const items = Array.isArray(show.items) ? show.items : [];
    let song = null;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it && it.type === "M" && within(it, now) && (!song || Number(it.start) >= Number(song.start))) song = it;
    }
    if (song) {
      const who = clean(song.interpreter);
      const what = clean(song.title);
      if (who && what) return who + " – " + what;
      if (who || what) return who || what;
    }
    return clean(show.title);
  }

  function render() {
    let t = "";
    try {
      t = pick(data, Date.now() + skew);
    } catch (e) {
      log("Auswertung: " + e.message);
    }
    setText(t);
  }

  function load() {
    if (loading || !source) return;
    const my = gen;
    const code = source;
    let serverNow = NaN;
    loading = true;
    RK.api.fetchJson(cfg.NOWPLAYING_ORF_URL.replace("{station}", code), cfg.API_TIMEOUT_MS, function (headers) {
      try { serverNow = Date.parse(headers.get("Date") || ""); } catch (e) { /* Header nicht lesbar */ }
    }).then(function (json) {
      if (my !== gen) return;
      loading = false;
      if (!Array.isArray(json)) log(code + ": unerwartete Antwort");
      if (!isNaN(serverNow)) skew = serverNow - Date.now();
      data = json;
      render();
    }, function (err) {
      if (my !== gen) return;
      loading = false;
      // Letzte Antwort behalten: der Plan darin läuft lokal weiter, bis er ausläuft
      log(code + " fehlgeschlagen: " + (err && err.message ? err.message : err));
    });
  }

  // Alle TICK_MS lokal neu auswerten (Liedwechsel), alle POLL_MS neu abfragen
  function schedule(my) {
    timer = setTimeout(function () {
      if (my !== gen) return;
      ticks++;
      if (ticks * cfg.NOWPLAYING_TICK_MS >= cfg.NOWPLAYING_POLL_MS) {
        ticks = 0;
        load();
      }
      render();
      schedule(my);
    }, cfg.NOWPLAYING_TICK_MS);
  }

  function stop() {
    gen++;
    if (timer) { clearTimeout(timer); timer = null; }
    source = "";
    data = null;
    loading = false;
    ticks = 0;
    skew = 0;
    setText("");
  }

  function start(code) {
    stop();
    source = code;
    log("Abfrage " + code);
    load();
    schedule(gen);
  }

  // Nur abfragen, solange ein Sender mit Quelle tatsächlich spielt
  function onPlayer(p) {
    const code = p.state === "playing" ? sourceFor(p.station) : "";
    if (code === source) return;
    if (code) start(code);
    else stop();
  }

  return {
    init: function () {
      RK.player.onChange(onPlayer);
    },
    onChange: function (fn) { listeners.push(fn); },
    text: function () { return text; },
    source: function () { return source; },
    sourceFor: sourceFor
  };
})();
