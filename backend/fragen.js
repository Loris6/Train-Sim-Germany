/*
 * Train Sim Germany – Fragenkatalog für die Theorie (eine Quelle für Webseite UND Roblox)
 *
 * Ablauf je Rang: 1. Anforderungen (prüft das Spiel) → 2. Theorie (diese Fragen) → 3. Praktisches Training.
 * Die Webseite und das Spiel holen die Fragen beide vom Backend (theory.js). Ist das Backend nicht erreichbar,
 * nutzt das Spiel seine Ersatz-Fragen in game/training/TSGTrainingKonfig.lua – die baut
 * tools/fragen_nach_lua.mjs aus genau dieser Datei.
 *
 * REGELN
 *   10 Fragen je Rang, Bestehen ab 90 % der Punkte.
 *   Nicht bestanden → Sperre von GENAU 4 Tagen ab der Sekunde des Absendens (4 × 24 × 3600 Sekunden).
 *
 * FRAGE-ARTEN (typ)
 *   'auswahl'    – genau EINE Antwort richtig (runde Knöpfe)            richtig: Nummer der Option (ab 1)
 *   'mehrfach'   – MEHRERE Antworten richtig (Kästchen)                  richtig: [Nummern]
 *   'liste'      – EINE Antwort aus einer Auswahlliste (Select)          richtig: Nummer der Option
 *   'wahrfalsch' – Aussage ist wahr oder falsch                          richtig: true oder false
 *   'text'       – freie Eingabe, die KI-Prüfung erkennt Tippfehler      antworten: [erlaubte Antworten]
 *                  und passende Stichworte                               stichworte: [[Wortanfang, …], …] (optional)
 *   'zahl'       – Zahl eingeben                                         zahl: richtige Zahl, einheit: Text (optional)
 *
 * Jede Frage hat Text auf Deutsch (de, Webseite) und Englisch (en, Spiel).
 * punkte = Gewicht der Frage (Standard 1). Optionen werden für jeden Versuch gemischt.
 * Neue Frage: einfach eine Zeile kopieren, eine neue id vergeben und anpassen.
 */

export const BESTEHEN = 0.9;                       // 90 % der Punkte
export const SPERRE_MS = 4 * 24 * 3600 * 1000;     // 4 Tage in Millisekunden – exakt ab dem Absenden
export const FRAGEN_PRO_VERSUCH = 10;

// Kurze Hilfe, damit die Fragen lesbar bleiben: o('Deutsch', 'English')
const o = (de, en) => ({ de, en });

export const STUFEN = [
  // ===================== Rang 1: Guest / Learning Driver → Qualified Driver =====================
  {
    von: ['G', 'LD'],
    ziel: 'QD',
    name: 'Qualified Driver',
    fragen: [
      { id: 'qd1', typ: 'auswahl', punkte: 2,
        text: o('Welches Signal erlaubt dem Triebfahrzeugführer, in den nächsten Abschnitt einzufahren?', 'Which signal authorizes a train driver to enter the next section of track?'),
        optionen: [o('Das Hauptsignal (Hp)', 'The Main Signal (Hp)'), o('Das Vorsignal (Vr)', 'The Distant Signal (Vr)'), o('Das Rangiersignal (Sh)', 'The Shunting Signal (Sh)')],
        richtig: 1 },
      { id: 'qd2', typ: 'mehrfach', punkte: 2,
        text: o('Was muss ein Triebfahrzeugführer im Führerstand dabeihaben?', 'Which of the following must a driver have with them in the cab?'),
        optionen: [o('Eine funktionierende, genaue Uhr', 'A functional, accurate watch'), o('Den aktuellen Fahrplan (Buchfahrplan oder EBuLa)', 'The current timetable (Buchfahrplan or EBuLa)'),
          o('Die Regelwerke für den Betrieb (z. B. Ril 408)', 'The official operational rulebooks (e.g. Ril 408)'), o('Einen eigenen Werkzeugkasten für Motor-Reparaturen', 'A personal toolbox for mechanical engine repairs')],
        richtig: [1, 2, 3] },
      { id: 'qd3', typ: 'text', punkte: 1,
        text: o('Wie heißt die Prüfung der Bremsen vor der Abfahrt?', 'What is the test called that checks the brakes before departure?'),
        antworten: ['Bremsprobe', 'Brake test', 'Brakes test', 'Brake check'],
        stichworte: [['brems', 'brake', 'break'], ['prob', 'test', 'check', 'pruef']] },
      { id: 'qd4', typ: 'liste', punkte: 2,
        text: o('Was bedeutet das Signalbild Hp 0?', 'What does the signal aspect Hp 0 mean?'),
        optionen: [o('Halt! Der Zug muss vor dem Signal anhalten.', 'Stop! The train must stop before the signal.'), o('Fahrt mit 40 km/h', 'Proceed at 40 km/h'),
          o('Fahrt mit Streckengeschwindigkeit', 'Proceed at line speed'), o('Rangierfahrt erlaubt', 'Shunting allowed')],
        richtig: 1 },
      { id: 'qd5', typ: 'mehrfach', punkte: 1,
        text: o('Was prüfst du beim Rundgang um den Zug vor der Abfahrt?', 'What do you check during the walk-around before departure?'),
        optionen: [o('Zustand der Schleifleisten am Stromabnehmer', 'Condition of the pantograph carbon strips'), o('Sitz der Bremsscheiben', 'Proper fit and alignment of the brake discs'),
          o('Ob die Frontscheibe unbeschädigt ist', 'Uninterrupted integrity of the front windshield'), o('Die genaue Öltemperatur im Transformator', 'The exact internal temperature of the transformer oil')],
        richtig: [1, 2, 3] },
      { id: 'qd6', typ: 'zahl', punkte: 1, zahl: 1000, einheit: 'Hz',
        text: o('Welche PZB-Frequenz (in Hz) wirkt am Vorsignal, das „Halt erwarten“ zeigt?', 'Which PZB frequency (in Hz) is active at a distant signal showing "expect stop"?') },
      { id: 'qd7', typ: 'text', punkte: 1,
        text: o('Wie heißt die Einrichtung, die den Zug bremst, wenn der Triebfahrzeugführer nicht mehr reagiert?', 'What is the name of the safety device that brakes the train if the driver stops responding?'),
        antworten: ['SiFa', 'Sicherheitsfahrschaltung', "Dead man's switch", 'Deadman switch', 'Dead man switch', 'Totmannschalter'],
        stichworte: [['sifa', 'sicherheitsfahr', 'deadman', 'totmann']] },
      { id: 'qd8', typ: 'wahrfalsch', punkte: 2,
        text: o('Wer einen wirksamen 2000-Hz-Magneten am Hauptsignal überfährt, bekommt sofort eine Zwangsbremsung.', 'Passing an active 2000 Hz magnet at a main signal instantly triggers an emergency brake.'),
        richtig: true },
      { id: 'qd9', typ: 'mehrfach', punkte: 2,
        text: o('Was muss vor der Abfahrt erfüllt sein?', 'Which conditions must be met before departure?'),
        optionen: [o('Das Ausfahrsignal zeigt Fahrt (z. B. Hp 1 oder Hp 2).', 'The departure signal displays a proceed aspect (e.g. Hp 1 or Hp 2).'),
          o('Alle Türen sind geschlossen.', 'The door closing sequence is finished and all doors are closed.'),
          o('Die Abfahrzeit ist erreicht oder der Abfahrauftrag wurde gegeben.', 'The scheduled departure time has been reached or dispatch has been given.'),
          o('Der Zugfunk ist ganz ausgeschaltet.', 'The train radio must be switched off entirely.')],
        richtig: [1, 2, 3] },
      { id: 'qd10', typ: 'auswahl', punkte: 3,
        text: o('Wofür ist die PZB (Punktförmige Zugbeeinflussung) vor allem da?', 'What is PZB mainly designed for?'),
        optionen: [o('Sie soll verhindern, dass ein Zug ein Halt zeigendes Signal überfährt.', 'It prevents a train from passing a signal at danger.'),
          o('Sie verfolgt den Zug per GPS.', 'It tracks the train by GPS.'), o('Sie öffnet automatisch die Türen am Bahnsteig.', 'It opens the doors at the platform automatically.')],
        richtig: 1 },
    ],
  },

  // ===================== Rang 2: Qualified Driver → Platform Staff =====================
  {
    von: ['QD'],
    ziel: 'PS',
    name: 'Platform Staff',
    fragen: [
      { id: 'ps1', typ: 'auswahl', punkte: 2,
        text: o('Was ist die wichtigste Aufgabe der Bahnsteigaufsicht bei der Abfahrt?', 'What is the main task of Platform Staff during a departure?'),
        optionen: [o('Den Bahnsteig sichern und den Abfahrauftrag geben', 'Keeping the platform safe and giving the departure order'), o('Den Zug aus dem Bahnhof fahren', 'Driving the train out of the station'),
          o('Fahrstraßen im Stellwerk einstellen', 'Setting routes in the signal box')],
        richtig: 1 },
      { id: 'ps2', typ: 'wahrfalsch', punkte: 1,
        text: o('Fahrgäste dürfen vor der weißen Linie stehen, während ein Zug einfährt.', 'Passengers may stand in front of the white line while a train enters.'),
        richtig: false },
      { id: 'ps3', typ: 'text', punkte: 2,
        text: o('Wie heißt das Signal Zp 9? (ein Wort)', 'What is the departure signal Zp 9 called? (one word)'),
        antworten: ['Abfahren', 'Abfahrauftrag', 'Depart', 'Departure'],
        stichworte: [['abfahr', 'depart']] },
      { id: 'ps4', typ: 'mehrfach', punkte: 2,
        text: o('Wann darfst du den Abfahrauftrag geben?', 'When may you give the departure order?'),
        optionen: [o('Alle Türen sind geschlossen', 'All doors are closed'), o('Das Ausfahrsignal zeigt Fahrt', 'The departure signal shows a proceed aspect'),
          o('Niemand steht im Gefahrenbereich', 'Nobody is standing in the danger zone'), o('Es steigen noch Fahrgäste ein', 'Passengers are still boarding')],
        richtig: [1, 2, 3] },
      { id: 'ps5', typ: 'liste', punkte: 1,
        text: o('Was sagst du an, bevor die Türen schließen?', 'What do you announce before the doors close?'),
        optionen: [o('„Zurückbleiben bitte!“', '"Please stand clear!" (Zurückbleiben bitte)'), o('„Nächster Halt: Berlin Hbf“', '"Next stop: Berlin Hbf"'),
          o('„Gute Fahrt!“', '"Have a good trip!"'), o('Nichts – Ansagen macht nur der Zugbegleiter', 'Nothing – announcements are only for the conductor')],
        richtig: 1 },
      { id: 'ps6', typ: 'auswahl', punkte: 2,
        text: o('Nach dem Abfahrauftrag wird ein Fahrgast in einer Tür eingeklemmt. Was tust du?', 'A passenger is caught in a door after you gave the departure order. What do you do?'),
        optionen: [o('Sofort dem Triebfahrzeugführer das Signal zum Anhalten geben', 'Immediately signal the driver to stop'), o('Nichts – die Tür öffnet von selbst', 'Nothing – the door will open again by itself'),
          o('Warten, bis der Zug weg ist', 'Wait until the train has left')],
        richtig: 1 },
      { id: 'ps7', typ: 'mehrfach', punkte: 1,
        text: o('Welche Hilfsmittel nutzt die Aufsicht bei der Abfertigung?', 'Which tools does Platform Staff use for dispatching?'),
        optionen: [o('Befehlsstab (Kelle)', 'Signal disc (Kelle)'), o('Pfeife', 'Whistle'), o('Hand- oder Zugfunk', 'Handheld or train radio'), o('Gleisschlüssel', 'Track wrench')],
        richtig: [1, 2, 3] },
      { id: 'ps8', typ: 'liste', punkte: 1,
        text: o('Welche Farbe zeigt der Befehlsstab (Kelle) für die Abfahrt?', 'Which colour does the signal disc (Kelle) show for departure?'),
        optionen: [o('Grün', 'Green'), o('Rot', 'Red'), o('Gelb', 'Yellow'), o('Blau', 'Blue')],
        richtig: 1 },
      { id: 'ps9', typ: 'zahl', punkte: 1, zahl: 10,
        text: o('Zp 9 heißt „Abfahren“. Welche Nummer hat das Signal „Türen schließen“? (Zp …)', 'Zp 9 means "depart". Which number does the signal "close doors" have? (Zp …)') },
      { id: 'ps10', typ: 'auswahl', punkte: 3,
        text: o('Ein Zug fährt ein, viele Menschen drängen an die Bahnsteigkante. Was tust du zuerst?', 'A train arrives while people crowd the platform edge. What is your first action?'),
        optionen: [o('Alle hinter die weiße Linie bitten und die Kante frei halten', 'Ask everyone to step back behind the white line and keep the edge clear'),
          o('Schnell den Abfahrauftrag geben, damit der Zug wegfährt', 'Give the departure order quickly so the train leaves'), o('Den Bahnsteig verlassen', 'Leave the platform')],
        richtig: 1 },
    ],
  },

  // ===================== Rang 3: Platform Staff → Conductor =====================
  {
    von: ['PS'],
    ziel: 'CD',
    name: 'Conductor',
    fragen: [
      { id: 'cd1', typ: 'auswahl', punkte: 2,
        text: o('Wofür ist der Zugbegleiter vor allem verantwortlich?', "What is the conductor's main responsibility?"),
        optionen: [o('Sicherheit der Fahrgäste, Fahrkarten und eine sichere Abfahrt', 'Passenger safety, tickets and a safe departure'), o('Den Zug fahren', 'Driving the train'),
          o('Die Signale stellen', 'Setting the signals')],
        richtig: 1 },
      { id: 'cd2', typ: 'mehrfach', punkte: 2,
        text: o('Welche Aufgaben gehören zum Zugbegleiter?', 'Which tasks belong to the conductor?'),
        optionen: [o('Fahrkarten prüfen', 'Checking tickets'), o('Ansagen machen', 'Making announcements'), o('Vor der Abfahrt die Türen schließen', 'Closing the doors before departure'),
          o('Den Stromabnehmer reparieren', 'Repairing the pantograph')],
        richtig: [1, 2, 3] },
      { id: 'cd3', typ: 'wahrfalsch', punkte: 1,
        text: o('Ob alle Türen zu sind, prüft der Zugbegleiter erst, wenn der Zug schon fährt.', 'The conductor checks that all doors are closed only after the train has left.'),
        richtig: false },
      { id: 'cd4', typ: 'text', punkte: 1,
        text: o('Welches Dokument braucht jeder Fahrgast für die Fahrt? (ein Wort)', 'Which document must every passenger have to travel? (one word)'),
        antworten: ['Fahrkarte', 'Fahrschein', 'Ticket'],
        stichworte: [['fahrkart', 'fahrschein', 'ticket']] },
      { id: 'cd5', typ: 'auswahl', punkte: 2,
        text: o('Ein Fahrgast ohne Fahrkarte weigert sich zu zahlen. Was tust du?', 'A passenger without a ticket refuses to pay. What do you do?'),
        optionen: [o('Ruhig bleiben, die Regeln erklären und bei Bedarf einen Supervisor rufen', 'Stay calm, explain the rules and call a supervisor if needed'),
          o('Den Fahrgast aus dem Zug schieben', 'Push the passenger out of the train'), o('Es ignorieren', 'Ignore it')],
        richtig: 1 },
      { id: 'cd6', typ: 'liste', punkte: 1,
        text: o('Was gehört in die Ansage vor der Ankunft?', 'What belongs in an announcement before arrival?'),
        optionen: [o('Nächster Halt, Ausstiegsseite und Anschlüsse', 'The next station, the exit side and connections'), o('Der Name des Triebfahrzeugführers', "The driver's name"),
          o('Die Höchstgeschwindigkeit des Zuges', 'The top speed of the train'), o('Das Wetter am Zielbahnhof', 'The weather at the final stop')],
        richtig: 1 },
      { id: 'cd7', typ: 'mehrfach', punkte: 2,
        text: o('Wann muss der Zugbegleiter eine Abfahrt stoppen?', 'When must the conductor stop a departure?'),
        optionen: [o('Eine Person ist in einer Tür eingeklemmt', 'A person is caught in a door'), o('Eine Tür lässt sich nicht verriegeln', 'A door cannot be locked'),
          o('Auf dem Bahnsteig gibt es einen Notfall', 'There is an emergency on the platform'), o('Der Zug hat eine Minute Verspätung', 'The train is one minute late')],
        richtig: [1, 2, 3] },
      { id: 'cd8', typ: 'text', punkte: 2,
        text: o('Wie heißt das Signal Zp 10, das allen zeigt, dass die Türen schließen? (zwei Wörter)', 'What is the signal Zp 10 called that tells everyone the doors are closing? (two words)'),
        antworten: ['Türen schließen', 'Close doors', 'Doors closing'],
        stichworte: [['tuer', 'door'], ['schliess', 'schlies', 'schloss', 'clos']] },
      { id: 'cd9', typ: 'zahl', punkte: 1, zahl: 9,
        text: o('Welche Nummer hat das Signal „Abfahren“? (Zp …)', 'Which number does the signal "depart" have? (Zp …)') },
      { id: 'cd10', typ: 'auswahl', punkte: 3,
        text: o('Einem Fahrgast geht es während der Fahrt schlecht. Was ist der richtige erste Schritt?', 'A passenger feels unwell during the journey. What is the right first step?'),
        optionen: [o('Helfen, andere um Hilfe bitten und bei Bedarf über den Tf den Rettungsdienst rufen lassen', 'Help, ask others for help and have the driver call emergency services if needed'),
          o('Bis zur Endstation warten', 'Wait until the final stop'), o('Den Fahrgast am nächsten Halt aussteigen lassen', 'Tell the passenger to get off at the next station')],
        richtig: 1 },
    ],
  },

  // ===================== Rang 4: Conductor → Signaller =====================
  {
    von: ['CD'],
    ziel: 'SG',
    name: 'Signaller',
    fragen: [
      { id: 'sg1', typ: 'auswahl', punkte: 2,
        text: o('Was muss eingestellt und verschlossen sein, bevor ein Hauptsignal Fahrt zeigen kann?', 'What must be set and locked before a main signal can show a proceed aspect?'),
        optionen: [o('Eine Fahrstraße', 'A route (Fahrstraße)'), o('Die Türen des Zuges', "The train's doors"), o('Die Bahnsteigbeleuchtung', 'The platform lights')],
        richtig: 1 },
      { id: 'sg2', typ: 'liste', punkte: 2,
        text: o('Was erlaubt das Ersatzsignal Zs 1?', 'What does the substitute signal Zs 1 allow?'),
        optionen: [o('Am Halt zeigenden oder gestörten Hauptsignal vorbeifahren – ohne schriftlichen Befehl', 'Passing a main signal at stop (or failed) without a written order'),
          o('Fahren mit 160 km/h', 'Driving at 160 km/h'), o('Nur Rangieren', 'Shunting only'), o('Nichts – es ist nur ein Hinweis', 'Nothing – it is only a notice')],
        richtig: 1 },
      { id: 'sg3', typ: 'mehrfach', punkte: 2,
        text: o('Was muss sicher sein, bevor du ein Signal für einen Zug auf Fahrt stellst?', 'What must be ensured before you clear a signal for a train?'),
        optionen: [o('Der Abschnitt davor ist frei', 'The track section ahead is clear'), o('Die Weichen sind richtig gestellt und verschlossen', 'The points are set and locked in the right position'),
          o('Der Flankenschutz ist hergestellt', 'Flank protection is in place'), o('Der Triebfahrzeugführer hat dich angerufen', 'The driver has phoned you')],
        richtig: [1, 2, 3] },
      { id: 'sg4', typ: 'text', punkte: 1,
        text: o('Was bedeutet Hp 1? (ein Wort)', 'What does Hp 1 mean? (one word)'),
        antworten: ['Fahrt', 'Proceed', 'Clear', 'Go'],
        stichworte: [['fahrt', 'proceed', 'clear']] },
      { id: 'sg5', typ: 'zahl', punkte: 1, zahl: 40, einheit: 'km/h',
        text: o('Hp 2 heißt „Langsamfahrt“. Mit wie viel km/h darf man dann meist höchstens fahren?', 'Hp 2 means "proceed at reduced speed". What is the usual maximum speed in km/h?') },
      { id: 'sg6', typ: 'auswahl', punkte: 2,
        text: o('Was ist Flankenschutz?', 'What is flank protection?'),
        optionen: [o('Schutz davor, dass andere Fahrzeuge seitlich in die Fahrstraße fahren', 'Protection against other vehicles running into the route from the side'),
          o('Eine Schranke am Bahnübergang', 'A barrier at level crossings'), o('Eine Bremsprobe vor der Abfahrt', 'A brake test before departure')],
        richtig: 1 },
      { id: 'sg7', typ: 'mehrfach', punkte: 2,
        text: o('Welche Meldungen gehören zum Zugmeldeverfahren zwischen Stellwerken?', 'Which messages belong to train reporting between signal boxes (Zugmeldeverfahren)?'),
        optionen: [o('Anbieten', 'Offering a train (Anbieten)'), o('Annehmen', 'Accepting a train (Annehmen)'), o('Abmelden', 'Departure report (Abmelden)'),
          o('Die Farbe des Zuges ändern', "Changing the train's livery")],
        richtig: [1, 2, 3] },
      { id: 'sg8', typ: 'text', punkte: 1,
        text: o('Wie heißt der Weg, den ein Zug über Weichen und Signale nimmt? (ein Wort)', 'What is the German word for the route a train takes through points and signals? (one word)'),
        antworten: ['Fahrstraße', 'Fahrstrasse'],
        stichworte: [['fahrstra']] },
      { id: 'sg9', typ: 'wahrfalsch', punkte: 1,
        text: o('Geht ein Signal wegen einer Störung nicht auf Fahrt, darf der Triebfahrzeugführer es einfach ohne Auftrag überfahren.', 'If a signal cannot be cleared because of a fault, the driver may simply pass it without any order.'),
        richtig: false },
      { id: 'sg10', typ: 'auswahl', punkte: 3,
        text: o('Zwei Züge wollen denselben eingleisigen Abschnitt nutzen. Was musst du sicherstellen?', 'Two trains want to use the same single-track section. What must the signaller ensure?'),
        optionen: [o('Es ist immer nur ein Zug im Abschnitt', 'Only one train is in the section at a time'), o('Beide fahren langsam hinein', 'Both trains enter at low speed'),
          o('Der schnellere Zug fährt vor, der andere direkt dahinter', 'The faster train goes first and the other follows right behind')],
        richtig: 1 },
    ],
  },
];
