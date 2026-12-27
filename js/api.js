/* Radio Browser API (https://api.radio-browser.info).
 * Nur einfache GET-Requests ohne eigene Header (kein Preflight).
 * Niemals Streams per fetch laden – nur JSON der API. */
var RK = window.RK || {};
window.RK = RK;

RK.api = (function () {
  const cfg = RK.config;

  let servers = null;       // Liste von Basis-URLs, aktueller Server vorne
  let initPromise = null;

  function log(msg) {
    if (RK.debug) RK.debug.log("api", msg);
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // fetch mit Timeout; AbortController nur, falls vorhanden.
  // onHeaders (optional) bekommt die Antwort-Header, bevor das JSON gelesen wird.
  function fetchJson(url, timeoutMs, onHeaders) {
    let controller = null;
    const opts = { method: "GET", credentials: "omit" };
    if (typeof window.AbortController === "function") {
      controller = new window.AbortController();
      opts.signal = controller.signal;
    }
    let timer = null;
    const timeout = new Promise(function (resolve, reject) {
      timer = setTimeout(function () {
        if (controller) controller.abort();
        reject(new Error("Timeout"));
      }, timeoutMs);
    });
    const req = fetch(url, opts).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      if (onHeaders) onHeaders(res.headers);
      return res.json();
    });
    return Promise.race([req, timeout]).then(function (data) {
      clearTimeout(timer);
      return data;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  function fallbackServers() {
    return shuffle(cfg.API_FALLBACK_SERVERS.map(function (n) {
      return "https://" + n + ".api.radio-browser.info";
    }));
  }

  async function discover() {
    let list = [];
    try {
      const data = await fetchJson(cfg.API_DISCOVERY_URL, cfg.API_TIMEOUT_MS);
      const seen = {};
      (Array.isArray(data) ? data : []).forEach(function (s) {
        const name = s && s.name ? String(s.name) : "";
        if (/^[a-z0-9.-]+\.api\.radio-browser\.info$/i.test(name) && !seen[name]) {
          seen[name] = true;
          list.push("https://" + name);
        }
      });
      shuffle(list);
      log("Server gefunden: " + list.length);
    } catch (e) {
      log("Serverliste fehlgeschlagen: " + e.message);
    }
    fallbackServers().forEach(function (u) {
      if (list.indexOf(u) === -1) list.push(u);
    });
    servers = list;
    log("Server: " + servers[0]);
    return servers;
  }

  function init() {
    if (!initPromise) initPromise = discover();
    return initPromise;
  }

  // Aufruf gegen den aktuellen Server; bei Fehler der Reihe nach die nächsten
  async function get(path) {
    await init();
    let lastErr = null;
    for (let i = 0; i < servers.length; i++) {
      const base = servers[0];
      try {
        return await fetchJson(base + path, cfg.API_TIMEOUT_MS);
      } catch (e) {
        lastErr = e;
        log(base + " fehlgeschlagen: " + e.message);
        servers.push(servers.shift());
      }
    }
    throw lastErr || new Error("Radio Browser nicht erreichbar");
  }

  function qs(params) {
    return Object.keys(params).filter(function (k) {
      return params[k] !== "" && params[k] !== null && params[k] !== undefined;
    }).map(function (k) {
      return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]);
    }).join("&");
  }

  // Clientseitiger Filter (Abschnitt 4 im Plan)
  function isPlayable(s) {
    if (!s || !s.stationuuid) return false;
    const url = String(s.url_resolved || "");
    if (url.indexOf("https://") !== 0) return false;
    if (/\.(m3u8|m3u|pls)(\?|#|$)/i.test(url)) return false;
    if (Number(s.hls) !== 0) return false;
    if (Number(s.lastcheckok) !== 1) return false;
    const codec = String(s.codec || "").toUpperCase().trim();
    return cfg.ALLOWED_CODECS.indexOf(codec) !== -1;
  }

  function toStation(s) {
    const logo = String(s.favicon || "");
    return {
      id: String(s.stationuuid),
      name: String(s.name || "").trim().replace(/\s+/g, " ") || "Unbenannt",
      streamUrl: String(s.url_resolved),
      codec: String(s.codec || "").toUpperCase().trim(),
      bitrate: Number(s.bitrate) || 0,
      country: String(s.countrycode || ""),
      tags: String(s.tags || "").split(",").map(function (t) { return t.trim(); })
        .filter(function (t) { return t; }).slice(0, 3),
      logo: logo.indexOf("https://") === 0 ? logo : "",
      source: "radiobrowser"
    };
  }

  async function search(opts) {
    const limit = cfg.SEARCH_PAGE_SIZE;
    const params = {
      name: opts.name || "",
      countrycode: opts.countrycode || "",
      tag: opts.tag || "",
      tagExact: opts.tag ? "true" : "",
      is_https: "true",
      hidebroken: "true",
      order: "clickcount",
      reverse: "true",
      limit: limit,
      offset: opts.offset || 0
    };
    const raw = await get("/json/stations/search?" + qs(params));
    const arr = Array.isArray(raw) ? raw : [];
    const stations = arr.filter(isPlayable).map(toStation);
    log("Suche: " + arr.length + " roh, " + stations.length + " abspielbar");
    return { stations: stations, rawCount: arr.length, hasMore: arr.length >= limit };
  }

  async function countries() {
    const raw = await get("/json/countries?" + qs({ order: "stationcount", reverse: "true", hidebroken: "true" }));
    return (Array.isArray(raw) ? raw : []).filter(function (c) {
      return c && c.iso_3166_1 && c.stationcount > 0;
    }).map(function (c) {
      return { code: String(c.iso_3166_1).toUpperCase(), name: String(c.name), count: c.stationcount };
    });
  }

  async function tags() {
    const raw = await get("/json/tags?" + qs({ order: "stationcount", reverse: "true", hidebroken: "true", limit: cfg.TAG_LIMIT }));
    return (Array.isArray(raw) ? raw : []).filter(function (t) {
      return t && t.name;
    }).map(function (t) {
      return { name: String(t.name), count: t.stationcount };
    });
  }

  // Klick zählen (fair gegenüber dem Projekt), Fehler egal
  function countClick(uuid) {
    if (!uuid) return;
    get("/json/url/" + encodeURIComponent(uuid)).then(function () {
      log("Klick gezählt");
    }, function () { /* egal */ });
  }

  return {
    init: init,
    search: search,
    countries: countries,
    tags: tags,
    countClick: countClick,
    fetchJson: fetchJson,
    currentServer: function () { return servers ? servers[0] : "(noch keiner)"; }
  };
})();
