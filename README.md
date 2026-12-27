# Radiokastl

Internetradio für den Fernseher: eine schlanke Web-App für Hisense-TVs mit **VIDAA OS**, komplett mit der Fernbedienung bedienbar.
Gehostet auf **GitHub Pages**, reines HTML/CSS/JS ohne Build-Schritt und ohne Abhängigkeiten.

- Senderliste mit schnellem Umschalten (Kanal ±, Vor-/Zurückspulen)
- Vorbelegt: Hitradio Ö3, Kronehit, Antenne Wien, FM4
- Sender suchen (Land, Genre, Name) über [Radio Browser](https://www.radio-browser.info), probehören, hinzufügen
- Entfernen und Verschieben, Liste bleibt im `localStorage` gespeichert
- Letzter Sender spielt beim Start sofort weiter
- Debug-Overlay (blaue Taste) mit Tasten-, Audio- und Lifecycle-Log

Plan und Hintergründe: [`vidaa-radio-plan.md`](vidaa-radio-plan.md) · Messergebnisse vom TV: [`docs/tv-findings.md`](docs/tv-findings.md) · Regeln für Claude Code: [`CLAUDE.md`](CLAUDE.md)

## Deployment auf GitHub Pages

1. Repository auf GitHub anlegen und pushen (Branch `main`).
2. *Settings → Pages → Build and deployment*: Source **GitHub Actions**.
3. Jeder Push auf `main` startet den Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml); er lässt sich auch im Tab *Actions* von Hand starten.
4. Nach ein bis zwei Minuten läuft die App unter `https://<user>.github.io/<repo>/`, der Spike unter `…/spike.html`.

Veröffentlicht werden nur `index.html`, `spike.html`, `css/`, `js/`, `data/` und `assets/`. Alle Pfade sind relativ.

**Vor jedem Deploy Version erhöhen**, sonst liefert der TV-Browser alte Dateien aus dem Cache:

```sh
./bump-version.sh 1.0.1
```

Die Version steht unten rechts in der App (und im Debug-Overlay).

## Lokal entwickeln

```sh
python3 -m http.server 8080
# http://localhost:8080 – Browserfenster auf 1280×720
```

Desktop-Chrome blockiert Autoplay ohne Klick; dann zeigt die App „OK drücken zum Abspielen“.
CORS- und Mixed-Content-Verhalten entspricht erst unter HTTPS (GitHub Pages) dem TV.

## Bedienung

| Fernbedienung | PC-Tastatur | Aktion |
|---|---|---|
| ▲ ▼ | Pfeiltasten | Fokus bewegen |
| ◀ ▶ | Pfeiltasten | Zwischen Liste und Aktionsknöpfen wechseln |
| OK | Enter | Sender abspielen (gleicher Sender: Pause/Fortsetzen), Knopf auslösen |
| 2 / 8 | 2 / 8 (Ziffernreihe oder Nummernblock) | wie ▲ / ▼ |
| 4 / 6 | 4 / 6 (Ziffernreihe oder Nummernblock) | wie ◀ / ▶ |
| 5 | 5 (Ziffernreihe oder Nummernblock) | wie OK |
| Zurück | Backspace / Esc | Overlay schließen; im Hauptscreen Beenden-Dialog |
| Play | P | Abspielen |
| Pause | Leertaste | Pausieren (Fortsetzen lädt neu → wieder live) |
| Play/Pause | Leertaste | Umschalten |
| Stop | S | Stoppen und Stream freigeben |
| Vorspulen / Zurückspulen | N / B | Nächster / vorheriger Sender |
| Kanal + / − | Bild auf / Bild ab | Nächster / vorheriger Sender |
| Rot | R | Sender entfernen (mit Bestätigung) |
| Grün | G | Sendersuche öffnen/schließen |
| Gelb | Y | Sender verschieben (▲▼, dann OK/Gelb) |
| Blau | D | Debug-Overlay ein/aus |
| 9 (bei offenem Debug) | 9 | Autoplay beim Start an/aus |
| 0 (bei offenem Debug) | 0 | Liste und Einstellungen zurücksetzen |

Die Ziffern 2/4/6/8/5 sind ein Steuerkreuz wie auf dem Ziffernblock; 1, 3 und 7 haben keine Funktion, 9 und 0 nur bei offenem Debug-Overlay (siehe oben).
Ziffern tippen nichts ins Suchfeld, dafür gibt es die Bildschirmtastatur.

**Suche:** Land/Genre mit OK öffnen (◀ ▶ blättert 10 Einträge). Name über die Bildschirmtastatur, die Suche startet automatisch nach kurzer Pause oder mit „Suchen“.
In der Trefferliste: OK = Probehören, ▶ dann OK = Hinzufügen. Bereits vorhandene Sender sind mit „In der Liste“ markiert.

Alles ist zusätzlich per Mauszeiger klickbar (falls die Fernbedienung im TV-Browser einen Zeiger steuert).

## Sender per Commit pflegen

`data/stations.default.json` enthält die vorbelegten Sender. Neue Einträge (neue `id`) erscheinen beim nächsten Start automatisch in der Liste,
außer der Nutzer hat sie am TV gelöscht. Geänderte Stream-URLs oder Logos bestehender Default-Sender werden übernommen.
Nur HTTPS, nur direkte MP3/AAC-Streams (kein HLS, keine `.m3u`/`.pls`).
Optional `"nowPlaying": { "type": "orf", "station": "oe3" }` für die Titelanzeige; erlaubt sind nur die in `js/config.js`
(`NOWPLAYING_ORF_STATIONS`) freigeschalteten ORF-Codes.

## Manuelle TV-Checkliste

Vor jedem Test: Version erhöhen, pushen, Seite am TV neu laden, Versionsnummer unten rechts prüfen.

### Phase 0 – Machbarkeit (`spike.html`)
- [ ] User-Agent und Chromium-Version notiert, `ES2017 async/await: true`
- [ ] Alle Tasten der Fernbedienung gedrückt, Codes in `docs/tv-findings.md` eingetragen
- [ ] Ö3, FM4, Kronehit (MP3) und Antenne Wien (AAC) spielen; HTTP-Test spielt **nicht**
- [ ] `fetch /json/servers` und `fetch Suche` liefern JSON (CORS ok)
- [ ] localStorage schreiben → TV aus/ein → lesen: Zähler erhalten
- [ ] Hintergrundtest: Home, andere App, HDMI – Ton bleibt? Lifecycle-Log notiert

### Phase 1 – Abspielen und Wechseln
- [ ] Alle vier Sender laufen, Statusanzeige wechselt Verbinde … → Läuft
- [ ] Kanal ± / Vor-/Zurückspulen wechselt den Sender, Liste folgt
- [ ] Play, Pause, Play/Pause, Stop funktionieren; nach Pause ist man wieder live
- [ ] Bedienung nur mit der Fernbedienung möglich

### Phase 2 – Liste verwalten und merken
- [ ] Rot entfernt nach Bestätigung, Gelb verschiebt
- [ ] TV-Neustart: Liste, Reihenfolge und letzter Sender bleiben; letzter Sender spielt automatisch
- [ ] Zurück im Hauptscreen zeigt den Beenden-Dialog

### Phase 3 – Suchen und Hinzufügen
- [ ] Grün öffnet die Suche, Treffer für Österreich erscheinen
- [ ] Anderes Land und Genre wählen, Namen tippen
- [ ] Sender probehören, hinzufügen, nach Neustart noch da

### Phase 4 – Robustheit
- [ ] Netzwerkkabel ziehen/WLAN aus: Hinweis „Keine Internetverbindung“, Wiederholungsversuche, danach „Sender nicht erreichbar“
- [ ] Nach Wiederverbindung spielt der Sender wieder
- [ ] Kaputte Logos zeigen Anfangsbuchstaben
- [ ] Blau zeigt Debug-Overlay mit Tasten, Audio-Events, Lifecycle
- [ ] Nach 2 Minuten ohne Taste dunkelt die Anzeige ab, nächster Tastendruck weckt auf

### Phase 7 – Titelanzeige (Ö3, FM4)
- [ ] Ö3 und FM4: unter dem Sendernamen erscheint innerhalb weniger Sekunden „Interpret – Titel“, in Moderation/Nachrichten der Sendungstitel
- [ ] Der Titel wechselt mit dem Lied (spätestens nach rund 30 s); lange Titel enden mit „…“ in einer Zeile
- [ ] Kronehit und Antenne Wien: keine Titelzeile, kein Platzhalter, keine Meldung
- [ ] Pause, Stopp und Senderwechsel leeren die Zeile sofort
- [ ] Debug-Overlay (Blau): Zeile „Titel“ zeigt Quelle und Text, Abschnitt „Titel (ORF)“ zeigt Abrufe/Fehler
- [ ] Ö3/FM4 über die Suche hinzugefügt (z. B. „Ö3 | HQ“): Titel erscheint ebenfalls
- [ ] ORF-API nicht erreichbar (z. B. Router-Sperre für `audioapi.orf.at`): Wiedergabe läuft weiter, Zeile bleibt leer, kein Toast
- [ ] Systemanzeige/MediaSession (falls der TV sie zeigt): Titel statt nur Sendername

### Phase 8 – Zifferntasten als Steuerkreuz
- [ ] Ziffern 2, 4, 6, 8 und 5 drücken, gemessene Codes im Debug-Overlay (Blau, Abschnitt „Tasten“) ablesen und in `docs/tv-findings.md` (Zeile „Ziffern 0–9“) eintragen; bei Abweichung `js/keys.js` korrigieren
- [ ] Hauptscreen nur mit 2/4/6/8/5: Fokus in der Liste und zu den Aktionsknöpfen bewegen, Sender abspielen
- [ ] Suche (Grün) nur mit 2/4/6/8/5: Land/Genre wählen, Namen über die Bildschirmtastatur tippen, Treffer probehören und hinzufügen
- [ ] Dialog (Rot → Bestätigung) und Verschieben-Modus (Gelb) mit 2/4/6/8/5 bedienen
- [ ] 1, 3, 7, 9 und 0 lösen bei geschlossenem Debug-Overlay nichts aus; der TV startet bei Ziffern keine Kanaleingabe oder andere Systemaktion

## Projektstruktur

```
index.html            App
spike.html            Phase-0-Testseite (eigenständig, ES5)
css/app.css           Layout (1280×720, skaliert per vh/vw)
js/config.js          Version, API-Server, Timeouts
js/keys.js            Tastencodes → Aktionen
js/storage.js         localStorage
js/player.js          <audio>, Zustände, Retry, MediaSession
js/api.js             Radio Browser
js/nowplaying.js      Titelanzeige (ORF-Audio-API für Ö3/FM4)
js/focus.js           Fokus-Manager
js/ui-dialog.js       Dialoge, Auswahlliste, Toast, Logo-Kachel
js/ui-main.js         Hauptscreen
js/ui-search.js       Suche mit Bildschirmtastatur
js/debug.js           Debug-Overlay
js/app.js             Start und Verdrahtung
data/stations.default.json
assets/               App-Icons
docs/tv-findings.md   Messergebnisse vom TV
bump-version.sh       Version für Cache-Busting erhöhen
```
