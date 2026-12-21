# Train Sim Germany

Die Web-App zum Roblox-Spiel **Train Sim Germany**: Trainings, Server, News, Statistiken und Karriere, alles an einem Ort.

Die Seite ist reines HTML, CSS und JavaScript. Es gibt keinen Build-Schritt, sie läuft direkt auf GitHub Pages oder jedem anderen Webserver.

## So ist die Webseite aufgebaut (kurz erklärt)

Diese Übersicht ist für Einsteiger gedacht. Sie erklärt, wo was liegt und wer was darf.

### Jede Seite ist eine eigene Datei

| Datei | Seite |
|---|---|
| `index.html` | Startseite |
| `netz.html` | Netz (alle Strecken, eine Strecke: `netz.html#/R001`) |
| `server.html` | Server (ein Server: `server.html#/<Server-ID>`) |
| `spieler.html` | Alle Spieler, die gerade spielen (A–Z, mit Profilbild und Rang) |
| `trainings.html` | Trainings |
| `neuigkeiten.html` | Neuigkeiten (eine Neuigkeit: `neuigkeiten.html#/<id>`) |
| `karriere.html` | Karriere und Bewerbungen |
| `team.html` | Das Team (ab Junior Supervisor) |
| `statistiken.html` | Statistiken |
| `faq.html` | Häufige Fragen |
| `einstellungen.html` | Einstellungen |
| `symbole.html` | Symbole zum Herunterladen – nur für Chief Engineer (Komplettpaket mit 2.470 Symbolen) |
| `privacy.html`, `terms.html` | Datenschutz und Nutzungsbedingungen |

Alle Seiten haben denselben Kopf (Leiste oben) und denselben Fuß (dunkler Bereich unten). Welche Seite gerade offen ist, steht im `<body>`: `<body data-page="netz">`. Daran erkennt `assets/js/app.js`, was es anzeigen soll. Alte Links wie `index.html#/server/abc` funktionieren weiter – sie werden automatisch auf `server.html#/abc` umgeleitet.

### Design

- Schrift: **Rubik**, lokal eingebunden (`assets/fonts`, SIL Open Font License)
- Symbole: eigene Linien-Symbole mit rotem Akzent in `assets/js/symbole.js` (siehe „Symbole“ oben); Marken-Logos (Roblox, Discord, X, YouTube …) kommen weiter von **[Simple Icons](https://simpleicons.org)** (CC0) aus `icons.css`.
- Aufbau 1:1 wie die Webseite der Magdeburger Verkehrsbetriebe (gleiche Klassen wie `seitenkopf`, `kachel`, `pfeil-liste`, `neuigkeit` …), Akzentfarbe DB-Rot `#EC0016`, alle Farben in `assets/css/variables.css`.
- Bilder bekommen einen ©-Kasten und öffnen sich groß beim Antippen, Videos laufen im Videoplayer der MVB (`assets/js/bausteine.js`).
- Neuigkeiten als Karten mit leicht durchsichtigem Bild, das beim Darüberfahren sanft größer wird.
- Markierter Text ist rot hinterlegt, Fokusrahmen sind rot.
- Keine verspielten Animationen, kein Ladebildschirm. Der Assistent schreibt seine Antworten Buchstabe für Buchstabe.
- Kein elastisches Nachfedern beim Scrollen und kein Hineinzoomen (`assets/js/seite.js`).
- Responsiv für Handy, Tablet und Desktop.
- Heller Modus, Dunkler Modus oder „Wie mein Gerät“ (Standard) – über „Darstellung“ in der Leiste.
- Acht Sprachen, Standard „Automatisch“ (siehe unten).
- Alle Illustrationen sind eigene SVGs in `assets/img`.

## App & Spielbild

Die Seite ist eine installierbare Web-App (PWA): Auf dem Handy über „Zum Startbildschirm hinzufügen“ bzw. „App installieren“ im Menü, am PC über das Installieren-Symbol in der Adressleiste. Danach startet sie wie eine eigene App mit Icon und funktioniert auch offline.

**Logo:** `assets/img/logo.svg` ist das Zeichen – bewusst schlicht und flach (keine Verläufe, kein Glanz): ein Zug von vorne in DB-Rot (Frontscheibe und zwei Scheinwerfer ausgespart), darunter die Schiene. `assets/img/logo-white.svg` ist die einfarbig weiße Variante für rote oder dunkle Flächen, `assets/img/favicon.svg` die quadratische Fassung (weiß auf Rot) für den Browser-Tab. Die App heißt überall nur **„Train Sim Germany“** (Titel, Startbildschirm, Manifest). Als PNG mit transparentem Hintergrund: `assets/icons/logo-1024.png` und `logo-white-1024.png`.

Das App-Icon ist gleichzeitig das Spielbild auf Roblox. Vorlage ist `assets/img/app-icon.svg` (das Zeichen in Weiß mittig auf DB-Rot – Startbildschirme brauchen eine Fläche), daraus sind alle Größen erzeugt:

| Datei | Wofür |
|---|---|
| `assets/icons/roblox-game-icon.png` | Roblox-Spiel-Icon (512 × 512, randlos – Roblox rundet die Ecken selbst) |
| `assets/icons/roblox-thumbnail.png` | Roblox-Vorschaubild und Link-Vorschau (1920 × 1080) |
| `assets/icons/icon-192.png`, `icon-512.png` | App-Icon (mit runden Ecken) |
| `assets/icons/icon-maskable-512.png` | App-Icon für Android (randlos, das System schneidet die Form zu) |
| `assets/icons/apple-touch-icon.png` | iPhone/iPad-Startbildschirm (180 × 180) |
| `assets/icons/favicon-32.png` | Browser-Tab |

`manifest.webmanifest` beschreibt die App (Name, Icons, Schnellzugriffe auf Trainings, Server und News), `sw.js` sorgt für den Offline-Modus. Wenn sich Dateien ändern, holt die App sie automatisch neu, solange eine Verbindung besteht.

## Navigation & Profil

- **Leiste oben:** weiß (im dunklen Modus dunkel), links Logo und **„TSG“**, in der Mitte die wichtigsten Seiten (Startseite, Netz, Server, Neuigkeiten, Karriere, Team), rechts **Darstellung**, **Suche**, **Profil** und **Menü**. Die aktuelle Seite ist rot markiert.
- **Menü:** öffnet unter der Leiste eine Karte mit allen Seiten, jede mit Symbol. Klick daneben oder Esc schließt.
- **Darstellung:** Heller Modus, Dunkler Modus, Wie mein Gerät, Sprache.
- **Angemeldet** zeigt das Profil-Symbol dein Bild. Es öffnet eine Karte mit Name und Rang, Einstellungen, Statistiken, für Chief Engineer „Symbole herunterladen“ und Abmelden.
- **Fußbereich:** dunkel, mit Spalten (Fahren, Community, Über uns, Kontakt) – dort steht auch der Link zu „Symbole zum Herunterladen“.
- **Hilfe-Knopf** unten rechts öffnet den TSG-Assistenten.
- **Mit Roblox anmelden:** Ist in `assets/js/config.js` die Client-ID eingetragen, führt das Profil-Symbol zum Roblox-Login (siehe „Roblox-Login“). Nach dem Login kommt man auf die Seite zurück, auf der man war.

## Roblox-Login: nur die Client-ID eintragen

1. Auf [create.roblox.com/dashboard/credentials](https://create.roblox.com/dashboard/credentials) unter **OAuth 2.0 Apps** eine App anlegen.
2. **Redirect URL:** genau die Adresse der Seite, z. B. `https://loris6.github.io/Train-Sim-Germany/` (mit `/` am Ende, ohne `index.html`, `#` oder `?`). Zum Testen zusätzlich `http://localhost:8000/`.
3. **Scopes:** `openid` und `profile`.
4. **Privacy Policy URL:** `…/privacy.html`, **Terms of Service URL:** `…/terms.html`.
5. In **`assets/js/config.js`** die Client-ID eintragen – fertig:

```js
roblox: {
  clientId: '1234567890123456789', // aus dem Roblox-Dashboard
  groupId: 33684346,               // Roblox-Gruppe von Train Sim Germany
  redirectUri: '',                 // leer = Adresse der Seite
},
```

Die Anmeldung läuft mit **PKCE** direkt zwischen Browser und Roblox (Roblox erlaubt das ausdrücklich für reine Web-Apps, CORS ist freigeschaltet). Ein Client-Secret wird nicht gebraucht und gehört nie in die Seite. Die App prüft `state` und `nonce`, lädt Nutzer-ID, Name, Anzeigename und Profilbild, macht den Refresh-Token sofort ungültig und speichert nur das öffentliche Profil im Browser. Danach geht es zurück auf die Seite, von der aus man sich angemeldet hat.

**Rang aus der Roblox-Gruppe:** Nach dem Login fragt die App die Rolle des Spielers in der Gruppe (`groupId`) ab und gibt ihm den passenden Rang – über das Kürzel in eckigen Klammern, sonst über den Namen. Die Ränge sind genau die Rollen der Gruppe (von hoch nach niedrig): [CEN] Chief Engineer, [CDR] Community Director, [OM] Operation Manager, [PJE] Project Engineer, [PRD] Public Relations Department, [SGM] Signaller Manager, [CDM] Conductor Manager, [PSM] Platform Staff Manager, [DM] Driver Manager, [SV] Supervisor, [J-SV] Junior Supervisor, [SG] Signaller, [CD] Conductor, [PS] Platform Staff, [QD] Qualified Driver, [LD] Learning Driver. „[PRD] Puplic Relations Department“ wird trotz Tippfehler über das Kürzel erkannt. **Wer nicht in der Gruppe ist, ist [G] Guest (Gast)** und bekommt im Profil den Hinweis mit Link zur Gruppe. Eine Rolle ohne passendes Kürzel oder passenden Namen zählt als Learning Driver. Testkonten („[AT] Alpha Test Accounts“, Bots) zählen nicht als Rang. Was man darf, hängt am Rang: Trainings anbieten ab Supervisor, Neuigkeiten, Stellen und Bewerbungen ab Public Relations Department – das Backend prüft das bei jeder Anfrage selbst. Der Rang aus der Gruppe lässt sich nicht von Hand ändern und wird spätestens alle 10 Minuten beim Öffnen der App aktualisiert. Die Abfrage läuft über `groupsApi` in `data.js` (roproxy.com), weil Roblox sie nicht direkt aus dem Browser erlaubt.

## Benachrichtigungen für Trainings

Die Glocke auf den Trainingskarten (oben links, gegenüber der Server-Anzeige), im Training-Detail und oben auf der Trainingsseite (alle Trainings des nächsten Rangs) schaltet echte Benachrichtigungen des Geräts ein. Beim ersten Mal fragt der Browser um Erlaubnis, danach kommt sofort eine Bestätigung. Sobald der Trainingsserver öffnet (15 Minuten vor Beginn), meldet sich das Gerät mit Training, Uhrzeit, Server und Leitung; „Beitreten“ in der Benachrichtigung startet Roblox direkt im Trainingsserver, ein Tippen auf die Benachrichtigung öffnet das Training in der App.

- **Ohne Backend** kommen die Benachrichtigungen, solange die App offen oder im Hintergrund ist.
- **Mit Backend** (`api` in `config.js`) kommen sie per **Web-Push** auch bei geschlossener App – auf Android und am PC in Chrome, Edge und Firefox, auf dem iPhone/iPad ab iOS 16.4, wenn die App über „Zum Home-Bildschirm“ installiert ist.

## Backend (optional)

Für alles, was ein Server braucht, liegt im Ordner [`backend/`](backend/README.md) ein kleines Backend (kostenlos als **Cloudflare Worker** oder mit **Node.js**, keine Pakete nötig):

| Funktion | Was es macht |
|---|---|
| **Web-Push** | Speichert, wer für welches Training benachrichtigt werden will, und schickt die Benachrichtigung zur richtigen Zeit (verschlüsselt nach RFC 8291, VAPID-Schlüssel erzeugt es selbst) |
| **Bewerbungen** | Speichert Bewerbungen mit dem angemeldeten Roblox-Konto, Ergebnis und allen Antworten (180 Tage) und meldet sie in einem privaten Discord-Kanal (`DISCORD_WEBHOOK_URL`). Ab PRD: prüfen, bestanden/nicht bestanden, Bestandene über `DISCORD_RESULTS_WEBHOOK_URL` beglückwünschen. Stellen öffnen/schließen und Zeiträume. Höchstens 3 Bewerbungen pro Tag und eine pro Stelle |
| **Trainings & News** | Trainings (ab Supervisor, eine Rolle pro Training) und Neuigkeiten (ab PRD, Foto/Video, bis zu 2 Buttons, hochgeladene Bilder) für alle; löschen kann nur, wer sie erstellt hat |
| **Einstellungen** | Darstellung, Sprache, gemerkte Trainings und Glocken für alle Geräte des Kontos |
| **Echte Zahlen** | Gruppenmitglieder (auch je Rolle), Spieler online, Besuche, Favoriten, Discord-Mitglieder – alle 10 Minuten neu; Spieler online je Stunde für das Diagramm (30 Tage) |
| **Live aus dem Spiel** | Laufende Server mit Rollen und Spielern, wer welchen Zug fährt, beendete Fahrten (km, Pünktlichkeit, Strecke) und Spielzeit je Spieler – für Server-Seite, „Spieler“ und Statistik (`backend/game.js`) |
| **Spieler** | `GET /api/players/online`: alle Spieler auf sichtbaren Servern mit Name, Profilbild und Rang (Rang 6 Stunden zwischengespeichert) |
| **Privatsphäre** | Speichert „Profil öffentlich“ und „Statistik öffentlich“; `GET /api/players/<id>` liefert ein Profil nur, wenn es öffentlich ist |
| **Private Server** | Vom Spiel gemeldet; Einstellungen des Besitzers (Name, Begrüßung, Link, sichtbar), Beitreten über die App oder nur über Roblox |
| **Benachrichtigungen** | Geräte pro Konto (bis zu 6) für Bewerbungen und Team – Web-Push auch bei geschlossener App |
| **E-Mails** | Bewerbung nach dem Absenden und Ergebnis nach der Auswertung an die E-Mail des Bewerbers (Brevo oder Resend) |
| **Theorie-Prüfung** | `GET /api/theory` (eigener Stand + Anforderungen), `POST /api/theory/start` und `/submit` für die Webseite; `POST /api/game/theory/<userId>/sync`, `/start`, `/submit` für Roblox (mit `GAME_API_KEY`). Die Fragen stehen in `backend/fragen.js`, die Auswertung mit KI-Prüfung in `backend/theory.js` |
| **Sitzung** | Nach dem Login schickt die App das von Roblox signierte ID-Token; das Backend prüft Signatur, Client-ID und Ablauf und gibt eine eigene Sitzung (30 Tage, Abmelden beendet alle) |

**Einrichten in 5 Minuten:** Cloudflare-Konto anlegen, API-Token erstellen und auf GitHub unter *Settings → Secrets → Actions* `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID` eintragen, dann unter *Actions* „Backend veröffentlichen“ starten – die Adresse landet automatisch in `config.js`. Schritt für Schritt in [`backend/README.md`](backend/README.md). Gespeichert wird in einem Durable Object (im kostenlosen Tarif enthalten, nichts weiter anzulegen).

Solange das Backend fehlt, läuft alles andere mit Beispieldaten. Teammitglieder sehen „Training anbieten“, „Neuigkeit“ und „Bewerbungen prüfen“ trotzdem (je nach Rang) und bekommen beim Antippen die Anleitung. **Geheime Werte** (Discord-Webhooks, `GAME_API_KEY`) gehören nur in GitHub-Secrets, `backend/.env` oder Cloudflare-Secrets – nie in eine Datei im Repository.

## Trainings erstellen und beitreten (Webseite)

- **Titel und Leitung automatisch:** Der Titel ergibt sich aus dem Rang (z. B. „Qualified Driver Training“), Leitung ist immer, wer das Training erstellt.
- **Ort:** Die Webseite schaut, in welchem Spiel die Leitung gerade ist. Ist sie in einem **Sub-Game**, wird dieser Ort genommen; ist sie nur im Hauptspiel, steht „Ort folgt“.
- **Beitreten:** Der Knopf startet Roblox im **Hauptspiel**. Dort erscheint „Teleport zu … wird vorbereitet“, der Server fragt das Backend (`/api/game/training/zugang`), ob der Spieler darf (Rang, bestandene Theorie, freie Plätze, Zeitfenster), und schickt ihn mit einem Einmal-Ticket (5 Minuten gültig) ins Sub-Game. Das Sub-Game prüft das Ticket noch einmal (`/api/game/training/einlass`) – ohne gültiges Ticket geht es zurück ins Hauptspiel.

## Trainings im Spiel

Im Roblox-Menü (`StarterGui.Menu.container.Training`) durchläuft jeder Spieler für seinen **nächsten** Rang drei Abschnitte. Oben stehen sie als „Training Selector“, „Theory Quiz“ und „Practical Training“ – reine Anzeige (nicht klickbar), fertige Abschnitte bekommen den grünen Hintergrund mit Haken aus dem Design. Das Skript fügt dem Design nichts hinzu: Alle Zustände (fertig/offen, leuchtend/abgedunkelt, zugewiesene Kalenderzeile) werden aus den Vorlagen im Layout übernommen. Das Menü wechselt von selbst weiter, sobald ein Abschnitt fertig ist.

1. **Anforderungen** – je Rang im Modul `TSGTrainingKonfig` (beliebig viele, eine Zeile kopieren reicht). Standard: Rang 1 (Guest/Learning Driver → Qualified Driver) Gruppe beitreten (Zeile antippen öffnet den Beitritt), 1 h Spielzeit, 50 XP · Rang 2 (→ Platform Staff) 300 XP und 6 h · Rang 3 (→ Conductor) 600 XP · Rang 4 (→ Signaller) 1000 XP und 72 h Spielzeit. XP kommen aus `player.playerStats.Erfahrung`, die Spielzeit zählt das Skript selbst. Rote Balken laufen von links nach rechts bis zum Fortschritt.
2. **Theorie** – höchstens 10 gewichtete Fragen zum nächsten Rang (Auswahl, Mehrfachauswahl, Texteingabe), Bestehen ab 90 %. Ergebnis als Meldung in `container.notify`. Nicht bestanden: genau 4 Tage gesperrt (ab Absende-Uhrzeit), dann ist nur noch das TextLabel mit der Restzeit sichtbar.
3. **Praktisch** – wer besteht, bekommt eine Nummer in der Warteschlange (`#1902`). Jeder Server teilt daraus dasselbe zu: kleinste Nummer → frühestes Training des Rangs mit freiem Platz, jeder steht in genau einem Training. Trainings, Uhrzeit, Leitung (rot umrandet) und Supervisors (schwarz umrandet) kommen aus der App. Tags: Ziel-Rang in seiner Teamfarbe, Belegung, Warteschlangen-Nummer, Offen/Geschlossen. „Join Assessment“ ist nur grün und klickbar, solange der Trainingsserver offen ist (15 Minuten vor Beginn bis Ende), und teleportiert in einen reservierten Server je Training. Der Kalender zeigt alle kommenden Trainings des Rangs, das zugewiesene oben („zugewiesen 09.11.2026 — 18:00 (in 21 min)“).

### Theorie: Fragenkatalog, Webseite und Roblox

- **Fragen** – je Rang bis Signaller 10 Fragen in `backend/fragen.js` (eine Datei für Webseite und Spiel). Fragearten: eine richtige Antwort (`auswahl`), mehrere richtige (`mehrfach`), Auswahlliste (`liste`), Wahr/Falsch (`wahrfalsch`), Textfeld (`text`) und Zahl (`zahl`). Bestehen ab **90 %**.
- **KI-Prüfung** – Textantworten prüft `kiPruefen()` in `backend/theory.js`: genaue Antwort, kleine Tippfehler (bis 1 Fehler je 5 Buchstaben) oder alle Stichworte im Satz (z. B. „die Türen werden geschlossen“). Das Ergebnis zeigt pro Frage, warum sie als richtig oder falsch gezählt wurde.
- **Webseite und Roblox gleich** – der Stand liegt im Backend. Wer auf der Webseite besteht, ist auch im Spiel fertig, und umgekehrt. Auf `trainings.html` sieht jeder nur seinen eigenen Stand und darunter die kommenden Trainings für seinen nächsten Rang. Die Prüfung startet auf der Webseite erst, wenn das Spiel die Anforderungen (XP, Spielzeit …) einmal gemeldet hat.
- **Sperre** – nicht bestanden: genau 4 Tage ab der Sekunde des Absendens (Webseite und Spiel zählen sekundengenau herunter).
- **Ersatz-Fragen fürs Spiel** – ist die App nicht erreichbar, nutzt Roblox die Fragen aus `TSGTrainingKonfig`. Nach jeder Änderung an `backend/fragen.js` einmal `node tools/fragen_nach_lua.mjs` ausführen, dann sind sie dort gleich.

„← Return“ schließt das Training und zeigt die Buttons wieder (im Kalender geht es zurück zum Assessment). Knöpfe spielen einen leisen, modernen Klick (Roblox_UI_Bright_Click), Abschnitte gleiten weich herein.

**Ein Hauptschalter** in `TSGTrainingKonfig`: `K.Echtzeit = true` = alles echt (Rang, XP, Spielzeit, Trainings aus der App, 4 Tage Sperre, Teleport, Speichern). `K.Echtzeit = false` = **Simulation von allem**: Start als Gast, XP, Spielzeit und Gruppe springen nach 10 Sekunden auf den nötigen Wert, die Sperre dauert 10 Sekunden, Beispiel-Trainings, „Join“ befördert nach 10 Sekunden in den nächsten Rang – nichts wird gelesen oder gespeichert. Vor dem Veröffentlichen immer `true`.

## Datenschutz & Nutzungsbedingungen

`privacy.html` (Datenschutzerklärung) und `terms.html` (Nutzungsbedingungen) sind eigene Seiten im Design der App. Verlinkt sind sie in der Fußzeile, im Menü, in den Einstellungen und beim Roblox-Login. Name, Anschrift und E-Mail des Betreibers, der Anbieter des Backends (`backendHost`) sowie das Datum stehen in `config.js` unter `legal` und werden automatisch eingesetzt. **Bitte vor dem Veröffentlichen ausfüllen und prüfen** – die Texte sind eine Vorlage für dieses Projekt, keine Rechtsberatung. Kommen neue Funktionen hinzu (z. B. Live-Daten aus dem Spiel oder ein anderer Anbieter für das Backend), müssen beide Texte angepasst werden.

## Sprachen

In den Einstellungen gibt es **Automatisch** (übernimmt die Sprache des Geräts; ist sie nicht dabei, gilt Englisch) und Deutsch, English, Français, Español, Italiano, Nederlands, Polski und Türkçe, jeweils mit Flagge (`assets/img/flags`). Datum, Wochentage und Zahlen erscheinen im Format der gewählten Sprache.

- **Ausgangstext ist Deutsch.** Im Code steht jeder Text als `t('deutscher Text')`; der feste Text aus `index.html` wird automatisch übersetzt.
- **Übersetzungen:** `assets/js/i18n/<sprache>.js` – ein Objekt `{ "deutscher Text": "Übersetzung" }` für Oberfläche und Inhalte aus `data.js` (News, Stellen, Trainings …). Platzhalter wie `{n}` oder `{name}` müssen in der Übersetzung bleiben.
- **Fehlt eine Übersetzung** (z. B. bei einer neuen News), erscheint der deutsche Text. Neue Inhalte also zuerst auf Deutsch eintragen und die Übersetzung in den Sprachdateien nachtragen.
- **Neue Sprache:** in `app.js` bei `LANGS` eintragen, Flagge nach `assets/img/flags` legen und `i18n/<code>.js` anlegen.

## Inhalte anpassen

Alle Texte, Zahlen und Links stehen in **`assets/js/data.js`**:

```js
links: {
  play: 'https://www.roblox.com/games/140440792597921/…', // Spiel-Link
  group: 'https://www.roblox.com/communities/…', // Roblox-Gruppe
  discord: 'https://discord.gg/…',          // Discord-Einladung
},
```

Dort stehen auch die Rollen-Karten der Startseite (`roleCards`), Server, Trainings, News und Jobs (`jobs`).

**Server & Fahrplan:** Jeder Server in `servers` hat als `id` seine Server-ID aus dem Spiel (JobId, z. B. `b1cb1816-7d85-457c-9f32-2a1422d00e17`). Sie ist die Adresse der Detailseite (`#/server/<id>`) und sorgt dafür, dass „Beitreten“ direkt in diesen Server führt. `lines` sind die Linien, die dort fahren. Die Linien stehen in `lines`:

```js
'ic-55': { name: 'IC 55', cat: 'ic', train: 'IC 2', every: 120, offset: 10, no: 2030,
  stops: [['Magdeburg Hbf', 0], ['Köthen', 38], ['Halle (Saale) Hbf', 56], ['Leipzig Hbf', 80]] },
```

Das Netz liegt im Osten: Magdeburg, Halle, Leipzig und Berlin, dazu der EC 95 Berlin – Frankfurt (Oder) – Poznań – Warszawa Centralna. `cat` ist die Gattung (`ice`, `ec`, `ic`, `ire`, `re`, `rb`, `s`), `stops` sind die Halte mit Minuten ab dem ersten Halt, `every` der Takt, `offset` die erste Abfahrt nach Mitternacht und `no` die erste Zugnummer. Jede Linie fährt in beide Richtungen. Daraus berechnet die App jede Minute, welche Züge gerade wo sind (inkl. Verspätung), die Abfahrten an jedem Bahnhof mit Gleis und – aus `players` – welche Spieler welchen Zug fahren, wo Platform Staff steht und wer welches Stellwerk besetzt (Bahnhöfe mit „Hbf“ oder mindestens drei Linien haben ein Stellwerk). Züge ohne Spieler fährt die KI. `focus` bei Trainingsservern legt fest, welche Rolle dort vor allem gespielt wird. Das sind Demo-Daten; später können Züge und Spieler live aus dem Spiel kommen.

**Videos in News:** `video` ist entweder eine eigene Datei (`assets/video/…mp4`, mit `poster` als Vorschaubild) oder ein YouTube-Link. YouTube wird erst nach dem Antippen geladen (`youtube-nocookie.com`). Die drei Beispiel-Clips sind aus den eigenen Illustrationen erzeugt (`node tools/render_videos.mjs`, braucht Playwright und ffmpeg) und können durch echte Spielvideos ersetzt werden.

**Strecken:** Jede Strecke in `routes` hat eine Nummer (`no`: `R001`, `R002`, …). Die Nummer steht auf den Streckenkarten, in den meistbefahrenen Strecken und in „Meine Statistik“ – das Spiel meldet beendete Fahrten mit dieser Nummer. `nets` ordnet die Strecken den Netzen für „Pünktlichkeit nach Netz“ zu. Neue Strecken einfach mit der nächsten Nummer anhängen. `lineId` verweist auf die Linie in `lines` (daraus kommen Halte und Minuten für Hin- und Rückfahrt auf `#/netz/<Nummer>`), `cat` bestimmt das Linienzeichen (`s` = S-Bahn, `re`/`rb` = Regionalverkehr, `ice`/`ic`/`ec` = Fernverkehr), `spawns` sind die Spawnpunkte als Paare `[Bahnhof, Name des Abstellgleises bzw. Depots]` – sie erscheinen im Verlauf am jeweiligen Halt.

**Züge:** `trains` sind die Fahrzeuge im Spiel (ID, Name, Baureihe, Gattung). „Meine Statistik“ ordnet sie nach Gattung in Fernverkehr, Regio und S-Bahn, die Server-Seite zeigt damit die Namen der Züge. Die IDs stehen auch in `backend/sync.js` (`VEHICLES`).

**Karriereportal:** Die Stellen stehen in `jobs` und erscheinen nach `team` gruppiert (offene zuerst, „Dringend gesucht“ vorne). Jede Stelle hat eine eigene Seite mit Aufgaben, Anforderungen und rechts einem dunklen Kasten mit Dauer, Zahl der Fragen, Antwortzeit und „Jetzt bewerben“.

**Bewerbung in drei Schritten, nur sechs Fragen** (in `app.js` bei `applyQuestions`):

1. **Über dich:** Roblox-Name (angemeldet fest), Discord, E-Mail, Rang und seit wann man spielt.
2. **Deine Antworten:** beim Supervisor zuerst der Bereich (nur bis zum eigenen Rang wählbar), dann
   - Warum möchtest du Teil des Teams werden? (mind. 40 Zeichen)
   - Welche Erfahrung bringst du für diese Stelle mit? (mind. 30 Zeichen)
   - eine Frage je Stelle (`JOB_QUESTION`, z. B. beim Moderator „Ein Spieler beleidigt andere im Chat. Wie gehst du vor?“)
   - Wie viel Zeit hast du pro Woche? (Unter 2 / 2–5 / 5–10 / Über 10 Std.)
   - An welchen Tagen bist du meistens da? (Mo–So)
   - Möchtest du uns etwas zeigen? (Link, freiwillig)
3. **Absenden:** Überblick über alle Angaben, Bestätigung, „Bewerbung senden“.

„Weiter“ prüft nur den aktuellen Schritt; Fehler stehen direkt am Feld. Es gibt keine Punkte mehr (`score`/`total` sind 0) – das Team liest die Antworten.

**Bewerbungen:** Mit Backend werden sie gespeichert, vom Public Relations Department (und höher) in der App geprüft und an Discord gemeldet (Webhooks nur im Backend, nie in der Seite); ohne Backend werden sie nur im Browser gespeichert (Demo).

**Ränge & Trainings:** `ranks` enthält alle Rollen der Roblox-Gruppe in der Reihenfolge des Ausbildungswegs: Guest → Learning Driver → Qualified Driver → Platform Staff → Conductor → Signaller, danach die Teamränge (Junior Supervisor, Supervisor, Manager, Public Relations Department, Project Engineer, Operation Manager, Community Director, Chief Engineer). Guest [G] ist, wer nicht in der Roblox-Gruppe ist. Supervisor ist ein Teamrang ohne eigenes Training (Bewerbung über die Karriere) und leitet die Trainings – ab Supervisor darf man Trainings erstellen. Jeder Rang hat ein Kürzel (`prefix`, z. B. LD, QD, PS, CD, SG, SV, PRD) und die Zahl der Spieler (`members`), die auf der Startseite bei den Rollen steht – mit Backend oder Proxy kommt sie live aus der Gruppe. Die Trainingsseite zeigt nur die Trainings für den nächsten Rang an. `me` ist der Spieler im Demo-Modus; mit Roblox-Login kommt der Rang aus der Roblox-Gruppe. `trainings` ist ein Wochenplan, den die App für zwei Wochen ausrollt. Aktuell sind das Beispieldaten. Später können sie über eine API mit echten Spieldaten befüllt werden.

## Symbole hinzufügen

1. `assets/js/symbole.js` öffnen.
2. In `SYMBOL_PFADE` einen neuen Eintrag anlegen – Name und Pfad (Zeichenfläche 24 × 24, nur Linien). Mit zwei Pfaden wird der zweite rot (Akzent):

```js
meinSymbol: ["M4 12h16", "M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
```

3. Benutzen: im HTML `<span data-symbol="meinSymbol"></span>`, im JavaScript `symbol('meinSymbol')`.

Das neue Symbol erscheint automatisch auch auf `symbole.html` zum Herunterladen. Die Haupt-Symbole der Seiten heißen `netz`, `server`, `training`, `linie`, `zug`, `spieler`, `haus`, `zeitung` und `diagramm`.

**Klick-Stile:** Auf `symbole.html` gibt es neben „Normal“ zehn klickbare Stile, je mit 3 Bildern `normal`, `hover` und `gedrueckt` (in Roblox für `Image`, `HoverImage` und `PressedImage` eines ImageButtons):
- **5 Linien-Stile** – das Symbol selbst reagiert: Linie wird dicker, Linie wird rot, grau → dunkel (wie Reiter), roter Strich darunter, weiß für dunkle Roblox-Menüs.
- **5 Knopf-Stile** – das Symbol liegt auf einer Fläche: rot gefüllt, umrandet, Kreis, dunkel, 3D-Knopf.

Die Stile stehen in `KLICK_STILE` in `assets/js/symbol-download.js`.

**Zusatz für jedes Symbol:** „Öffnen (+)“, „Schließen (×)“, „An (Haken)“, „Aus (Minus)“ und „Neu (roter Punkt)“ setzen einen kleinen Kreis unten rechts an jedes Symbol – so wird z. B. aus `chatOeffnen` auch „Chat schließen“. „Paar“ lädt beide Varianten (öffnen und schließen) auf einmal.

**Plattform:** „Normal“ = Linie 1,4 wie auf der Webseite. „Discord“ (2,1) und „Roblox“ (2,6) machen **alle** Symbole dicker, damit sie klein im Spiel bzw. im Chat gut zu sehen sind; die passende Größe wird gleich mit ausgewählt. Die Kärtchen auf der Seite zeigen die gewählte Dicke.

**Themen und Sprungleiste:** Alle TSG-Symbole stehen nach Themen sortiert (UI-Interface, Pfeile, Roblox-Steuerung, Mauszeiger, Smileys, Server, Währungen, Bücher, Kommunikation, Medien & Ton, Konto & Personen, Bahn & Verkehr, Bahnbetrieb, Fahrzeuge, Wahrzeichen, Alltag & Orte, Marken). Links steht eine Leiste mit einem kleinen Knopf pro Thema – ein Klick springt hin. Welche Webseiten-Symbole in welches Thema gehören, steht in `WEB_THEMEN` in `assets/js/symbol-download.js`.

**Farben:** Unter „Farben“ stehen alle Farben der Webseite und der Ränge – hell und dunkel – mit HEX, RGB und HSL zum Kopieren.

**Eigener Mauszeiger für Roblox:** `mauszeigerRoblox` hat die Spitze genau in der Bildmitte. Als PNG (Plattform Roblox, 64 oder 128 Pixel) hochladen und im Spiel z. B. `UserInputService.MouseIcon = "rbxassetid://…"` setzen.

**Eigene TSG-Symbole** (`assets/js/symbole-eigene.js`, über 200 Stück, selbst gezeichnet – auch Währungen, Bücher, Smileys, Mauszeiger und Marken wie Roblox, Roblox Studio, TikTok, Instagram, X, YouTube): Roblox-Steuerung (Chat öffnen/schließen, Nachricht, Ton/Mikrofon an/aus, Vollbild, Inventar, Teleport …), Bahnbetrieb (Türen, Stromabnehmer, Signal, Weiche, Zugfunk …), Fahrzeuge (ICE, Regionalzug, S-Bahn, U-Bahn, Tram, Loks, Güterwagen, Schwebebahn …) und Wahrzeichen (Magdeburger Dom, Brandenburger Tor, Fernsehturm, Kölner Dom, Elbphilharmonie, Holstentor, Frauenkirche …). Neues Symbol: eine Zeile in `SYMBOL_EIGENE` und den Namen in `SYMBOL_EIGENE_GRUPPEN` eintragen.

Das **Komplettpaket** (`assets/js/symbole-paket.js`, 2.318 weitere Symbole) ist aus den freien [Tabler Icons](https://tabler.io/icons) (MIT-Lizenz, © Paweł Kuna, Lizenz in `assets/symbole-paket-LIZENZ.txt`) in den Stil der Webseite umgewandelt: Linie 1,4 und das kleinste Detail in DB-Rot. Es wird nur auf `symbole.html` geladen. Die Seite zeigt den Download nur dem Rang Chief Engineer – das ist eine Sperre in der Anzeige, die Dateien selbst sind öffentlich.

Marken-Logos (`si-<name>`, z. B. `icon('si-discord')`) kommen weiter aus `icons.css`; neue Marken baut `tools/build_icons.py`:

```bash
npm install --prefix /tmp/icons @phosphor-icons/web simple-icons-font
pip install fonttools brotli
python3 tools/build_icons.py /tmp/icons/node_modules
```

## Linienzeichen

Linien wie RE1, S5 oder ICE28 erscheinen überall als flaches, abgerundetes Schild in der Farbe der Zugart: **S-Bahn grün**, **Regionalverkehr DB-Rot**, **Fernverkehr dunkel**. Links steht die Zugart, rechts fett die Nummer (`lineMark()` in `app.js`, Aussehen `.lmark` in `tsg.css`).

## Keine Einbettungen

Auf der Webseite ist nichts Fremdes eingebettet (keine YouTube-Player, keine Widgets). Gehört zu einer Neuigkeit ein YouTube-Video, zeigt die Seite nur eine Link-Karte; YouTube öffnet sich erst nach dem Antippen in einem neuen Tab. Eigene Videos laufen im eigenen Player.

## Lokal starten

```bash
npx http-server .
# oder
python3 -m http.server
```

Danach `http://localhost:8080` (bzw. `:8000`) öffnen.

## Struktur

```
index.html            Startseite
netz.html, server.html, spieler.html, trainings.html, neuigkeiten.html,
karriere.html, team.html, statistiken.html, faq.html, einstellungen.html
                      Je eine Seite (gleicher Kopf und Fuß, <body data-page="…">)
symbole.html          Symbole zum Herunterladen (SVG/PNG/ZIP, Roblox, Discord) – nur Chief Engineer
privacy.html          Datenschutzerklärung
terms.html            Nutzungsbedingungen
manifest.webmanifest  App-Beschreibung (Name, Icons, Schnellzugriffe)
sw.js                 Service Worker für den Offline-Modus und Benachrichtigungen
assets/css/variables.css  Alle Farben und Maße (hell und dunkel) – wie bei der MVB, nur in Rot
assets/css/style.css  Das Design der MVB (Kopf, Seitenkopf, Kacheln, Listen, Neuigkeiten, Fuß, Assistent …)
assets/css/tsg.css    Was nur TSG braucht: Spieler, Trainings, Rechtstexte, Symbole, News-Bilder …
assets/css/systeme.css, systeme-seiten.css  Ältere Stile der Systeme (Bewerbung, Trainings-Formulare, Fenster)
assets/js/config.js   Roblox-Client-ID, Gruppe, Adresse des Backends und Angaben für die Rechtstexte (keine Geheimnisse!)
assets/js/seite.js    Was auf jeder Seite passiert: Menü, Darstellung, Konto-Karte, Suche, kein Zoomen
assets/js/bausteine.js  News-Karten, ©-Kasten und große Bildansicht, Videoplayer
assets/js/data.js     Inhalte & Beispieldaten (Server, Linien, Trainings, News …)
assets/js/legal.js    Setzt die Angaben aus config.js in privacy.html und terms.html ein
assets/js/symbole.js      Alle Symbole (SVG mit rotem Akzent)
assets/js/symbole-paket.js    Komplettpaket: 2.318 weitere Symbole (Tabler Icons, MIT)
assets/js/symbol-download.js  Erzeugt SVG/PNG/ZIP auf symbole.html
assets/js/assistent.js    Fenster des TSG-Assistenten, lädt Python (Pyodide)
assets/ki/assistent.py    Der TSG-Assistent in Python: Themen, Antworten, Feedback
assets/js/app.js      Seiten, Sprache, Trainings, Server & Fahrplan, Zugansicht, Team, Spieler, Diagramme, Bewerbungen, Profil, Login, Einstellungen
assets/js/i18n/       Übersetzungen der Oberfläche und Inhalte (en, fr, es, it, nl, pl, tr)
assets/css/icons.css  Marken-Logos (Simple Icons) und alte Phosphor-Schrift (erzeugt)
assets/img/           Logo bzw. App-Icon, Illustrationen und Flaggen (SVG)
assets/video/         News-Clips (MP4) mit Vorschaubild
assets/icons/         App-Icons, Favicon, Roblox-Spiel-Icon und Vorschaubild (PNG)
assets/fonts/         Rubik, Phosphor und Simple Icons (woff2) mit Lizenzen
tools/build_icons.py  Baut die Teilmenge der Symbole
tools/render_videos.mjs Erzeugt die News-Clips aus den Illustrationen
backend/              App-Server: Trainings, News, Bewerbungen, Spieler, Team, Einstellungen, Web-Push
  app.js              Wege und Anmeldung (Web-Standards, läuft überall)
  content.js          Trainings, Neuigkeiten, Bilder, Stellen
  bot.js              Rechte für Trainings/News, Meldungen an Discord, Daten für den Discord-Bot, Feedback vom Assistenten
  applications.js     Bewerbungen, Prüfen, Ergebnis per Benachrichtigung und E-Mail, Glückwünsche an Discord
  chat.js             (früherer Chat, auf der Webseite nicht mehr genutzt) Gespräche: Anfragen, Spieler an Spieler, Gruppen, Moderation, Melden, Löschen
  channels.js         Server (Communities): Kanäle, Kategorien, Standardkanal, alte Nachrichten je Kanal
  bots.js             Eigene Bots: speichern, Regeln mit Vorlagen, Ereignisse, Grenzen
  commands.js         Befehle im Chat (/GetGroupData, /GetUser, /GetServers …) – Antworten vom TSG-Bot mit Knöpfen
  pservers.js         Private Server aus dem Spiel: Einstellungen des Besitzers, Server-Chats, Abgleich mit dem Spiel
  game.js             Live aus dem Spiel: laufende Server, Teams (Extern, Farbe, Reihenfolge), Rollen, Züge, Spieler-Status, Fahrten, Spielzeit, Statistik
  discord.js          Server-Chats mit Discord verbinden (Webhook oder Bot), Automationen, Voraussetzungen
  invites.js          Einladungen ins Spiel
  files.js            Fotos, Videos, PDFs im Chat: Hochladen in Stücken, signierte Links, Vorspulen
  roblox.js           Öffentliche Roblox-Daten (Spieler suchen, Rang in der Gruppe)
  secret.js           Geheimer Schlüssel für Sitzungen und signierte Links
  sync.js             Abgleich mit dem Spiel (Server, Spieler, Fahrten), Fahrzeug-IDs
  team.js             Steckbriefe des Teams (ab Junior Supervisor), im Rang seit, Beitrittsdaten
  mail.js             E-Mails an Bewerber (Brevo oder Resend), modern gestaltete Vorlagen
  stats.js            Echte Zahlen (Gruppe, Spiel, Discord)
  ranks.js            Ränge der Gruppe
  webpush.js          Web-Push (VAPID, Verschlüsselung nach RFC 8291, Zeitplan)
  lib.js              Kleine Hilfen
  worker.js           Start als Cloudflare Worker mit Durable Object (wrangler.toml)
  server.js           Start mit Node.js (.env)
  .env.example        Alle Einstellungen mit Erklärung
game/training/              Trainings im Spiel (siehe „Trainings im Spiel“)
  TSGTrainingKonfig.lua     ModuleScript in ServerStorage: Hauptschalter Echtzeit/Simulation, Anforderungen, Fragen, Ränge
  TSGTraining.server.lua    Script in ServerScriptService: Rang, Anforderungen, Theorie, Warteschlange, Join
  TSGTraining.client.lua    LocalScript in StarterGui.Menu.container.Training: GUI, Animationen, Sounds
  TSGTrainingTeleport.client.lua  LocalScript in StarterPlayerScripts (Hauptspiel): Fenster „Teleport zu … wird vorbereitet“
  TSGTrainingOrt.server.lua Script in ServerScriptService jedes Sub-Games: prüft das Ticket beim Betreten
game/TSGAppSync.server.lua  Roblox-Skript (Version 5, auch in jedes Sub-Game; ohne Shop): Server, Spieler, Teams („Extern“ als Attribut oder Werte-Objekt, Farbe, Zahl für die Reihenfolge – was ankommt, steht im Output), Züge und Fahrten, private Server
.github/workflows/backend.yml  Veröffentlicht das Backend automatisch bei Cloudflare
```

---

Train Sim Germany ist ein Fan-Projekt auf Roblox und steht in keiner Verbindung zur Deutschen Bahn AG oder zur Roblox Corporation.
