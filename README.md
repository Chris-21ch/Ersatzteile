# Rasenmähen-Abrechnung

Eine kleine installierbare Web-App (PWA) für iPhone und iPad. Personen, Arbeitseinträge, Monats- und Jahresübersichten, Monats- und Jahresabrechnungen, monatliche Zahlungsstatus und Sicherungen bleiben lokal im Browser auf dem jeweiligen Gerät.

## Auf dem iPhone installieren

1. Diese Dateien auf einen Webhost mit HTTPS hochladen (zum Beispiel GitHub Pages).
2. Die veröffentlichte Webadresse in **Safari** am iPhone öffnen.
3. **Teilen** → **Zum Home-Bildschirm** → **Hinzufügen** wählen.

Die App funktioniert nach dem ersten Laden auch offline. Für die Veröffentlichung muss der komplette Ordner samt `manifest.webmanifest`, `service-worker.js` und `icon.svg` am selben Ort erreichbar sein.

## Daten

Die Daten werden nur im lokalen Browser gespeichert und nicht zwischen Geräten synchronisiert. Vor dem Wechsel von einer bisherigen Version über **Sicherung** eine JSON-Datei exportieren und in der veröffentlichten App wieder importieren.
