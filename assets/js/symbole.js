/* =====================================================================
   symbole.js – ALLE SYMBOLE (Icons) DER WEBSEITE
   =====================================================================

   Stil wie bei der MVB: runde, dunkle Umrisslinien mit EINEM Akzent –
   hier in DB-Rot (#EC0016) statt Grün.
   Jedes Symbol ist ein kleiner Pfad („path“) in einem SVG-Bild (24 × 24).

   Schreibweisen:
     name: "Pfad"                → einfarbig (Bedien-Zeichen wie Pfeile, Kreuz, Menü)
     name: ["Pfad", "Akzent"]    → feine dunkle Linie + ein Teil in DB-Rot

   Benutzen:
     im HTML:        <span data-symbol="pfeil"></span>   (app.js setzt das Bild ein)
     in JavaScript:  symbol("pfeil")                      (liefert das SVG als Text)

   Die Akzentfarbe kommt aus der CSS-Variable --symbol-akzent (Standard: DB-Rot).
   Alle Symbole als Bilddateien (SVG, PNG, Roblox, Discord): symbole.html
   ===================================================================== */

const SYMBOL_PFADE = {
	// --- Bedien-Zeichen: Pfeile und Menü (Spitze bzw. ein Teil in DB-Rot) ---
	pfeil: ["M4.5 12h13.5", "M13 6.5l5.5 5.5-5.5 5.5"],                 // Pfeil nach rechts („weiter“)
	pfeilLinks: ["M19.5 12H6", "M11 6.5L5.5 12l5.5 5.5"],               // Pfeil nach links („zurück“)
	pfeilHoch: ["M12 19.5V6", "M6.5 11L12 5.5l5.5 5.5"],                // Pfeil nach oben
	pfeilRunter: ["M12 4.5V18", "M6.5 13l5.5 5.5 5.5-5.5"],             // Pfeil nach unten
	pfeilExtern: ["M18 13.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5H11", "M14 4.5h5.5V10M19.5 4.5L11 13"],   // Link auf andere Webseite
	pfeilKreis: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8 12h7.5M12.5 8.5L16 12l-3.5 3.5"],
	winkelRechts: "M9.5 6l6 6-6 6",                                     // schmaler Winkel ›
	winkelLinks: "M14.5 6l-6 6 6 6",                                    // schmaler Winkel ‹
	winkelRunter: "M6 9.5l6 6 6-6",                                     // Winkel nach unten (Aufklappen)
	winkelHoch: "M6 14.5l6-6 6 6",                                      // Winkel nach oben (Zuklappen)
	tauschen: ["M7.5 19V5.5M3.5 9.5l4-4 4 4", "M16.5 5v13.5M12.5 14.5l4 4 4-4"],
	neuLaden: ["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 4v4.5H15"],
	// Menü („Hamburger“): drei Linien bündig links, oben mittel, Mitte kurz (rot), unten lang.
	menue: ["M4.5 6.5h10.5M4.5 17.5h15", "M4.5 12h8"],
	menuePunkte: ["M12 6.8a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM12 19.8a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z", "M12 13.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"],   // ⋮ weitere Möglichkeiten
	raster: ["M5.5 4.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM15.5 14.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM5.5 14.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M15.5 4.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"],   // Kacheln / alle Angebote
	regler: ["M4 7h9.5M17.5 7H20M4 17h2.5M10.5 17H20", "M15.5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],   // Filter / Einstellungen
	filter: ["M4 6.5h16M7 12h10", "M10 17.5h4"],
	zahnrad: ["M18.6 9.6L20.8 10L20.8 14L18.6 14.4L18.3 15L19.6 16.8L16.8 19.6L15 18.3L14.4 18.6L14 20.8L10 20.8L9.6 18.6L9 18.3L7.2 19.6L4.4 16.8L5.7 15L5.4 14.4L3.2 14L3.2 10L5.4 9.6L5.7 9L4.4 7.2L7.2 4.4L9 5.7L9.6 5.4L10 3.2L14 3.2L14.4 5.4L15 5.7L16.8 4.4L19.6 7.2L18.3 9z", "M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z"],
	// --- Einfache Bedien-Zeichen (einfarbig, so ruhig wie möglich) ---
	abspielen: "M8 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7z",
	pause: "M8.5 5.5v13M15.5 5.5v13",
	vollbild: "M4.5 9V5.5a1 1 0 0 1 1-1H9M19.5 9V5.5a1 1 0 0 0-1-1H15M4.5 15v3.5a1 1 0 0 0 1 1H9M19.5 15v3.5a1 1 0 0 1-1 1H15",
	vollbildEnde: "M9 4.5V8a1 1 0 0 1-1 1H4.5M15 4.5V8a1 1 0 0 0 1 1h3.5M9 19.5V16a1 1 0 0 0-1-1H4.5M15 19.5V16a1 1 0 0 1 1-1h3.5",
	plus: "M12 5.5v13M5.5 12h13",
	minus: "M5.5 12h13",
	schliessen: "M6.5 6.5l11 11M17.5 6.5l-11 11",
	haken: "M5.5 12.5l4 4L18.5 7.5",
	klammer: "M20.5 11.5l-8.1 8.1a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 5 5l-8.3 8.3a1.8 1.8 0 0 1-2.5-2.5l7.7-7.7",   // Büroklammer (Datei anhängen)

	// --- Piktogramme: dunkle, feine Linie + ein Teil der Linie in DB-Rot (#EC0016) ---
	senden: ["M4.6 11.2L19 4.6a.5.5 0 0 1 .7.6l-6.4 14.6a.5.5 0 0 1-.9-.1l-1.7-5.3a1.2 1.2 0 0 0-.8-.8L4.6 12a.5.5 0 0 1 0-.8z", "M10.9 13.1l8.6-8.3"],
	lautsprecher: ["M4.5 9.5h2.8l4.3-3.4a.6.6 0 0 1 .9.5v10.8a.6.6 0 0 1-.9.5l-4.3-3.4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M15.8 9.5a3.5 3.5 0 0 1 0 5M18.3 7a7 7 0 0 1 0 10"],
	stumm: ["M4.5 9.5h2.8l4.3-3.4a.6.6 0 0 1 .9.5v10.8a.6.6 0 0 1-.9.5l-4.3-3.4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M16 10l4 4M20 10l-4 4"],
	copyright: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M14.7 9.7a3.4 3.4 0 1 0 0 4.6"],
	funkeln: ["M11 4.5l1.6 4.4a2 2 0 0 0 1.2 1.2l4.4 1.6-4.4 1.6a2 2 0 0 0-1.2 1.2L11 18.9l-1.6-4.4a2 2 0 0 0-1.2-1.2L3.8 11.7l4.4-1.6a2 2 0 0 0 1.2-1.2L11 4.5z", "M18.5 3v3.5M16.75 4.75h3.5"],
	rollstuhl: ["M10.5 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10.5 7.5v5h5l2.6 5.7 1.9-.7M10.5 10h4", "M8 10.8a5.3 5.3 0 1 0 7.2 6.8"],
	haltestelle: ["M12 2.8a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2zM12 12v9.2M9.5 21.2h5", "M10.3 5.2v4.4M13.7 5.2v4.4M10.3 7.4h3.4"],
	suche: ["M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.6 15.6l4.9 4.9", "M7.2 9.3a3.5 3.5 0 0 1 2.6-2.5"],
	uhr: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.2V12l3 2"],
	info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5", "M12 7.8v.1"],
	warnung: ["M10.4 4.6L3.1 17.4a1.8 1.8 0 0 0 1.6 2.8h14.6a1.8 1.8 0 0 0 1.6-2.8L13.6 4.6a1.8 1.8 0 0 0-3.2 0z", "M12 9.5v4.3M12 16.9v.1"],
	ort: ["M12 21.3s6.8-6 6.8-11.8a6.8 6.8 0 1 0-13.6 0c0 5.8 6.8 11.8 6.8 11.8z", "M12 11.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z"],
	fahrkarte: ["M3.5 7.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v2.4a2.1 2.1 0 0 0 0 4.2v2.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2.4a2.1 2.1 0 0 0 0-4.2V7.5zM15 6v1.5M15 10.25v1.5M15 14.5V16M15 18v.5", "M7 10h4.5"],
	person: ["M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.8 20.5a7.2 7.2 0 0 1 14.4 0"],
	gebaeude: ["M4.5 21V6a1 1 0 0 1 .8-1l6-1.4a.6.6 0 0 1 .7.6V21M12 8.5h6.5a1 1 0 0 1 1 1V21M2.5 21h19M7.5 8.5h1.5M7.5 12h1.5M7.5 15.5h1.5", "M15 12h1.5M15 15.5h1.5"],
	koffer: ["M5 8h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 8zM9 8V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8", "M7 16.5h4"],
	zeitung: ["M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7.5 15h9M7.5 17.5H13", "M8.5 7.5h7a1 1 0 0 1 1 1V11a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"], // Neuigkeiten: Bild und Zeilen
	telefon: ["M6.4 3.8h2.2a1 1 0 0 1 .9.6l1.2 3.1a1 1 0 0 1-.3 1.1L9 9.8a10 10 0 0 0 5.2 5.2l1.2-1.4a1 1 0 0 1 1.1-.3l3.1 1.2a1 1 0 0 1 .6.9v2.2a1.7 1.7 0 0 1-1.8 1.7A14.5 14.5 0 0 1 4.7 5.6a1.7 1.7 0 0 1 1.7-1.8z", "M14.5 4a5.5 5.5 0 0 1 5.5 5.5M14.5 7a2.5 2.5 0 0 1 2.5 2.5"],
	// Brief: Umschlag mit herausschauendem Blatt, oberste Zeile rot.
	brief: ["M3.5 10.5v8A1.5 1.5 0 0 0 5 20h14a1.5 1.5 0 0 0 1.5-1.5v-8M3.8 10.2l8.2 6 8.2-6M6.5 12.2V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v7.2M9 9.5h6M9 12h4", "M9 7h6"],
	mond: ["M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z", "M17 3.5v3M15.5 5h3"],
	sonne: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 2.8v1.8M12 19.4v1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M2.8 12h1.8M19.4 12h1.8M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"],
	hochladen: ["M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3", "M12 15V4.5M8 8.5l4-4 4 4"],
	herunterladen: ["M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3", "M12 4.5V15M8 11l4 4 4-4"],
	datei: ["M7.5 3.5h6l4.5 4.5v12a1 1 0 0 1-1 1H7.5a1 1 0 0 1-1-1v-15.5a1 1 0 0 1 1-1zM13.5 3.5V7a1 1 0 0 0 1 1H18M9.5 15.5h5M9.5 18h3", "M9.5 12.5h5"],
	kalender: ["M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM8.5 3.5v3.5M15.5 3.5v3.5M8.3 13.5h.2M11.9 13.5h.2M15.5 13.5h.2M8.3 16.8h.2M11.9 16.8h.2", "M4.5 10h15"],
	euro: ["M17.5 7.3a6 6 0 1 0 0 9.4", "M5 10.3h8M5 13.7h8"],
	route: ["M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 10.5s3-2.7 3-5a3 3 0 0 0-6 0c0 2.3 3 5 3 5z", "M8 18h7.5a2.5 2.5 0 0 0 0-5h-7a2.5 2.5 0 0 1 0-5H12"],
	karte: ["M3.5 6.8l5-2.1a1.5 1.5 0 0 1 1.1 0l4.8 2a1.5 1.5 0 0 0 1.1 0l4.3-1.8a.5.5 0 0 1 .7.5v11.8l-5 2.1a1.5 1.5 0 0 1-1.1 0l-4.8-2a1.5 1.5 0 0 0-1.1 0l-4.3 1.8a.5.5 0 0 1-.7-.5V6.8zM9 4.6v12.6M15 6.8v12.6", "M12 14s2-1.8 2-3.6a2 2 0 0 0-4 0c0 1.8 2 3.6 2 3.6z"],
	haus: ["M4 10.2l7.3-5.7a1.1 1.1 0 0 1 1.4 0l7.3 5.7M5.8 8.8V19a1.5 1.5 0 0 0 1.5 1.5h9.4a1.5 1.5 0 0 0 1.5-1.5V8.8", "M10 20.5V16a2 2 0 0 1 4 0v4.5"], // Startseite
	frage: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.6v.1", "M9.7 9.3a2.4 2.4 0 1 1 3.4 2.2c-.7.3-1.1.9-1.1 1.6v.3"],
	// Zwei Sprechblasen, eine Zeile rot.
	sprechblase: ["M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h9a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8.5l-3.5 2.8v-2.8a1.5 1.5 0 0 1-1.5-1.5V6.5zM18.5 9H19a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5v2.8l-3.5-2.8h-4a1.5 1.5 0 0 1-1.5-1.5v-.5", "M6.5 9.3h6"],
	fussgaenger: ["M10 21.5l2-7 3 3v4M7.5 12l1.8-3.8 3.7-.9 2 3.7 2.8 1M12 14.5l-1-4.5", "M13 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"],
	stern: ["M11.5 3.6a.6.6 0 0 1 1 0l2.2 4.5 4.9.7a.6.6 0 0 1 .3 1l-3.5 3.4.8 4.9a.6.6 0 0 1-.8.6L12 16.4l-4.4 2.3a.6.6 0 0 1-.8-.6l.8-4.9-3.5-3.4a.6.6 0 0 1 .3-1l4.9-.7 2.2-4.5z", "M19.5 2.5v2.8M18.1 3.9h2.8"],
	// Herz: linke Hälfte des Umrisses rot.
	herz: ["M12 7.3a4.4 4.4 0 0 1 7.9 2.4c0 5.6-7.9 10.1-7.9 10.1S4.1 15.3 4.1 9.7", "M4.1 9.7A4.4 4.4 0 0 1 12 7.3"],
	rakete: ["M9 15l-3-3c1-4 4-7.8 10.8-8.8C15.8 10 12 13 9 15zM14.3 9.7a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM6 12l-2.3-.5L6 9.2h2.8M12 18l.5 2.3 2.3-2.3v-2.8", "M5.6 15.4c-1 1-1.4 3.4-1.4 3.4s2.4-.4 3.4-1.4"],
	muelleimer: ["M10 11v6M14 11v6M6.3 7l.9 12.1a1 1 0 0 0 1 .9h7.6a1 1 0 0 0 1-.9L17.7 7M9.3 7V4.5a.5.5 0 0 1 .5-.5h4.4a.5.5 0 0 1 .5.5V7", "M4.5 7h15"],
	ebenen: ["M3.5 13l8.5 4.7 8.5-4.7M3.5 16.8l8.5 4.7 8.5-4.7", "M12.4 3.3l7.6 4.1a.5.5 0 0 1 0 .9l-7.6 4.1a.9.9 0 0 1-.8 0L4 8.3a.5.5 0 0 1 0-.9l7.6-4.1a.9.9 0 0 1 .8 0z"],
	welt: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18M3.6 15h16.8", "M3.6 9h16.8"],
	// Fahrrad: Schutzblech am Vorderrad rot.
	fahrrad: ["M6 18.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM18 18.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM6 15.2l3.8-6.7h5l3.2 6.7M9.8 8.5l2.5 6.7H6M14 5.5h2.3l-1.5 3", "M2.5 13.7A3.8 3.8 0 0 1 7.6 11.5"],
	barrierefreiheit: ["M12 21.3a9.3 9.3 0 1 0 0-18.6 9.3 9.3 0 0 0 0 18.6zM7.2 9.5l4.8 1 4.8-1M12 10.5V14l-2.1 3.8M12 14l2.1 3.8", "M12 8a1.2 1.2 0 1 0 0-2.4A1.2 1.2 0 0 0 12 8z"],
	auge: ["M2.8 12s3.6-6.3 9.2-6.3 9.2 6.3 9.2 6.3-3.6 6.3-9.2 6.3S2.8 12 2.8 12z", "M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z"],
	// Echtzeit (wie WLAN-Wellen): oberster Bogen rot.
	echtzeit: ["M12 19.5a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM8.6 14.6a4.8 4.8 0 0 1 6.8 0M5.6 11.6a9 9 0 0 1 12.8 0", "M2.8 8.6a13.2 13.2 0 0 1 18.4 0"],

	// --- Weitere Piktogramme (Reise, Service, Geld, Technik) ---
	wecker: ["M12 20.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM4 6.5L7 4M20 6.5L17 4M6.8 18.5l-1.5 2M17.2 18.5l1.5 2", "M12 9v4l2.5 1.5"],
	glocke: ["M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2zM12 3.5v2", "M10 20.5a2 2 0 0 0 4 0"],
	lesezeichen: ["M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z", "M9.5 8h5"],
	schloss: ["M6 10.5h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 10.5v-3a4 4 0 0 1 8 0v3", "M12 14.3v2.4"],
	schluessel: ["M8 19.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM11.2 11.8l8.3-8.3", "M16.5 6.5l2.3 2.3M14 9l1.8 1.8"],
	kamera: ["M4.5 8h3L9 5.5h6L16.5 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z"],
	gluehbirne: ["M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5", "M12 7a3 3 0 0 1 3 3"],
	blatt: ["M5.5 18.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-14 14z", "M5.5 18.5L13 11"],   // Umwelt
	teilen: ["M17.5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", "M8.7 10.8l6.6-3.6M8.7 13.2l6.6 3.6"],
	link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
	kopieren: ["M9 8.5h9.5A1.5 1.5 0 0 1 20 10v9.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 9 8.5z", "M16.5 8.5V5A1.5 1.5 0 0 0 15 3.5H5.5A1.5 1.5 0 0 0 4 5v9.5A1.5 1.5 0 0 0 5.5 16h2"],
	bearbeiten: ["M15.5 4.5l4 4L9 19H5v-4L15.5 4.5z", "M13 7l4 4"],
	drucker: ["M7 9V3.5h10V9M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6.5H7z", "M16.5 12h.1"],
	abmelden: ["M10 20H6a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 6 4h4", "M10 12h10M16 8l4 4-4 4"],
	uebersetzen: ["M4 5.5h9M8.5 3.5v2M6 5.5c.5 3.5 3 6 6 7.5M11 5.5c-.5 3.5-3 6.5-6.5 8", "M12.5 20.5l4-9.5 4 9.5M14 17h5"],
	handy: ["M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z", "M11 18.5h2"],
	handyticket: ["M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2", "M9.5 6.5h5v5h-5zM11.5 8.5h1v1h-1z"],
	qrcode: ["M4.5 4.5h5v5h-5zM14.5 4.5h5v5h-5zM4.5 14.5h5v5h-5z", "M14.5 14.5h2v2M19.5 14.5v.1M17.5 17.5h2v2M14.5 19.5h.1"],
	kreditkarte: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V7a1.5 1.5 0 0 1 1.5-1.5zM6.5 15h3", "M3 9.5h18"],
	geldboerse: ["M5 6.5h12.5a1 1 0 0 1 1 1V9M4 7.5v11A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18.5 9h-13A1.5 1.5 0 0 1 4 7.5a1 1 0 0 1 1-1", "M16.3 15.6a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z"],
	muenzen: ["M4.5 6.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5M4.5 11.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5", "M12 9.5c4.1 0 7.5-1.3 7.5-3s-3.4-3-7.5-3-7.5 1.3-7.5 3 3.4 3 7.5 3z"],
	preis: ["M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8a1 1 0 0 1 .7.3l8.2 8.2a1 1 0 0 1 0 1.4l-7.8 7.8a1 1 0 0 1-1.4 0L3.8 13a1 1 0 0 1-.3-.7z", "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"],
	geschenk: ["M4.5 8.5h15V12h-15zM5.5 12v8.5h13V12M12 8.5v12", "M12 8.5C10.5 5 7 4.5 7 6.8 7 8.5 12 8.5 12 8.5zM12 8.5c1.5-3.5 5-4 5-1.7 0 1.7-5 1.7-5 1.7z"],
	ausweis: ["M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM13.5 10H18M13.5 13.5h3", "M8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3 3 0 0 1 6 0"],   // Kundenkarte
	gruppe: ["M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.8 20a6.2 6.2 0 0 1 12.4 0", "M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.8a6.2 6.2 0 0 1 3.2 6.2"],
	kinderwagen: ["M3.5 5h2l1.8 4.5M7.3 9.5h12.2a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-6M9 21a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 9 21zM17 21a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z", "M13.5 9.5v-6a6 6 0 0 1 6 6"],
	sitzplatz: ["M6.5 4l1.5 9.5a1.5 1.5 0 0 0 1.5 1.3H17M9 14.8l-1.5 5.7M16 14.8l1.5 5.7", "M10 11.5h6.5a1.6 1.6 0 0 1 0 3.3"],
	rollkoffer: ["M7 7.5h10a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 18V9A1.5 1.5 0 0 1 7 7.5zM10 7.5V4h4v3.5M8 19.5V21M16 19.5V21", "M9.5 10.5v6M14.5 10.5v6"],
	aufzug: ["M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM12 3.5v17", "M6 10l2-2.5 2 2.5M14 14l2 2.5 2-2.5"],
	steckdose: ["M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0v-3zM12 16v4.5", "M12.8 9.5L11 12h2l-1.8 2.5"],   // Strom / Laden
	wlan: ["M8.6 15.6a4.8 4.8 0 0 1 6.8 0M5.6 12.6a9 9 0 0 1 12.8 0M2.8 9.6a13.2 13.2 0 0 1 18.4 0", "M12 20a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"],
	kopfhoerer: ["M4 14.5h2.5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5zM20 14.5h-2.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1v-5z", "M4 14.5V12a8 8 0 0 1 16 0v2.5"],
	kaffee: ["M5 9h11v5.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M4 21h14", "M9 3.5c-.8 1 .8 2 0 3M12.5 3.5c-.8 1 .8 2 0 3"],
	besteck: ["M7 3v7.5a2 2 0 0 0 2 2M11 3v7.5a2 2 0 0 1-2 2V21M9 3v6", "M17 21V3c-2 1-3 3.5-3 6.5V14h3"],
	auto: ["M5 17v1.5a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1V17h7v1.5a1 1 0 0 0 1 1H18a1 1 0 0 0 1-1V17M4.5 11.5l1.6-4.5a1.5 1.5 0 0 1 1.4-1h9a1.5 1.5 0 0 1 1.4 1l1.6 4.5M4.5 11.5h15a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1z", "M6.8 14.2h1.4M15.8 14.2h1.4"],
	parken: ["M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z", "M9.5 17V7.5H13a2.8 2.8 0 0 1 0 5.6H9.5"],   // Park & Ride
	escooter: ["M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h8.5M18 15L15.8 4.5", "M13.8 4.5h4"],
	zug: ["M8 3.5h8a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-8a4 4 0 0 1 4-4zM7.5 7h9a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8.5 18.5L6.5 21M15.5 18.5l2 2.5", "M7.5 15.3H9M15 15.3h1.5"], // Zug von vorne, Scheinwerfer in Rot
	schiff: ["M4.5 14l1.5 4h12l1.5-4h-15zM7 14v-4h10v4M10 10V6.5h4V10", "M3 21c1.5 0 1.5-.8 3-.8s1.5.8 3 .8 1.5-.8 3-.8 1.5.8 3 .8 1.5-.8 3-.8 1.5.8 3 .8"],   // Fähre
	baustelle: ["M4 9.5h16V14H4zM6.5 14v6.5M17.5 14v6.5M5 20.5h3M16 20.5h3M7 9.5v-2M17 9.5v-2", "M9 9.5L6 14M14 9.5L11 14M19 9.5L16 14"],
	ampel: ["M9 3h6a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 15 19H9a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 9 3zM12 19v2.5M12 8.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 12.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z", "M12 17.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"],
	schild: ["M12 3l7 2.8v5.4c0 4.3-2.9 8.1-7 9.3-4.1-1.2-7-5-7-9.3V5.8L12 3z", "M9 12l2.2 2.2 4.3-4.2"],   // Sicherheit
	ersteHilfe: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.5v9M7.5 12h9"],
	klima: ["M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9", "M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"],
	thermometer: ["M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z", "M12 9v8"],
	kompass: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M15.5 8.5l-2 5-5 2 2-5 5-2z"],
	ziel: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z", "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"],
	flagge: ["M5.5 21V3.5", "M5.5 4.5h12l-2.2 3.5 2.2 3.5h-12"],
	diagramm: ["M4 20h16M7 20v-6M12 20v-9M17 20v-7", "M5 10l4.5-4 3.5 2.5 6-5M15.5 3.5H19V7"], // Statistik: Balken mit Trend-Pfeil
	abfahrtstafel: ["M4.5 4.5h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM9 16.5l-1.5 4M15 16.5l1.5 4M7 8h4M7 11.5h6", "M14.5 8H17M16 11.5h1"],

	// --- Verkehrsmittel und Fahrzeuge (von vorn, quadratisch wie alle Symbole) ---
	// NGT10 D „Flexity Magdeburg“: runde, nach oben schmaler werdende Front, großes Panoramafenster.
	ngt10d: ["M9.8 2.6h4.4M12 2.6v1.6M8.5 4.2h7c2.6 0 4.7 2.1 4.7 4.7v8.3a2.8 2.8 0 0 1-2.8 2.8H6.6a2.8 2.8 0 0 1-2.8-2.8V8.9c0-2.6 2.1-4.7 4.7-4.7zM6.4 8.8a2 2 0 0 1 2-1.9h7.2a2 2 0 0 1 2 1.9l.2 3.4H6.2l.2-3.4zM7 15.2h1.2M15.8 15.2H17M8.6 20l-1.1 1.6M15.4 20l1.1 1.6", "M5.4 17.6c2 .9 4.2 1.3 6.6 1.3s4.6-.4 6.6-1.3"],
	// NGT8 D: kantige Front, geteilte Frontscheibe, Farbband.
	ngt8d: ["M9.8 2.6h4.4M12 2.6v1.6M6.3 4.2h11.4a2 2 0 0 1 2 2v11.6a2 2 0 0 1-2 2H6.3a2 2 0 0 1-2-2V6.2a2 2 0 0 1 2-2zM6.5 7.2h11v5h-11zM12 7.2v5M7 17.2h1.2M15.8 17.2H17M8.6 19.8l-1.1 1.7M15.4 19.8l1.1 1.7", "M4.3 14.6h15.4"],
	// MAN Lion's City 12: Stadtbus von vorn mit großem Fenster, Spiegeln und Zielanzeige.
	man12: ["M7.2 3.5h9.6a2.5 2.5 0 0 1 2.5 2.5v12.7a1 1 0 0 1-1 1H5.7a1 1 0 0 1-1-1V6a2.5 2.5 0 0 1 2.5-2.5zM6.6 8.3a1 1 0 0 1 1-1h8.8a1 1 0 0 1 1 1v5.2H6.6V8.3zM4.7 7.5H4a1 1 0 0 0-1 1v2.2M19.3 7.5h.7a1 1 0 0 1 1 1v2.2M7.5 19.7v1.8M16.5 19.7v1.8M7.3 16.6h1.4M15.3 16.6h1.4", "M9.2 5.4h5.6"],
	// MAN Lion's City 18: Gelenkbus – vorn der Bus, dahinter der zweite Wagen mit Gelenk.
	man18: ["M5.2 4.5h8.1a2.2 2.2 0 0 1 2.2 2.2v12a.8.8 0 0 1-.8.8H3.8a.8.8 0 0 1-.8-.8v-12a2.2 2.2 0 0 1 2.2-2.2zM4.6 8.6a.8.8 0 0 1 .8-.8h7.7a.8.8 0 0 1 .8.8v4.4H4.6V8.6zM5.8 19.5v1.8M12.7 19.5v1.8M15.5 7.5h4.3a1.2 1.2 0 0 1 1.2 1.2v9.6a1.2 1.2 0 0 1-1.2 1.2h-4.3M18.6 19.5v1.8", "M6.8 6.2h5M17.2 9.5v6"]
};
// Straßenbahn und Bus allgemein = die modernen Fahrzeuge.
SYMBOL_PFADE.strassenbahn = SYMBOL_PFADE.ngt10d;
SYMBOL_PFADE.bus = SYMBOL_PFADE.man12;
SYMBOL_PFADE.flexity = SYMBOL_PFADE.ngt10d;

// --- Ergänzungen für Train Sim Germany (gleicher Stil: feine dunkle Linie + ein Teil in DB-Rot) ---
Object.assign(SYMBOL_PFADE, {
	personPlus: ["M10 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.8 20.5a7.2 7.2 0 0 1 11.6-5.7", "M18.5 14v6M15.5 17h6"],
	personMinus: ["M10 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.8 20.5a7.2 7.2 0 0 1 11.6-5.7", "M15.5 17h6"],
	server: ["M6 3.5h12a2 2 0 0 1 2 2V9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2zM6 13h12a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V15a2 2 0 0 1 2-2zM11 7.25h5M11 16.75h5", "M7.5 6.35a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8zM7.5 15.85a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8z"], // Server: zwei Einschübe mit Status-Lämpchen
	spielkonsole: ["M7.5 7h9a4.5 4.5 0 0 1 4.4 5.4l-.9 4.4a2.2 2.2 0 0 1-3.8 1L14.5 16h-5l-1.7 1.8a2.2 2.2 0 0 1-3.8-1l-.9-4.4A4.5 4.5 0 0 1 7.5 7z", "M8.5 10v3M7 11.5h3M15.5 10.8h.1M17 12.4h.1"],
	megafon: ["M4 10v4a1 1 0 0 0 1 1h2l9 4.5V4.5L7 9H5a1 1 0 0 0-1 1zM7.5 15l1.2 4.5", "M19 9.5a3.5 3.5 0 0 1 0 5"],
	roboter: ["M6.5 8h11A1.5 1.5 0 0 1 19 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5v-8A1.5 1.5 0 0 1 6.5 8zM12 8V4.5M3 12.5v2M21 12.5v2", "M9.5 12.5v1M14.5 12.5v1M10 16h4"],
	raute: ["M9.5 4l-2 16M16.5 4l-2 16M5 15h14", "M5 9h14"],
	anmelden: ["M14 4h4a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 18 20h-4", "M4 12h10M10 8l4 4-4 4"],
	pokal: ["M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5.5a2.5 2.5 0 0 0 2.6 3.5M16 6h2.5a2.5 2.5 0 0 1-2.6 3.5M12 13v4M8.5 20.5h7", "M9.5 17h5v3.5h-5z"],
	krone: ["M4 8l4 4 4-6 4 6 4-4-1.5 10h-13L4 8z", "M5.5 20.5h13"],
	tuer: ["M6 20.5V4.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M3.5 20.5h17", "M14.5 12v.1"],
	ordner: ["M3.5 7V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V7z", "M3.5 10h17"],
	hakenKreis: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8 12.3l2.7 2.7L16 9.6"],
	verboten: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M5.6 5.6l12.8 12.8"],
	augeZu: ["M2.8 12s3.6-6.3 9.2-6.3c1.6 0 3 .5 4.2 1.2M21.2 12s-3.6 6.3-9.2 6.3c-1.6 0-3-.5-4.2-1.2", "M4 20L20 4"],
	ladekreis: ["M21 12a9 9 0 1 1-9-9", "M12 3a9 9 0 0 1 9 9"],
	blitz: "M13 3L5 13.5h6l-1 7.5 8-10.5h-6l1-7.5z",
	palette: ["M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.3-1.6-1.3-2.8 0-1 .8-1.5 1.8-1.5h2.2a4.5 4.5 0 0 0 4.5-4.5C21 6.4 17 3 12 3z", "M7.5 12h.1M9.5 7.8h.1M14.5 7.8h.1"],
	listeHaken: ["M11 6.5h9M11 12h9M11 17.5h9", "M4 6.5l1.5 1.5 2.5-3M4 12l1.5 1.5 2.5-3M4 17.5l1.5 1.5 2.5-3"],
	terminal: ["M4.5 4.5h15a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z", "M7.5 9.5l3 2.5-3 2.5M12.5 15h4"],
	zurueckSpulen: "M11 7.5L5 12l6 4.5v-9zM19 7.5L13 12l6 4.5v-9z",
	vorSpulen: "M13 7.5l6 4.5-6 4.5v-9zM5 7.5l6 4.5-6 4.5v-9z",
	tacho: ["M4 17a8 8 0 1 1 16 0", "M12 17l4-5"],
	depot: ["M3.5 20.5V9l8.5-5 8.5 5v11.5M7 20.5v-7h10v7", "M7 16.5h10"],
	discord: ["M8.5 6.5a12 12 0 0 0-3.5 1C3 10.5 2.5 13.5 2.8 16.5a12 12 0 0 0 3.7 1.9l.9-1.5M15.5 6.5a12 12 0 0 1 3.5 1c2 3 2.5 6 2.2 9a12 12 0 0 1-3.7 1.9l-.9-1.5M6.5 16a10 10 0 0 0 11 0", "M9 13.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM15 13.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"],
	// --- Neue Haupt-Symbole der Seiten (modern, gleiche Linie, ein Teil in DB-Rot) ---
	netz: ["M5 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 20.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 20.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 5.5h10M7 18.5h10M6.5 6.9l3.7 3.4M17.5 6.9l-3.7 3.4M6.5 17.1l3.7-3.4M17.5 17.1l-3.7-3.4", "M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"], // Unser Netz: Bahnhöfe und Strecken
	training: ["M2.5 9.5L12 5l9.5 4.5L12 14 2.5 9.5zM6.5 11.5v4.2c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-4.2", "M21.5 9.5v5"], // Trainings: Ausbildung (Hut mit roter Quaste)
	linie: ["M5.6 18.5h3.9a3 3 0 0 0 3-3v-1.9M12.5 10.4V8.5a3 3 0 0 1 3-3h2.9", "M4 20.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12.5 13.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM20 7.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"], // Linie: Strecke mit Halten
	spieler: ["M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 20a6.5 6.5 0 0 1 10.3-5.3", "M16 14.5v6l5-3z"], // Spieler: Person mit „Spielen“-Zeichen
	logo: ["M5 7h10.5c3.2 0 5.6 2 6.8 5.4.3.8-.3 1.6-1.1 1.6H3.4a1 1 0 0 1-1-1.3L4 8a1.4 1.4 0 0 1 1-1zM5.5 9.5h10.2c1.6 0 3 .9 3.8 2.5H5.5z", "M2.5 17.5h19"]
});


// Liefert ein Symbol als HTML-Text. zusatzKlasse ist optional (z. B. "kachel-pfeil").
function symbol(name, zusatzKlasse) {
	const eintrag = SYMBOL_PFADE[name] || SYMBOL_PFADE.info;
	const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ""];
	return '<svg class="symbol' + (zusatzKlasse ? " " + zusatzKlasse : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		'<path d="' + pfad + '"/>' + (akzent ? '<path class="symbol-akzent" d="' + akzent + '"/>' : "") + "</svg>";
}

// Alle <span data-symbol="…"> in einem Bereich durch das Bild ersetzen.
// Die Klassen des <span> wandern mit (z. B. class="ic" → <svg class="symbol ic">).
function symboleEinsetzen(bereich) {
	(bereich || document).querySelectorAll("span[data-symbol]").forEach(function (platz) {
		platz.outerHTML = symbol(platz.dataset.symbol, platz.className);
	});
}


/* ---------------------------------------------------------------------
   ALTE NAMEN → NEUE SYMBOLE
   Früher hatte die App Symbole aus der Schrift „Phosphor“ (z. B. "ph-train").
   Diese Liste sagt, welches neue Symbol stattdessen gezeigt wird.
   Steht ein alter Name nicht in der Liste, bleibt das alte Symbol.
   --------------------------------------------------------------------- */
const PHOSPHOR_ZU_SYMBOL = {
	"arrow-right": "pfeil", "arrow-left": "pfeilLinks", "arrow-up": "pfeilHoch", "arrow-down": "pfeilRunter",
	"arrow-up-right": "pfeilExtern", "arrow-square-out": "pfeilExtern", "arrow-clockwise": "neuLaden",
	"caret-right": "winkelRechts", "caret-left": "winkelLinks", "caret-down": "winkelRunter",
	"list": "menue", "squares-four": "raster", "sliders-horizontal": "regler", "gear-six": "zahnrad",
	"play": "abspielen", "pause": "pause", "corners-out": "vollbild", "corners-in": "vollbildEnde",
	"plus": "plus", "plus-square": "plus", "x": "schliessen", "check": "haken", "paperclip": "klammer",
	"paper-plane-tilt": "senden", "paper-plane-right": "senden", "speaker-high": "lautsprecher", "speaker-slash": "stumm",
	"sparkle": "funkeln", "magnifying-glass": "suche", "clock": "uhr", "timer": "uhr", "info": "info", "warning": "warnung",
	"map-pin": "ort", "ticket": "fahrkarte", "user": "person", "briefcase": "koffer", "newspaper": "zeitung",
	"envelope-simple": "brief", "envelope-open": "brief", "download-simple": "herunterladen", "file": "datei",
	"file-text": "datei", "scroll": "datei", "calendar-blank": "kalender", "path": "route", "map-trifold": "karte",
	"house": "haus", "question": "frage", "chats-circle": "sprechblase", "chat-centered-dots": "sprechblase",
	"star": "stern", "heart": "herz", "rocket-launch": "rakete", "trash": "muelleimer", "trash-simple": "muelleimer",
	"globe": "welt", "eye": "auge", "eye-slash": "augeZu", "cell-signal-high": "echtzeit", "bell": "glocke",
	"bell-ringing": "glocke", "lock": "schloss", "image": "kamera", "video-camera": "kamera", "share-network": "teilen",
	"link": "link", "copy": "kopieren", "pencil-simple": "bearbeiten", "note-pencil": "bearbeiten", "sign-out": "abmelden",
	"sign-in": "anmelden", "device-mobile": "handy", "tag": "preis", "identification-badge": "ausweis",
	"users-three": "gruppe", "users": "gruppe", "user-plus": "personPlus", "user-minus": "personMinus",
	"train": "zug", "train-regional": "zug", "shield-check": "schild", "seal-check": "schild", "flag": "flagge",
	"chart-line-up": "diagramm", "signpost": "haltestelle", "traffic-signal": "ampel", "hard-drives": "server",
	"game-controller": "spielkonsole", "megaphone": "megafon", "megaphone-simple": "megafon", "robot": "roboter",
	"hash": "raute", "trophy": "pokal", "crown": "krone", "door-open": "tuer", "folder": "ordner",
	"check-circle": "hakenKreis", "prohibit": "verboten", "spinner-gap": "ladekreis", "lightning": "blitz",
	"palette": "palette", "list-checks": "listeHaken", "terminal-window": "terminal", "rewind": "zurueckSpulen",
	"fast-forward": "vorSpulen", "gauge": "tacho", "warehouse": "depot", "hand-waving": "funkeln", "bug": "warnung"
};

// "ph-train" oder "phf-train" → "zug" (oder null, wenn es kein neues Symbol gibt).
function symbolFuerAltenNamen(alterName) {
	const name = String(alterName).replace(/^phf?-/, "");
	return PHOSPHOR_ZU_SYMBOL[name] || null;
}
