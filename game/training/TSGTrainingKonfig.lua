--[[
  Train Sim Germany – Trainings im Spiel: Einstellungen
  Liegt als ModuleScript in ServerStorage (die richtigen Antworten sieht so kein Spieler).
  Dazu gehören ServerScriptService.TSGTraining (Script) und StarterGui.Menu.container.Training.TSGTraining (LocalScript).

  Ablauf je Rang: 1. Anforderungen → 2. Theorie (Fragen zum NÄCHSTEN Rang) → 3. Praktisch (Training aus der App).

  Neue Anforderung: einfach eine Zeile kopieren und anpassen.
  Neue Frage: in backend/fragen.js eintragen (gilt für Webseite UND Spiel), danach
  „node tools/fragen_nach_lua.mjs“ – das schreibt die Ersatz-Fragen unten in diese Datei.
  Anforderungen (Typ):
    "Gruppe"     – Mitglied der Roblox-Gruppe (Zeile antippen = der Gruppe beitreten)
    "XP"         – Menge = nötige XP (aus player.playerStats.Erfahrung, siehe K.XP)
    "Spielzeit"  – Stunden = nötige Spielzeit im Spiel (wird vom Server mitgezählt)
    "ImRang"     – Tage = so lange schon im aktuellen Rang
    "Attribut"   – Name = Attribut am Spieler, Wert = Zahl (mindestens) oder true/Text (genau)
    "Funktion"   – Pruefen = function(player, info) return fortschritt (0…1 oder true/false), "Anzeige" end
                   info = { XP = …, Spielzeit = Sekunden, Rang = "QD" }
  Fragen (Typ):
    "Auswahl"    – genau eine Antwort richtig: Richtig = Nummer der Option
    "Mehrfach"   – mehrere richtig: Richtig = { Nummern }
    "Text"       – Eingabe: Antworten = { erlaubte Schreibweisen } (Groß/Klein, Leer- und Satzzeichen, Umlaute egal,
                   kleine Tippfehler werden erkannt), Stichworte = { { "brems", "brake" }, { "prob", "test" } } (optional)
  Punkte = Gewicht der Frage (Standard 1). Optionen werden für jeden Spieler gemischt.
]]

local K = {}

-- ===== Hauptschalter =====
-- true  = Echtzeit: echter Rang aus der Gruppe, echte XP, echte Spielzeit, Trainings aus der App, 4 Tage Sperre,
--         Teleport in den Trainingsserver, alles wird gespeichert.
-- false = Simulation: ALLES wird simuliert und nichts gespeichert. Man startet als Gast, XP, Spielzeit und Gruppe
--         springen nach 10 Sekunden auf den nötigen Wert, die Sperre dauert 10 Sekunden, Trainings sind Beispiele,
--         „Join“ simuliert das Training und befördert nach 10 Sekunden in den nächsten Rang.
K.Echtzeit = true

K.GruppenId = 33684346
K.Backend = "https://tsg-backend.lorismziray01.workers.dev" -- wie in assets/js/config.js → api
K.SecretName = "tsg_game_key" -- Secret mit dem Wert von GAME_API_KEY (wie bei TSGAppSync)
K.Bestehensgrenze = 0.9 -- Anteil der Punkte zum Bestehen (0.9 = mindestens 90 % richtig, höchstens 10 % falsch)
K.MaxFragen = 10 -- höchstens so viele Fragen pro Versuch (bei mehr Fragen im Pool zufällig ausgewählt)
K.Sperre = 4 * 24 * 3600 -- Sperrfrist nach nicht bestandener Theorie: genau 4 Tage ab der Sekunde des Absendens
K.JoinVorher = 15 * 60 -- der Trainingsserver öffnet so viele Sekunden vor Beginn
K.XP = { Ordner = "playerStats", Wert = "Erfahrung" }

-- Ränge wie in der Roblox-Gruppe („[QD] Qualified Driver“). Team = Name des Teams in Studio: dessen TeamColor wird
-- genommen (ändert sich die Teamfarbe in Studio, ändert sie sich auch hier). Farbe = Ersatz ohne passendes Team.
K.Raenge = {
	G = { Name = "Guest", Farbe = "#AFB4BB" },
	LD = { Name = "Learning Driver", Farbe = "#F0646B" },
	QD = { Name = "Qualified Driver", Team = "Driver", Farbe = "#D3212D" },
	PS = { Name = "Platform Staff", Team = "Platform Staff", Farbe = "#E2A512" },
	CD = { Name = "Conductor", Team = "Conductor", Farbe = "#E8702A" },
	SG = { Name = "Signaller", Team = "Signaller", Farbe = "#2FA65A" },
	["J-SV"] = { Name = "Junior Supervisor", Team = "Supervisor", Farbe = "#55C3DD" },
	SV = { Name = "Supervisor", Team = "Supervisor", Farbe = "#1FA9C9" },
	DM = { Name = "Driver Manager", Team = "Manager", Farbe = "#9C72DB" },
	PSM = { Name = "Platform Staff Manager", Team = "Manager", Farbe = "#9C72DB" },
	CDM = { Name = "Conductor Manager", Team = "Manager", Farbe = "#9C72DB" },
	SGM = { Name = "Signaller Manager", Team = "Manager", Farbe = "#9C72DB" },
	PRD = { Name = "Public Relations Department", Farbe = "#2346D8" },
	PJE = { Name = "Project Engineer", Team = "Project Engineer", Farbe = "#E479AE" },
	OM = { Name = "Operation Manager", Team = "Manager", Farbe = "#8A5CD0" },
	CDR = { Name = "Community Director", Team = "Director", Farbe = "#3CB98C" },
	CEN = { Name = "Chief Engineer", Team = "Chief Engineer", Farbe = "#D12FC8" },
}

-- ===== Fragen der Theorie =====
-- Im echten Spiel kommen die Fragen vom Backend (backend/fragen.js) – dieselben wie auf der Webseite,
-- und auch das Ergebnis wird dort gespeichert (Webseite und Spiel zeigen denselben Stand).
-- Die Fragen hier sind nur Ersatz: ohne Verbindung zum Backend und in der Simulation.
-- FRAGEN-ANFANG (erzeugt von tools/fragen_nach_lua.mjs aus backend/fragen.js – hier nicht von Hand ändern)
K.Fragen = {
	QD = {
		{ Typ = "Auswahl", Punkte = 2, Text = "Which signal authorizes a train driver to enter the next section of track?",
			Optionen = { "The Main Signal (Hp)", "The Distant Signal (Vr)", "The Shunting Signal (Sh)" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "Which of the following must a driver have with them in the cab?",
			Optionen = { "A functional, accurate watch", "The current timetable (Buchfahrplan or EBuLa)", "The official operational rulebooks (e.g. Ril 408)", "A personal toolbox for mechanical engine repairs" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Text", Punkte = 1, Text = "What is the test called that checks the brakes before departure?",
			Antworten = { "Bremsprobe", "Brake test", "Brakes test", "Brake check" },
			Stichworte = { { "brems", "brake", "break" }, { "prob", "test", "check", "pruef" } } },
		{ Typ = "Auswahl", Punkte = 2, Text = "What does the signal aspect Hp 0 mean? (Choose one)",
			Optionen = { "Stop! The train must stop before the signal.", "Proceed at 40 km/h", "Proceed at line speed", "Shunting allowed" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 1, Text = "What do you check during the walk-around before departure?",
			Optionen = { "Condition of the pantograph carbon strips", "Proper fit and alignment of the brake discs", "Uninterrupted integrity of the front windshield", "The exact internal temperature of the transformer oil" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Text", Punkte = 1, Text = "Which PZB frequency (in Hz) is active at a distant signal showing \"expect stop\"? (Enter a number in Hz)",
			Antworten = { "1000", "1000 Hz" } },
		{ Typ = "Text", Punkte = 1, Text = "What is the name of the safety device that brakes the train if the driver stops responding?",
			Antworten = { "SiFa", "Sicherheitsfahrschaltung", "Dead man's switch", "Deadman switch", "Dead man switch", "Totmannschalter" },
			Stichworte = { { "sifa", "sicherheitsfahr", "deadman", "totmann" } } },
		{ Typ = "Auswahl", Punkte = 2, Text = "Passing an active 2000 Hz magnet at a main signal instantly triggers an emergency brake. (True or false?)",
			Optionen = { "True", "False" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "Which conditions must be met before departure?",
			Optionen = { "The departure signal displays a proceed aspect (e.g. Hp 1 or Hp 2).", "The door closing sequence is finished and all doors are closed.", "The scheduled departure time has been reached or dispatch has been given.", "The train radio must be switched off entirely." }, Richtig = { 1, 2, 3 } },
		{ Typ = "Auswahl", Punkte = 3, Text = "What is PZB mainly designed for?",
			Optionen = { "It prevents a train from passing a signal at danger.", "It tracks the train by GPS.", "It opens the doors at the platform automatically." }, Richtig = 1 },
	},
	PS = {
		{ Typ = "Auswahl", Punkte = 2, Text = "What is the main task of Platform Staff during a departure?",
			Optionen = { "Keeping the platform safe and giving the departure order", "Driving the train out of the station", "Setting routes in the signal box" }, Richtig = 1 },
		{ Typ = "Auswahl", Punkte = 1, Text = "Passengers may stand in front of the white line while a train enters. (True or false?)",
			Optionen = { "True", "False" }, Richtig = 2 },
		{ Typ = "Text", Punkte = 2, Text = "What is the departure signal Zp 9 called? (one word)",
			Antworten = { "Abfahren", "Abfahrauftrag", "Depart", "Departure" },
			Stichworte = { { "abfahr", "depart" } } },
		{ Typ = "Mehrfach", Punkte = 2, Text = "When may you give the departure order?",
			Optionen = { "All doors are closed", "The departure signal shows a proceed aspect", "Nobody is standing in the danger zone", "Passengers are still boarding" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Auswahl", Punkte = 1, Text = "What do you announce before the doors close? (Choose one)",
			Optionen = { "\"Please stand clear!\" (Zurückbleiben bitte)", "\"Next stop: Berlin Hbf\"", "\"Have a good trip!\"", "Nothing – announcements are only for the conductor" }, Richtig = 1 },
		{ Typ = "Auswahl", Punkte = 2, Text = "A passenger is caught in a door after you gave the departure order. What do you do?",
			Optionen = { "Immediately signal the driver to stop", "Nothing – the door will open again by itself", "Wait until the train has left" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 1, Text = "Which tools does Platform Staff use for dispatching?",
			Optionen = { "Signal disc (Kelle)", "Whistle", "Handheld or train radio", "Track wrench" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Auswahl", Punkte = 1, Text = "Which colour does the signal disc (Kelle) show for departure? (Choose one)",
			Optionen = { "Green", "Red", "Yellow", "Blue" }, Richtig = 1 },
		{ Typ = "Text", Punkte = 1, Text = "Zp 9 means \"depart\". Which number does the signal \"close doors\" have? (Zp …) (Enter a number)",
			Antworten = { "10" } },
		{ Typ = "Auswahl", Punkte = 3, Text = "A train arrives while people crowd the platform edge. What is your first action?",
			Optionen = { "Ask everyone to step back behind the white line and keep the edge clear", "Give the departure order quickly so the train leaves", "Leave the platform" }, Richtig = 1 },
	},
	CD = {
		{ Typ = "Auswahl", Punkte = 2, Text = "What is the conductor's main responsibility?",
			Optionen = { "Passenger safety, tickets and a safe departure", "Driving the train", "Setting the signals" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "Which tasks belong to the conductor?",
			Optionen = { "Checking tickets", "Making announcements", "Closing the doors before departure", "Repairing the pantograph" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Auswahl", Punkte = 1, Text = "The conductor checks that all doors are closed only after the train has left. (True or false?)",
			Optionen = { "True", "False" }, Richtig = 2 },
		{ Typ = "Text", Punkte = 1, Text = "Which document must every passenger have to travel? (one word)",
			Antworten = { "Fahrkarte", "Fahrschein", "Ticket" },
			Stichworte = { { "fahrkart", "fahrschein", "ticket" } } },
		{ Typ = "Auswahl", Punkte = 2, Text = "A passenger without a ticket refuses to pay. What do you do?",
			Optionen = { "Stay calm, explain the rules and call a supervisor if needed", "Push the passenger out of the train", "Ignore it" }, Richtig = 1 },
		{ Typ = "Auswahl", Punkte = 1, Text = "What belongs in an announcement before arrival? (Choose one)",
			Optionen = { "The next station, the exit side and connections", "The driver's name", "The top speed of the train", "The weather at the final stop" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "When must the conductor stop a departure?",
			Optionen = { "A person is caught in a door", "A door cannot be locked", "There is an emergency on the platform", "The train is one minute late" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Text", Punkte = 2, Text = "What is the signal Zp 10 called that tells everyone the doors are closing? (two words)",
			Antworten = { "Türen schließen", "Close doors", "Doors closing" },
			Stichworte = { { "tuer", "door" }, { "schliess", "schlies", "schloss", "clos" } } },
		{ Typ = "Text", Punkte = 1, Text = "Which number does the signal \"depart\" have? (Zp …) (Enter a number)",
			Antworten = { "9" } },
		{ Typ = "Auswahl", Punkte = 3, Text = "A passenger feels unwell during the journey. What is the right first step?",
			Optionen = { "Help, ask others for help and have the driver call emergency services if needed", "Wait until the final stop", "Tell the passenger to get off at the next station" }, Richtig = 1 },
	},
	SG = {
		{ Typ = "Auswahl", Punkte = 2, Text = "What must be set and locked before a main signal can show a proceed aspect?",
			Optionen = { "A route (Fahrstraße)", "The train's doors", "The platform lights" }, Richtig = 1 },
		{ Typ = "Auswahl", Punkte = 2, Text = "What does the substitute signal Zs 1 allow? (Choose one)",
			Optionen = { "Passing a main signal at stop (or failed) without a written order", "Driving at 160 km/h", "Shunting only", "Nothing – it is only a notice" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "What must be ensured before you clear a signal for a train?",
			Optionen = { "The track section ahead is clear", "The points are set and locked in the right position", "Flank protection is in place", "The driver has phoned you" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Text", Punkte = 1, Text = "What does Hp 1 mean? (one word)",
			Antworten = { "Fahrt", "Proceed", "Clear", "Go" },
			Stichworte = { { "fahrt", "proceed", "clear" } } },
		{ Typ = "Text", Punkte = 1, Text = "Hp 2 means \"proceed at reduced speed\". What is the usual maximum speed in km/h? (Enter a number in km/h)",
			Antworten = { "40", "40 km/h" } },
		{ Typ = "Auswahl", Punkte = 2, Text = "What is flank protection?",
			Optionen = { "Protection against other vehicles running into the route from the side", "A barrier at level crossings", "A brake test before departure" }, Richtig = 1 },
		{ Typ = "Mehrfach", Punkte = 2, Text = "Which messages belong to train reporting between signal boxes (Zugmeldeverfahren)?",
			Optionen = { "Offering a train (Anbieten)", "Accepting a train (Annehmen)", "Departure report (Abmelden)", "Changing the train's livery" }, Richtig = { 1, 2, 3 } },
		{ Typ = "Text", Punkte = 1, Text = "What is the German word for the route a train takes through points and signals? (one word)",
			Antworten = { "Fahrstraße", "Fahrstrasse" },
			Stichworte = { { "fahrstra" } } },
		{ Typ = "Auswahl", Punkte = 1, Text = "If a signal cannot be cleared because of a fault, the driver may simply pass it without any order. (True or false?)",
			Optionen = { "True", "False" }, Richtig = 2 },
		{ Typ = "Auswahl", Punkte = 3, Text = "Two trains want to use the same single-track section. What must the signaller ensure?",
			Optionen = { "Only one train is in the section at a time", "Both trains enter at low speed", "The faster train goes first and the other follows right behind" }, Richtig = 1 },
	},
}
-- FRAGEN-ENDE

-- ===== Stufen: von welchem Rang zu welchem Rang =====
K.Stufen = {
	-- Rang 1: Gäste und Learning Driver → Qualified Driver
	{
		Von = { "G", "LD" },
		Ziel = "QD",
		Anforderungen = {
			{ Typ = "Gruppe", Text = "Join the Train Sim Germany Group" },
			{ Typ = "Spielzeit", Stunden = 1, Text = "Play for at least 1 hour" }, -- freie Anforderung A
			{ Typ = "XP", Menge = 50, Text = "Earn at least 50 XP" }, -- freie Anforderung B
		},
		Fragen = K.Fragen.QD, -- Fragen siehe oben (K.Fragen)
	},

	-- Rang 2: Qualified Driver → Platform Staff (die Gruppe entfällt)
	{
		Von = { "QD" },
		Ziel = "PS",
		Anforderungen = {
			{ Typ = "XP", Menge = 300, Text = "Earn at least 300 XP" },
			{ Typ = "Spielzeit", Stunden = 6, Text = "Play for at least 6 hours" },
		},
		Fragen = K.Fragen.PS, -- Fragen siehe oben (K.Fragen)
	},

	-- Rang 3: Platform Staff → Conductor
	{
		Von = { "PS" },
		Ziel = "CD",
		Anforderungen = {
			{ Typ = "XP", Menge = 600, Text = "Earn at least 600 XP" },
		},
		Fragen = K.Fragen.CD, -- Fragen siehe oben (K.Fragen)
	},

	-- Rang 4: Conductor → Signaller
	{
		Von = { "CD" },
		Ziel = "SG",
		Anforderungen = {
			{ Typ = "XP", Menge = 1000, Text = "Earn at least 1000 XP" },
			{ Typ = "Spielzeit", Stunden = 72, Text = "Play for at least 3 days (72 hours)" },
		},
		Fragen = K.Fragen.SG, -- Fragen siehe oben (K.Fragen)
	},
}

return K
