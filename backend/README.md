# Train Sim Germany – Backend (App-Server)

Die Anmeldung mit Roblox braucht **kein** Backend – dafür reicht die Client-ID in `assets/js/config.js`. Alles, was zwischen Geräten und Spielern geteilt wird oder geheim bleiben muss, läuft über das Backend:

- **Trainings anbieten** (ab Supervisor) – immer für genau eine Rolle (QD, PS, CD oder SG), löschen nur die eigenen
- **Neuigkeiten schreiben** (ab Public Relations Department) – Foto oder Video, Tag, bis zu 2 Buttons (Discord, YouTube, Roblox oder beliebiger Link)
- **Karriere verwalten** (ab PRD) – Stellen öffnen/schließen, Zeitraum (Vorlagen 7/14/30 Tage oder eigene Zeit), Höchstzahl an Bewerbungen, „Dringend gesucht“, Hinweis für Bewerber, Verlauf; Bewerbungen prüfen – das Ergebnis geht sofort als Nachricht `[✅ PASSED]` / `[❌ FAILED]` vom Prüfer in den Chat, als Benachrichtigung und per E-Mail; die Bestandenen gesammelt an Discord senden
- **Chat** – Spieler an Spieler, Gruppen (privat oder öffentlich, mit Regeln, Rechten und Befehlen), Anfragen ans Team, Fotos/Videos/PDFs; Moderation ab Supervisor
- **Benachrichtigungen, auch bei geschlossener App** – neue Chat-Nachrichten (für beide Seiten), Ergebnis einer Bewerbung, fürs Team neue Anfragen und Bewerbungen, Trainings
- **E-Mails an Bewerber** – nach dem Absenden die ganze Bewerbung, nach der Auswertung das Ergebnis (Brevo oder Resend)
- **Team-Steckbriefe** – Teamliste ab Junior Supervisor, „im Rang seit“, Beitrittsdaten und vom Teammitglied gepflegte Angaben (je nach Privatsphäre)
- **Einstellungen auf allen Geräten** – Darstellung, Sprache, gemerkte Trainings und Glocken
- **Echte Zahlen** – Gruppenmitglieder (auch je Rolle), Spieler online, Besuche, Favoriten, Discord-Mitglieder
- **Benachrichtigungen für Trainings per Web-Push**, auch wenn die App geschlossen ist
- **Privatsphäre**, die auch für andere gilt (öffentliches Profil)

Die Rechte kommen aus der Rolle in der Roblox-Gruppe und werden bei jeder Anfrage neu geprüft – in der App kann man sich keinen höheren Rang „einstellen“. Solange das Backend fehlt, sehen Teammitglieder ihre Knöpfe trotzdem und bekommen beim Antippen diese Anleitung.

## Am einfachsten: automatisch über GitHub (kostenlos)

Das Backend läuft kostenlos als **Cloudflare Worker**. GitHub veröffentlicht es selbst (Workflow `.github/workflows/backend.yml`) und trägt die Adresse in `config.js` ein.

1. Auf [cloudflare.com](https://dash.cloudflare.com/sign-up) ein kostenloses Konto anlegen und links einmal **Workers & Pages** öffnen (dabei bekommst du deine Adresse `<name>.workers.dev`).
2. **API-Token:** Oben rechts Profil → *API Tokens* → *Create Token* → Vorlage **„Edit Cloudflare Workers“** → erstellen und kopieren.
3. **Account-ID:** steht in Cloudflare unter *Workers & Pages* rechts („Account ID“).
4. Auf GitHub im Repository: *Settings → Secrets and variables → Actions → New repository secret*:
   - `CLOUDFLARE_API_TOKEN` = der Token aus Schritt 2
   - `CLOUDFLARE_ACCOUNT_ID` = die ID aus Schritt 3
   - optional `DISCORD_WEBHOOK_URL` (neue Bewerbungen), `DISCORD_RESULTS_WEBHOOK_URL` (Glückwünsche), `GAME_API_KEY` (Abgleich mit dem Spiel, eine lange Zufallszeichenkette)
   - optional für E-Mails: `BREVO_API_KEY` und `EMAIL_FROM` (siehe „E-Mails an Bewerber“)
5. *Actions → „Backend veröffentlichen“ → Run workflow*. Nach etwa einer Minute steht die Adresse in der Zusammenfassung und in `assets/js/config.js` bei `api`. Danach einmal ab- und wieder mit Roblox anmelden – fertig.

Bei jeder Änderung im Ordner `backend/` auf `main` veröffentlicht GitHub das Backend neu.

## Per Hand auf Cloudflare

```bash
cd backend
npx wrangler login
npx wrangler deploy                                   # Speicher (Durable Object) wird automatisch angelegt
npx wrangler secret put DISCORD_WEBHOOK_URL           # optional: Webhook 1 – neue Bewerbungen
npx wrangler secret put DISCORD_RESULTS_WEBHOOK_URL   # optional: Webhook 2 – Glückwünsche
npx wrangler secret put GAME_API_KEY                  # optional: Abgleich mit dem Spiel (Server, Spieler, Fahrten)
npx wrangler secret put DISCORD_NEWS_WEBHOOK_URL      # optional: Discord-Kanal für neue Neuigkeiten
npx wrangler secret put DISCORD_TRAININGS_WEBHOOK_URL # optional: Discord-Kanal für neue/abgesagte Trainings
npx wrangler secret put DISCORD_FEEDBACK_WEBHOOK_URL  # optional: Team-Kanal für Feedback aus dem TSG-Assistenten
npx wrangler secret put BOT_API_KEY                   # optional: Passwort (mind. 24 Zeichen) für deinen Discord-Bot
```

Danach die Adresse (`https://tsg-backend.<name>.workers.dev`) in `assets/js/config.js` bei `api` eintragen.

**Speicher:** Alle Daten liegen in einem einzigen **Durable Object mit SQLite** (im kostenlosen Tarif enthalten: 100.000 Anfragen und 100.000 geschriebene Zeilen am Tag). Jede Anfrage läuft dort, dadurch sehen alle sofort denselben Stand – wichtig für Chat und Käufe. Der Zeitplan in `wrangler.toml` (`crons`) verschickt alle 2 Minuten die fälligen Benachrichtigungen und räumt abgelaufene Einträge auf.

## Mit Node.js (eigener Server, Raspberry Pi, Render …)

Node.js ab Version 20, keine weiteren Pakete nötig.

```bash
cd backend
cp .env.example .env     # ROBLOX_CLIENT_ID, APP_URL, Webhooks, GAME_API_KEY usw. eintragen
node server.js           # läuft auf http://localhost:8787
```

Daten liegen in `data/store.json`, fällige Benachrichtigungen gehen jede Minute raus. `.env` und `data/` stehen in `.gitignore` und werden nie hochgeladen. Für Web-Push muss das Backend über **https** erreichbar sein.

## Abgleich mit dem Spiel

Das Skript [`game/TSGAppSync.server.lua`](../game/TSGAppSync.server.lua) (Version 4) kommt nach *ServerScriptService* und

- meldet alle 30 Sekunden (und beim Betreten/Verlassen) den Server, wer darauf ist und was jeder gerade macht (Team, Zug, Linie, Ziel, nächster Halt, Bahnhof),
- meldet die Teams mit „Extern“ und beendete Fahrten für die Statistik,
- setzt bei privaten Servern die Einstellungen aus der App um (Zutritt, Begrüßung, Chat im Spiel).

Einrichten: HTTP-Anfragen im Spiel erlauben, im Creator Dashboard unter *Secrets* das Secret `tsg_game_key` mit demselben Wert wie `GAME_API_KEY` anlegen (Domain: die Adresse des Backends, z. B. `tsg-backend.lorismziray01.workers.dev`) und oben im Skript die Adresse des Backends eintragen. Secrets aus dem Dashboard gelten nur auf echten Servern; zum Testen in Studio zusätzlich unter *Game Settings → Security → Secrets* eintragen. Im Output steht dann „[TSG] Mit der App verbunden“ oder was noch fehlt; das Team sieht den Stand auch auf der Server-Seite der App (mit Knopf „Skript kopieren“). Die Fahrzeug-IDs für die Statistik stehen in `sync.js` (`VEHICLES`) – sie müssen zu den IDs im Spiel passen. Den früheren Shop (Coins, Käufe) gibt es nicht mehr; ältere Skripte, die noch Coins schicken, stören nicht.

## E-Mails an Bewerber

Nach dem Absenden bekommt jeder Bewerber eine schön gestaltete E-Mail mit **allen Angaben und Antworten** (✓ richtig / ✗ falsch), nach der Auswertung eine zweite mit dem **Ergebnis**. Ohne Einrichtung werden keine E-Mails verschickt – alles andere läuft trotzdem.

**Brevo (empfohlen, kostenlos bis 300 E-Mails am Tag, keine eigene Domain nötig, Sitz in der EU):**
1. Konto auf [brevo.com](https://www.brevo.com) anlegen.
2. *Senders, Domains & Dedicated IPs → Senders → Add a sender*: deine Absenderadresse eintragen (z. B. die E-Mail des Teams) und den Bestätigungslink anklicken.
3. *SMTP & API → API Keys → Generate a new API key* und kopieren.
4. Auf GitHub als Secrets eintragen: `BREVO_API_KEY` (der Schlüssel) und `EMAIL_FROM` (die bestätigte Absenderadresse). Optional `EMAIL_REPLY_TO`.
5. Unter Actions „Backend veröffentlichen“ noch einmal starten.

Mit einer eigenen Domain geht auch **Resend** (`RESEND_API_KEY` + `EMAIL_FROM` mit dieser Domain). Hinweis: Absender mit Gmail-, GMX- oder Outlook-Adresse landen eher im Spam als eine eigene Domain.

## Benachrichtigungen (auch bei geschlossener App)

In der App unter *Einstellungen → Benachrichtigungen* einschalten. Das Gerät meldet sich dann beim Backend an (bis zu 6 Geräte pro Konto) und bekommt Web-Push für:

- **Chat** – jede neue Nachricht an alle anderen im Gespräch, „Anfrage angenommen“, „… hat dich zur Gruppe hinzugefügt“. **Nicht**, wer das Gespräch (oder die Chat-Übersicht) gerade offen hat, und nicht bei stummgeschalteten Gesprächen
- **Bewerbungen** – das Ergebnis `[✅ PASSED]` / `[❌ FAILED]`
- **Team** (ab Supervisor) – neue Anfragen im eigenen Bereich, ab PRD auch neue Bewerbungen
- **Trainings** – wie bisher über die Glocke

Chat-Benachrichtigungen sehen aus wie bei einem Messenger: Titel ist der Name, als Bild erscheint das **Roblox-Profilbild des Absenders** statt des Logos, und der Text beginnt mit dem ausgeschriebenen Rang – z. B. „**[SV] Supervisor:** Morgen um 19:30!“. (iPhone und iPad zeigen dabei immer das App-Icon, das Profilbild erscheint auf Android, Windows und macOS.)

Auf dem iPhone/iPad gehen Benachrichtigungen nur in der installierten App (Safari → Teilen → „Zum Home-Bildschirm“). Beim Abmelden wird das Gerät vom Konto getrennt.

## Chat

- **Gespräche:** Jeder angemeldete Spieler kann jedem Roblox-Spieler schreiben (per Name). Gibt es schon ein offenes Gespräch zwischen den beiden, geht es dort weiter.
- **Gruppen** (bis 50 Leute): privat (nur auf Einladung) oder öffentlich (unter *Gruppen* zu finden, jeder kann beitreten). Inhaber und Admins stellen ein: Name, Beschreibung, Farbe, **Regeln**, wer Leute hinzufügen darf (Inhaber / Admins / alle), wer schreiben darf (alle / nur Admins), Fotos und Videos, Langsam-Modus (5 s bis 5 min) und **Befehle** (für alle / nur Admins / aus, einzeln wählbar). Rollen: Inhaber, Admin, Mitglied. Wer entfernt wurde, kann einer öffentlichen Gruppe nicht wieder beitreten, bis ihn jemand einlädt. Verlässt der Inhaber die Gruppe, wird ein Admin (oder das älteste Mitglied) Inhaber.
- **Befehle** (`commands.js`): `/help`, `/rules`, `/GetGroupData` (alle Rollen der Gruppe), `/GetUser <Name>`, `/GetRank <Name>`, `/Online <Name>`, `/GetServers`, `/GetPrivateServers`, `/GetOnline`, `/GetStats`, `/GetTrainings`, `/GetNews`, `/GetTeam`, `/Members`, `/Play`, `/Discord`, `/Time`, `/Roll <Zahl>`, `/Ping` (dazu deutsche Kurzformen wie `/hilfe`, `/regeln`, `/würfeln`). Die Antwort schreibt der **TSG-Bot** als Karte mit Knöpfen (nur Links zu roblox.com, discord.gg oder in die App); Fehler sieht nur, wer gefragt hat. In Gruppen lassen sich Befehle einzeln abschalten – neue Befehle sind automatisch an. `/GetServers`, `/GetOnline`, `/Online` und „Im Spiel“ bei `/GetUser` brauchen das Spiel-Skript `game/TSGAppSync.server.lua` – es meldet alle 30 Sekunden seinen Server.
- **Gruppenbild:** wird in der App auf 256 × 256 zugeschnitten (JPEG, höchstens 300 KB) und unter `/media/chat/<id>` ausgeliefert. Wer es ändern darf, stellt der Inhaber ein (Inhaber / Admins / alle).
- **Live aus dem Spiel** (`game.js`): Bei jedem Abgleich meldet das Spiel-Skript, wer auf dem Server ist und was er macht (Rolle = Team, Zug, Linie, Ziel, nächster Halt, Bahnhof – siehe `Activity.read` im Skript), dazu alle **Teams mit „Extern“** (`teams: [{ name, color, order }]` und alle Teamnamen in `teamNames` – „Extern“ und die Zahl als Attribut oder als Werte-Objekt im Team, Groß-/Kleinschreibung egal; Farbe aus `TeamColor`; das Team mit `order` 2 fertigt ab). Der letzte Stand liegt in `game:teams` und gilt auch für Server mit altem Skript; `GET /api/game/status` zeigt ihn dem Team samt Skript-Version der laufenden Server. Besuche zählt das Backend zusätzlich selbst (jeder Beitritt, `gstats:total.visits`, verschiedene Spieler `players`) – Roblox verbirgt Besuche bei privaten oder nicht freigegebenen Spielen (`restricted` in `/api/stats`) und beendete Fahrten (`ServerStorage.TSGTripDone:Fire(player, { route, vehicle, km, delay })`). Daraus entstehen die Server-Seite, „Spieler“ und die Statistik; die Spielzeit zählt das Backend selbst. Neue private Server sind in der App für alle sichtbar, bis der Besitzer das ändert. Der Zeitplan merkt sich alle 2 Minuten die Spielerzahl je Stunde und räumt Server ohne Meldung nach 10 Minuten weg.
- **Benachrichtigungen**: Nachrichten von Personen kommen als „[TSG] Name“ mit der Nachricht darunter; wer schreiben darf, bekommt einen signierten Antwort-Link (7 Tage) und kann direkt in der Benachrichtigung antworten (`POST /api/chats/<id>/reply`). @Name erwähnt jemanden – auch bei stummgeschaltetem Gespräch. Alle anderen Benachrichtigungen zeigt der Service Worker als „Train Sim Germany“ mit Linie, Betreff und Nachricht.
- **Eigene Rollen** in Gruppen (wie Discord): Name, Farbe und Rechte (`write`, `media`, `invite`, `commands`, `messages`, `kick`, `mention`, `manage`).
- **Discord** (`discord.js`): Server-Chats per Webhook oder eigenem Bot (Token + Kanal-ID) mit Discord verbinden. Zugangsdaten werden beim Speichern bei Discord geprüft und nur verschlüsselt gespeichert (AES-GCM, Schlüssel aus dem Sitzungsgeheimnis). Einreichen geht erst mit Server-Chat, eigenen Regeln, eigener Rolle und geprüfter Verbindung; Ränge über PRD nehmen an oder lehnen ab (`/api/discord/requests`). Danach gehen Nachrichten aus dem Chat nach Discord (ohne Erwähnungen); die eigenen Bots des Chats können dorthin schreiben.
- **Eigene Bots** (`bots.js`): bis zu 5 Bots je Gruppen- bzw. Server-Chat mit Namen und Bild, bis zu 15 Regeln (`join`, `leave`, `command`, `game_join`, `game_leave` → Chat, Discord oder beides) mit Platzhaltern wie `{username}`. Grenze: 20 Nachrichten pro Minute und Bot. Ohne Namen heißen neue Bots „Name's Bot“, „Name's Bot2“ … (neue Server „Name's Server“, Gruppen „Name's Gruppe“). In Servern antworten Bots im Kanal der Nachricht (Platzhalter `{channel}`).
- **Server (Communities)** (`channels.js`): Gruppen mit `category: 'server'` haben Kategorien und Kanäle wie Discord. Jede Nachricht trägt ihren Kanal (`ch`, fehlt = Standardkanal `home`); `GET /api/chats/<id>` liefert nur die Nachrichten des gewünschten Kanals und je Kanal die letzte Nachricht (für „ungelesen“). In Ankündigungs-Kanälen (`news`) schreiben nur Inhaber, Admins und Rollen mit „Schreiben“. Je Kanal bleiben die letzten 200 Nachrichten, insgesamt 1 500. Weitergabe ins Spiel und nach Discord nur aus dem Standardkanal.
- **Einladungen** (`invites.js`): Spieler ins Spiel einladen; Benachrichtigung mit „Beitreten“ (auf den Server des Einladenden) und „Ablehnen“, der Einladende erfährt die Antwort.
- **Verbindung zum Spiel**: `GET /api/game/status` zeigt, ob `GAME_API_KEY` gesetzt ist, wann sich das Spiel zuletzt gemeldet hat und ob Meldungen abgelehnt wurden (falscher oder fehlender Schlüssel). **Ohne `GAME_API_KEY` erscheinen keine Server in der App** – den Schlüssel als GitHub-Secret `GAME_API_KEY` und mit demselben Wert als Roblox-Secret `tsg_game_key` anlegen, dann „Backend veröffentlichen“ starten.
- **Server-Chats und private Server** (`pservers.js`): Läuft ein privater Server, meldet das Spiel seine ID und den Besitzer. Der Besitzer sieht ihn in der App (Server-Seite) und stellt ein: Name, **Beitreten über die App** (mit dem Link zum privaten Server aus Roblox, nur roblox.com) oder **nur über Roblox**, wer auf den Server darf (jeder mit Link / nur Mitglieder des Server-Chats), wer ihn in der App sieht (alle / Chat-Mitglieder / nur er), Begrüßung im Spiel und ob Nachrichten aus dem Server-Chat im Spiel erscheinen. Ein Server-Chat ist eine Gruppe, mit der ein oder mehrere private Server verbunden sind. Beim Abgleich bekommt der Server seine Einstellungen zurück – das Spiel weist dann Nicht-Mitglieder ab, zeigt Begrüßung und Regeln und die Chat-Nachrichten (von Roblox gefiltert; Befehle werden nicht weitergegeben). Dafür im Spiel zusätzlich `game/TSGAppChat.client.lua` als LocalScript einsetzen.
- **Fotos, Videos, PDFs** (`files.js`): Fotos verkleinert die App vorher (max. 1920 px), Videos bis 80 MB, PDFs bis 20 MB, bis 10 Dateien je Nachricht, 300 MB pro Person und Tag. Hochgeladen wird in Stücken zu 1 MB; abgerufen wird über signierte Links (nur wer das Gespräch sehen darf bekommt sie; gültig bis Ende des nächsten Tages), Videos lassen sich vorspulen. Gespeichert wird alles im Durable Object (Bytes unter `blob:`), gelöscht mit der Nachricht, dem Gespräch oder nach 180 Tagen.
- **Anfrage ans Team:** Grund (Training, Rang, Fehler, Spieler melden, Bewerbung, Sonstiges) und Bereich wählen. Alle, die den Bereich betreuen, sehen sie unter *Anfragen*; nicht angenommene stehen oben (wer am längsten wartet, zuerst). Wer annimmt, steht im Gespräch – danach schreiben nur noch Spieler und diese Person.
- **Wer betreut was** (`AREAS` in `chat.js`): Qualified Driver / Platform Staff / Conductor / Signaller → Supervisor und der jeweilige Manager · Karriere → Public Relations Department · Technik → Project Engineer · Meldungen → alle ab Supervisor · Allgemein → Supervisor und PRD. Operation Manager, Community Director und Chief Engineer sehen alles.
- **Moderation (alle über Junior Supervisor, also ab Supervisor):** Reiter *Moderation* mit allen Gesprächen (Suche, Filter, gemeldete zuerst). Jedes Gespräch lässt sich **unsichtbar beobachten** oder **sichtbar beitreten** (alle sehen dann „… (Moderation) ist beigetreten“); Moderation kann Nachrichten löschen, Leute entfernen und Gespräche für alle löschen. Ausgenommen sind Gespräche mit jemandem, der einen **höheren Rang** hat. Jedes Beobachten und Beitreten wird im Gespräch vermerkt (nur für die Moderation sichtbar).
- **Melden:** Im Gespräch unter *Info → Gespräch melden* – daraus wird eine Anfrage an „Meldungen“ mit Link auf das Gespräch.
- **Löschen:** *Für mich löschen* nimmt das Gespräch aus der eigenen Liste, bis jemand Neues schreibt. *Für alle löschen* (Inhaber einer Gruppe, Moderation) löscht es samt Fotos und Videos. Eigene Nachrichten lassen sich löschen (antippen).
- **Ergebnis einer Bewerbung:** kommt als eigene Karte `[✅ PASSED]` / `[❌ FAILED]` vom Prüfer in einem Gespräch mit dem Bewerber – er kann direkt antworten.
- Gespräche werden 180 Tage nach der letzten Nachricht gelöscht, von jedem Gespräch bleiben die letzten 500 Nachrichten. Pro Konto gehen höchstens 15 neue Gespräche und 8 neue Gruppen am Tag (Team: 80 bzw. 40).

## Wege (API)

| Weg | Wofür |
|---|---|
| `GET /health` | Zeigt, was eingerichtet ist |
| `GET /api/content` | Trainings, Neuigkeiten, Stellen (öffentlich) |
| `GET /api/stats` | Echte Zahlen: Gruppe, Spiel, Discord (alle 10 Minuten neu) |
| `GET /media/<id>` | Hochgeladenes Bild einer Neuigkeit |
| `POST /auth/session` | `{ id_token }` aus dem Roblox-Login → Sitzung fürs Backend (Signatur, Client-ID und Ablauf werden geprüft) |
| `POST /auth/logout` | Abmelden – alle Sitzungen des Kontos werden ungültig |
| `GET /api/me` | Profil, Rang aus der Gruppe, Privatsphäre, Einstellungen, eigene Bewerbungen |
| `PUT /api/me/privacy` · `PUT /api/me/settings` | Privatsphäre · Einstellungen für alle Geräte (die neueste Änderung gewinnt) |
| `GET /api/players/<id>` | Öffentliches Profil (nur wenn der Spieler es freigegeben hat) |
| `POST /api/trainings` · `DELETE /api/trainings/<id>` | Training anbieten (ab Supervisor) · eigenes löschen |
| `POST /api/news` · `DELETE /api/news/<id>` | Neuigkeit schreiben (ab PRD) · eigene löschen |
| `POST /api/media` | Bild hochladen (ab PRD, JPEG/PNG/WebP/GIF, höchstens 1 MB – die App verkleinert Fotos vorher) |
| `PUT /api/jobs/<id>` | `{ open, from, to, limit, urgent, note, resetCount }` – Stelle verwalten (ab PRD) |
| `POST /api/applications` | Bewerbung senden (angemeldet) |
| `GET /api/applications` · `GET /api/applications/<id>` | Bewerbungen prüfen (ab PRD; die eigene sieht jeder) |
| `PUT /api/applications/<id>` | `{ "status": "passed" \| "failed" \| "new" }` (ab PRD) |
| `POST /api/applications/announce` | `{ ids }` – Bestandene an Discord senden und gratulieren (ab PRD) |
| `GET /api/team/<id>` · `PUT /api/team/me` | Steckbrief eines Teammitglieds (Umfang nach seiner Privatsphäre) · eigenen Steckbrief speichern (nur Team) |
| `GET /api/game/status` | Verbindung zum Spiel: Schlüssel gesetzt, letzte Meldung, letzte abgelehnte Meldung |
| `POST /api/invites` · `GET /api/invites/<id>` · `POST /api/invites/<id>/answer` | Einladung ins Spiel senden, ansehen, annehmen/ablehnen (angemeldet oder mit Schlüssel aus der Benachrichtigung) |
| `POST /api/chats/<id>/reply` | Antwort direkt aus der Benachrichtigung (signiert, ohne Sitzung) |
| `PUT /api/chats/<id>/roles` | Eigene Rollen einer Gruppe |
| `PUT /api/chats/<id>/channels` | Server: Kategorien und Kanäle `{ categories: [{ id, name }], channels: [{ id, name, cat, kind: text\|news, topic }], home }` (neue Einträge mit vorläufiger ID) · `{ convert: true }` macht eine Gruppe zum Server |
| `GET /api/chats/<id>?ch=<kanal>` · `POST …/messages { ch }` | Server: Nachrichten eines Kanals lesen bzw. dorthin schreiben |
| `POST /api/chats/<id>/invite` · `GET /api/chat-invites/<code>` · `POST /api/chat-invites/<code>/join` | Einladungslinks für Gruppen und Server |
| `POST /api/chats` mit `template` | Server mit Vorlage: `gaming`, `schule`, `lernen`, `freunde`, `creator`, `vorort` |
| `GET/PUT/DELETE /api/chats/<id>/discord` · `POST …/discord/test` · `POST …/discord/submit` | Discord-Verbindung eines Server-Chats |
| `GET /api/discord/requests` · `POST /api/discord/requests/<id>` | Eingereichte Discord-Verbindungen prüfen (über PRD) |
| `GET/POST /api/chats/<id>/bots` | Bots eines Chats auflisten bzw. erstellen `{ name }` |
| `GET/PUT/DELETE /api/chats/<id>/bots/<bot>` | Bot mit Regeln `{ name, desc, on, prefix, rules }` · ändern · löschen |
| `PUT/DELETE /api/chats/<id>/bots/<bot>/photo` · `GET /media/bot/<chat>/<bot>` | Bild des Bots |
| `POST /api/game/sync` | Abgleich mit dem Spiel (`Authorization: Bearer <GAME_API_KEY>`) |
| `GET /api/staff` | Team ab Junior Supervisor aus der Roblox-Gruppe |
| `GET /api/chats` · `POST /api/chats` | Eigene Gespräche und offene Anfragen des Bereichs · neue Anfrage, Direktnachricht oder Gruppe |
| `GET /api/chats/public` · `GET /api/chats/moderation` | Öffentliche Gruppen · alle Gespräche für die Moderation (ab Supervisor) |
| `GET /api/chats/<id>?since=<ms>` | Gespräch lesen (mit `since` nur, wenn sich etwas geändert hat; `observe=1` = Moderation schaut zu) |
| `PUT` · `DELETE /api/chats/<id>` | Gruppe bearbeiten · für alle löschen |
| `POST /api/chats/<id>/messages` · `DELETE …/messages/<id>` | Schreiben (Text, Dateien, Befehle) · Nachricht löschen |
| `POST /api/chats/<id>/files` · `PUT /api/files/<id>/<n>` · `GET /api/files/<id>` | Datei anmelden · Stück hochladen · abrufen (signierter Link) |
| `POST /api/chats/<id>/members` · `PUT`/`DELETE …/members/<id>` | Leute hinzufügen · Rolle ändern · entfernen |
| `POST /api/chats/<id>/join` · `/leave` · `/mute` · `/hide` · `/report` | Beitreten (`{ mod: true }` = sichtbar als Moderation) · verlassen · stumm · für mich löschen · melden |
| `PUT` · `DELETE /api/chats/<id>/photo` · `GET /media/chat/<id>` | Gruppenbild setzen · entfernen · anzeigen |
| `POST /api/chats/<id>/servers` | Server-Chat: privaten Server verbinden (`{ add, server: { join, link, access, relay, welcome } }`) oder lösen (`{ remove }`) |
| `GET /api/pservers` · `PUT /api/pservers/<id>` | Private Server (eigene und sichtbare) · Einstellungen des Besitzers |
| `GET /api/servers` · `GET /api/servers/<jobId>` | Laufende Server aus dem Spiel: Spieler, Rollen (Passenger … Supervisor), Profilbilder · ein Server mit allen Spielern und Zügen |
| `GET /api/players/find?q=` · `POST /api/players/status` | Spieler auf Roblox suchen · verfolgte Spieler `{ ids }`: Name, Bild und nur die laufende Zugfahrt |
| `GET /api/gamestats` · `GET /api/me/stats` | Statistik aus dem Spiel (Fahrten, km, Pünktlichkeit, Spieler je Stunde) · eigene Statistik – ohne Meldungen alles 0 |
| `POST /api/chats/<id>/claim` · `/close` | Anfrage annehmen · beenden |
| `GET /api/push/key` · `POST /api/push/reminders` | Web-Push: öffentlicher Schlüssel · Erinnerungen für Trainings speichern |
| `POST /api/push/subscribe` · `/unsubscribe` · `/test` | Gerät für Benachrichtigungen anmelden (mit Auswahl Chat/Bewerbungen/Team) · abmelden · Probe senden |
| `GET /api/players/find?q=<name>` | Spieler per Roblox-Name suchen, um ihn anzuschreiben (ab Supervisor) |

**Stellen mit Zeitraum:** Ist der Zeitraum vorbei oder die Stelle geschlossen, zeigt die App „Geschlossen“ und „Jetzt bewerben“ verschwindet. Wer vorher schon angefangen hat zu schreiben, darf noch absenden (bis zu 12 Stunden nach dem Start). Ist eine **Höchstzahl** gesetzt und erreicht, zeigt die Stelle „Voll“ und nimmt keine Bewerbungen mehr an. „Dringend gesucht“ hebt die Stelle hervor (Abzeichen, steht oben), der **Hinweis** erscheint auf ihrer Seite. Der **Verlauf** zeigt die letzten 8 Änderungen mit Name und Zeit.

**Bewerbungen** werden 180 Tage gespeichert. Pro Konto gehen höchstens 3 Bewerbungen am Tag und eine pro Stelle.

## Einstellungen

| Name | Pflicht | Bedeutung |
|---|---|---|
| `ROBLOX_CLIENT_ID` | ja | Dieselbe Client-ID wie in `config.js` (nicht geheim) |
| `APP_URL` | ja | Adresse der Web-App, z. B. `https://loris6.github.io/Train-Sim-Germany/` |
| `ALLOWED_ORIGINS` | nein | Weitere erlaubte Adressen, mit Komma getrennt (z. B. `http://localhost:8000`) |
| `ROBLOX_GROUP_ID` | nein | Roblox-Gruppe für Rang, Team und Mitgliederzahl (Standard: 33684346) |
| `ROBLOX_PLACE_ID` | nein | Spiel für Spieler online, Besuche und Favoriten (Standard: 140440792597921) |
| `DISCORD_INVITE` | nein | Einladungscode des Discord-Servers für die Mitgliederzahl (Standard: `tvaSwbh3rE`) |
| `DISCORD_WEBHOOK_URL` | nein | **Geheim.** Webhook 1 – privater Team-Kanal, bekommt jede neue Bewerbung |
| `DISCORD_RESULTS_WEBHOOK_URL` | für „An Discord senden“ | **Geheim.** Webhook 2 – Kanal, in dem den Bestandenen gratuliert wird |
| `DISCORD_NEWS_WEBHOOK_URL` | nein | **Geheim.** Jede neue, bearbeitete oder gelöschte Neuigkeit erscheint hier |
| `DISCORD_TRAININGS_WEBHOOK_URL` | nein | **Geheim.** Jedes neue oder abgesagte Training erscheint hier (mit Uhrzeit für jeden Leser) |
| `DISCORD_FEEDBACK_WEBHOOK_URL` | für Feedback im Assistenten | **Geheim.** Feedback, Fehler, Ideen und Fragen aus dem TSG-Assistenten |
| `BOT_API_KEY` | für einen eigenen Bot | **Geheim.** Dein Bot liest damit `GET /api/bot/news` und `GET /api/bot/trainings` (Kopfzeile `Authorization: Bearer <BOT_API_KEY>`) |
| `BREVO_API_KEY` | für E-Mails | **Geheim.** Schlüssel von Brevo (E-Mails an Bewerber) |
| `RESEND_API_KEY` | statt Brevo | **Geheim.** Schlüssel von Resend (braucht eine eigene Domain) |
| `EMAIL_FROM` | für E-Mails | Absenderadresse (bei Brevo bestätigt) |
| `EMAIL_FROM_NAME` · `EMAIL_REPLY_TO` | nein | Absendername (Standard: Train Sim Germany) · Antwortadresse |
| `GAME_API_KEY` | für den Abgleich mit dem Spiel | **Geheim.** Schlüssel, mit dem sich das Spiel beim Abgleich ausweist (im Spiel als Secret `tsg_game_key`) |
| `PUSH_CONTACT` | nein | Kontakt für Web-Push (`mailto:` oder `https:`), sonst `APP_URL` |
| `SESSION_SECRET` | nein | Eigener Schlüssel für Sitzungen (sonst erzeugt das Backend einen) |

Geheime Werte gehören **nur** in GitHub-Secrets, `backend/.env` (wird nicht hochgeladen) oder Cloudflare-Secrets – nie in `.env.example`, `wrangler.toml` oder eine andere Datei im Repository. Ein Client-Secret von Roblox wird nicht gebraucht.

**Rang aus der Gruppe:** Die Rolle wird über das Kürzel in eckigen Klammern zugeordnet, sonst über den Namen – „[PRD] Puplic Relations Department“ wird also trotz Tippfehler zu Public Relations Department. Kürzel (von hoch nach niedrig): CEN, CDR, OM, PJE, PRD, SGM, CDM, PSM, DM, SV, J-SV, SG, CD, PS, QD, LD. Wer nicht in der Gruppe ist, ist Guest ([G]); Testkonten („[AT] Alpha Test Accounts“) zählen ebenfalls nicht als Rang.

**Sicherheit:** Das ID-Token wird mit den öffentlichen Schlüsseln von Roblox geprüft (Signatur ES256, Client-ID, Aussteller, Ablauf). Sitzungen sind mit HMAC-SHA-256 signiert. Anfragen werden nur von `APP_URL` und `ALLOWED_ORIGINS` angenommen (CORS). Der Spiel-Schlüssel wird zeitkonstant verglichen. Links in Neuigkeiten müssen https sein. Push-Nachrichten sind Ende-zu-Ende verschlüsselt (aes128gcm). Discord-Nachrichten erwähnen niemanden automatisch (`allowed_mentions` leer).


## Discord-Bot anbinden (Neuigkeiten und Trainings)

Neuigkeiten (ab Public Relations Department und alle über Project Engineer) und Trainings (ab Supervisor)
geben ihre Daten weiter – so kannst du sie später mit einem eigenen Discord-Bot anzeigen:

1. **Ohne Bot (einfach):** Webhooks `DISCORD_NEWS_WEBHOOK_URL` und `DISCORD_TRAININGS_WEBHOOK_URL` setzen.
   Dann schickt das Backend jede neue Neuigkeit und jedes neue Training sofort in den Kanal.
2. **Mit eigenem Bot:** `BOT_API_KEY` setzen und im Bot abfragen:

```bash
curl -H "Authorization: Bearer DEIN_BOT_API_KEY" https://DEIN-BACKEND/api/bot/trainings
```

Antwort (Beispiel): `{ "trainings": [{ "id": "…", "titel": "…", "rang": "Signaller", "start": 1767200000, "dauerMinuten": 60, "plaetze": 8, "server": "…", "leitung": "…" }] }`
`start` ist in Unix-Sekunden – in Discord zeigt `<t:START:F>` die Uhrzeit in der Zeitzone jedes Lesers.
`/api/bot/news?anzahl=5` liefert die fünf neuesten Neuigkeiten.
