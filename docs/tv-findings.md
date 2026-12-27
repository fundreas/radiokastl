# TV-Findings (Phase 0)

Messergebnisse vom echten Gerät. Testseite: `https://<user>.github.io/<repo>/spike.html`.
Nach jedem Punkt eintragen, was tatsächlich passiert ist – auch „geht nicht“.

## Am PC geprüft (26.12.2026)

### Stream-URLs (`curl -sI` / Range-GET)

| Sender | URL | Ergebnis |
|---|---|---|
| Hitradio Ö3 | `https://orf-live.ors-shoutcast.at/oe3-q2a` | ✅ 200/206, `audio/mpeg`, 192 kbit/s, keine Weiterleitung |
| FM4 | `https://orf-live.ors-shoutcast.at/fm4-q2a` | ✅ 200/206, `audio/mpeg`, 192 kbit/s, keine Weiterleitung |
| Kronehit | `https://onair.krone.at/kronehit.mp3` (Plan-Kandidat) | ❌ TLS-Zertifikat passt nicht zum Hostnamen |
| Kronehit | `https://secureonair.krone.at/kronehit.mp3` | ✅ 200, `audio/mpeg`, 128 kbit/s → **übernommen** |
| Antenne Wien | `https://frontend.streamonkey.net/antwien-live` | ✅ 302 → `https://edge…streamonkey.net/antwien-live` (bleibt HTTPS), 200, `audio/aac`, `icy-name: Antenne Wien` → **übernommen** |

Anmerkung Antenne Wien: In Radio Browser gibt es keinen Eintrag „Antenne Wien“ (Suche `countrycode=AT`, `name=antenne` und `name=wien`).
Der Stream wurde über das Namensschema der Schwestersender bei streamonkey (`anttirol-live`, `antsalzburg-live`) gefunden.
Wichtig: streamonkey leitet auch unbekannte Namen weiter; erst das Ziel liefert 404. `antwien-live` liefert echtes Audio.

### Logos

Alle vier Logos per HTTPS erreichbar (`image/png`): ORF-Tubestatic (Ö3, FM4), kronehit.at, antennewien.at.

### Radio Browser API

- `https://all.api.radio-browser.info/json/servers` → 200, liefert aktuell `de1` und `fi1`.
- CORS-Header vorhanden: `access-control-allow-origin: *` (Serverliste, Suche, Tags, Länder).
- Fallback-Server: `de1` ✅, `at1` ✅, `fi1` ✅, `nl1` ❌ (keine Verbindung, bleibt als letzter Fallback drin).
- `/json/url/<uuid>` (Klick zählen) → 200, `{"ok":true,…}`.

### Headless-Chromium (Desktop, Linux) – nur zur Einordnung

- App-Logik getestet: Abspielen, Pause/Fortsetzen, Stopp, Senderwechsel, Suche, Hinzufügen/Entfernen/Verschieben,
  Persistenz nach Reload, Autoplay-Sperre („OK drücken“), Retry 2/5/10 s → „Sender nicht erreichbar“, HTTP-Stream abgelehnt.
- Der AAC-Stream (Antenne Wien) startete in ~1 s. Die MP3-Live-Streams starteten in der Sandbox ohne Audiogerät nur
  sporadisch (Daten kommen an, Decoder liefert keine Metadaten) – auch mit nacktem `<audio>` ohne App-Code.
  Das ist eine Eigenheit der Test-Umgebung; **am TV unbedingt mit allen vier Sendern prüfen.**

## Am TV zu prüfen

### Gerät und Browser-Engine

- Modell / VIDAA-Version:
- `navigator.userAgent`:
- Chromium-Version:
- async/await unterstützt (Spike zeigt `ES2017 async/await: true`)?
- Fenstergröße / Screen / devicePixelRatio:
- Geöffnet als: Lesezeichen im TV-Browser / Kachel (Phase 6)

**Entscheidung JS-Niveau:** ☐ ES2017 bleibt ☐ anheben auf … ☐ senken (falls `async` fehlt: weiße Seite → Fehlerbox unten)

### Tastencodes der Fernbedienung

| Taste | erwartet | gemessen `keyCode` / `key` | kommt an? |
|---|---|---|---|
| Hoch/Runter/Links/Rechts | 38/40/37/39 | | |
| OK | 13 | | |
| Zurück | 8 | | |
| Play | 415 | | |
| Pause | 19 | | |
| Play/Pause | 463 | | |
| Stop | 413 | | |
| Vorspulen / Zurückspulen | 417 / 412 | | |
| Kanal + / − | 427 / 428 | | |
| Rot / Grün / Gelb / Blau | 403 / 404 / 405 / 406 | | |
| Ziffern 0–9 | 48–57 | | |

Abweichungen in `js/keys.js` eintragen.

### Streams

| Sender | spielt? | Zeit bis Ton | Anmerkung |
|---|---|---|---|
| Ö3 (MP3) | | | |
| FM4 (MP3) | | | |
| Kronehit (MP3) | | | |
| Antenne Wien (AAC) | | | |
| HTTP-Test (soll **nicht** spielen) | | | |

### Radio Browser vom TV

- `fetch /json/servers`: ☐ ok ☐ Fehler:
- `fetch Suche (de1)`: ☐ ok ☐ Fehler:

**Entscheidung:** ☐ Suche am TV möglich ☐ Suche entfällt, Sender nur über `data/stations.default.json`

### localStorage

- Schreiben, TV ganz aus (Netzstecker/Standby?) und wieder ein, lesen: Zähler erhalten? ☐ ja ☐ nein

### Hintergrundwiedergabe (Abschnitt 9)

Stream starten, dann jeweils prüfen, ob der Ton bleibt; danach App neu öffnen und im Lifecycle-Log nachsehen.

| Aktion | Ton bleibt? | Lifecycle-Events |
|---|---|---|
| Home-Taste | | |
| Andere App öffnen | | |
| HDMI-Quelle wechseln | | |
| TV Standby und zurück | | |

**Entscheidung Hintergrund-Feature:** ☐ geht ☐ geht nicht → Feature gestrichen, Ersatz: Autoplay des letzten Senders beim Start (ist umgesetzt)

### window.close()

- Beenden-Dialog → „Beenden“: App schließt sich? ☐ ja ☐ nein
