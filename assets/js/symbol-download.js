/* =====================================================================
   symbol-download.js – Symbole als PNG, SVG oder ZIP herunterladen (nur symbole.html)

   Die Symbole stehen in assets/js/symbole.js (SYMBOL_PFADE, die Symbole der
   Webseite) und assets/js/symbole-paket.js (SYMBOL_PAKET, das Komplettpaket
   mit über 2.000 weiteren Symbolen aus den Tabler Icons, MIT-Lizenz). Diese Datei
   malt ein Symbol mit den gewählten Einstellungen (Größe, Linienfarbe,
   Hintergrund, Form) auf eine Leinwand (canvas) und speichert es als Bild.
   Alles passiert im Browser – es wird nichts hochgeladen.

   GRÖSSEN, DIE PASSEN
     Roblox:  512 × 512 (Decal, Game Pass, Badge – Badges schneidet Roblox rund zu),
              150 × 150 (Gruppen-Symbol)
     Discord: 128 × 128 (Emoji), 64 × 64 (Rollen-Symbol), 512 × 512 (Server-Bild)

   PLATTFORM: Normal, Roblox oder Discord
     Gleiche Symbole, nur die Linien sind unterschiedlich dick:
       Normal 1,4 · Discord 2,1 · Roblox 2,6 (in Roblox sind feine Linien schlecht zu sehen).
     Das gilt für ALLE Symbole – in der Vorschau, beim Herunterladen und im ZIP.

   KLICK-STILE (für Knöpfe, z. B. Roblox-ImageButton)
     „Normal“ ist das Symbol wie bisher. Dazu gibt es 10 Klick-Stile, jeweils in
     3 Zuständen: normal, hover (Maus darüber) und gedrückt.
       – 5 Linien-Stile: das Symbol selbst reagiert (Linie dicker, rot, heller/dunkler,
         Strich darunter) – ohne Fläche dahinter.
       – 5 Knopf-Stile: das Symbol liegt auf einer Fläche (rot, umrandet, Kreis …). In Roblox: Image = normal, HoverImage = hover, PressedImage = gedrückt.

   LEGENDE
     1. Einstellungen aus dem Formular lesen
     1b. Die Klick-Stile
     1c. Zusatz für jedes Symbol (öffnen, schließen, an, aus, neu)
     2. SVG-Text für ein Symbol bauen
     3. SVG in ein PNG umwandeln
     4. Herunterladen (eine Datei)
     5. Alle als ZIP (ohne fremde Bibliothek) – Webseite oder Komplettpaket
     6. Kategorien (UI-Interface, Smileys, Server, Währungen …) und Sprungleiste links
     7. Farben zum Kopieren (hell und dunkel)
     8. Vorschau, Klicks und Suche
   ===================================================================== */
(function () {
  'use strict';

  const ROT = '#EC0016';
  const $ = (s) => document.querySelector(s);

  // Das Komplettpaket ist eine eigene Datei. Fehlt sie, gibt es eben nur die Symbole der Webseite.
  const PAKET = typeof SYMBOL_PAKET !== 'undefined' ? SYMBOL_PAKET : {};
  const PAKET_GRUPPEN = typeof SYMBOL_PAKET_GRUPPEN !== 'undefined' ? SYMBOL_PAKET_GRUPPEN : {};

  // Pfad(e) eines Symbols suchen – erst in den Symbolen der Webseite, dann im Paket
  // Eigene, für TSG gezeichnete Symbole (symbole-eigene.js): Roblox-Steuerung, Bahnbetrieb, Fahrzeuge, Wahrzeichen
  const EIGENE = typeof SYMBOL_EIGENE !== 'undefined' ? SYMBOL_EIGENE : {};
  const EIGENE_GRUPPEN = typeof SYMBOL_EIGENE_GRUPPEN !== 'undefined' ? SYMBOL_EIGENE_GRUPPEN : {};
  const eintragVon = (name) => SYMBOL_PFADE[name] || EIGENE[name] || PAKET[name];
  // Innen gefüllte Symbole (Mauszeiger): weiße Fläche mit dunklem Rand – auf dunklen Linien umgekehrt
  const GEFUELLT = new Set(typeof SYMBOL_GEFUELLT !== 'undefined' ? SYMBOL_GEFUELLT : []);
  const fuellungVon = (name, linie) => (GEFUELLT.has(name) ? (linie === '#FFFFFF' ? '#1F2421' : '#FFFFFF') : 'none');

  // Plattform: gleiche Symbole, nur dickere Linien (Roblox und Discord zeigen Symbole oft klein)
  const PLATTFORMEN = {
    normal: { name: 'Normal', breite: 1.4 },
    discord: { name: 'Discord', breite: 2.1 },
    roblox: { name: 'Roblox', breite: 2.6 },
  };

  // Kleines Vorschaubild für die Kärtchen (gleiche Linie wie symbol() aus symbole.js)
  function vorschauBild(name) {
    const eintrag = eintragVon(name);
    const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ''];
    const fuellung = GEFUELLT.has(name) ? ' fill="#FFFFFF"' : '';
    return '<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + `<path d="${pfad}"${fuellung}/>${akzent ? `<path class="symbol-akzent" d="${akzent}"/>` : ''}</svg>`;
  }

  /* ---------------------------------------------------------------------
     1. EINSTELLUNGEN AUS DEM FORMULAR LESEN
     --------------------------------------------------------------------- */
  function einstellungen() {
    const groesseFeld = $('[data-symbol-groesse]');
    const option = groesseFeld.selectedOptions[0];
    const hintergrund = $('[data-symbol-hintergrund]').value;
    let linie = $('[data-symbol-linie]').value;
    // Auf rotem Hintergrund wären rote Teile unsichtbar: dann alles weiß
    if (hintergrund === ROT) linie = '#FFFFFF';
    // Plattform-Auswahl (Normal, Discord, Roblox) – fehlt sie, gilt „Normal“
    const plattformFeld = $('[data-symbol-plattform]');
    const plattform = plattformFeld && PLATTFORMEN[plattformFeld.value] ? plattformFeld.value : 'normal';
    return {
      groesse: +groesseFeld.value,
      // Dateiname: Plattform (roblox, discord) oder – bei „Normal“ – der Zweck der Größe
      zweck: plattform !== 'normal' ? plattform : option.dataset.zweck || '',
      plattform,
      breite: PLATTFORMEN[plattform].breite,          // Liniendicke für dieses Bild
      faktor: PLATTFORMEN[plattform].breite / 1.4,    // so viel dicker als normal (für die Klick-Stile)
      linie,
      // Der Akzent ist rot – außer auf rotem Hintergrund (dann weiß)
      akzent: hintergrund === ROT ? '#FFFFFF' : ROT,
      hintergrund,
      form: $('[data-symbol-form]').value,
      // "normal" oder einer der Klick-Stile aus KLICK_STILE (1b)
      stil: $('[data-symbol-stil]') ? $('[data-symbol-stil]').value : 'normal',
      // Zusatz unten rechts (z. B. „schließen“ = rotes × ) – siehe 1c
      zusatz: $('[data-symbol-zusatz]') ? $('[data-symbol-zusatz]').value : '',
    };
  }

  /* ---------------------------------------------------------------------
     1c. ZUSATZ FÜR JEDES SYMBOL (öffnen, schließen, an, aus, neu)
     So wird aus jedem Symbol z. B. „Chat öffnen“ und „Chat schließen“:
     unten rechts sitzt ein kleiner runder Kreis mit +, ×, Haken oder Minus
     („neu“ = roter Punkt oben rechts). Damit sich Kreis und Linien nicht
     berühren, wird um den Kreis herum ein Stück des Symbols ausgespart
     (SVG-Maske: weiß = sichtbar, schwarz = ausgespart).
     „paar“ = zwei Bilder auf einmal: öffnen UND schließen.
     --------------------------------------------------------------------- */
  const ZUSAETZE = {
    oeffnen: { x: 18.5, y: 18.5, r: 4.3, zeichen: 'M18.5 16.4v4.2M16.4 18.5h4.2' },
    schliessen: { x: 18.5, y: 18.5, r: 4.3, zeichen: 'M17 17l3 3M20 17l-3 3' },
    an: { x: 18.5, y: 18.5, r: 4.3, zeichen: 'M16.6 18.6l1.3 1.3 2.5-2.6' },
    aus: { x: 18.5, y: 18.5, r: 4.3, zeichen: 'M16.4 18.5h4.2' },
    neu: { x: 19, y: 5, r: 3, zeichen: '' },
  };
  // Welche Bilder ein Symbol bekommt: [Namensteil, Einstellungen]
  function zusatzVarianten(e) {
    if (e.zusatz === 'paar') return [['oeffnen', { ...e, zusatz: 'oeffnen' }], ['schliessen', { ...e, zusatz: 'schliessen' }]];
    return [[e.zusatz || '', e]];
  }
  // Maske (aussparen) und Kreis für einen Zusatz. flaecheRot = der Grund ist schon rot → Kreis weiß.
  function zusatzTeile(zusatz, flaecheRot, strich = 1.4) {
    const z = ZUSAETZE[zusatz];
    if (!z) return { maske: '', kreis: '', maskeAn: '' };
    const kreisFarbe = flaecheRot ? WEISS : ROT;
    const zeichenFarbe = flaecheRot ? ROT : WEISS;
    return {
      maske: `<mask id="zusatz" maskUnits="userSpaceOnUse" x="-12" y="-12" width="48" height="48">`
        + '<rect x="-12" y="-12" width="48" height="48" fill="#FFFFFF"/>'
        + `<circle cx="${z.x}" cy="${z.y}" r="${(z.r + 1.4).toFixed(1)}" fill="#000000"/></mask>`,
      maskeAn: ' mask="url(#zusatz)"',
      kreis: `<circle cx="${z.x}" cy="${z.y}" r="${z.r}" fill="${kreisFarbe}"/>`
        + (z.zeichen ? `<path d="${z.zeichen}" fill="none" stroke="${zeichenFarbe}" stroke-width="${strich}" stroke-linecap="round" stroke-linejoin="round"/>` : ''),
    };
  }
  const ROTE_FLAECHEN = [ROT, '#C50014', '#9E0012', '#F5303F'];

  /* ---------------------------------------------------------------------
     1b. DIE 5 KLICK-STILE
     Jeder Stil hat 3 Zustände. Was ein Zustand bedeutet:
       flaeche = Farbe des Knopfes (leer = keine Fläche, nur Linien)
       rand    = Farbe des Randes (leer = kein Rand)
       linie   = Farbe des Symbols      akzent = Farbe des roten Symbol-Teils
       breite  = Dicke der Linien (normal 1.4)
       deckkraft = 1 = voll sichtbar, 0.6 = etwas durchsichtig
       balken  = Farbe eines Strichs unter dem Symbol (leer = kein Strich)
       klein   = Symbol etwas kleiner (sieht „eingedrückt“ aus)
       hoehe   = nur 3D-Knopf: wie weit der Knopf über seiner Kante steht
     form: "rund" (abgerundetes Quadrat) oder "kreis"
     --------------------------------------------------------------------- */
  const WEISS = '#FFFFFF';
  const DUNKEL = '#1F2421';
  const GRAU = '#8A909A';
  const KLICK_STILE = {
    // ----- Linien-Stile: keine Fläche, das Symbol selbst ändert sich -----
    dicker: {
      name: 'Linie wird dicker',
      normal: { linie: DUNKEL, akzent: ROT, breite: 1.4 },
      hover: { linie: DUNKEL, akzent: ROT, breite: 2 },
      gedrueckt: { linie: ROT, akzent: ROT, breite: 2, klein: true },
    },
    linienrot: {
      name: 'Linie wird rot',
      normal: { linie: DUNKEL, akzent: ROT, breite: 1.4 },
      hover: { linie: ROT, akzent: ROT, breite: 1.4 },
      gedrueckt: { linie: '#9E0012', akzent: '#9E0012', breite: 1.6, klein: true },
    },
    hellDunkel: {
      name: 'Grau → dunkel (wie Reiter)',
      normal: { linie: GRAU, akzent: GRAU, breite: 1.4 },
      hover: { linie: DUNKEL, akzent: ROT, breite: 1.4 },
      gedrueckt: { linie: ROT, akzent: ROT, breite: 1.8 },
    },
    strich: {
      name: 'Roter Strich darunter',
      normal: { linie: DUNKEL, akzent: ROT, breite: 1.4 },
      hover: { linie: DUNKEL, akzent: ROT, breite: 1.4, balken: ROT, balkenBreite: 10 },
      gedrueckt: { linie: ROT, akzent: ROT, breite: 1.6, balken: ROT, balkenBreite: 24 },
    },
    weissLinie: {
      name: 'Weiß für dunkle Roblox-Menüs',
      dunklerGrund: true,   // Vorschau auf dunklem Grund zeigen (sonst unsichtbar)
      normal: { linie: WEISS, akzent: WEISS, breite: 1.4, deckkraft: 0.65 },
      hover: { linie: WEISS, akzent: ROT, breite: 1.8, deckkraft: 1 },
      gedrueckt: { linie: ROT, akzent: ROT, breite: 1.8, klein: true },
    },
    // ----- Knopf-Stile: das Symbol liegt auf einer Fläche -----
    rot: {
      name: 'Rot gefüllt',
      form: 'rund',
      normal: { flaeche: ROT, linie: WEISS, akzent: WEISS },
      hover: { flaeche: '#C50014', linie: WEISS, akzent: WEISS },
      gedrueckt: { flaeche: '#9E0012', linie: WEISS, akzent: WEISS, klein: true },
    },
    umrandet: {
      name: 'Umrandet',
      form: 'rund',
      normal: { flaeche: WEISS, rand: ROT, linie: DUNKEL, akzent: ROT },
      hover: { flaeche: '#FDECEE', rand: ROT, linie: DUNKEL, akzent: ROT },
      gedrueckt: { flaeche: '#F9D3D8', rand: '#C50014', linie: DUNKEL, akzent: '#C50014', klein: true },
    },
    kreis: {
      name: 'Kreis',
      form: 'kreis',
      normal: { flaeche: '#F0F3F5', linie: DUNKEL, akzent: ROT },
      hover: { flaeche: '#E1E6EA', linie: DUNKEL, akzent: ROT },
      gedrueckt: { flaeche: ROT, linie: WEISS, akzent: WEISS, klein: true },
    },
    dunkel: {
      name: 'Dunkel (Roblox-Menü)',
      form: 'rund',
      normal: { flaeche: '#131418', linie: WEISS, akzent: ROT },
      hover: { flaeche: '#282D37', rand: '#454B57', linie: WEISS, akzent: ROT },
      gedrueckt: { flaeche: ROT, linie: WEISS, akzent: WEISS, klein: true },
    },
    plastisch: {
      name: '3D-Knopf',
      form: 'rund',
      normal: { flaeche: ROT, kante: '#9E0012', hoehe: 2.5, linie: WEISS, akzent: WEISS },
      hover: { flaeche: '#F5303F', kante: '#9E0012', hoehe: 2.5, linie: WEISS, akzent: WEISS },
      gedrueckt: { flaeche: '#C50014', kante: '#9E0012', hoehe: 0.6, linie: WEISS, akzent: WEISS },
    },
  };
  const ZUSTAENDE = ['normal', 'hover', 'gedrueckt'];
  const ZUSTAND_NAME = { normal: 'Normal', hover: 'Hover', gedrueckt: 'Gedrückt' };
  const istKlickStil = (e) => Boolean(KLICK_STILE[e.stil]);

  // Ein Symbol als Knopf in einem Zustand. Fläche 36 × 36, das Symbol (24 × 24) liegt in der Mitte.
  function knopfSvg(name, e, zustand) {
    const eintrag = eintragVon(name);
    const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ''];
    const stil = KLICK_STILE[e.stil];
    const z = stil[zustand];
    const ecke = stil.form === 'kreis' ? 17 : 8;   // nur für Knopf-Stile
    let knopf = '';
    let verschiebung = 0; // nur beim 3D-Knopf: Symbol mit der Fläche nach unten schieben
    if (!z.flaeche) {
      // Linien-Stil: keine Fläche. Höchstens ein roter Strich unter dem Symbol.
      if (z.balken) {
        const breite = z.balkenBreite || 12;
        knopf = `<rect x="${12 - breite / 2}" y="27" width="${breite}" height="2" rx="1" fill="${z.balken}"/>`;
      }
    } else if (z.kante) {
      // 3D-Knopf: unten die dunkle Kante, darüber die Fläche (gedrückt = Fläche rutscht runter)
      const hoch = 34 - 2.5;
      const oben = -5 + (2.5 - z.hoehe);
      knopf = `<rect x="-5" y="-2.5" width="34" height="${hoch}" rx="${ecke}" fill="${z.kante}"/>`
        + `<rect x="-5" y="${oben}" width="34" height="${hoch}" rx="${ecke}" fill="${z.flaeche}"/>`;
      verschiebung = -1.25 + (2.5 - z.hoehe);
    } else if (z.rand) {
      knopf = `<rect x="-4.25" y="-4.25" width="32.5" height="32.5" rx="${ecke - 0.75}" fill="${z.flaeche}" stroke="${z.rand}" stroke-width="1.5"/>`;
    } else {
      knopf = `<rect x="-5" y="-5" width="34" height="34" rx="${ecke}" fill="${z.flaeche}"/>`;
    }
    // „klein“: Symbol um die Mitte (12, 12) auf 90 % verkleinern
    const lage = `translate(0 ${verschiebung})${z.klein ? ' translate(12 12) scale(0.9) translate(-12 -12)' : ''}`;
    const faktor = e.faktor || 1;
    const zusatz = zusatzTeile(e.zusatz, ROTE_FLAECHEN.includes(z.flaeche), Math.min(2.2, 1.4 * faktor));
    const strich = ((z.breite || 1.4) * faktor).toFixed(2);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${e.groesse}" height="${e.groesse}" viewBox="-6 -6 36 36">`
      + zusatz.maske
      + knopf
      + `<g transform="${lage}">`
      + `<g${zusatz.maskeAn} fill="none" stroke-width="${strich}" opacity="${z.deckkraft || 1}" stroke-linecap="round" stroke-linejoin="round">`
      + `<path d="${pfad}" stroke="${z.linie}" fill="${fuellungVon(name, z.linie)}"/>`
      + (akzent ? `<path d="${akzent}" stroke="${z.akzent}"/>` : '')
      + '</g>' + zusatz.kreis + '</g></svg>';
  }

  /* ---------------------------------------------------------------------
     2. SVG-TEXT FÜR EIN SYMBOL BAUEN
     Mit Hintergrund bekommt das Symbol Rand (Abstand), damit es nicht am Rand klebt.
     --------------------------------------------------------------------- */
  function svgText(name, e) {
    const eintrag = eintragVon(name);
    const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ''];
    // Fläche 24 × 24. Mit Hintergrund oder Kreis: Symbol etwas kleiner in der Mitte.
    const rand = e.hintergrund || e.form === 'kreis' ? 4 : Math.max(1, (e.breite || 1.4) / 2 + 0.3);
    const flaeche = 24 + rand * 2;
    const ecke = e.form === 'kreis' ? flaeche / 2 : e.form === 'rund' ? flaeche * 0.22 : 0;
    const hinten = e.hintergrund ? `<rect x="${-rand}" y="${-rand}" width="${flaeche}" height="${flaeche}" rx="${ecke}" fill="${e.hintergrund}"/>` : '';
    const breite = e.breite || 1.4;
    const zusatz = zusatzTeile(e.zusatz, e.hintergrund === ROT, Math.min(2.2, breite));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${e.groesse}" height="${e.groesse}" viewBox="${-rand} ${-rand} ${flaeche} ${flaeche}">`
      + zusatz.maske
      + hinten
      + `<g${zusatz.maskeAn} fill="none" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round">`
      + `<path d="${pfad}" stroke="${e.linie}" fill="${fuellungVon(name, e.linie)}"/>`
      + (akzent ? `<path d="${akzent}" stroke="${e.linie === ROT ? ROT : e.akzent}"/>` : '')
      + '</g>' + zusatz.kreis + '</svg>';
  }

  // Alle Bilder für ein Symbol: [[Namensteile], SVG-Text]
  // Normal = 1 Bild. Klick-Stil = 3 (normal, hover, gedrückt). Zusatz „Paar“ = doppelt so viele.
  function bilderFuer(name, e) {
    const liste = [];
    zusatzVarianten(e).forEach(([teil, ve]) => {
      const vorne = teil ? [teil] : [];
      if (istKlickStil(ve)) ZUSTAENDE.forEach((z) => liste.push([vorne.concat(z), knopfSvg(name, ve, z)]));
      else liste.push([vorne, svgText(name, ve)]);
    });
    return liste;
  }

  /* ---------------------------------------------------------------------
     3. SVG IN EIN PNG UMWANDELN
     Das SVG wird als Bild geladen und auf eine Leinwand gemalt.
     --------------------------------------------------------------------- */
  function pngAus(svg, groesse) {
    return new Promise((fertig, fehler) => {
      const bild = new Image();
      bild.onload = () => {
        const leinwand = document.createElement('canvas');
        leinwand.width = groesse;
        leinwand.height = groesse;
        leinwand.getContext('2d').drawImage(bild, 0, 0, groesse, groesse);
        leinwand.toBlob((blob) => (blob ? fertig(blob) : fehler(new Error('png'))), 'image/png');
      };
      bild.onerror = fehler;
      bild.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
  }

  /* ---------------------------------------------------------------------
     4. HERUNTERLADEN (EINE DATEI)
     --------------------------------------------------------------------- */
  function speichern(blob, dateiname) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = dateiname;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }

  // Dateiname, z. B. tsg-zug-roblox-512.png
  const dateiname = (name, e, endung) => `tsg-${name}${e.zweck ? `-${e.zweck}` : ''}-${e.groesse}.${endung}`;

  async function einzeln(name, art) {
    const e = einstellungen();
    const bilder = bilderFuer(name, e);
    const datenVon = async (svg) => (art === 'svg' ? new TextEncoder().encode(svg) : new Uint8Array(await (await pngAus(svg, e.groesse)).arrayBuffer()));
    if (bilder.length === 1) {
      // Ein Bild: direkt speichern
      const [teile, svg] = bilder[0];
      const extra = teile.length ? `-${teile.join('-')}` : '';
      const datei = dateiname(name + extra, e, art);
      if (art === 'svg') speichern(new Blob([svg], { type: 'image/svg+xml' }), datei);
      else speichern(await pngAus(svg, e.groesse), datei);
      return;
    }
    // Mehrere Bilder (Klick-Stil oder Paar): zusammen in einer ZIP-Datei
    const dateien = [];
    for (const [teile, svg] of bilder) {
      dateien.push({ name: `tsg-${name}-${teile.join('-')}-${e.groesse}.${art}`, daten: await datenVon(svg) });
    }
    const stil = istKlickStil(e) ? `-${e.stil}` : '';
    speichern(zipBauen(dateien), `tsg-${name}${stil}${e.zusatz ? `-${e.zusatz}` : ''}-${e.groesse}-${art}.zip`);
  }

  /* ---------------------------------------------------------------------
     5. ALLE ALS ZIP
     Eine ZIP-Datei ist eine Liste von Dateien mit kurzen Angaben davor
     (Name, Größe, Prüfsumme). Wir speichern die Dateien ungepackt („stored“),
     das ist einfach und für PNG-Bilder kaum größer.
     --------------------------------------------------------------------- */
  // Prüfsumme CRC-32 (verlangt das ZIP-Format)
  const CRC_TABELLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABELLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // dateien = [{ name: 'ordner/datei.png', daten: Uint8Array }] → Blob (ZIP)
  function zipBauen(dateien) {
    const teile = [];
    const verzeichnis = [];
    let stelle = 0;
    const kodierer = new TextEncoder();
    dateien.forEach((datei) => {
      const name = kodierer.encode(datei.name);
      const pruef = crc32(datei.daten);
      const groesse = datei.daten.length;
      // Kopf vor jeder Datei (30 Bytes + Name)
      const kopf = new DataView(new ArrayBuffer(30));
      kopf.setUint32(0, 0x04034B50, true);   // Kennung „PK..“
      kopf.setUint16(4, 20, true);            // ZIP-Version
      kopf.setUint16(6, 0x0800, true);        // Dateinamen in UTF-8
      kopf.setUint16(8, 0, true);             // 0 = ungepackt
      kopf.setUint32(14, pruef, true);
      kopf.setUint32(18, groesse, true);
      kopf.setUint32(22, groesse, true);
      kopf.setUint16(26, name.length, true);
      teile.push(new Uint8Array(kopf.buffer), name, datei.daten);
      // Eintrag im Inhaltsverzeichnis am Ende (46 Bytes + Name)
      const eintrag = new DataView(new ArrayBuffer(46));
      eintrag.setUint32(0, 0x02014B50, true);
      eintrag.setUint16(4, 20, true);
      eintrag.setUint16(6, 20, true);
      eintrag.setUint16(8, 0x0800, true);
      eintrag.setUint32(16, pruef, true);
      eintrag.setUint32(20, groesse, true);
      eintrag.setUint32(24, groesse, true);
      eintrag.setUint16(28, name.length, true);
      eintrag.setUint32(42, stelle, true);
      verzeichnis.push(new Uint8Array(eintrag.buffer), name);
      stelle += 30 + name.length + groesse;
    });
    const verzeichnisGroesse = verzeichnis.reduce((summe, teil) => summe + teil.length, 0);
    // Abschluss: wie viele Dateien, wo das Inhaltsverzeichnis beginnt
    const ende = new DataView(new ArrayBuffer(22));
    ende.setUint32(0, 0x06054B50, true);
    ende.setUint16(8, dateien.length, true);
    ende.setUint16(10, dateien.length, true);
    ende.setUint32(12, verzeichnisGroesse, true);
    ende.setUint32(16, stelle, true);
    return new Blob([...teile, ...verzeichnis, new Uint8Array(ende.buffer)], { type: 'application/zip' });
  }

  // Lizenztext der Tabler Icons – kommt mit ins Komplettpaket
  async function lizenzText() {
    try {
      const antwort = await fetch('assets/symbole-paket-LIZENZ.txt');
      if (antwort.ok) return await antwort.text();
    } catch (fehler) { /* offline: kurzer Hinweis statt ganzer Text */ }
    return 'Tabler Icons – MIT License – Copyright (c) 2020-2026 Paweł Kuna – https://tabler.io/icons';
  }

  // Kurze Anleitung, die bei Klick-Stilen mit ins ZIP kommt
  const LIESMICH_KLICK = [
    'TSG-Symbole als Knöpfe – je 3 Zustände',
    '',
    'normal/     = so sieht der Knopf aus',
    'hover/      = die Maus ist über dem Knopf',
    'gedrueckt/  = der Knopf wird gerade gedrückt',
    '',
    'Roblox (ImageButton):',
    '  Image        = Bild aus normal/',
    '  HoverImage   = Bild aus hover/',
    '  PressedImage = Bild aus gedrueckt/',
    '  BackgroundTransparency = 1',
    '',
    'Webseite (CSS): Hintergrundbild bei :hover und :active tauschen.',
    '',
  ].join('\n');

  // welche: "webseite" (nur die Symbole der Webseite) oder "komplett" (alle, auch das Paket)
  async function alleAlsZip(knopf) {
    const e = einstellungen();
    const komplett = knopf.dataset.symbolAlle === 'komplett';
    // Webseite = Symbole der Webseite + eigene TSG-Symbole. Komplett = zusätzlich das Paket.
    const namen = TSG_NAMEN.concat(komplett ? Object.keys(PAKET) : []);
    const klick = istKlickStil(e);
    const ordner = `tsg-symbole-${komplett ? 'komplett-' : ''}${klick ? `${e.stil}-` : ''}${e.zusatz ? `${e.zusatz}-` : ''}${e.zweck ? `${e.zweck}-` : ''}${e.groesse}`;
    const dateien = [];
    if (klick) {
      dateien.push({ name: `${ordner}/LIESMICH.txt`, daten: new TextEncoder().encode(LIESMICH_KLICK) });
    }
    if (komplett) {
      dateien.push({ name: `${ordner}/LIZENZ-Tabler-Icons.txt`, daten: new TextEncoder().encode(await lizenzText()) });
    }
    const text = knopf.innerHTML;
    knopf.disabled = true;
    for (let i = 0; i < namen.length; i++) {
      knopf.textContent = `Erzeuge ${i + 1} von ${namen.length} …`;
      // Normal: ein Bild pro Symbol. Klick-Stil / Paar: mehrere Bilder (je ein Unterordner).
      for (const [teile, svg] of bilderFuer(namen[i], e)) {
        const unterordner = teile.length ? `${teile.join('/')}/` : '';
        const png = new Uint8Array(await (await pngAus(svg, e.groesse)).arrayBuffer());
        dateien.push({ name: `${ordner}/png/${unterordner}${namen[i]}.png`, daten: png });
        dateien.push({ name: `${ordner}/svg/${unterordner}${namen[i]}.svg`, daten: new TextEncoder().encode(svg) });
      }
    }
    speichern(zipBauen(dateien), `${ordner}.zip`);
    knopf.disabled = false;
    knopf.innerHTML = text;
  }

  /* ---------------------------------------------------------------------
     6. KATEGORIEN UND SPRUNGLEISTE
     Alle TSG-Symbole (Webseite + eigene) stehen nach Themen sortiert untereinander.
     Links ist eine Leiste mit kleinen Knöpfen: ein Klick springt zum Thema.
     Neues Thema: eine Zeile in WEB_THEMEN oder eine Gruppe in symbole-eigene.js.
     --------------------------------------------------------------------- */
  const bereich = $('[data-tsg-themen]');
  // SYMBOL_PFADE kommt aus symbole.js (muss vorher geladen sein)
  if (!bereich || typeof SYMBOL_PFADE === 'undefined') return;

  // Symbole der Webseite (symbole.js) → Thema
  const WEB_THEMEN = {
    'UI-Interface': ['menue', 'menuePunkte', 'raster', 'regler', 'filter', 'zahnrad', 'plus', 'minus', 'schliessen', 'haken', 'hakenKreis', 'suche', 'info', 'warnung', 'frage', 'auge', 'augeZu', 'kopieren', 'bearbeiten', 'teilen', 'link', 'muelleimer', 'hochladen', 'herunterladen', 'drucker', 'vollbild', 'vollbildEnde', 'ladekreis', 'listeHaken', 'verboten', 'tauschen', 'neuLaden', 'ebenen', 'klammer', 'lesezeichen', 'palette', 'raute', 'kalender', 'uhr', 'wecker', 'glocke'],
    Pfeile: ['pfeil', 'pfeilLinks', 'pfeilHoch', 'pfeilRunter', 'pfeilExtern', 'pfeilKreis', 'winkelRechts', 'winkelLinks', 'winkelRunter', 'winkelHoch', 'zurueckSpulen', 'vorSpulen'],
    Server: ['server', 'terminal', 'wlan', 'steckdose', 'blitz', 'roboter', 'spielkonsole', 'datei', 'ordner', 'qrcode', 'echtzeit', 'diagramm'],
    'Währungen': ['euro', 'muenzen', 'preis', 'kreditkarte', 'geldboerse', 'geschenk'],
    Kommunikation: ['senden', 'sprechblase', 'brief', 'telefon', 'handy', 'megafon', 'uebersetzen', 'discord'],
    'Medien & Ton': ['abspielen', 'pause', 'lautsprecher', 'stumm', 'kamera', 'kopfhoerer'],
    'Konto & Personen': ['person', 'personPlus', 'personMinus', 'gruppe', 'spieler', 'ausweis', 'anmelden', 'abmelden', 'schloss', 'schluessel', 'krone', 'pokal', 'stern', 'herz'],
    'Bahn & Verkehr': ['zug', 'training', 'linie', 'netz', 'route', 'depot', 'haltestelle', 'abfahrtstafel', 'fahrkarte', 'handyticket', 'tacho', 'ampel', 'schild', 'baustelle', 'fahrrad', 'auto', 'parken', 'escooter', 'schiff', 'fussgaenger', 'rollstuhl', 'kinderwagen', 'aufzug', 'sitzplatz', 'rollkoffer', 'koffer', 'barrierefreiheit'],
    Fahrzeuge: ['strassenbahn', 'flexity', 'ngt8d', 'ngt10d', 'bus', 'man12', 'man18'],
    'Alltag & Orte': ['karte', 'ort', 'kompass', 'ziel', 'flagge', 'welt', 'haus', 'gebaeude', 'tuer', 'kaffee', 'besteck', 'sonne', 'mond', 'thermometer', 'klima', 'gluehbirne', 'blatt', 'funkeln', 'rakete', 'zeitung', 'ersteHilfe', 'logo', 'copyright'],
  };
  // Reihenfolge der Themen und das Symbol im Knopf der Sprungleiste
  const THEMEN_REIHENFOLGE = [
    ['UI-Interface', 'raster'], ['Pfeile', 'pfeil'], ['Roblox-Steuerung', 'spielkonsole'], ['Mauszeiger', 'mauszeiger'],
    ['Smileys', 'smileyLaecheln'], ['Server', 'server'], ['Währungen', 'waehrungEuro'], ['Bücher', 'buchOffen'],
    ['Kommunikation', 'sprechblase'], ['Medien & Ton', 'abspielen'], ['Konto & Personen', 'person'],
    ['Bahn & Verkehr', 'zug'], ['Bahnbetrieb', 'signal'], ['Fahrzeuge', 'ice'], ['Wahrzeichen', 'brandenburgerTor'],
    ['Alltag & Orte', 'haus'], ['Marken', 'markeRoblox'], ['Weitere', 'menuePunkte'],
  ];
  // Themen zusammenbauen: Webseite + eigene Gruppen mit gleichem Namen landen im selben Thema
  const themen = new Map(THEMEN_REIHENFOLGE.map(([titel, sym]) => [titel, { titel, sym, namen: [] }]));
  const hinzu = (titel, namen) => {
    if (!themen.has(titel)) themen.set(titel, { titel, sym: namen[0], namen: [] });
    themen.get(titel).namen.push(...namen.filter((n) => eintragVon(n)));
  };
  Object.entries(WEB_THEMEN).forEach(([titel, namen]) => hinzu(titel, namen));
  Object.entries(EIGENE_GRUPPEN).forEach(([titel, namen]) => hinzu(titel, namen));
  // Was keinem Thema zugeordnet ist, kommt unter „Weitere“
  const schonDa = new Set([...themen.values()].flatMap((x) => x.namen));
  hinzu('Weitere', Object.keys(SYMBOL_PFADE).filter((n) => !schonDa.has(n)));
  const TSG_THEMEN = [...themen.values()].filter((x) => x.namen.length);
  const TSG_NAMEN = [...new Set(TSG_THEMEN.flatMap((x) => x.namen))];

  // Ein Kärtchen: Bild, Name und zwei Knöpfe
  const kaertchen = (name) => `<div class="symbol-kaertchen" data-name="${name}">
      ${vorschauBild(name)}
      <code>${name}</code>
      <span class="symbol-kaertchen-knoepfe">
        <button class="knopf knopf-klein" type="button" data-symbol-png="${name}" aria-label="${name} als PNG herunterladen">PNG</button>
        <button class="knopf knopf-klein" type="button" data-symbol-svg="${name}" aria-label="${name} als SVG herunterladen">SVG</button>
      </span>
    </div>`;
  // Anker für ein Thema: „Smileys“ → „thema-smileys“
  const anker = (vorne, titel) => `${vorne}-${titel.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  const themaHtml = (id, titel, namen) => `<div class="symbol-gruppe" id="${id}" data-gruppe>
      <h3>${titel} <small class="symbol-anzahl">(${namen.length})</small></h3>
      <div class="symbol-raster">${namen.map(kaertchen).join('')}</div>
    </div>`;

  bereich.innerHTML = TSG_THEMEN.map((x) => themaHtml(anker('thema', x.titel), x.titel, x.namen)).join('');
  if ($('[data-tsg-anzahl]')) $('[data-tsg-anzahl]').textContent = `(${TSG_NAMEN.length})`;
  const webseiteKnopf = $('[data-symbol-alle="webseite"]');
  if (webseiteKnopf) webseiteKnopf.lastChild.textContent = `TSG-Symbole als ZIP (${TSG_NAMEN.length} Symbole)`;

  // Komplettpaket: Raster pro Thema
  const paketBereich = $('[data-paket-gruppen]');
  const paketAnzahl = Object.keys(PAKET).length;
  if ($('[data-paket-anzahl]')) $('[data-paket-anzahl]').textContent = `(${paketAnzahl.toLocaleString('de-DE')})`;
  if (paketBereich) paketBereich.innerHTML = Object.keys(PAKET_GRUPPEN).map((titel) => themaHtml(anker('paket', titel), titel, PAKET_GRUPPEN[titel])).join('');
  const komplettKnopf = $('[data-symbol-alle="komplett"]');
  if (komplettKnopf) {
    if (paketAnzahl) komplettKnopf.lastChild.textContent = `Komplettpaket als ZIP (${(TSG_NAMEN.length + paketAnzahl).toLocaleString('de-DE')} Symbole)`;
    else komplettKnopf.hidden = true;
  }

  // Sprungleiste links: kleine Knöpfe mit Symbol. Name erscheint beim Darüberfahren.
  const leiste = $('[data-symbol-sprungleiste]');
  const sprungKnopf = (id, titel, sym) => `<a class="sprung-knopf" href="#${id}" data-sprung="${id}" data-name="${titel}" aria-label="${titel}" title="${titel}">${vorschauBild(sym)}</a>`;
  if (leiste) {
    leiste.innerHTML = '<span class="sprung-titel">Start</span>'
      + sprungKnopf('symbol-einstellungen', 'Einstellungen', 'regler')
      + sprungKnopf('symbol-farben', 'Farben', 'palette')
      + '<span class="sprung-titel">TSG</span>'
      + TSG_THEMEN.map((x) => sprungKnopf(anker('thema', x.titel), x.titel, x.sym)).join('')
      + (paketAnzahl ? '<span class="sprung-titel">Paket</span>' + Object.keys(PAKET_GRUPPEN).map((titel) => sprungKnopf(anker('paket', titel), titel, PAKET_GRUPPEN[titel][0])).join('') : '');
    // Klick: weich zum Thema scrollen (die feste Kopfleiste wird über scroll-margin-top berücksichtigt)
    leiste.addEventListener('click', (ereignis) => {
      const knopf = ereignis.target.closest('[data-sprung]');
      if (!knopf) return;
      ereignis.preventDefault();
      const ziel = document.getElementById(knopf.dataset.sprung);
      if (ziel) ziel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', `#${knopf.dataset.sprung}`);
    });
    // Das Thema, das gerade oben im Fenster steht, ist in der Leiste rot markiert
    const knoepfe = new Map([...leiste.querySelectorAll('[data-sprung]')].map((k) => [k.dataset.sprung, k]));
    const sichtbar = new Set();
    const beobachter = new IntersectionObserver((eintraege) => {
      eintraege.forEach((x) => { if (x.isIntersecting) sichtbar.add(x.target.id); else sichtbar.delete(x.target.id); });
      const oben = [...knoepfe.keys()].find((id) => sichtbar.has(id));
      knoepfe.forEach((k, id) => k.classList.toggle('ist-aktiv', id === oben));
      const aktiv = oben && knoepfe.get(oben);
      // Markierten Knopf in der Leiste sichtbar halten (die Leiste scrollt selbst, wenn sie zu lang ist)
      if (aktiv && leiste.scrollHeight > leiste.clientHeight) {
        const lo = aktiv.offsetTop - leiste.scrollTop;
        if (lo < 0 || lo > leiste.clientHeight - aktiv.offsetHeight) leiste.scrollTop = aktiv.offsetTop - leiste.clientHeight / 2;
      }
    }, { rootMargin: '-110px 0px -55% 0px' });
    knoepfe.forEach((k, id) => { const ziel = document.getElementById(id); if (ziel) beobachter.observe(ziel); });
  }

  /* ---------------------------------------------------------------------
     7. FARBEN ZUM KOPIEREN (hell und dunkel)
     Gleiche Werte wie in assets/css/variables.css und den Rang-Farben im Spiel.
     Ein Klick auf HEX, RGB oder HSL kopiert den Wert.
     --------------------------------------------------------------------- */
  const FARBEN = [
    ['Marke', [
      ['DB-Rot (Hauptfarbe)', '--farbe-tsg-rot', '#EC0016', '#EC0016'],
      ['Rot beim Darüberfahren', '--farbe-tsg-rot-dunkel', '#C50014', '#C50014'],
      ['Rot gedrückt', '', '#9E0012', '#9E0012'],
      ['Helles Rot (Flächen)', '--farbe-tsg-rot-hell', '#FDE6E8', '#3A1C20'],
      ['Link', '--farbe-link', '#C50014', '#FF8A95'],
    ]],
    ['Schrift und Flächen', [
      ['Schrift', '--farbe-text', '#1F2421', '#EEF1EF'],
      ['Schrift grau', '--farbe-text-grau', '#5B635F', '#A9B2AD'],
      ['Hintergrund', '--farbe-hintergrund', '#FFFFFF', '#131418'],
      ['Hintergrund grau', '--farbe-hintergrund-grau', '#F3F4F3', '#1B211E'],
      ['Kachel', '--farbe-kachel', '#FFFFFF', '#1E2522'],
      ['Rahmen', '--farbe-rahmen', '#D5DAD7', '#36403B'],
      ['Rahmen dunkel', '--farbe-rahmen-dunkel', '#7A837E', '#7F8984'],
      ['Fußbereich', '--farbe-fussbereich', '#2B312E', '#0B0E0D'],
    ]],
    ['Status', [
      ['Pünktlich / Erfolg', '--farbe-puenktlich', '#1E8E3E', '#86EA8C'],
      ['Verspätet / Fehler', '--farbe-verspaetet', '#C62828', '#F07068'],
    ]],
    ['Ränge (Roblox-Gruppe)', [
      ['Guest', '', '#AFB4BB', '#AFB4BB'], ['Learning Driver', '', '#F0646B', '#F0646B'], ['Qualified Driver', '', '#D3212D', '#D3212D'],
      ['Platform Staff', '', '#E2A512', '#E2A512'], ['Conductor', '', '#E8702A', '#E8702A'], ['Signaller', '', '#2FA65A', '#2FA65A'],
      ['Junior Supervisor', '', '#55C3DD', '#55C3DD'], ['Supervisor', '', '#1FA9C9', '#1FA9C9'], ['Manager', '', '#9C72DB', '#9C72DB'],
      ['Public Relations', '', '#2346D8', '#2346D8'], ['Project Engineer', '', '#E479AE', '#E479AE'], ['Operation Manager', '', '#8A5CD0', '#8A5CD0'],
      ['Community Director', '', '#3CB98C', '#3CB98C'], ['Chief Engineer', '', '#D12FC8', '#D12FC8'],
    ]],
  ];
  // #EC0016 → „rgb(236, 0, 22)“ und „hsl(354, 100%, 46%)“
  function rgbVon(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hslVon(hex) {
    const [r, g, b] = rgbVon(hex).map((x) => x / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let sat = 0;
    if (max !== min) {
      const d = max - min;
      sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return `hsl(${Math.round(h)}, ${Math.round(sat * 100)}%, ${Math.round(l * 100)}%)`;
  }
  const kopierKnopf = (art, wert) => `<button class="farb-wert" type="button" data-kopieren="${wert}" title="${art} kopieren"><small>${art}</small><code>${wert}</code></button>`;
  const farbSeite = (modus, hex) => `<div class="farb-seite farb-seite--${modus}">
      <span class="farb-feld" style="background:${hex}"></span>
      <span class="farb-modus">${modus === 'hell' ? 'Hell' : 'Dunkel'}</span>
      ${kopierKnopf('HEX', hex)}${kopierKnopf('RGB', `rgb(${rgbVon(hex).join(', ')})`)}${kopierKnopf('HSL', hslVon(hex))}
    </div>`;
  const farbBereich = $('[data-symbol-farben]');
  if (farbBereich) {
    farbBereich.innerHTML = FARBEN.map(([gruppe, liste]) => `<h3>${gruppe}</h3><div class="farb-raster">${liste.map(([name, variable, hell, dunkel]) => `<div class="farb-karte">
        <div class="farb-kopf"><b>${name}</b>${variable ? `<button class="farb-variable" type="button" data-kopieren="var(${variable})" title="CSS-Variable kopieren"><code>${variable}</code></button>` : ''}</div>
        ${farbSeite('hell', hell)}${hell !== dunkel ? farbSeite('dunkel', dunkel) : '<p class="farb-gleich">Im dunklen Modus gleich.</p>'}
      </div>`).join('')}</div>`).join('');
    farbBereich.addEventListener('click', async (ereignis) => {
      const knopf = ereignis.target.closest('[data-kopieren]');
      if (!knopf) return;
      try {
        await navigator.clipboard.writeText(knopf.dataset.kopieren);
      } catch (fehler) {
        // Ohne Erlaubnis für die Zwischenablage: altes Verfahren über ein unsichtbares Feld
        const feld = Object.assign(document.createElement('textarea'), { value: knopf.dataset.kopieren });
        document.body.appendChild(feld);
        feld.select();
        document.execCommand('copy');
        feld.remove();
      }
      knopf.classList.add('ist-kopiert');
      setTimeout(() => knopf.classList.remove('ist-kopiert'), 1200);
    });
  }

  /* ---------------------------------------------------------------------
     8. VORSCHAU, KLICKS UND SUCHE
     --------------------------------------------------------------------- */
  // Vorschau oben neu malen, wenn sich eine Einstellung ändert
  const alsBild = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  let vorschauBilder = {}; // Zustand → Bild-Adresse (zum Ausprobieren mit der Maus)

  function vorschau() {
    const e = einstellungen();
    const klick = istKlickStil(e);
    // Alle Kärtchen zeigen die Linien so dick wie beim Herunterladen (Normal, Discord, Roblox)
    document.documentElement.style.setProperty('--symbol-strich', e.breite);
    const plattformHinweis = e.plattform !== 'normal' ? ` ${PLATTFORMEN[e.plattform].name}: alle Linien ${String(e.breite).replace('.', ',')} statt 1,4 dick.` : '';
    // Vorschau-Symbol: bei einem Zusatz der Chat (zeigt gut „öffnen/schließen“), sonst der Zug
    const vorschauName = e.zusatz && EIGENE.chatOeffnen ? 'chatTippen' : 'zug';
    const klein = { ...e, groesse: 96, zusatz: e.zusatz === 'paar' ? 'schliessen' : e.zusatz };
    // Bei Klick-Stilen bestimmt der Stil die Farben – die anderen Felder sind dann aus
    document.querySelectorAll('[data-symbol-linie], [data-symbol-hintergrund], [data-symbol-form]').forEach((feld) => { feld.disabled = klick; });
    const zustaende = $('[data-symbol-zustaende]');
    if (klick) {
      vorschauBilder = {};
      ZUSTAENDE.forEach((z) => { vorschauBilder[z] = alsBild(knopfSvg(vorschauName, klein, z)); });
      $('[data-symbol-vorschau]').src = vorschauBilder.normal;
      const dunkel = KLICK_STILE[e.stil].dunklerGrund ? ' class="auf-dunkel"' : '';
      zustaende.innerHTML = ZUSTAENDE.map((z) => `<figure><img${dunkel} src="${vorschauBilder[z]}" data-ohne-copyright alt="" width="56" height="56"><figcaption>${ZUSTAND_NAME[z]}</figcaption></figure>`).join('');
      zustaende.hidden = false;
      $('[data-symbol-vorschau]').classList.toggle('auf-dunkel', Boolean(dunkel));
    } else {
      vorschauBilder = {};
      $('[data-symbol-vorschau]').classList.remove('auf-dunkel');
      $('[data-symbol-vorschau]').src = alsBild(svgText(vorschauName, klein));
      zustaende.hidden = true;
    }
    $('[data-symbol-hinweis]').textContent = `Download: ${e.groesse} × ${e.groesse} Pixel${e.zweck === 'roblox' ? ' – passt für Roblox' : e.zweck === 'discord' ? ' – passt für Discord' : ''}.`
      + (klick ? ` Stil „${KLICK_STILE[e.stil].name}“: pro Symbol 3 Bilder (normal, hover, gedrückt) – fahr mit der Maus über die große Vorschau und klick darauf.` : '')
      + (!klick && e.hintergrund === ROT ? ' Auf rotem Hintergrund sind die Linien weiß.' : '')
      + (e.zusatz === 'paar' ? ' Zusatz „Paar“: jedes Symbol zweimal – mit + (öffnen) und mit × (schließen).' : '')
      + plattformHinweis;
  }
  document.querySelectorAll('[data-symbol-groesse], [data-symbol-linie], [data-symbol-hintergrund], [data-symbol-form], [data-symbol-stil], [data-symbol-zusatz]')
    .forEach((feld) => feld.addEventListener('change', vorschau));
  // Plattform gewählt: passende Größe gleich mit auswählen (Roblox 512, Discord-Emoji 128)
  const plattformFeld = $('[data-symbol-plattform]');
  if (plattformFeld) {
    plattformFeld.addEventListener('change', () => {
      const groesse = $('[data-symbol-groesse]');
      const passend = { roblox: 'option[data-zweck="roblox"][value="512"]', discord: 'option[data-zweck="discord"][value="128"]' }[plattformFeld.value];
      const option = passend && groesse.querySelector(passend);
      if (option) option.selected = true;
      vorschau();
    });
  }
  vorschau();

  // Große Vorschau zum Ausprobieren: Maus darüber = hover, Maustaste gedrückt = gedrückt
  const grosseVorschau = $('[data-symbol-vorschau]');
  const zeigeZustand = (z) => { if (vorschauBilder[z]) grosseVorschau.src = vorschauBilder[z]; };
  grosseVorschau.addEventListener('pointerenter', () => zeigeZustand('hover'));
  grosseVorschau.addEventListener('pointerleave', () => zeigeZustand('normal'));
  grosseVorschau.addEventListener('pointerdown', () => zeigeZustand('gedrueckt'));
  grosseVorschau.addEventListener('pointerup', () => zeigeZustand('hover'));

  document.addEventListener('click', (ereignis) => {
    const png = ereignis.target.closest('[data-symbol-png]');
    const svg = ereignis.target.closest('[data-symbol-svg]');
    const alle = ereignis.target.closest('[data-symbol-alle]');
    if (png) einzeln(png.dataset.symbolPng, 'png');
    else if (svg) einzeln(svg.dataset.symbolSvg, 'svg');
    else if (alle) alleAlsZip(alle);
  });

  // Suche: nur passende Namen zeigen (in beiden Bereichen); leere Themen ausblenden
  $('[data-symbol-suche]').addEventListener('input', (ereignis) => {
    const suche = ereignis.target.value.trim().toLowerCase();
    document.querySelectorAll('.symbol-kaertchen').forEach((k) => { k.hidden = suche !== '' && !k.dataset.name.toLowerCase().includes(suche); });
    document.querySelectorAll('[data-gruppe]').forEach((g) => {
      g.hidden = !g.querySelector('.symbol-kaertchen:not([hidden])');
      // Knopf in der Sprungleiste blasser, wenn das Thema gerade leer ist
      const k = leiste && leiste.querySelector(`[data-sprung="${g.id}"]`);
      if (k) k.classList.toggle('ist-leer', g.hidden);
    });
  });
})();
