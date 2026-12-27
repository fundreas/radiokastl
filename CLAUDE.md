# Radiokastl – Regeln für Claude Code

Web-App für Internetradio auf einem Hisense-TV mit VIDAA OS, gehostet auf GitHub Pages.
Vollständiger Plan: `vidaa-radio-plan.md`. Messergebnisse vom echten TV: `docs/tv-findings.md`.

## Technische Leitplanken

- Reines HTML, CSS und JavaScript. Keine Abhängigkeiten, kein Framework, kein Bundler, kein Build-Schritt.
- **JS-Niveau ES2017**: `const`/`let`, Arrow-Functions, `async`/`await`, `fetch` sind erlaubt.
  **Verboten**: `?.`, `??`, Objekt-Spread `{...x}`, `catch {}` ohne Variable, `Promise.prototype.finally`,
  `Array.prototype.flat`, `replaceAll`, ES-Module. Nur klassische `<script>`-Tags; die Module hängen sich an das globale `RK`.
- CSS ohne Flexbox-`gap`, `inset`, `aspect-ratio`, `backdrop-filter` (alte Chromium-Versionen am TV).
- Inline-Skripte in `index.html` und `spike.html` sind **ES5**, damit Fehleranzeige und Spike auch auf alten Engines laufen.
- Ein einziges `<audio>`-Element, **ohne** `crossorigin`-Attribut.
- `localStorage` nur über `js/storage.js`, jeder Zugriff in `try/catch`, nur nötige Felder speichern.
- Für 1280×720 entwerfen, mit `vh`/`vw` skalieren (Basis: `html { font-size: 3.4vh }`), 5 % Rand (Overscan), Schrift ≥ 3vh.
- Nur relative Pfade (GitHub-Projektseite liegt unter `/<repo>/`).
- Tastencodes ausschließlich in `js/keys.js`. Eigener Fokus-Manager (`js/focus.js`), Klasse `.focused`.
- Alles zusätzlich per Maus/Zeiger klickbar (Lesezeichen-Modus im TV-Browser).
- Cache: Bei jeder Änderung Version erhöhen: `./bump-version.sh 1.0.1` (ändert `js/config.js` und alle `?v=` in `index.html`).

## CORS- und Mixed-Content-Regeln (hart, nicht verhandelbar)

1. Streams **nur** über `<audio src>` abspielen. Niemals Streams per `fetch`/XHR laden, kein Web Audio API, kein Visualizer.
2. **Nur HTTPS-Streams.** Suche mit `is_https=true` und zusätzlich prüfen, dass `url_resolved` mit `https://` beginnt.
3. **Nur direkte MP3- oder AAC-Streams.** Kein HLS (`.m3u8`), keine Playlist-Dateien (`.m3u`, `.pls`) als `src`.
4. **Einzige API: Radio Browser** (`*.api.radio-browser.info`), nur einfache GET-Requests **ohne eigene Header** (kein Preflight, auch kein `User-Agent`).
   **Zusätzlich erlaubt:** Titeldaten von `audioapi.orf.at` bzw. den dort verlinkten ORF-Hosts, nur einfache GET-Requests ohne eigene Header.
5. Senderlogos nur per `<img>`, nur HTTPS, bei Ladefehler Kachel mit Anfangsbuchstaben.
6. Keine Titelanzeige aus dem Stream (ICY-Metadaten sind ohne `fetch` nicht lesbar). Titel aus einer Sender-API nach Regel 4 (ORF) sind erlaubt, aus dem Stream nicht.
7. **Kein CORS-Proxy, kein Drittservice als Umweg** – auch nicht „nur zum Testen“.

Fällt ein Sender durch eine dieser Regeln, wird er in der Suche nicht angezeigt bzw. beim Abspielen als „nicht abspielbar“ markiert.

## Struktur

```
index.html            App (lädt css/app.css und js/*.js mit ?v=<version>)
spike.html            Phase-0-Testseite für den TV (eigenständig, ES5)
js/config.js          Version, API-Fallback-Server, Timeouts
js/keys.js            Tastencodes → Aktionen
js/storage.js         localStorage (Sender, gelöschte IDs, letzter Sender, Einstellungen, Lifecycle-Log)
js/player.js          <audio>, Zustände, Retry 2/5/10 s, MediaSession
js/api.js             Radio Browser: Serverwahl, Fallback, Timeout, Filter
js/nowplaying.js      Titelanzeige: ORF-Audio-API für Ö3/FM4, nur solange der Sender spielt
js/focus.js           Layer-Stack für Tasten, .focused, Scrollen
js/ui-dialog.js       RK.ui: Logo-Kachel, Toast, Bestätigungsdialog, Auswahlliste
js/ui-main.js         Hauptscreen
js/ui-search.js       Such-Overlay mit Bildschirmtastatur
js/debug.js           Debug-Overlay (Blau)
js/app.js             Start, Senderliste, globale Tasten, Inaktivität
data/stations.default.json  Vorbelegte Sender
```

## Prüfen

Keine automatischen Tests in v1. Lokal: `python3 -m http.server 8080`, Browser auf 1280×720, PC-Tasten laut README.
Manuelle TV-Checkliste in `README.md`.
