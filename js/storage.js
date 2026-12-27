/* localStorage-Zugriff. Jeder Zugriff in try/catch, nur nötige Felder speichern. */
var RK = window.RK || {};
window.RK = RK;

RK.storage = (function () {
  const KEY_STATIONS = "radio.stations.v1";
  const KEY_DELETED = "radio.deletedIds.v1";
  const KEY_LAST = "radio.lastStationId";
  const KEY_SETTINGS = "radio.settings.v1";
  const KEY_LIFECYCLE = "radio.lifecycle.v1";

  const DEFAULT_SETTINGS = { autoplayOnStart: true };

  let available = true;

  function read(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      available = false;
      return fallback;
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      available = false;
      if (RK.debug) RK.debug.log("err", "localStorage: " + e.message);
      return false;
    }
  }

  function remove(key) {
    try { window.localStorage.removeItem(key); } catch (e) { available = false; }
  }

  // Titelquelle nur übernehmen, wenn sie bekannt und freigeschaltet ist
  function slimNowPlaying(np) {
    if (!np || np.type !== "orf") return null;
    const code = String(np.station || "");
    if (RK.config.NOWPLAYING_ORF_STATIONS.indexOf(code) === -1) return null;
    return { type: "orf", station: code };
  }

  // Nur die Felder aus dem Datenmodell übernehmen
  function slim(s) {
    const out = {
      id: String(s.id),
      name: String(s.name || "").trim(),
      streamUrl: String(s.streamUrl || ""),
      codec: s.codec ? String(s.codec) : "",
      bitrate: Number(s.bitrate) || 0,
      country: s.country ? String(s.country) : "",
      tags: Array.isArray(s.tags) ? s.tags.slice(0, 3).map(String) : [],
      logo: s.logo ? String(s.logo) : "",
      source: s.source === "radiobrowser" ? "radiobrowser" : "default"
    };
    const np = slimNowPlaying(s.nowPlaying);
    if (np) out.nowPlaying = np;
    return out;
  }

  function isValid(s) {
    return s && typeof s === "object" && s.id && s.name && s.streamUrl;
  }

  /* Liste laden und mit den Default-Sendern abgleichen:
   * - erster Start: Defaults übernehmen
   * - neue Default-IDs ergänzen, außer der Nutzer hat sie gelöscht
   * - geänderte Stream-URLs/Logos bestehender Default-Sender übernehmen */
  function loadStations(defaults) {
    defaults = (defaults || []).filter(isValid).map(slim);
    const stored = read(KEY_STATIONS, null);
    if (!Array.isArray(stored)) {
      if (defaults.length) saveStations(defaults);
      return defaults;
    }
    const list = stored.filter(isValid).map(slim);
    const deleted = read(KEY_DELETED, []);
    const byId = {};
    list.forEach(function (s) { byId[s.id] = s; });
    let changed = false;
    defaults.forEach(function (d) {
      const own = byId[d.id];
      if (own) {
        if (own.source === "default") {
          ["name", "streamUrl", "codec", "bitrate", "logo"].forEach(function (f) {
            if (own[f] !== d[f]) { own[f] = d[f]; changed = true; }
          });
          if (JSON.stringify(own.nowPlaying || null) !== JSON.stringify(d.nowPlaying || null)) {
            if (d.nowPlaying) own.nowPlaying = d.nowPlaying;
            else delete own.nowPlaying;
            changed = true;
          }
        }
      } else if (deleted.indexOf(d.id) === -1) {
        list.push(d);
        changed = true;
      }
    });
    if (changed) saveStations(list);
    return list;
  }

  function saveStations(list) {
    return write(KEY_STATIONS, list.map(slim));
  }

  function markDeleted(id) {
    const deleted = read(KEY_DELETED, []);
    if (deleted.indexOf(id) === -1) {
      deleted.push(id);
      write(KEY_DELETED, deleted);
    }
  }

  function unmarkDeleted(id) {
    const deleted = read(KEY_DELETED, []);
    const i = deleted.indexOf(id);
    if (i !== -1) {
      deleted.splice(i, 1);
      write(KEY_DELETED, deleted);
    }
  }

  function getSettings() {
    return Object.assign({}, DEFAULT_SETTINGS, read(KEY_SETTINGS, {}));
  }

  function saveSettings(s) {
    return write(KEY_SETTINGS, s);
  }

  function getLastStationId() {
    return read(KEY_LAST, null);
  }

  function setLastStationId(id) {
    if (id) write(KEY_LAST, id); else remove(KEY_LAST);
  }

  function getLifecycle() {
    return read(KEY_LIFECYCLE, []);
  }

  function pushLifecycle(entry, max) {
    const log = getLifecycle();
    log.push(entry);
    while (log.length > max) log.shift();
    write(KEY_LIFECYCLE, log);
  }

  function resetAll() {
    [KEY_STATIONS, KEY_DELETED, KEY_LAST, KEY_SETTINGS, KEY_LIFECYCLE].forEach(remove);
  }

  return {
    isAvailable: function () { return available; },
    slim: slim,
    loadStations: loadStations,
    saveStations: saveStations,
    markDeleted: markDeleted,
    unmarkDeleted: unmarkDeleted,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getLastStationId: getLastStationId,
    setLastStationId: setLastStationId,
    getLifecycle: getLifecycle,
    pushLifecycle: pushLifecycle,
    resetAll: resetAll
  };
})();
