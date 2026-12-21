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

   KLICK-STILE (für Knöpfe, z. B. Roblox-ImageButton)
     „Normal“ ist das Symbol wie bisher. Die 5 Klick-Stile malen das Symbol auf
     einen Knopf – jeweils in 3 Zuständen: normal, hover (Maus darüber) und
     gedrückt. In Roblox: Image = normal, HoverImage = hover, PressedImage = gedrückt.

   LEGENDE
     1. Einstellungen aus dem Formular lesen
     1b. Die 5 Klick-Stile
     2. SVG-Text für ein Symbol bauen
     3. SVG in ein PNG umwandeln
     4. Herunterladen (eine Datei)
     5. Alle als ZIP (ohne fremde Bibliothek) – Webseite oder Komplettpaket
     6. Raster mit allen Symbolen, Suche und Klicks
     7. Komplettpaket: Raster pro Thema
   ===================================================================== */
(function () {
  'use strict';

  const ROT = '#EC0016';
  const $ = (s) => document.querySelector(s);

  // Das Komplettpaket ist eine eigene Datei. Fehlt sie, gibt es eben nur die Symbole der Webseite.
  const PAKET = typeof SYMBOL_PAKET !== 'undefined' ? SYMBOL_PAKET : {};
  const PAKET_GRUPPEN = typeof SYMBOL_PAKET_GRUPPEN !== 'undefined' ? SYMBOL_PAKET_GRUPPEN : {};

  // Pfad(e) eines Symbols suchen – erst in den Symbolen der Webseite, dann im Paket
  const eintragVon = (name) => SYMBOL_PFADE[name] || PAKET[name];

  // Kleines Vorschaubild für die Kärtchen (gleiche Linie wie symbol() aus symbole.js)
  function vorschauBild(name) {
    const eintrag = eintragVon(name);
    const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ''];
    return '<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + `<path d="${pfad}"/>${akzent ? `<path class="symbol-akzent" d="${akzent}"/>` : ''}</svg>`;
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
    return {
      groesse: +groesseFeld.value,
      zweck: option.dataset.zweck || '',
      linie,
      // Der Akzent ist rot – außer auf rotem Hintergrund (dann weiß)
      akzent: hintergrund === ROT ? '#FFFFFF' : ROT,
      hintergrund,
      form: $('[data-symbol-form]').value,
      // "normal" oder einer der Klick-Stile aus KLICK_STILE (1b)
      stil: $('[data-symbol-stil]') ? $('[data-symbol-stil]').value : 'normal',
    };
  }

  /* ---------------------------------------------------------------------
     1b. DIE 5 KLICK-STILE
     Jeder Stil hat 3 Zustände. Was ein Zustand bedeutet:
       flaeche = Farbe des Knopfes      rand  = Farbe des Randes (leer = kein Rand)
       linie   = Farbe des Symbols      akzent = Farbe des roten Symbol-Teils
       klein   = Symbol etwas kleiner (sieht „eingedrückt“ aus)
       hoehe   = nur 3D-Knopf: wie weit der Knopf über seiner Kante steht
     form: "rund" (abgerundetes Quadrat) oder "kreis"
     --------------------------------------------------------------------- */
  const WEISS = '#FFFFFF';
  const DUNKEL = '#1F2421';
  const KLICK_STILE = {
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
    const ecke = stil.form === 'kreis' ? 17 : 8;
    let knopf = '';
    let verschiebung = 0; // nur beim 3D-Knopf: Symbol mit der Fläche nach unten schieben
    if (z.kante) {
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
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${e.groesse}" height="${e.groesse}" viewBox="-6 -6 36 36">`
      + knopf
      + `<g transform="${lage}" fill="none" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">`
      + `<path d="${pfad}" stroke="${z.linie}"/>`
      + (akzent ? `<path d="${akzent}" stroke="${z.akzent}"/>` : '')
      + '</g></svg>';
  }

  /* ---------------------------------------------------------------------
     2. SVG-TEXT FÜR EIN SYMBOL BAUEN
     Mit Hintergrund bekommt das Symbol Rand (Abstand), damit es nicht am Rand klebt.
     --------------------------------------------------------------------- */
  function svgText(name, e) {
    const eintrag = eintragVon(name);
    const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ''];
    // Fläche 24 × 24. Mit Hintergrund oder Kreis: Symbol etwas kleiner in der Mitte.
    const rand = e.hintergrund || e.form === 'kreis' ? 4 : 1;
    const flaeche = 24 + rand * 2;
    const ecke = e.form === 'kreis' ? flaeche / 2 : e.form === 'rund' ? flaeche * 0.22 : 0;
    const hinten = e.hintergrund ? `<rect x="${-rand}" y="${-rand}" width="${flaeche}" height="${flaeche}" rx="${ecke}" fill="${e.hintergrund}"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${e.groesse}" height="${e.groesse}" viewBox="${-rand} ${-rand} ${flaeche} ${flaeche}">`
      + hinten
      + `<g fill="none" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">`
      + `<path d="${pfad}" stroke="${e.linie}"/>`
      + (akzent ? `<path d="${akzent}" stroke="${e.linie === ROT ? ROT : e.akzent}"/>` : '')
      + '</g></svg>';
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
    if (istKlickStil(e)) {
      // Klick-Stil: 3 Bilder (normal, hover, gedrückt) zusammen in einer ZIP-Datei
      const dateien = [];
      for (const zustand of ZUSTAENDE) {
        const svg = knopfSvg(name, e, zustand);
        const daten = art === 'svg' ? new TextEncoder().encode(svg) : new Uint8Array(await (await pngAus(svg, e.groesse)).arrayBuffer());
        dateien.push({ name: `tsg-${name}-${e.stil}-${zustand}-${e.groesse}.${art}`, daten });
      }
      speichern(zipBauen(dateien), `tsg-${name}-${e.stil}-${e.groesse}-${art}.zip`);
      return;
    }
    const svg = svgText(name, e);
    if (art === 'svg') speichern(new Blob([svg], { type: 'image/svg+xml' }), dateiname(name, e, 'svg'));
    else speichern(await pngAus(svg, e.groesse), dateiname(name, e, 'png'));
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
    const namen = Object.keys(SYMBOL_PFADE).concat(komplett ? Object.keys(PAKET) : []);
    const klick = istKlickStil(e);
    const ordner = `tsg-symbole-${komplett ? 'komplett-' : ''}${klick ? `${e.stil}-` : ''}${e.zweck ? `${e.zweck}-` : ''}${e.groesse}`;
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
      // Normal: ein Bild pro Symbol. Klick-Stil: drei Bilder (je ein Ordner pro Zustand).
      const teile = klick ? ZUSTAENDE.map((z) => [`${z}/`, knopfSvg(namen[i], e, z)]) : [['', svgText(namen[i], e)]];
      for (const [unterordner, svg] of teile) {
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
     6. RASTER MIT ALLEN SYMBOLEN, SUCHE UND KLICKS
     --------------------------------------------------------------------- */
  const raster = $('[data-symbol-raster]');
  // SYMBOL_PFADE kommt aus symbole.js (muss vorher geladen sein)
  if (!raster || typeof SYMBOL_PFADE === 'undefined') return;

  // Ein Kärtchen: Bild, Name und zwei Knöpfe
  const kaertchen = (name) => `<div class="symbol-kaertchen" data-name="${name}">
      ${vorschauBild(name)}
      <code>${name}</code>
      <span class="symbol-kaertchen-knoepfe">
        <button class="knopf knopf-klein" type="button" data-symbol-png="${name}" aria-label="${name} als PNG herunterladen">PNG</button>
        <button class="knopf knopf-klein" type="button" data-symbol-svg="${name}" aria-label="${name} als SVG herunterladen">SVG</button>
      </span>
    </div>`;

  const namen = Object.keys(SYMBOL_PFADE);
  $('[data-symbol-anzahl]').textContent = `(${namen.length})`;
  raster.innerHTML = namen.map(kaertchen).join('');

  /* ---------------------------------------------------------------------
     7. KOMPLETTPAKET: RASTER PRO THEMA
     --------------------------------------------------------------------- */
  const paketBereich = $('[data-paket-gruppen]');
  const paketAnzahl = Object.keys(PAKET).length;
  if ($('[data-paket-anzahl]')) $('[data-paket-anzahl]').textContent = `(${paketAnzahl.toLocaleString('de-DE')})`;
  if (paketBereich) {
    paketBereich.innerHTML = Object.keys(PAKET_GRUPPEN).map((titel) => `<div class="symbol-gruppe" data-gruppe>
        <h3>${titel} <small class="symbol-anzahl">(${PAKET_GRUPPEN[titel].length})</small></h3>
        <div class="symbol-raster">${PAKET_GRUPPEN[titel].map(kaertchen).join('')}</div>
      </div>`).join('');
  }
  const komplettKnopf = $('[data-symbol-alle="komplett"]');
  if (komplettKnopf) {
    if (paketAnzahl) komplettKnopf.lastChild.textContent = `Komplettpaket als ZIP (${(namen.length + paketAnzahl).toLocaleString('de-DE')} Symbole)`;
    else komplettKnopf.hidden = true;
  }

  // Vorschau oben neu malen, wenn sich eine Einstellung ändert
  const alsBild = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  let vorschauBilder = {}; // Zustand → Bild-Adresse (zum Ausprobieren mit der Maus)

  function vorschau() {
    const e = einstellungen();
    const klick = istKlickStil(e);
    const klein = { ...e, groesse: 96 };
    // Bei Klick-Stilen bestimmt der Stil die Farben – die anderen Felder sind dann aus
    document.querySelectorAll('[data-symbol-linie], [data-symbol-hintergrund], [data-symbol-form]').forEach((feld) => { feld.disabled = klick; });
    const zustaende = $('[data-symbol-zustaende]');
    if (klick) {
      vorschauBilder = {};
      ZUSTAENDE.forEach((z) => { vorschauBilder[z] = alsBild(knopfSvg('zug', klein, z)); });
      $('[data-symbol-vorschau]').src = vorschauBilder.normal;
      zustaende.innerHTML = ZUSTAENDE.map((z) => `<figure><img src="${vorschauBilder[z]}" data-ohne-copyright alt="" width="56" height="56"><figcaption>${ZUSTAND_NAME[z]}</figcaption></figure>`).join('');
      zustaende.hidden = false;
    } else {
      vorschauBilder = {};
      $('[data-symbol-vorschau]').src = alsBild(svgText('zug', klein));
      zustaende.hidden = true;
    }
    $('[data-symbol-hinweis]').textContent = `Download: ${e.groesse} × ${e.groesse} Pixel${e.zweck === 'roblox' ? ' – passt für Roblox' : e.zweck === 'discord' ? ' – passt für Discord' : ''}.`
      + (klick ? ` Stil „${KLICK_STILE[e.stil].name}“: pro Symbol 3 Bilder (normal, hover, gedrückt) – fahr mit der Maus über die große Vorschau und klick darauf.` : '')
      + (!klick && e.hintergrund === ROT ? ' Auf rotem Hintergrund sind die Linien weiß.' : '');
  }
  document.querySelectorAll('[data-symbol-groesse], [data-symbol-linie], [data-symbol-hintergrund], [data-symbol-form], [data-symbol-stil]')
    .forEach((feld) => feld.addEventListener('change', vorschau));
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
    document.querySelectorAll('[data-gruppe]').forEach((g) => { g.hidden = !g.querySelector('.symbol-kaertchen:not([hidden])'); });
  });
})();
