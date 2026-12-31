# Metzgerei Konrad Güntersleben

Website der Metzgerei Konrad, Inh. Oliver Junghardt: [metzgerei-konrad-gue.de](https://metzgerei-konrad-gue.de)

Die Seite besteht aus einfachen HTML-Dateien und läuft über GitHub Pages. Es muss nichts installiert oder gebaut werden.

## Neues Wochenblatt einstellen

**Am einfachsten über die Website:** `https://metzgerei-konrad-gue.de/einstellungen.html` öffnen, PDF auswählen,
Angaben prüfen, veröffentlichen. Nötig sind der Name des Repositorys und ein Zugangsschlüssel von GitHub (Fine-grained token,
nur dieses Repository, Berechtigung „Contents: Read and write“). Die Anleitung steht auf der Seite. Der Schlüssel darf nie im
Repository gespeichert werden. Die Seite ist nicht verlinkt und für Suchmaschinen gesperrt.

**Oder von Hand auf GitHub:**

1. Die ausfüllbare PDF des letzten Blattes öffnen, Zeiträume, Angebote und Preise eintragen und **speichern**. Nicht über „Drucken“ als neue PDF sichern, dabei gehen die Felder verloren. Der Dateiname ist egal.
2. Auf GitHub den Ordner [`assets/wochenblatt`](assets/wochenblatt) öffnen.
3. **Add file > Upload files** wählen, **eine** PDF hineinziehen und auf **Commit changes** klicken.
4. Unter **Actions** warten, bis bei „Wochenblatt übernehmen“ ein grüner Haken steht.
5. Die Website öffnen und die Preise mit dem Blatt vergleichen.

Die neue PDF ersetzt die alte und heißt danach `wochenblatt.pdf`. PDFs in anderen Ordnern werden nicht beachtet.

### Was die Website anzeigt

| Zeitpunkt | Liste auf der Startseite |
| --- | --- |
| Vor der ersten Woche | erste Woche unter „Demnächst bei uns“ |
| Während der ersten Woche | erste Woche |
| Ab dem Tag nach der ersten Woche | zweite Woche |
| Nach der zweiten Woche | „Das neue Wochenblatt erscheint in Kürze.“ |

Die Angebotsseite zeigt nur das Bild des Blattes, ohne Liste.
Das Bild des Blattes bleibt sichtbar, bis eine neue PDF hochgeladen wird.

### Wenn etwas nicht stimmt

| Problem | Lösung |
| --- | --- |
| Der Ablauf startet nicht | Prüfen, ob die PDF in `assets/wochenblatt` liegt. Sonst unter **Actions > Wochenblatt übernehmen** auf **Run workflow** klicken. |
| Rotes Kreuz unter **Actions** | Den Eintrag anklicken. Die Fehlermeldung steht beim rot markierten Schritt. |
| Ein Angebot fehlt im Text | Name, Menge oder Preis fehlt oder ist unklar. Welches Feld es ist, steht im Ablauf als Warnung. In der PDF ergänzen und neu hochladen. |
| Ein Text oder Preis ist falsch | In der PDF korrigieren und neu hochladen. |
| Nur das Bild erscheint, keine Preise | Die PDF hat keine Felder. Sie wurde gedruckt statt gespeichert oder ist ein anderes Blatt, zum Beispiel ein Feiertagsgruß. |

Ausfüllbare Felder sind hellblau hinterlegt. Das ist nur am Bildschirm zu sehen, nicht im Ausdruck und nicht auf der Website.

Im Adobe Acrobat Reader klappt an den Datumsfeldern ein Kalender auf. Wird der erste Tag der ersten Woche gewählt,
füllen sich die übrigen Daten von selbst (Dienstag bis Samstag) und lassen sich danach ändern. In anderen
Programmen die vier Daten eintippen, zum Beispiel `12.01.2027`.

> Dieses Repository ist öffentlich. Das gilt auch für die PDF samt Dokumenteigenschaften wie dem Verfasser.

## Wochenblatt bei Instagram posten

Auf `einstellungen.html` die PDF auswählen. Im Abschnitt „Instagram“ erscheint das ganze Wochenblatt als Bild (1080 × 1440)
mit passendem Text. Bild herunterladen oder am Handy teilen, Text kopieren, in Instagram einfügen. Die Seite sendet nichts an
Instagram, gepostet wird von Hand.

## Gelben Hinweis und Betriebsurlaub ändern

Auf `einstellungen.html` (Seite „Einstellungen“) im Abschnitt „Gelber Hinweis“: Haken setzen oder entfernen, Text eingeben, speichern.
Nach dem letzten geschlossenen Tag verschwindet er von selbst. Solange er angezeigt wird, ist der Balken mit dem
Öffnungsstatus ausgeblendet. Gespeichert wird in `assets/js/hinweis.js`.

## Öffnungszeiten ändern

Auf `einstellungen.html` (Seite „Einstellungen“) im Abschnitt „Öffnungszeiten“. Beim Speichern werden
`assets/js/einstellungen.js` und die festen Tabellen in `index.html` und `kontakt.html` angepasst.

Bayerische Feiertage sind berücksichtigt. An Heiligabend und Silvester bittet die Seite um einen kurzen Anruf, wenn der Tag sonst geöffnet wäre.

Der Balken unter dem Menü zeigt danach automatisch an: grüner Punkt für geöffnet, gelber Punkt ab einer Stunde vor
Ladenschluss, roter Punkt für geschlossen.

Nach Änderungen an `stil.css`, `seite.js`, `cookies.js`, `jobs.js`, `stellenpdf.js`, `hochladen.js` oder `instagram.js` die Nummer hinter `?v=` in den HTML-Dateien erhöhen, dann
laden alle Besucher sofort die neue Fassung.

## Jobs ändern

Auf `einstellungen.html` (Seite „Einstellungen“) im Abschnitt „Jobs“: Stellen hinzufügen, ändern, ausblenden (Haken entfernen) oder
löschen, dann „Jobs speichern“. Gespeichert wird in `assets/js/stellen.js`. Der feste Text zwischen `<!-- Stellen Anfang -->` und
`<!-- Stellen Ende -->` in `karriere.html` und `index.html` wird mit angepasst, die beiden Markierungen bitte stehen lassen.
Der Bereich „Initiativ bewerben“ steht fest in `karriere.html`.

Beim Speichern erzeugt der Browser für jede sichtbare Stelle eine PDF mit eigenem QR-Code und legt sie in `assets/jobs` ab. PDFs von
gelöschten oder ausgeblendeten Stellen werden dort entfernt, deshalb in diesem Ordner nichts anderes ablegen. Kopf, Foto und Kontaktblock
der PDF stehen in `assets/vorlagen/stellenangebot.pdf`.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `*.html` | die einzelnen Seiten |
| `assets/css/stil.css` | Gestaltung, Farben ganz oben |
| `assets/js/einstellungen.js` | Öffnungszeiten, über die interne Seite geändert |
| `assets/js/hinweis.js` | gelber Hinweis, über die interne Seite geändert |
| `assets/js/seite.js` | Menü, Öffnungsstatus, Preistabellen, Rundgang |
| `assets/js/stellen.js` | Stellenangebote, über die interne Seite geändert |
| `assets/js/jobs.js` | zeigt die Stellen auf Jobs- und Startseite |
| `assets/js/stellenpdf.js`, `assets/js/qrcode.js` | erzeugen die PDF zur Stelle mit QR-Code (qrcode.js: MIT-Lizenz, Kazuhiko Arase) |
| `assets/jobs/`, `assets/vorlagen/` | erzeugte PDFs und ihre Vorlage |
| `assets/js/cookies.js` | Cookie-Hinweis und Kekssymbol |
| `assets/js/wochenblatt.js` | Angebote, automatisch erzeugt |
| `einstellungen.html`, `assets/js/hochladen.js` | interne Seite „Einstellungen“ für Wochenblatt, gelben Hinweis, Öffnungszeiten und Jobs |
| `assets/js/instagram.js` | erzeugt auf der internen Seite Bild und Text für Instagram |
| `assets/js/pdf-lib.min.js` | liest die PDF vor dem Hochladen im Browser (MIT-Lizenz, Text daneben) |
| `assets/wochenblatt/` | Ablage für die PDF |
| `assets/images/`, `assets/fonts/` | Bilder und Schriften |
| `.github/workflows/wochenblatt.yml` | liest die PDF nach dem Hochladen aus und erzeugt Bild und Liste |
| `CNAME` | Adresse der Website, nicht löschen |

Der Ordner `.github` ist auf dem Mac ausgeblendet. Im Finder blendet ihn Cmd + Shift + Punkt ein.

## Datenschutz

- Die Website setzt nur ein technisch notwendiges Cookie (`cookie-hinweis`, 6 Monate) und nutzt keine Statistik. Der Hinweis und das
  Kekssymbol stehen in `assets/js/cookies.js`. Kommen andere Cookies dazu, ist vorher eine echte Einwilligung nötig.
- Die Schriften liegen in `assets/fonts`, Google Fonts wird nicht verwendet.
- Der 360°-Rundgang von Google Street View lädt erst nach Einwilligung per Klick.
- Eine Content-Security-Policy in jeder HTML-Datei blockiert fremde Server. Wer etwas Externes einbindet, muss sie
  erweitern und die Datenschutzerklärung ergänzen.

## Lizenzen

- Schriften Bitter, Source Sans 3 und Oleo Script: SIL Open Font License, Lizenztexte in `assets/fonts`
- Logo: [Pixabay](https://pixabay.com/de/vectors/schwein-schweinefleisch-575824/)

## Versionen

| Version | Änderung |
| --- | --- |
| v12.0 | Neues Design in Beige, Wochenblatt automatisch aus der PDF, Rechtstexte überarbeitet |
| v11.0 | Heiße Theke statt Olivenöl, Werbung für KW 2/3 |
| v10.0 | Wie v7.0, mit Werbung für KW 50/51 |
| v9.0 | Verlinkung auf Instagram |
| v8.0 | Gewinner der Trikot-Verlosung auf der Startseite |
| v7.0 | Angebotsflyer Olivenöl und Willkommenstext |
