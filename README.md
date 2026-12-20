# Astrocat Invoice Studio

Lokale Einzelplatz-App für macOS. Swift, AppKit, WebKit, SQLite und PDFKit. Die Oberfläche wird aus dem App-Bundle geladen. Kein Webserver, kein npm und keine Cloud-Datenbank. Version 0.1 ist eine Testversion. Die externen API-Pfade müssen mit dem jeweiligen Konto geprüft werden.

## Start

Die fertige App auf dem Mac öffnen. „Demo ansehen“ zeigt eine Bestellung mit erfundenen Daten. Über „PDF-Vorschau“ das A4-Layout testen. Demodaten können nicht freigegeben werden.

In den Einstellungen den vollständigen Namen, Firmensitz, die Steuernummer, E-Mail und ggf. IBAN eintragen. Angaben vor der ersten echten Freigabe prüfen. Die Vorlage ist für Astrocat Candy, Inland, Euro und Verkäufe gemäß § 19 Abs. 1 UStG ausgelegt. Steuerliche Eignung und Archivierung vor produktiver Nutzung prüfen.

## Shopify

1. Im [Shopify Dev Dashboard](https://dev.shopify.com/) für die eigene Organisation eine App mit Admin-API-Leserecht `read_orders` erstellen, nötige Kundendaten freischalten und die App im eigenen Shop installieren. Für ältere Bestellungen kann zusätzlich `read_all_orders` erforderlich sein.
2. Unter Einstellungen die exakte Domain des Shops (z. B. beispiel.myshopify.com) und die Client-ID hinterlegen. „Shopify abrufen“ öffnen und dort das Client Secret eingeben. Dieser [Client-Credentials-Ablauf](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant) setzt eine dafür berechtigte eigene App und denselben Organisationsinhaber voraus. Bei vorhandenem Admin-API-Zugriffstoken stattdessen die Client-ID leer lassen und das Token beim Abruf eingeben. Keine Zugangsdaten ins Repo oder in den Chat schreiben.
3. Pro Abruf werden fünf Bestellungen lokal gespeichert, einschließlich Privatbestellungen. Weitere Seiten lassen sich im selben Fenster laden. Der Import ruft vorhandene Orders ab, keine noch unbestätigten Draft Orders. Bestelltag B2B-Bestellung oder Rabattcode B2B25/35/45 führt zur B2B-Ansicht. Andere abgeschlossene Bestellentwürfe anhand des Vertriebskanals prüfen. Unter Alle Importe sind auch manuell auswählbare Bestellungen sichtbar.
4. Vor der Freigabe erneut abrufen. Jede Einheit zählt als Tüte. Ab 25/50/100 gelten 25/35/45 Prozent. Abweichungen prüfen. Der tatsächlich importierte Rabatt wird nur einmal abgezogen. Versandrabatte, geänderte Aufträge und Rundung können zu einer Differenz führen. Bei Abweichung der Summe, Erstattungen, unklarer Zahlung oder über 100 Positionen ist die Freigabe gesperrt.

## Rechnung und Versand

Bestellung prüfen, Anschriften und Versanddatum kontrollieren. Bei mehreren Lieferungen alle Positionen gemeinsam abrechnen und das zutreffende Datum prüfen. Die App importiert keine einzelnen Versanddaten. Bei offenem Betrag die vereinbarte Fälligkeit eintragen. Nummernvorschlag AC-RE-JJJJ-0001 vor Freigabe mit früheren Rechnungen abgleichen. Der Zähler läuft jahresübergreifend weiter. Bereits außerhalb der App erstellte Rechnungen erkennt die App nicht.

Die Vorschau trägt ENTWURF. Erst „Verbindlich freigeben“ archiviert den Beleg. Nummer und Shopify-ID sind eindeutig. Der Zahlungsstand bleibt auf dem Stand bei Freigabe. Korrekturen, Mahnwesen und Stornorechnungen sind noch nicht integriert.

Im Archiv PDF sichern und bei Bedarf manuell in Gmail anhängen. Optional erstellt die App über die [Gmail API](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.drafts/create) einen Entwurf mit PDF. Dafür wird ein gültiges Google-OAuth-Zugriffstoken mit gmail.compose für das richtige Konto benötigt. Kein Google-Passwort eingeben. Eine integrierte Google-Anmeldung fehlt noch. Die App sendet keine E-Mails. Geheimnisse bleiben im Arbeitsspeicher und werden nicht in SQLite gespeichert.

## Datensicherung

Datenbank und PDF-Archiv liegen lokal in `~/Library/Application Support/Astrocat Invoice Studio/Studio.sqlite`. Vor der ersten Änderung eines Tages an einer bereits eingerichteten Datenbank wird unter Backups eine Kopie erstellt. Kopien bleiben bis zur manuellen Bereinigung erhalten. Speicherplatz beachten. Die Datenbank ist nicht separat verschlüsselt. Mac und Sicherungen vor fremdem Zugriff schützen.

Über Backup regelmäßig eine Kopie auf ein separates gesichertes Laufwerk exportieren. Zum Wiederherstellen App beenden, aktuellen Ordner separat sichern und eine geprüfte Sicherung als Studio.sqlite in einen leeren Studio-Ordner kopieren. Vor erneuter Freigabe die Nummern und bereits ausgestellten Rechnungen abgleichen.

## Entwicklung

Auf dem Mac mit Swift 6.1 und macOS 15 getestet. Xcode Command Line Tools erforderlich. Das Firmenlogo bleibt außerhalb des Repositories. Für identisches Branding den Pfad zur quadratischen PNG übergeben. Ohne Logo funktioniert ein frischer Build mit Textkopf.

```sh
LOGO="/absoluter/Pfad/Logo.png" ./build.sh
node test.js | "build/Astrocat Invoice Studio.app/Contents/MacOS/Studio" --test
"build/Astrocat Invoice Studio.app/Contents/MacOS/Studio" --ui-test
```

Die Tests verwenden eine temporäre Datenbank und synthetische Bestellungen. Der erste Test schreibt build/sample.pdf. Der zweite öffnet die App und prüft Vorschau, Freigabe und Archiv ohne Netzwerkzugriff. Der Build ist lokal ad hoc signiert und nicht notarisiert.
