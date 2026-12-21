/* =====================================================================
   symbole-eigene.js – EIGENE SYMBOLE (selbst gezeichnet für TSG)
   =====================================================================

   Nur für die Seite symbole.html (Download) – wie das Komplettpaket.
   Alle Symbole sind für Train Sim Germany gezeichnet, im selben Stil wie
   symbole.js: Fläche 24 × 24, feine Linie (1,4), ein Teil in DB-Rot.

   Themen: Roblox-Steuerung (Chat öffnen/schließen, Ton an/aus …),
   Bahnbetrieb (Türen, Stromabnehmer, Signal …), Fahrzeuge (ICE, S-Bahn,
   Straßenbahn …) und Wahrzeichen (Magdeburger Dom, Brandenburger Tor,
   Fernsehturm …).

   Schreibweise wie in symbole.js:
     name: "Pfad"                → einfarbig
     name: ["Pfad", "Akzent"]    → dunkle Linie + Akzent in DB-Rot

   Neues Symbol: eine Zeile in SYMBOL_EIGENE ergänzen und den Namen in
   SYMBOL_EIGENE_GRUPPEN beim passenden Thema eintragen.
   ===================================================================== */

const SYMBOL_EIGENE = {
	// --- Roblox-Steuerung ---
	chatOeffnen: ["M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", "M8 11h.01M12 11h.01M16 11h.01"],
	chatSchliessen: ["M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", "M9.8 8.6l4.4 4.4M14.2 8.6l-4.4 4.4"],
	chatTippen: ["M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z", "M7.5 11h3M13.5 11h3"],
	nachricht: ["M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z", "M3.5 7l8.5 6 8.5-6"],
	nachrichtNeu: ["M14 6H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6.5M3.5 7l8.5 6 3.8-2.7", "M17.2 5.5a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0"],
	papierflieger: ["M21 3L3 10.5l7 2.5 3 7.5z", "M21 3L10 13"],
	menueOeffnen: ["M4 7h16M4 12h16", "M4 17h10"],
	menueSchliessen: "M6 6l12 12M18 6L6 18",
	zurueck: "M15 5l-7 7 7 7",
	weiter: "M9 5l7 7-7 7",
	verlassen: ["M14 4H6.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1H14", "M10.5 12H21M18 9l3 3-3 3"],
	rucksack: ["M9 6.5h6a3.5 3.5 0 0 1 3.5 3.5v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9A3.5 3.5 0 0 1 9 6.5zM9.5 6.5V5a2.5 2.5 0 0 1 5 0v1.5", "M9 14h6v4H9z"],
	laden: ["M5 8h14l-1 13H6z", "M9 10.5V6.5a3 3 0 0 1 6 0v4"],
	emote: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M9 9.8h.01M15 9.8h.01", "M8.5 14a4 4 0 0 0 7 0"],
	freunde: ["M6 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M3 20a6 6 0 0 1 12 0", "M16 5.3a3 3 0 0 1 0 5.4M17.5 14.3A6 6 0 0 1 21 20"],
	freundHinzufuegen: ["M6.5 8a3.5 3.5 0 1 0 7.0 0a3.5 3.5 0 1 0 -7.0 0M3 20a7 7 0 0 1 11.5-5.4", "M19 14v6M16 17h6"],
	tonAn: ["M4 9.5h3.5L12 5.5v13l-4.5-4H4a.5.5 0 0 1-.5-.5v-4a.5.5 0 0 1 .5-.5z", "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"],
	tonAus: ["M4 9.5h3.5L12 5.5v13l-4.5-4H4a.5.5 0 0 1-.5-.5v-4a.5.5 0 0 1 .5-.5z", "M16 9.5l5 5M21 9.5l-5 5"],
	mikrofonAn: ["M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5", "M9 20.5h6"],
	mikrofonAus: ["M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5M9 20.5h6", "M4 4l16 16"],
	musik: ["M4.0 18a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0M15.0 16a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0M9 18V5.5l11-2V16", "M9 9.5l11-2"],
	vollbildAn: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
	vollbildBeenden: "M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5",
	kameraWechseln: ["M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M9.5 13a2.5 2.5 0 0 1 4.4-1.6M14.5 14a2.5 2.5 0 0 1-4.4 1.6M14.2 9.9v1.6h-1.6M9.8 17.1v-1.6h1.6"],
	aktualisieren: ["M20 12a8 8 0 1 1-2.3-5.7", "M20 4.5v5h-5"],
	gesperrt: ["M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7.5a4 4 0 0 1 8 0V11", "M12 15v2"],
	entsperrt: ["M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM8 11V7.5a4 4 0 0 1 7.7-1.5", "M12 15v2"],
	sichtbar: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0"],
	unsichtbar: ["M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z", "M4 4l16 16"],
	teleport: ["M5 19c0 1.1 3.1 2 7 2s7-.9 7-2-3.1-2-7-2-7 .9-7 2z", "M12 16V4M8.5 7.5L12 4l3.5 3.5"],
	spawnpunkt: ["M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z", "M10.5 13V7l3.8 1.5-3.8 1.5"],
	infoKreis: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M12 11v5.5", "M12 7.8h.01"],
	hilfe: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4M12 16.8h.01"],
	warnDreieck: ["M10.3 4.5a2 2 0 0 1 3.4 0l7.6 13a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z", "M12 10v4M12 17h.01"],
	erfolg: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M8 12.5l2.7 2.7 5.3-5.4"],
	fehler: ["M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0", "M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"],
	schieberegler: ["M4 6h3.2M10.8 6H20M4 12h9.2M16.8 12H20M4 18h1.2M8.8 18H20", "M7.2 6a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M13.2 12a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M5.2 18a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0"],
	glockeAn: ["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z", "M10 20.5a2 2 0 0 0 4 0"],
	glockeAus: ["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2 2 0 0 0 4 0", "M4 4l16 16"],
	rangliste: ["M3 21v-6h6v6M9 21V10h6v11M15 21v-8h6v8", "M12 3.3l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z"],
	geschenkBox: ["M4 10h16v3H4zM5 13v8h14v-8M12 10v11", "M12 10c-1.5-3-5-3.5-5-1.5S10 10 12 10c1.5-3 5-3.5 5-1.5S14 10 12 10"],
	muenzStapel: ["M5 7v10c0 1.1 3.1 2 7 2s7-.9 7-2V7M5 12c0 1.1 3.1 2 7 2s7-.9 7-2", "M5 7c0 1.1 3.1 2 7 2s7-.9 7-2-3.1-2-7-2-7 .9-7 2z"],
	erfahrung: "M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
	stoppuhr: ["M4.5 13.5a7.5 7.5 0 1 0 15.0 0a7.5 7.5 0 1 0 -15.0 0M10 2.5h4M12 2.5V6M18.3 7.2l1.2-1.2", "M12 13.5V9.5"],
	tagesbonus: ["M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 9.5h16M8 3v4M16 3v4", "M9 15l2 2 4-4"],
	// --- Bahnbetrieb ---
	fahrschalter: ["M4 20h16M6 17a7 7 0 0 1 12 0M12 10v1.2M7.7 11.8l.8.8M16.3 11.8l-.8.8", "M12 20l3.4-7.6M14.299999999999999 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0"],
	bremse: ["M4.5 12a7.5 7.5 0 1 0 15.0 0a7.5 7.5 0 1 0 -15.0 0M9.5 12a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0M12 6.5h.01M17.5 12h.01M12 17.5h.01M6.5 12h.01", "M20.5 8.5a9 9 0 0 1 0 7"],
	notbremse: ["M4 3h16M12 3v8", "M8 11h8a2 2 0 0 1 2 2v.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2zM12 15.5V21"],
	makrofon: ["M3 10.5h3l9-5v13l-9-5H3z", "M18 9.5c1 .9 1 4.1 0 5M20.5 7.5c2 1.7 2 7.3 0 9"],
	tuerenAuf: ["M8 3.5h8a1 1 0 0 1 1 1V21H7V4.5a1 1 0 0 1 1-1zM12 3.5V21M9 6.5h1.8v5H9zM13.2 6.5H15v5h-1.8z", "M2.5 12h2.5M3.8 10.5L2.3 12l1.5 1.5M21.5 12H19M20.2 10.5l1.5 1.5-1.5 1.5"],
	tuerenZu: ["M8 3.5h8a1 1 0 0 1 1 1V21H7V4.5a1 1 0 0 1 1-1zM12 3.5V21M9 6.5h1.8v5H9zM13.2 6.5H15v5h-1.8z", "M2 12h3M3.5 10.5L5 12l-1.5 1.5M22 12h-3M20.5 10.5L19 12l1.5 1.5"],
	tuerLinks: ["M8 3.5h8a1 1 0 0 1 1 1V21H7V4.5a1 1 0 0 1 1-1zM12 3.5V21M9 6.5h1.8v5H9zM13.2 6.5H15v5h-1.8z", "M2.5 12h2.5M3.8 10.5L2.3 12l1.5 1.5"],
	tuerRechts: ["M8 3.5h8a1 1 0 0 1 1 1V21H7V4.5a1 1 0 0 1 1-1zM12 3.5V21M9 6.5h1.8v5H9zM13.2 6.5H15v5h-1.8z", "M21.5 12H19M20.2 10.5l1.5 1.5-1.5 1.5"],
	stromabnehmerHoch: ["M3 17h14M5 17v3h10v-3M7 17l4.5-5L8 7M5.5 7h5", "M19.5 12V5M17.5 7l2-2 2 2"],
	stromabnehmerRunter: ["M3 17h14M5 17v3h10v-3M6 17l6-1.8-6-1.4M3.5 13.8h5.5", "M19.5 5v7M17.5 10l2 2 2-2"],
	signal: ["M9 2h6a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM12 14v7.5M9 21.5h6M10.6 10.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0", "M10.6 5.5a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0 -2.8 0"],
	weiche: ["M8 21V3M6 19h4M6 15h4M6 11h4M6 7h4", "M8 14.5c0-5 4-8.5 9-11.5"],
	zugfunk: ["M8.5 7h7a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19.5v-11A1.5 1.5 0 0 1 8.5 7zM9.5 7V2.5M10 15.5h4M10 18h4", "M9.5 9.5h5v3h-5zM14 3c1.3.3 2.3 1.2 2.8 2.5"],
	fahrplan: ["M5.5 3h8A1.5 1.5 0 0 1 15 4.5V13M10 21H5.5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3zM7 7.5h5M7 11h5M7 14.5h2", "M12.5 17a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M16.5 15v2l1.3 1"],
	tachometer: ["M4 17a8 8 0 1 1 16 0M12 6.2v1.5M7.3 8.3l1 1M16.7 8.3l-1 1M5.3 12.5h1.4M17.3 12.5h1.4M4 20h16", "M12 16l3.5-4.5M10.8 16a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0"],
	spitzenlicht: ["M4.5 12a4.5 4.5 0 1 0 9.0 0a4.5 4.5 0 1 0 -9.0 0", "M15.5 8.5l5-1.5M15.5 12h5.5M15.5 15.5l5 1.5"],
	bahnsteig: ["M2 16h20M3 16v5M21 16v5M10.2 5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M12 7v4.5M9.5 9.5h5M12 11.5l-2 3.5M12 11.5l2 3.5", "M2 18.5h20"],
	ticket: ["M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z", "M15 7v1.5M15 11v2M15 15.5V17M6 11h5M6 14h3"],
	gleis: "M8.5 2L5 22M15.5 2L19 22M7 6h10M6.4 10h11.2M5.7 14.5h12.6M5 19h14",
	bahnuebergang: ["M12 12.5V22M9 22h6", "M6 3l12 9M18 3L6 12"],
	stellwerk: ["M4 21V9l8-5 8 5v12M3 21h18M9 21v-5h6v5", "M8 11h8M10 11v2.5M14 11v2.5"],
	// --- Fahrzeuge ---
	ice: ["M2 8.5h12.5c3.6 0 6.4 2.7 7.5 7V17H2zM4 11h3M8.5 11h3M13 11h2.2M17 10.6c1.4.6 2.4 1.7 3 3.2M4.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M15.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M2 14.5h18.6"],
	regionalzug: ["M2 5.5h15.5a3.5 3.5 0 0 1 3.5 3.5v8H2zM4 8.5h3M9 8.5h3M14 8.5h3M4 12h3M9 12h3M4.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M15.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M14.5 11h3v6h-3z"],
	sBahn: ["M7 3h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 6h10v5H7zM8 18l-2 3M16 18l2 3M8 14.5h1M15 14.5h1", "M13.1 12.9c-.3-.4-.7-.6-1.1-.6-.7 0-1.2.4-1.2.9 0 1.1 2.5.7 2.5 1.8 0 .6-.6 1-1.3 1-.5 0-.9-.2-1.2-.6"],
	uBahn: ["M6 3h12a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM5 6h14v5H5zM8 18l-2 3M16 18l2 3M7.5 14.5h1M15.5 14.5h1", "M10.9 12.8v1.8a1.1 1.1 0 0 0 2.2 0v-1.8"],
	tram: ["M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7 8h10v4.5H7zM8 19l-1.5 2.5M16 19l1.5 2.5M12 5V2.5M9 2.5h6", "M8 15.5h1.5M14.5 15.5H16"],
	linienbus: ["M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2zM4 6h16v6H4M4 7H2.5M20 7h1.5M6 17v2.5h2V17M16 17v2.5h2V17", "M6.5 14.5h1.5M16 14.5h1.5"],
	eLok: ["M4.5 9h15l2 3v5h-19v-5zM10 9l2-3.5 2 3.5M9 5.5h6M4 12h3M17 12h3M4.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M8.2 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M13.2 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M16.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M2.5 14.5h19"],
	dieselLok: ["M3 11h12v6H3zM15 7h5a1 1 0 0 1 1 1v9h-6zM17 9.5h2.5V12H17M6 11V9.2M4.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M16.2 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M3 14h18"],
	dampflok: ["M3 10h11v7H3zM14 6h6v11h-6M15.5 8h3v3h-3M5 10V6.5h2.5V10M3 17l-1.5 2M5 18.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M10 18.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M16.8 19a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0", "M5.5 4.8c0-1 1-1.5 2-1s2 0 2.5-1"],
	gueterwagen: ["M3 7h18v10H3zM2 17h20M4.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M16.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M9 7v10M15 7v10M10.5 12h3"],
	kesselwagen: ["M6 8h12a4 4 0 0 1 0 8H6a4 4 0 0 1 0-8zM11 8V6.5h2V8M2 17.5h20M4.8 20a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0M16.8 20a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0", "M5 12h14"],
	containerwagen: ["M2 16h20M3.5 8h17v8h-17zM7.5 8v8M11.5 8v8M15.5 8v8M4.8 19a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0M16.8 19a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0", "M3.5 10.5h17"],
	rangierlok: ["M3 11h10v6H3zM13 7h7a1 1 0 0 1 1 1v9h-8zM15 9.5h4V12h-4M5.2 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0M15.7 19.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0", "M3 17l2.5-2.5M7 17l2.5-2.5M11 17l2.5-2.5"],
	schwebebahn: ["M2 3.5h20M12 3.5V7M6 7h12a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3zM6 10.5h3M10.5 10.5h3M15 10.5h3", "M3 14h18"],
	seilbahn: ["M2 5l20-3M12 3.5V8M8 8h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z", "M6 12.5h12"],
	faehre: ["M2 15h20l-2.5 4.5h-15zM5 15v-4h12v4M8 11V8h6v3", "M15.5 8V5.5h2.5V11"],
	// --- Wahrzeichen ---
	magdeburgerDom: ["M3 21h18M4.5 21V9.5L6.5 3l2 6.5V21M15.5 21V9.5l2-6.5 2 6.5V21M8.5 14l3.5-3 3.5 3M6.5 12.5v2M17.5 12.5v2", "M10.5 21v-3a1.5 1.5 0 0 1 3 0v3"],
	brandenburgerTor: ["M3 20.5h18M4 7h16v2H4zM8 7V5.5h8V7M5 9v11.5M8 9v11.5M10.5 9v11.5M13.5 9v11.5M16 9v11.5M19 9v11.5", "M10.5 5.5L11 3.5h2l.5 2"],
	fernsehturm: ["M12 2v5.5M11.2 13.4L10.6 21M12.8 13.4l.6 7.6M8 21h8", "M9 10.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"],
	koelnerDom: ["M3 21h18M5 21V8.5L7 2l2 6.5V21M15 21V8.5L17 2l2 6.5V21M9 13h6M12 13V9.5M7 11v2.5M17 11v2.5", "M10.4 16.5a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0"],
	elbphilharmonie: ["M3 21h18M4 21v-7h16v7M7 17.5h2M11 17.5h2M15 17.5h2", "M4 14V9.5c1.5-1.3 3-.5 4-2 1.3 1 2.7-.2 4-2 1.3 1.6 2.7 2.6 4 1.6 1.3.3 2.7 1 4 2.4V14"],
	reichstag: ["M3 21h18M4 21v-9h16v9M9 21v-5.5M11 21v-5.5M13 21v-5.5M15 21v-5.5M8 15.5l4-2.5 4 2.5M4 12V9h3v3M17 12V9h3v3", "M9 12a3 3 0 0 1 6 0"],
	siegessaeule: ["M7 21h10M8 21v-3h8v3M11 18V9.5h2V18M10.5 12.5h3M10.5 15h3", "M12 9.5V7.5M10 6l2 1.5 2-1.5M11.2 5a0.8 0.8 0 1 0 1.6 0a0.8 0.8 0 1 0 -1.6 0"],
	holstentor: ["M3 21h18M4 21V10h5v11M15 21V10h5v11M3.5 10l3-6 3 6M14.5 10l3-6 3 6M9 21v-8.5h6V21M9 12.5l3-3 3 3", "M10.5 21v-3a1.5 1.5 0 0 1 3 0v3"],
	frauenkirche: ["M3 21h18M6 21v-9h12v9M5 12h14M11 21v-3h2v3M5.5 12V9.5h2M16.5 9.5h2V12", "M7.5 12a4.5 5 0 0 1 9 0M11 7h2V4.5h-2zM12 4.5V2.5"],
	neuschwanstein: ["M3 21h18M4 21V11h4v10M8 21v-7h9v7M17 21V9h3v12M4 11l2-4 2 4M17 9l1.5-4L20 9M12 21v-2.5M10.5 16.5h3", "M18.5 5V3l1.5.7-1.5.7"],
	alpen: ["M2 20l6.5-10 4 5.5 3-4L22 20z", "M6.6 13l1.9-3 1.9 2.7M14.2 13.2l1.3-1.7 1.5 1.9"],
	muenchnerFrauenkirche: ["M3 21h18M5 21V10h4v11M15 21V10h4v11M9 21v-7l3-3.5 3 3.5v7", "M5 10c0-2.5 2-3 2-5 0 2 2 2.5 2 5M15 10c0-2.5 2-3 2-5 0 2 2 2.5 2 5"],
	leuchtturm: ["M6 21h12M9 21l1.5-12h3L15 21M10 9V6.5h4V9M9 9h6M12 6.5V5", "M10.6 16.5h2.8M16.5 6l3-1M16.5 8.5l3 1M7.5 6l-3-1M7.5 8.5l-3 1"],
	windrad: ["M12 11.5V21M9.5 21h5M12 9V3.5M13.3 10.8l4.8 2.8M10.7 10.8l-4.8 2.8", "M10.7 10a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0"],
	hafenkran: ["M6 21l2-9h4l2 9M4 21h12M8 12V8h3v4M11 8.5l9-2.5M8 9L4 10M18 6.5v5", "M18 11.5a1.2 1.2 0 1 1-1.2 1.2"],
	bruecke: ["M2 15h20M2.5 15v3.5M21.5 15v3.5M4 15c2-5 5-7 8-7s6 2 8 7M8 15v-4.2M12 15V8M16 15v-4.2", "M3 20.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0"],
	skyline: ["M3 21h18M4 21v-9h3v9M7 21V6h3v15M10 21V9l2-2 2 2v12M14 21V4h3v17M17 21V11h3v10", "M15.5 7v1M8.5 9v1M15.5 11v1"],
	michel: ["M3 21h18M9 21V11h6v10M9.5 11V8.5h5V11M10.5 8.5v-2h3v2M12 6.5V3M5 21v-5h4M19 21v-5h-4", "M10.5 14.5a1.5 1.5 0 1 0 3.0 0a1.5 1.5 0 1 0 -3.0 0"],
	voelkerschlachtdenkmal: ["M3 21h18M5 21l2-7h10l2 7M8 14l1-4h6l1 4M10 10l1-3h2l1 3", "M11 21v-2.5h2V21"],
	dortmunderU: ["M3 21h18M6 21V9h12v12M8.5 12h2M13.5 12h2M8.5 15h2M13.5 15h2M8.5 18h2M13.5 18h2", "M9.5 3.5v2.5a2.5 2.5 0 0 0 5 0V3.5"],
	grueneZitadelle: ["M3 21h18M4 21v-6.5c2-1.5 4 .5 6-1s4 0 5-1M20 21v-8.5M15 12.5V9M17 9h-4M7 17.5h.01M10.5 17h.01M17.5 17h.01M14 18h.01", "M13 9c0-1.8 2-2.2 2-3.8 0 1.6 2 2 2 3.8"],
};

// Überschrift → Namen (für die Seite symbole.html)
const SYMBOL_EIGENE_GRUPPEN = {
	"Roblox-Steuerung": ["chatOeffnen", "chatSchliessen", "chatTippen", "nachricht", "nachrichtNeu", "papierflieger", "menueOeffnen", "menueSchliessen", "zurueck", "weiter", "verlassen", "rucksack", "laden", "emote", "freunde", "freundHinzufuegen", "tonAn", "tonAus", "mikrofonAn", "mikrofonAus", "musik", "vollbildAn", "vollbildBeenden", "kameraWechseln", "aktualisieren", "gesperrt", "entsperrt", "sichtbar", "unsichtbar", "teleport", "spawnpunkt", "infoKreis", "hilfe", "warnDreieck", "erfolg", "fehler", "schieberegler", "glockeAn", "glockeAus", "rangliste", "geschenkBox", "muenzStapel", "erfahrung", "stoppuhr", "tagesbonus"],
	"Bahnbetrieb": ["fahrschalter", "bremse", "notbremse", "makrofon", "tuerenAuf", "tuerenZu", "tuerLinks", "tuerRechts", "stromabnehmerHoch", "stromabnehmerRunter", "signal", "weiche", "zugfunk", "fahrplan", "tachometer", "spitzenlicht", "bahnsteig", "ticket", "gleis", "bahnuebergang", "stellwerk"],
	"Fahrzeuge": ["ice", "regionalzug", "sBahn", "uBahn", "tram", "linienbus", "eLok", "dieselLok", "dampflok", "gueterwagen", "kesselwagen", "containerwagen", "rangierlok", "schwebebahn", "seilbahn", "faehre"],
	"Wahrzeichen": ["magdeburgerDom", "brandenburgerTor", "fernsehturm", "koelnerDom", "elbphilharmonie", "reichstag", "siegessaeule", "holstentor", "frauenkirche", "neuschwanstein", "alpen", "muenchnerFrauenkirche", "leuchtturm", "windrad", "hafenkran", "bruecke", "skyline", "michel", "voelkerschlachtdenkmal", "dortmunderU", "grueneZitadelle"],
};
