# Plan: Radio-Web-App für VIDAA (Hisense TV)

Stand: 27.12.2026 · Zielgerät: Hisense 55U7… Pro mit VIDAA OS · Hosting: GitHub Pages · Umsetzung: Claude Code

## 1. Ziel

Eine schlanke Web-App, die Internetradio am Fernseher abspielt und komplett mit der Fernbedienung bedient wird.

Muss:

- Senderliste, zwischen Sendern schnell wechseln
- Steuerung per Fernbedienung: Pfeiltasten, Enter, Play, Pause, Stop, nächster/vorheriger Sender
- Vorbelegte Sender: Hitradio Ö3, Kronehit, Antenne Wien, FM4
- Weitere Sender hinzufügen und entfernen, Liste bleibt gespeichert

Soll (wenn technisch möglich):

- Sender suchen nach Land, Genre und Name und zur Liste hinzufügen
- Radio läuft weiter, wenn man die App verlässt (nur falls VIDAA das zulässt, keine Hacks)

Nicht-Ziele (v1):

- Kein Backend, keine Serverfunktionen, kein CORS-Proxy
- Kein HLS, keine „Now Playing"-Titelanzeige (beides scheitert an CORS, siehe Abschnitt 3)
- Kein Framework, kein Build-Schritt, keine Accounts

## 2. Technische Leitplanken

| Thema | Entscheidung |
|---|---|
| Stack | Reines HTML, CSS und JavaScript, keine Abhängigkeiten, kein Bundler |
| JS-Niveau | ES2017 (async/await, fetch, const/let). Kein `?.`, kein `??`, keine ES-Module, klassische `<script>`-Tags. Grund: Die Browser-Engine des TVs ist unbekannt; die offizielle VIDAA-Doku von 2020 nennt Chromium 47 bis 77 je nach Chipsatz |
| Audio | Ein einziges `<audio>`-Element, ohne `crossorigin`-Attribut |
| Speicher | `localStorage` (laut VIDAA-Doku unterstützt, aber knapp: nur nötige Felder speichern) |
| Auflösung | Für 1280×720 entwerfen, mit `vw`/`vh` auf 1920×1080 skalieren, Viewport-Meta setzen |
| Deployment | GitHub Pages direkt aus `main` (Root), `.nojekyll`, nur relative Pfade (Projektseite liegt unter `/<repo>/`) |

## 3. CORS- und Mixed-Content-Regeln (hart, nicht verhandelbar)

Die App läuft auf `https://<user>.github.io`. Daraus folgen diese Regeln:

1. **Streams nur über `<audio src>` abspielen.** Das braucht kein CORS. Niemals Streams per `fetch`/XHR laden, kein Web Audio API (braucht CORS und ist laut VIDAA-Doku ohnehin nicht unterstützt), kein Visualizer.
2. **Nur HTTPS-Streams.** HTTP-Streams auf einer HTTPS-Seite sind Mixed Content und werden blockiert. Bei der Suche `is_https=true` setzen und zusätzlich prüfen, dass `url_resolved` mit `https://` beginnt.
3. **Nur direkte MP3- oder AAC-Streams.** Kein HLS (`.m3u8`): hls.js müsste Playlists und Segmente per `fetch` laden und braucht dafür CORS-Header der Sender. Keine Playlist-Dateien (`.m3u`, `.pls`) als `src`, immer die aufgelöste Stream-URL.
4. **Einzige API: Radio Browser** (`*.api.radio-browser.info`), aufgerufen als einfacher GET ohne eigene Header. Eigene Header (auch `User-Agent`) würden einen Preflight auslösen und sind zu vermeiden. Ob die API die CORS-Header am TV tatsächlich liefert, wird in Phase 0 geprüft. **Zusätzlich erlaubt:** Titeldaten von `audioapi.orf.at` bzw. den dort verlinkten ORF-Hosts, nur einfache GET-Requests ohne eigene Header (Abschnitt 15, Stufe A).
5. **Senderlogos nur per `<img>`** (kein CORS nötig), nur HTTPS, bei Ladefehler Kachel mit Anfangsbuchstaben.
6. **Keine Titelanzeige aus dem Stream.** ICY-Metadaten sind im Browser nicht lesbar, ohne den Stream per `fetch` zu öffnen. Titel aus einer Sender-API nach Regel 4 (ORF) sind erlaubt, aus dem Stream nicht.
7. **Kein CORS-Proxy und kein Drittservice als Umweg**, auch nicht „nur zum Testen".

Fällt ein Sender durch eine dieser Regeln, wird er in der Suche nicht angezeigt bzw. beim Abspielen als „nicht abspielbar" markiert.

## 4. Senderquelle: Radio Browser

Radio Browser ist eine Community-Datenbank für Internetradio, ohne API-Key und ohne Registrierung. Annahme: Das ist dieselbe Quelle wie im Dobby-Projekt. Falls Dobby eine andere Quelle oder bereits geprüfte Stream-URLs hat, diese übernehmen und Abschnitt 5 damit befüllen.

Serverwahl:

- Beim Start `GET https://all.api.radio-browser.info/json/servers` versuchen und einen Server zufällig wählen.
- Fallback-Liste fest im Code: `de1`, `nl1`, `at1`, `fi1` (jeweils `https://<name>.api.radio-browser.info`). Bei Fehler oder Timeout (5 s) den nächsten probieren.
- Antworten der API sind bis zu 10 Minuten gecacht, das ist für uns egal.

Verwendete Endpunkte (Parameter gegen die API-Referenz prüfen, die jeder Server unter seiner Root-URL ausliefert):

| Zweck | Aufruf |
|---|---|
| Suche | `/json/stations/search?name=…&countrycode=AT&tag=…&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=30&offset=0` |
| Länderliste | `/json/countries?order=stationcount&reverse=true&hidebroken=true` |
| Genreliste | `/json/tags?order=stationcount&reverse=true&hidebroken=true&limit=60` |
| Klick zählen (optional, fair gegenüber dem Projekt) | `/json/url/<stationuuid>` beim Abspielen eines Radio-Browser-Senders |

Clientseitiger Filter auf jedes Suchergebnis: `url_resolved` beginnt mit `https://`, `hls == 0`, `codec` ist `MP3`, `AAC` oder `AAC+`, `lastcheckok == 1`.

## 5. Vorbelegte Sender

Liegen in `data/stations.default.json` im Repo. Vorteil: Sender lassen sich auch am PC per Commit ergänzen, ohne am TV zu tippen.

| Sender | Stream-URL (Kandidat) | Status |
|---|---|---|
| Hitradio Ö3 | `https://orf-live.ors-shoutcast.at/oe3-q2a` (MP3 192 kbit/s) | in Phase 0 prüfen |
| FM4 | `https://orf-live.ors-shoutcast.at/fm4-q2a` (MP3 192 kbit/s) | in Phase 0 prüfen |
| Kronehit | `https://onair.krone.at/kronehit.mp3` (MP3 128 kbit/s) | in Phase 0 prüfen |
| Antenne Wien | offen | Sender heißt in den Verzeichnissen heute vermutlich „Antenne Österreich"; über die Radio-Browser-Suche (`countrycode=AT`, `name=antenne`) den richtigen HTTPS-Stream ermitteln |

Die URLs sind nicht live verifiziert. Prüfung pro URL: `curl -sI <url>` muss Status 200 und `Content-Type: audio/mpeg` oder `audio/aac` liefern, ohne Weiterleitung auf `http://`.

## 6. Datenmodell (localStorage)

```js
// Key: "radio.stations.v1"
[
  {
    "id": "oe3",                 // eigene ID oder stationuuid
    "name": "Hitradio Ö3",
    "streamUrl": "https://…",
    "codec": "MP3",
    "bitrate": 192,
    "country": "AT",
    "tags": ["pop"],
    "logo": "https://…",         // optional
    "source": "default",         // "default" | "radiobrowser"
    "nowPlaying": { "type": "orf", "station": "oe3" }  // optional, Titelquelle (Abschnitt 15)
  }
]
// Key: "radio.lastStationId"  → zuletzt gespielter Sender
// Key: "radio.settings.v1"    → { "autoplayOnStart": true }
```

Beim ersten Start wird `stations.default.json` in den localStorage kopiert. Kommen später neue Default-Sender dazu, werden sie anhand der `id` ergänzt, ohne vom Nutzer gelöschte wieder einzufügen (Liste gelöschter IDs mitführen). Jeder Zugriff auf `localStorage` in `try/catch`.

## 7. Bedienung mit der Fernbedienung

Tastencodes laut offizieller VIDAA-Web-App-Doku, Abfrage über `document.addEventListener("keydown", …)` mit `ev.keyCode` und `ev.preventDefault()`:

| Taste | keyCode | Aktion in der App | Tastatur am PC (Dev) |
|---|---|---|---|
| Hoch / Runter | 38 / 40 | Fokus in Liste bewegen | Pfeiltasten |
| Links / Rechts | 37 / 39 | Zwischen Bereichen wechseln (Liste, Aktionen) | Pfeiltasten |
| OK / Enter | 13 | Fokussierten Sender abspielen bzw. Aktion ausführen | Enter |
| 2 / 8 | 50 / 56 | Wie Hoch / Runter (Ziffern als Steuerkreuz, Abschnitt 16) | 2 / 8 (Nummernblock 98 / 104) |
| 4 / 6 | 52 / 54 | Wie Links / Rechts | 4 / 6 (Nummernblock 100 / 102) |
| 5 | 53 | Wie OK | 5 (Nummernblock 101) |
| Zurück | 8 | Overlay schließen; auf dem Hauptscreen: Beenden-Dialog, dann `window.close()` | Backspace / Esc |
| Play | 415 | Abspielen (letzter oder fokussierter Sender) | P |
| Pause | 19 | Pausieren | Leertaste |
| Play/Pause | 463 | Umschalten | Leertaste |
| Stop | 413 | Stoppen und Stream freigeben | S |
| Vorspulen / Zurückspulen | 417 / 412 | Nächster / vorheriger Sender | N / B |
| Kanal + / − | 427 / 428 | Nächster / vorheriger Sender (laut Doku experimentell) | Bild auf / ab |
| Rot | 403 | Fokussierten Sender entfernen (mit Bestätigung) | R |
| Grün | 404 | Sendersuche öffnen | G |
| Gelb | 405 | Sender in der Liste verschieben | Y |
| Blau | 406 | Debug-Overlay ein/aus | D |

Hinweise:

- Die Ziffern 0, 1, 3, 7 und 9 haben keine Funktion (außer den Debug-Zusatztasten 9/0 bei offenem Debug-Overlay). Die Ziffern-Codes sind am TV noch nicht gemessen.
- Die Exit-Taste wird vom System abgefangen und kommt nie in der App an. Lautstärke regelt der TV selbst.
- Die tatsächlichen Codes der Fernbedienung in Phase 0 mitloggen und die Tabelle korrigieren. Alle Codes zentral in `js/keys.js`.
- Eigener Fokus-Manager (Index pro Screen, CSS-Klasse `.focused`), nicht auf Tab-Fokus des Browsers verlassen.
- Zusätzlich alle Elemente groß und klickbar machen: Wird die App nur als Lesezeichen im TV-Browser geöffnet, steuert die Fernbedienung dort unter Umständen einen Mauszeiger statt Tastenevents zu senden.

Player-Verhalten:

- Play: `audio.src = streamUrl; audio.play()`. Das Promise von `play()` abfangen (Autoplay-Sperre → Hinweis „OK drücken").
- Pause: `audio.pause()`. Beim Fortsetzen den Stream neu laden, damit man wieder live ist, statt gepufferte alte Daten zu hören.
- Stop und Senderwechsel: `audio.pause(); audio.removeAttribute("src"); audio.load()` (Freigabe laut VIDAA-Doku), erst dann neuen Sender setzen.
- Fehler (`error`, `stalled`, 10 s kein `playing`): bis zu 3 Wiederholungen mit Wartezeit 2/5/10 s, danach Status „Sender nicht erreichbar".
- Statusanzeige: Verbinden, Läuft, Pausiert, Gestoppt, Fehler.

## 8. Oberfläche

Drei Screens bzw. Overlays, dunkles Design, alles mit 5 % Rand zum Bildschirmrand (Overscan), Schrift mindestens 3vh.

1. **Hauptscreen:** links die Senderliste (Logo, Name, kleiner Zusatz wie „MP3 192"), rechts „Läuft gerade" mit großem Logo, Sendername und Status. Unten eine Leiste mit der Tastenbelegung der Farbtasten.
2. **Suche (Grün):** drei Filterzeilen Land, Genre, Name, darunter die Trefferliste.
   - Land: Auswahlliste, Österreich vorausgewählt, danach Länder nach Senderanzahl.
   - Genre: Auswahlliste der häufigsten Tags.
   - Name: eigene Bildschirmtastatur als Raster (A–Z, 0–9, Leerzeichen, Löschen), mit Pfeiltasten bedienbar. Kein `<input>`-Feld, die VIDAA-Doku rät davon ab.
   - Treffer: Enter = Probehören, zweite Aktion „Hinzufügen". Bereits vorhandene Sender markieren. „Mehr laden" über `offset`.
3. **Dialoge:** Entfernen bestätigen, App beenden.

Optional: Nach 2 Minuten ohne Tastendruck Anzeige abdunkeln und die Position leicht wandern lassen.

## 9. Weiterlaufen im Hintergrund (nur wenn es geht)

Erwartung: wahrscheinlich nicht möglich. VIDAA-Apps sind Vollbild-Webseiten, und die Doku erwähnt weder Hintergrundwiedergabe noch Lifecycle-Events. Vorgehen:

1. In Phase 0 messen: Stream starten, Home drücken bzw. andere App oder HDMI-Quelle wählen, hören ob der Ton bleibt.
2. Lifecycle-Events (`visibilitychange`, `pagehide`, `blur`, `freeze`) mit Zeitstempel in den localStorage schreiben und beim nächsten Start im Debug-Overlay anzeigen. So sieht man, ob die Seite pausiert oder beendet wurde.
3. Best Effort ohne Hacks: bei `visibilitychange`/`blur` nicht selbst pausieren; `navigator.mediaSession` setzen, falls vorhanden.
4. Ersatz, falls es nicht geht: letzten Sender merken und beim App-Start sofort wieder abspielen, damit das Zurückkehren nur einen Tastendruck kostet.

Ergebnis in `docs/tv-findings.md` festhalten. Geht es nicht, wird das Feature gestrichen und nicht weiter verfolgt.

## 10. Projektstruktur

```
/
├─ index.html
├─ spike.html                  # Testseite für Phase 0
├─ css/app.css
├─ js/
│  ├─ config.js                # Version, API-Fallback-Server, Timeouts
│  ├─ keys.js                  # Tastencodes und Mapping
│  ├─ storage.js               # localStorage-Zugriff
│  ├─ player.js                # Audio-Element, Zustände, Retry
│  ├─ api.js                   # Radio Browser, Serverwahl, Filter
│  ├─ nowplaying.js            # Titelanzeige über die ORF-Audio-API (Abschnitt 15)
│  ├─ focus.js                 # Fokus-Manager
│  ├─ ui-main.js / ui-search.js / ui-dialog.js
│  ├─ debug.js                 # Debug-Overlay
│  └─ app.js                   # Start, Verdrahtung
├─ data/stations.default.json
├─ assets/                     # App-Icons, Platzhalter-Logo
├─ docs/tv-findings.md         # Messergebnisse vom echten TV
├─ .nojekyll
├─ CLAUDE.md                   # Regeln aus Abschnitt 2 und 3 für Claude Code
└─ README.md
```

Cache: Der TV-Browser cacht aggressiv. Alle CSS- und JS-Dateien mit `?v=<version>` einbinden und die Versionsnummer klein im UI anzeigen, damit man am TV sieht, welcher Stand läuft.

## 11. Phasen

### Phase 0: Machbarkeit am echten TV (zuerst!)

`spike.html` auf GitHub Pages deployen, im TV-Browser öffnen, Ergebnisse in `docs/tv-findings.md` eintragen.

- [ ] `navigator.userAgent` anzeigen (Chromium-Version bestimmt das JS-Niveau)
- [ ] Jede gedrückte Taste mit `keyCode` und `key` anzeigen
- [ ] Die Default-Streams abspielen (MP3 und ein AAC-Stream)
- [ ] `fetch` gegen Radio Browser (`/json/servers` und eine Suche): funktioniert CORS?
- [ ] `localStorage` schreiben, TV aus- und einschalten, wieder lesen
- [ ] Hintergrundtest aus Abschnitt 9
- [ ] Am PC: Stream-URLs aus Abschnitt 5 per `curl -sI` prüfen, Antenne Wien auflösen

Entscheidungen danach: JS-Niveau anheben oder nicht, Tastentabelle korrigieren, Hintergrund-Feature ja/nein. Scheitert der Radio-Browser-`fetch` am TV, entfällt die Suche am TV und Sender werden nur über `stations.default.json` gepflegt.

### Phase 1: Abspielen und Wechseln

- [ ] Grundgerüst, Layout Hauptscreen, Fokus-Manager
- [ ] Default-Sender laden, Liste anzeigen
- [ ] Player mit Play, Pause, Stop, nächster/vorheriger Sender, Statusanzeige
- [ ] Tastensteuerung inkl. PC-Tastatur-Fallback

Fertig, wenn: Alle vier Sender laufen am TV und lassen sich nur mit der Fernbedienung wechseln, pausieren und stoppen.

### Phase 2: Liste verwalten und merken

- [ ] Liste im localStorage, letzter Sender wird beim Start fortgesetzt
- [ ] Sender entfernen (Rot) und verschieben (Gelb)
- [ ] Zurück-Taste mit Beenden-Dialog

Fertig, wenn: Änderungen an der Liste einen TV-Neustart überleben.

### Phase 3: Suchen und Hinzufügen

- [ ] `api.js` mit Serverwahl, Fallback, Timeout und Filter aus Abschnitt 4
- [ ] Such-Overlay mit Land, Genre, Bildschirmtastatur
- [ ] Probehören und Hinzufügen

Fertig, wenn: Ein Sender aus einem anderen Land per Fernbedienung gefunden, probegehört und dauerhaft hinzugefügt werden kann.

### Phase 4: Robustheit und Feinschliff

- [ ] Retry-Logik, Offline-Hinweis, kaputte Logos
- [ ] Debug-Overlay (Blau): letzte Tasten, Audio-Events, Lifecycle-Log, Version
- [ ] Abdunkeln bei Inaktivität, App-Icons

### Phase 5: Hintergrundwiedergabe (nur wenn Phase 0 positiv)

- [ ] Maßnahmen aus Abschnitt 9 umsetzen und am TV gegenprüfen

### Phase 6: Als Kachel am TV (optional, unabhängig vom Code)

1. Sofort nutzbar: Lesezeichen im TV-Browser.
2. `hisense://debug` im TV-Browser probieren (auf neuer Firmware meist gesperrt).
3. Sonst die Community-Wege für neue VIDAA-Versionen (DNS-Methode bzw. RemoteNow-Installer).

### Phase 7: Titelanzeige (optional, nach v1)

Details, Messergebnisse und Schritte stehen in Abschnitt 15.

### Phase 8: Zifferntasten als Steuerkreuz (optional)

Details und Schritte stehen in Abschnitt 16.

## 12. Entwicklung und Test

- Lokal: `python3 -m http.server 8080`, Chrome-Fenster auf 1280×720, Bedienung über die PC-Tasten aus Abschnitt 7.
- Vor jedem TV-Test auf GitHub Pages deployen und dort testen, weil Mixed-Content- und CORS-Verhalten erst unter HTTPS dem TV entspricht.
- Remote-DevTools gibt es auf Retail-Firmware vermutlich nicht. Deshalb ist das Debug-Overlay das wichtigste Werkzeug.
- Keine automatischen Tests in v1. Stattdessen Checkliste in `README.md` für den manuellen TV-Test je Phase.

## 13. Risiken

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Alte Browser-Engine am TV | Syntaxfehler, weiße Seite | ES2017-Limit, Phase 0 prüft User-Agent, globaler `window.onerror` zeigt Fehler am Bildschirm |
| Radio Browser ohne CORS oder nicht erreichbar | Suche am TV fällt aus | Abspielen der gespeicherten Liste hängt nicht an der API; Sender über `stations.default.json` pflegbar |
| Sender ändert Stream-URL | Sender stumm | Fehlerstatus anzeigen, Sender über Suche neu hinzufügen |
| Sender bietet nur HTTP oder nur HLS | Nicht abspielbar | Wird gefiltert; bewusst akzeptiert |
| Fernbedienung sendet andere Codes | Tasten ohne Funktion | Codes zentral, Phase 0 loggt die echten Werte |
| Lesezeichen-Modus mit Mauszeiger | Pfeiltasten kommen nicht an | Alles zusätzlich klickbar, Kachel-Installation in Phase 6 |
| Hintergrundwiedergabe unmöglich | Feature entfällt | Schneller Wiedereinstieg mit letztem Sender |

## 14. Quellen

- VIDAA WebApp Development Guide (Tastencodes, Auflösung, Engine, Mixed Content): https://www.vidaa.com/wp-content/uploads/2020/12/WebApp_Development_Guide_for_VIDAA.pdf
- Radio Browser API: https://api.radio-browser.info (Referenz aller Aufrufe unter z. B. https://de1.api.radio-browser.info)

## 15. Titelanzeige: „Was läuft gerade?“ (Phase 7)

Ziel: Im Hauptscreen unter dem Sendernamen den laufenden Titel anzeigen („Interpret – Titel“), wo der Sender das hergibt. Sender ohne Quelle zeigen nichts Zusätzliches; es gibt keine Fehlermeldung und keinen Platzhalter.

### 15.1 Messergebnisse (27.12.2026)

Gemessen per `curl` bzw. Python vom PC, jeweils mit `Origin`-Header einer GitHub-Pages-Adresse. **Nicht** im Browser und **nicht** am TV geprüft.

| Sender | Titel im Stream (ICY) | Stream per `fetch` lesbar? | Eigene API |
|---|---|---|---|
| Hitradio Ö3 | ja | nein: Preflight (`OPTIONS`) liefert 403 | ja, ORF-Audio-API |
| FM4 | ja | nein: Preflight liefert 403 | ja, ORF-Audio-API |
| Kronehit | ja | ja: Preflight erlaubt `Icy-Metadata`, `Access-Control-Allow-Origin` spiegelt den Origin | keine gefunden (nur eine geratene Adresse probiert) |
| Antenne Wien | ja; während Werbung steht dort nur der Sendername plus Werbedaten | ja: nach Redirect auf `edge…streamonkey.net` erlaubt der Preflight `icy-metadata` | keine gefunden |

ORF-Audio-API, geprüft für `oe3` und `fm4`:

- `GET https://audioapi.orf.at/<sender>/api/json/current/live` liefert ein Array von Sendungen mit `start`, `end` (Millisekunden), `title`, `href`.
- Die Sendung enthält `items`; Einträge mit `type: "M"` sind Musik und haben `interpreter`, `title`, `start`, `end`. Die Detailadresse in `href` liefert dieselbe Struktur (Host kann abweichen, z. B. `audioapi2.orf.at`).
- Einfacher GET ohne eigene Header, also kein Preflight. `Access-Control-Allow-Origin` spiegelt den Origin.
- Der Titel aus der API stimmte zum Messzeitpunkt mit dem ICY-Titel im Stream überein.

Nachprüfung bei der Umsetzung (27.12.2026, `curl` und Node-`fetch`): Struktur wie oben bestätigt. Ergänzend:

- `items` enthält neben gespielten (`state: "C"`) und dem laufenden Eintrag (`"P"`) auch schon geplante Titel (`"S"`) mit voraussichtlichen Zeiten. Die Auswahl nach `start ≤ jetzt ≤ end` funktioniert damit; der Liedwechsel lässt sich aus der letzten Antwort lokal bestimmen, ohne neuen Abruf.
- Zwischen zwei Liedern liegen oft einige Sekunden Jingle (`"J"`) oder Werbung (`"W"`); dann erscheint kurz der Sendungstitel.
- `Access-Control-Expose-Headers: Date`: Die Serverzeit ist im Browser lesbar und wird statt der TV-Uhr verwendet. `Cache-Control: max-age=5`.
- `subtitle` enthält HTML (z. B. `<p>…</p>`) und wird nicht verwendet.
- Radio Browser liefert für Ö3 auch `ors-sn03.ors-shoutcast.at/oe3-q1a`; die Ableitung aus der Stream-URL akzeptiert deshalb jeden Host unter `ors-shoutcast.at`.

Radio Browser liefert keine Titeldaten.

### 15.2 Konflikt mit den harten Regeln

| Weg | Betroffene Regel (Abschnitt 3 / `CLAUDE.md`) | Status |
|---|---|---|
| Stufe A: Sender-API (ORF) | Regel 4 „Einzige API: Radio Browser“ | Ausnahme nötig, siehe Schritt 1 |
| Stufe B: Titel aus dem Stream lesen | Regel 1 „Streams nie per `fetch`“ und Regel 6 „Keine Titelanzeige aus dem Stream“ | **Nicht freigegeben.** Nur nach ausdrücklicher Entscheidung von Andreas |
| Proxy oder Drittservice | Regel 7 | bleibt verboten |

Die Wiedergabe über das eine `<audio>`-Element bleibt in beiden Stufen unverändert.

### 15.3 Stufe A: ORF-Audio-API für Ö3 und FM4

- [x] **Schritt 1, vor jedem Code:** Regel 4 in Abschnitt 3 und in `CLAUDE.md` um die Ausnahme ergänzen: „Zusätzlich erlaubt: Titeldaten von `audioapi.orf.at` bzw. den dort verlinkten ORF-Hosts, nur einfache GET-Requests ohne eigene Header.“ Regel 6 entsprechend präzisieren (Titel aus Sender-API erlaubt, aus dem Stream nicht).
- [x] Neues Modul `js/nowplaying.js` (hängt sich an `RK`, ES2017, in `index.html` mit `?v=` einbinden, Struktur in `CLAUDE.md` und Abschnitt 10 nachtragen).
- [x] Zuordnung Sender → Quelle: optionales Feld im Sender, z. B. `"nowPlaying": { "type": "orf", "station": "oe3" }`, in `data/stations.default.json` für Ö3 und FM4. Zusätzlich aus der Stream-URL ableiten (`orf-live.ors-shoutcast.at/<code>-q…`), damit auch über die Suche hinzugefügte ORF-Sender und bereits gespeicherte Listen funktionieren. Geprüft sind nur `oe3` und `fm4`; andere Codes erst nach eigener Messung freischalten.
- [x] Abruf nur, solange ein Sender mit Quelle tatsächlich spielt: sofort beim Start der Wiedergabe, danach alle 30 s. Beim Pausieren, Senderwechsel und Fehlerzustand stoppen und die Anzeige leeren. Antworten eines früheren Senders verwerfen.
- [x] Aktuellen Eintrag bestimmen: Sendung mit `start ≤ jetzt ≤ end`, darin das `M`-Item mit `start ≤ jetzt ≤ end`. Läuft kein Musiktitel (Moderation, Nachrichten, Werbung), den Sendungstitel zeigen.
- [x] Timeout wie `API_TIMEOUT_MS`; Fehler nur ins Debug-Overlay, nie als Toast. Intervall und Timeout nach `js/config.js`.
- [x] Anzeige im „Now“-Bereich des Hauptscreens: eine Zeile, Schrift ≥ 3vh, lange Titel mit Auslassungspunkten abschneiden. Text nur per `textContent` setzen (die API liefert teils HTML in `subtitle`).
- [x] Nichts davon in `localStorage` speichern, außer dem Feld `nowPlaying` am Sender.
- [x] MediaSession-Metadaten um den Titel ergänzen, falls `js/player.js` sie bereits setzt.
- [x] Version erhöhen (`./bump-version.sh`), TV-Checkliste in `README.md` um die Titelanzeige erweitern.

Fertig, wenn: Bei Ö3 und FM4 erscheint am TV innerhalb weniger Sekunden der laufende Titel und wechselt mit dem Lied; bei Kronehit und Antenne Wien bleibt die Zeile leer; fällt die ORF-API aus, läuft die Wiedergabe ungestört weiter.

### 15.4 Stufe B: Titel aus dem Stream (Experiment, nicht freigegeben)

Betrifft Kronehit, Antenne Wien und beliebige Sender aus der Suche. Erst beginnen, wenn Andreas die Ausnahme von Regel 1 und 6 ausdrücklich freigibt.

- Technik: zweite Verbindung zum Stream per `fetch` mit Header `Icy-MetaData: 1`, `icy-metaint` aus den Antwort-Headern lesen, Metadatenblöcke aus dem Body schneiden (`StreamTitle='…'`), Audiodaten verwerfen.
- Kosten: doppelte Datenmenge je Sender, solange die Verbindung offen ist. Deshalb nur kurz verbinden, einen Metadatenblock lesen, abbrechen, und das in Abständen wiederholen.
- Offene Punkte, zuerst in `spike.html` am TV klären: Unterstützt die Engine `ReadableStream` auf `fetch`-Antworten und `AbortController`? Stört die zweite Verbindung die Wiedergabe? Zählt der Sender sie als zweiten Hörer?
- Server ohne passende CORS-Header (wie ORF) scheitern am Preflight; das muss still bleiben.
- Antenne Wien bietet zusätzlich einen WebSocket für Titel-Updates (`X-Websocket-Url` in den Stream-Antwort-Headern), der an die Stream-Sitzung gebunden und damit ebenfalls nur über `fetch` erreichbar ist.

## 16. Zifferntasten als Steuerkreuz (Phase 8)

Ziel: Die Zifferntasten der Fernbedienung steuern zusätzlich zu den Pfeiltasten und OK, angeordnet wie ein Steuerkreuz auf dem Ziffernblock. Pfeiltasten und OK bleiben unverändert.

### 16.1 Belegung

| Taste | Aktion | keyCode Ziffernreihe | keyCode Nummernblock (PC) |
|---|---|---|---|
| 2 | Hoch (`UP`) | 50 | 98 |
| 4 | Links (`LEFT`) | 52 | 100 |
| 6 | Rechts (`RIGHT`) | 54 | 102 |
| 8 | Runter (`DOWN`) | 56 | 104 |
| 5 | OK (`OK`) | 53 | 101 |

- Die Tasten 0, 1, 3, 7 und 9 bleiben ohne Funktion.
- Die Codes 48–57 für die Ziffern der Fernbedienung stammen aus der VIDAA-Doku und sind **am TV noch nicht gemessen** (`docs/tv-findings.md`, Zeile „Ziffern 0–9“ ist leer). Ob der TV-Browser Ziffern überhaupt an die Seite durchreicht, ist offen.
- Die Belegung gilt überall, wo Pfeiltasten und OK gelten: Hauptscreen, Suche mit Bildschirmtastatur, Dialoge, Verschieben-Modus. Sie entsteht allein durch die Zuordnung in `js/keys.js`; die Screens bekommen weiterhin nur Aktionen (`UP`, `OK`, …) und müssen nicht geändert werden.
- Folge für die Suche: Eine Ziffer auf der Fernbedienung tippt keine Ziffer ins Suchfeld. Ziffern werden wie bisher über die Bildschirmtastatur eingegeben.

### 16.2 Konflikt: PC-Tasten für die Farbtasten

Am PC liegen die Farbtasten derzeit auf 1–4 (`js/keys.js`: Rot 49/97, Grün 50/98, Gelb 51/99, Blau 52/100). 2 und 4 kollidieren mit der neuen Belegung. Die PC-Ersatztasten ziehen deshalb auf Buchstaben um; die echten Farbtasten der Fernbedienung (403–406) bleiben, wie sie sind.

| Farbtaste | PC bisher | PC neu | keyCode |
|---|---|---|---|
| Rot | 1 | R | 82 |
| Grün | 2 | G | 71 |
| Gelb | 3 | Y | 89 |
| Blau | 4 | D (wie Debug) | 68 |

`B` ist bereits „vorheriger Sender“ und steht deshalb für Blau nicht zur Verfügung.

### 16.3 Schritte

- [x] `js/keys.js`: Ziffern laut 16.1 im Block „Fernbedienung“ binden (beide Codes je Ziffer). Im Block „PC-Tastatur“ die Bindungen 1–4 entfernen und R/G/Y/D laut 16.2 binden. Vorher prüfen, dass keiner der neuen Codes schon belegt ist. Codes stehen weiterhin ausschließlich in `js/keys.js`.
- [x] Prüfen, dass kein Screen und kein Overlay rohe `keyCode`-Werte für Ziffern auswertet (Stand heute: nur `js/app.js` ruft `RK.keys.actionFor` auf, `js/debug.js` loggt).
- [x] Tastentabellen anpassen: Abschnitt 7 dieses Plans (neue Zeilen für 2/4/6/8/5, Spalte „Tastatur am PC“ für die Farbtasten) und die Tabelle „Bedienung“ in `README.md`.
- [x] `spike.html` nur anfassen, wenn die Testseite die Ziffern nicht schon mitloggt. (Nicht nötig: die Testseite loggt jeden `keydown` mit `keyCode`.)
- [x] Manuelle TV-Checkliste in `README.md` ergänzen: Ziffern 2/4/6/8/5 drücken, gemessene Codes in `docs/tv-findings.md` eintragen, Navigation in Hauptscreen, Suche und Dialog prüfen.
- [x] Version erhöhen (`./bump-version.sh`).

Fertig, wenn: Am PC lässt sich die ganze App nur mit 2/4/6/8/5 (Ziffernreihe und Nummernblock) bedienen, R/G/Y/D lösen die Farbtasten aus, und 1/3 lösen nichts mehr aus. Am TV gilt dasselbe für die Zifferntasten der Fernbedienung; weichen die gemessenen Codes ab, werden sie in `js/keys.js` und `docs/tv-findings.md` korrigiert.

### 16.4 Risiko

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| TV reicht Ziffern nicht an die Seite durch oder sendet andere Codes | Zifferntasten ohne Funktion | Pfeiltasten und OK bleiben der Hauptweg; Codes im Debug-Overlay (Blau) ablesen und nachtragen |
| TV-Browser belegt Ziffern selbst (z. B. Kanaleingabe) | Unerwünschte Systemaktion | `preventDefault()` greift bereits für alle zugeordneten Tasten; am TV prüfen |
