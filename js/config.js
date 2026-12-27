/* Radiokastl – zentrale Konfiguration.
 * Versionsnummer bei jeder Änderung erhöhen (./bump-version.sh <neu>),
 * damit der TV-Browser keine alten Dateien aus dem Cache verwendet. */
var RK = window.RK || {};
window.RK = RK;

RK.config = {
  VERSION: "1.0.2",

  DEFAULT_STATIONS_URL: "data/stations.default.json",

  API_DISCOVERY_URL: "https://all.api.radio-browser.info/json/servers",
  API_FALLBACK_SERVERS: ["de1", "nl1", "at1", "fi1"],
  API_TIMEOUT_MS: 5000,
  SEARCH_PAGE_SIZE: 30,
  TAG_LIMIT: 60,
  ALLOWED_CODECS: ["MP3", "AAC", "AAC+"],
  DEFAULT_COUNTRY: "AT",
  SEARCH_DEBOUNCE_MS: 1200,

  // Titelanzeige (Abschnitt 15 im Plan): nur ORF-Audio-API, nur gemessene Sendercodes
  NOWPLAYING_ORF_URL: "https://audioapi.orf.at/{station}/api/json/current/live",
  NOWPLAYING_ORF_STATIONS: ["oe3", "fm4"],
  NOWPLAYING_POLL_MS: 30000,
  NOWPLAYING_TICK_MS: 5000,

  CONNECT_TIMEOUT_MS: 10000,
  STALL_TIMEOUT_MS: 10000,
  RETRY_DELAYS_MS: [2000, 5000, 10000],

  IDLE_AFTER_MS: 2 * 60 * 1000,
  IDLE_DRIFT_MS: 20000,

  TOAST_MS: 3000,
  DEBUG_LOG_SIZE: 30,
  LIFECYCLE_LOG_SIZE: 60
};
