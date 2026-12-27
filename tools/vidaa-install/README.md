# Radiokastl als Kachel am VIDAA-TV installieren (DNS-Methode)

Im TV-Browser steuern die Pfeiltasten nur einen Mauszeiger. Als installierte Kachel soll die App
die Tasten direkt bekommen. Die Installationsfunktion des TVs (`Hisense_installApp`) gibt es nur
auf Seiten unter `vidaahub.com`. Dieser Container gibt sich deshalb im Heimnetz kurz als
`vidaahub.com` aus: ein DNS-Server (dnsmasq) und eine einzelne Seite mit dem Installationsknopf.

Inoffizieller Weg, auf eigene Gefahr. Manche Modelle ignorieren den Aufruf, dann erscheint keine Kachel.

## Ablauf

1. PC und TV im selben Netz. Am PC: `./start.sh` (zeigt die Adresse des PCs, läuft im Vordergrund, Log sichtbar).
   Blockiert eine Firewall eingehende Verbindungen (z. B. `ufw`), diese für die Dauer abschalten.
2. Am TV: Einstellungen → Netzwerk → DNS manuell auf die Adresse des PCs stellen.
3. Im TV-Browser `https://vidaahub.com` öffnen, Zertifikatswarnung bestätigen.
   Erscheint die Seite nicht, `http://vidaahub.com` probieren.
4. „1 · TV prüfen“ drücken: zeigt Modell, Firmware und ob Datei-Zugriff vorhanden ist.
5. Weg B (neue Firmware): „2 · App-Liste lesen“ (nur lesen, Sicherung landet im Container unter `/tmp`),
   dann „3 · In App-Liste eintragen“. Die Seite hängt nur einen Eintrag an `websdk/Appinfo.json` an,
   prüft gegen und schreibt bei Fehlern den alten Stand zurück.
   Weg A (ältere Firmware): „Installieren“. Meldet auf neuer Firmware Erfolg, ohne dass eine Kachel erscheint
   (so gemessen am eigenen TV, Status 0, keine Kachel).
6. Am TV DNS wieder auf automatisch stellen, TV ganz ausschalten (Netzstecker 10 s) und neu starten.
7. Radiokastl in der App-Liste am Startbildschirm öffnen.

Im Log von `start.sh` sieht man, ob der TV nach `vidaahub.com` fragt und die Seite abruft.

## Wieder entfernen

- Container und Image: `Strg+C`, dann `HOST_IP=0.0.0.0 docker compose down --rmi local`
- Kachel am TV: Schritte 1–3 wiederholen und „Aus App-Liste entfernen“ (Weg B) bzw. „Deinstallieren“ (Weg A) drücken.
- Sicherung der App-Liste aus dem Container holen, solange er läuft: `docker compose cp vidaa-install:/tmp ./backup`

## Anpassen

Name, Adresse und Icon der App stehen oben im Skript von `index.html`.
