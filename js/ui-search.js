/* Such-Overlay (Grün): Filter Land, Genre, Name (Bildschirmtastatur ohne <input>),
 * Trefferliste mit Probehören (OK) und Hinzufügen (Rechts, dann OK). */
var RK = window.RK || {};
window.RK = RK;

RK.search = (function () {
  const A = RK.keys.A;
  const cfg = RK.config;

  // Bildschirmtastatur: Zeilen mit Tasten, span = Breite in Spalten (8 Spalten)
  const KBD = [
    "ABCDEFGH", "IJKLMNOP", "QRSTUVWX", "YZÄÖÜ123", "4567890-"
  ].map(function (row) {
    return row.split("").map(function (ch) { return { label: ch, value: ch, span: 1 }; });
  });
  KBD.push([
    { label: "Leer", value: "SPACE", span: 2 },
    { label: "Löschen", value: "DEL", span: 2 },
    { label: "Leeren", value: "CLEAR", span: 2 },
    { label: "Suchen", value: "GO", span: 2 }
  ]);
  // Startspalte jeder Taste berechnen
  KBD.forEach(function (row) {
    let col = 0;
    row.forEach(function (k) { k.col = col; col += k.span; });
  });

  const FILTERS = ["country", "tag", "name"];

  const S = {
    built: false,
    open: false,
    country: cfg.DEFAULT_COUNTRY,
    tag: "",
    name: "",
    countries: null,
    tags: null,
    results: [],
    offset: 0,
    hasMore: false,
    loading: false,
    error: "",
    searched: false,
    req: 0,
    zone: "filters",       // "filters" | "kbd" | "results"
    leftZone: "filters",   // wohin „Links“ aus der Trefferliste zurückführt
    fIndex: 0,
    kRow: 0,
    kIdx: 0,
    kCol: 0,               // bevorzugte Spalte beim Wechsel zwischen Tastaturzeilen
    rIndex: 0,
    rSub: 0                // 0 = Zeile (Probehören), 1 = Hinzufügen
  };

  let root, filterNodes = {}, kbdNodes = [], resultsEl, statusEl, resultNodes = [];
  let debounceTimer = null;
  let regionNames = null;

  try {
    if (window.Intl && typeof window.Intl.DisplayNames === "function") {
      regionNames = new window.Intl.DisplayNames(["de"], { type: "region" });
    }
  } catch (e) { regionNames = null; }

  function countryName(code, fallback) {
    if (!code) return "Alle Länder";
    if (regionNames) {
      try { return regionNames.of(code); } catch (e) { /* weiter */ }
    }
    if (code === "AT") return "Österreich";
    return fallback || code;
  }

  /* ---------- Aufbau ---------- */

  function build() {
    const el = RK.ui.el;
    root = document.getElementById("search");
    root.innerHTML = "";

    const head = el("div", "search-head");
    head.appendChild(el("h1", "search-title", "Sender suchen"));
    const close = el("div", "btn btn-small search-close", "Schließen");
    close.onclick = function () { api.close(); };
    head.appendChild(close);
    root.appendChild(head);

    const body = el("div", "search-body");
    const left = el("div", "search-left");
    const labels = { country: "Land", tag: "Genre", name: "Name" };
    FILTERS.forEach(function (f, i) {
      const row = el("div", "filter");
      row.appendChild(el("span", "filter-label", labels[f]));
      const val = el("span", "filter-value");
      row.appendChild(val);
      row.onclick = function () { S.zone = "filters"; S.fIndex = i; activateFilter(); renderFocus(); };
      row.onmouseenter = function () { if (isTop()) { S.zone = "filters"; S.fIndex = i; renderFocus(); } };
      left.appendChild(row);
      filterNodes[f] = { row: row, value: val };
    });

    const kbd = el("div", "kbd");
    KBD.forEach(function (rowDef, r) {
      const row = el("div", "kbd-row");
      kbdNodes[r] = [];
      rowDef.forEach(function (k, i) {
        const key = el("div", "kbd-key" + (k.span > 1 ? " kbd-wide" : ""), k.label);
        key.style.gridColumn = (k.col + 1) + " / span " + k.span;
        key.onclick = function () { S.zone = "kbd"; S.kRow = r; S.kIdx = i; S.kCol = k.col; pressKey(k); renderFocus(); };
        key.onmouseenter = function () { if (isTop()) { S.zone = "kbd"; S.kRow = r; S.kIdx = i; S.kCol = k.col; renderFocus(); } };
        row.appendChild(key);
        kbdNodes[r][i] = key;
      });
      kbd.appendChild(row);
    });
    left.appendChild(kbd);
    body.appendChild(left);

    const right = el("div", "search-right");
    statusEl = el("div", "results-status");
    resultsEl = el("div", "results");
    right.appendChild(statusEl);
    right.appendChild(resultsEl);
    body.appendChild(right);
    root.appendChild(body);

    root.appendChild(el("div", "search-hint",
      "OK: Probehören · Rechts: Hinzufügen · Zurück: Schließen"));

    S.built = true;
  }

  function isTop() {
    return RK.focus.top() === layer;
  }

  /* ---------- Rendering ---------- */

  function renderFilters() {
    let countryLabel = countryName(S.country);
    if (S.countries) {
      for (let i = 0; i < S.countries.length; i++) {
        if (S.countries[i].code === S.country) { countryLabel = countryName(S.country, S.countries[i].name); break; }
      }
    }
    filterNodes.country.value.textContent = countryLabel;
    filterNodes.tag.value.textContent = S.tag || "Alle Genres";
    filterNodes.name.value.textContent = S.name;
    filterNodes.name.value.classList.toggle("empty", !S.name);
    filterNodes.name.row.classList.toggle("typing", S.zone === "kbd");
  }

  function renderResults() {
    resultsEl.innerHTML = "";
    resultNodes = [];

    if (S.loading && !S.results.length) statusEl.textContent = "Suche läuft …";
    else if (S.error) statusEl.textContent = S.error;
    else if (!S.searched) statusEl.textContent = "";
    else if (!S.results.length) statusEl.textContent = "Keine abspielbaren Treffer (nur HTTPS, MP3/AAC)";
    else statusEl.textContent = S.results.length + " Treffer" + (S.loading ? " · lädt …" : "");
    statusEl.classList.toggle("error", !!S.error);

    S.results.forEach(function (s, i) {
      const row = RK.ui.el("div", "result");
      row.appendChild(RK.ui.logo(s, "logo-sm"));
      const text = RK.ui.el("div", "result-text");
      text.appendChild(RK.ui.el("div", "result-name", s.name));
      text.appendChild(RK.ui.el("div", "result-meta", RK.ui.meta(s)));
      row.appendChild(text);
      row.appendChild(RK.ui.el("span", "result-playing"));
      const inList = RK.app.indexOfStation(s) !== -1;
      const add = RK.ui.el("div", "result-add" + (inList ? " added" : ""), inList ? "In der Liste" : "+ Hinzufügen");
      row.appendChild(add);
      row.onclick = function () { S.zone = "results"; S.rIndex = i; S.rSub = 0; preview(); renderFocus(); };
      row.onmouseenter = function () { if (isTop()) { S.zone = "results"; S.rIndex = i; S.rSub = 0; renderFocus(); } };
      add.onclick = function (ev) { ev.stopPropagation(); S.zone = "results"; S.rIndex = i; S.rSub = 1; addCurrent(); renderFocus(); };
      add.onmouseenter = function () { if (isTop()) { S.zone = "results"; S.rIndex = i; S.rSub = 1; renderFocus(); } };
      resultsEl.appendChild(row);
      resultNodes.push({ type: "station", row: row, add: add, station: s });
    });

    let extra = null;
    if (S.error) extra = { type: "retry", label: "Erneut versuchen" };
    else if (S.hasMore && !S.loading) extra = { type: "more", label: "Mehr laden" };
    if (extra) {
      const row = RK.ui.el("div", "result result-extra", extra.label);
      const i = resultNodes.length;
      row.onclick = function () { S.zone = "results"; S.rIndex = i; S.rSub = 0; activateResult(); };
      row.onmouseenter = function () { if (isTop()) { S.zone = "results"; S.rIndex = i; S.rSub = 0; renderFocus(); } };
      resultsEl.appendChild(row);
      resultNodes.push({ type: extra.type, row: row });
    }

    if (S.zone === "results" && !resultNodes.length) S.zone = S.leftZone;
    updatePlaying();
    renderFocus();
  }

  // „Läuft“-Markierung ohne Neuaufbau der Liste aktualisieren
  function updatePlaying() {
    const cur = RK.player.station;
    const active = RK.player.isActive();
    for (let i = 0; i < resultNodes.length; i++) {
      const n = resultNodes[i];
      if (n.type !== "station") continue;
      const on = !!(cur && active && cur.id === n.station.id);
      n.row.classList.toggle("current", on);
      n.row.querySelector(".result-playing").textContent =
        on ? (RK.player.state === "playing" ? "Läuft" : "Verbinde …") : "";
    }
  }

  function renderFocus() {
    if (!S.built) return;
    renderFilters();
    let target = null;
    if (S.zone === "filters") {
      target = filterNodes[FILTERS[S.fIndex]].row;
    } else if (S.zone === "kbd") {
      target = kbdNodes[S.kRow][S.kIdx];
    } else if (S.zone === "results") {
      S.rIndex = RK.focus.clamp(S.rIndex, resultNodes.length);
      const n = resultNodes[S.rIndex];
      if (n) {
        if (n.type !== "station") S.rSub = 0;
        target = S.rSub === 1 ? n.add : n.row;
      }
    }
    for (let i = 0; i < resultNodes.length; i++) {
      resultNodes[i].row.classList.toggle("row-active", S.zone === "results" && i === S.rIndex && S.rSub === 1);
    }
    RK.focus.mark(root, target);
    if (target && S.zone === "results" && S.rSub === 1) RK.focus.ensureVisible(resultNodes[S.rIndex].row);
  }

  /* ---------- Suche ---------- */

  async function runSearch(append) {
    const my = ++S.req;
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
    if (!append) {
      S.offset = 0;
      S.results = [];
      S.hasMore = false;
      if (S.zone === "results") { S.zone = S.leftZone; }
      S.rIndex = 0;
    }
    S.loading = true;
    S.error = "";
    renderResults();
    const firstNew = S.results.length;
    try {
      const r = await RK.api.search({ name: S.name.trim(), countrycode: S.country, tag: S.tag, offset: S.offset });
      if (my !== S.req) return;
      const seen = {};
      S.results.forEach(function (s) { seen[s.id] = true; });
      r.stations.forEach(function (s) {
        if (!seen[s.id]) { seen[s.id] = true; S.results.push(s); }
      });
      S.offset += r.rawCount;
      S.hasMore = r.hasMore;
      if (append) S.rIndex = Math.min(firstNew, S.results.length - 1);
    } catch (e) {
      if (my !== S.req) return;
      S.error = "Radio Browser nicht erreichbar (" + (e && e.message ? e.message : e) + ")";
    }
    S.loading = false;
    S.searched = true;
    renderResults();
  }

  function scheduleSearch() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () { debounceTimer = null; runSearch(false); }, cfg.SEARCH_DEBOUNCE_MS);
  }

  function loadLists() {
    if (!S.countries) {
      RK.api.countries().then(function (list) {
        S.countries = list;
        renderFilters();
      }, function (e) {
        if (RK.debug) RK.debug.log("api", "Länderliste: " + e.message);
      });
    }
    if (!S.tags) {
      RK.api.tags().then(function (list) {
        S.tags = list;
      }, function (e) {
        if (RK.debug) RK.debug.log("api", "Genreliste: " + e.message);
      });
    }
  }

  /* ---------- Aktionen ---------- */

  function activateFilter() {
    const f = FILTERS[S.fIndex];
    if (f === "country") chooseCountry();
    else if (f === "tag") chooseTag();
    else { S.zone = "kbd"; S.kRow = 0; S.kIdx = 0; S.kCol = 0; renderFocus(); }
  }

  function chooseCountry() {
    const items = [{ label: countryName("AT"), sub: "", value: "AT" }, { label: "Alle Länder", sub: "", value: "" }];
    (S.countries || []).forEach(function (c) {
      if (c.code !== "AT") items.push({ label: countryName(c.code, c.name), sub: String(c.count), value: c.code });
    });
    if (!S.countries) {
      ["DE", "CH", "IT", "GB", "US", "FR"].forEach(function (c) { items.push({ label: countryName(c), sub: "", value: c }); });
    }
    RK.ui.pick({ title: "Land wählen", items: items, selected: S.country }).then(function (v) {
      if (v === undefined || v === S.country) return;
      S.country = v;
      runSearch(false);
    });
  }

  function chooseTag() {
    const items = [{ label: "Alle Genres", sub: "", value: "" }];
    (S.tags || []).forEach(function (t) { items.push({ label: t.name, sub: String(t.count), value: t.name }); });
    RK.ui.pick({ title: "Genre wählen", items: items, selected: S.tag }).then(function (v) {
      if (v === undefined || v === S.tag) return;
      S.tag = v;
      runSearch(false);
    });
  }

  function pressKey(k) {
    if (k.value === "GO") { runSearch(false); return; }
    if (k.value === "SPACE") S.name += " ";
    else if (k.value === "DEL") S.name = S.name.slice(0, -1);
    else if (k.value === "CLEAR") S.name = "";
    else if (S.name.length < 40) S.name += k.value;
    renderFilters();
    scheduleSearch();
  }

  function preview() {
    const n = resultNodes[S.rIndex];
    if (!n || n.type !== "station") return;
    RK.app.activate(n.station);
  }

  function addCurrent() {
    const n = resultNodes[S.rIndex];
    if (!n || n.type !== "station") return;
    if (RK.app.addStation(n.station)) {
      RK.ui.toast("„" + n.station.name + "“ hinzugefügt");
    } else {
      RK.ui.toast("„" + n.station.name + "“ ist schon in der Liste");
    }
    renderResults();
  }

  function activateResult() {
    const n = resultNodes[S.rIndex];
    if (!n) return;
    if (n.type === "more") runSearch(true);
    else if (n.type === "retry") runSearch(false);
    else if (S.rSub === 1) addCurrent();
    else preview();
  }

  /* ---------- Tasten ---------- */

  function moveKbd(dRow, dCol) {
    if (dCol) {
      const row = KBD[S.kRow];
      const to = S.kIdx + dCol;
      if (to < 0) return false;
      if (to >= row.length) return false;
      S.kIdx = to;
      S.kCol = row[to].col;
      return true;
    }
    const r = S.kRow + dRow;
    if (r < 0 || r >= KBD.length) return false;
    const row = KBD[r];
    let idx = row.length - 1;
    for (let i = 0; i < row.length; i++) {
      if (S.kCol >= row[i].col && S.kCol < row[i].col + row[i].span) { idx = i; break; }
    }
    S.kRow = r;
    S.kIdx = idx;
    return true;
  }

  function goResults() {
    if (!resultNodes.length) return;
    S.leftZone = S.zone;
    S.zone = "results";
    S.rSub = 0;
  }

  function onKey(action) {
    if (action === A.BACK || action === A.GREEN) { api.close(); return true; }

    if (S.zone === "filters") {
      switch (action) {
        case A.UP: if (S.fIndex > 0) S.fIndex--; break;
        case A.DOWN:
          if (S.fIndex < FILTERS.length - 1) S.fIndex++;
          else { S.zone = "kbd"; S.kRow = 0; S.kIdx = Math.min(S.kIdx, KBD[0].length - 1); S.kCol = KBD[0][S.kIdx].col; }
          break;
        case A.RIGHT: goResults(); break;
        case A.LEFT: break;
        case A.OK: activateFilter(); return true;
        default: return swallow(action);
      }
      renderFocus();
      return true;
    }

    if (S.zone === "kbd") {
      switch (action) {
        case A.UP:
          if (!moveKbd(-1, 0)) { S.zone = "filters"; S.fIndex = FILTERS.length - 1; }
          break;
        case A.DOWN: moveKbd(1, 0); break;
        case A.LEFT: moveKbd(0, -1); break;
        case A.RIGHT: if (!moveKbd(0, 1)) goResults(); break;
        case A.OK: pressKey(KBD[S.kRow][S.kIdx]); break;
        default: return swallow(action);
      }
      renderFocus();
      return true;
    }

    // Trefferliste
    const n = resultNodes.length;
    switch (action) {
      case A.UP:
        if (S.rIndex > 0) S.rIndex--;
        if (resultNodes[S.rIndex] && resultNodes[S.rIndex].type !== "station") S.rSub = 0;
        break;
      case A.DOWN:
        if (S.rIndex < n - 1) S.rIndex++;
        if (resultNodes[S.rIndex] && resultNodes[S.rIndex].type !== "station") S.rSub = 0;
        break;
      case A.RIGHT:
        if (resultNodes[S.rIndex] && resultNodes[S.rIndex].type === "station") S.rSub = 1;
        break;
      case A.LEFT:
        if (S.rSub === 1) S.rSub = 0;
        else S.zone = S.leftZone;
        break;
      case A.OK: activateResult(); break;
      default: return swallow(action);
    }
    renderFocus();
    return true;
  }

  // Farbtasten im Overlay schlucken, Medientasten an die App durchlassen
  function swallow(action) {
    return action === A.RED || action === A.YELLOW;
  }

  const layer = {
    name: "search",
    onKey: onKey,
    onResume: function () { renderFocus(); }
  };

  const api = {
    open: function () {
      if (S.open) return;
      if (!S.built) build();
      S.open = true;
      root.classList.remove("hidden");
      RK.focus.push(layer);
      loadLists();
      if (!S.searched && !S.loading) runSearch(false);
      else renderResults();
    },
    close: function () {
      if (!S.open) return;
      S.open = false;
      if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
      root.classList.add("hidden");
      RK.focus.pop(layer);
    },
    isOpen: function () { return S.open; },
    // Bei Player-Änderungen die „Läuft“-Markierung aktualisieren
    refresh: function () { if (S.built) updatePlaying(); }
  };

  return api;
})();
