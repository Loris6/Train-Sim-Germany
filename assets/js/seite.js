/* =====================================================================
   seite.js – WAS AUF JEDER SEITE PASSIERT (wie bei der MVB)
   Wird auf jeder Seite nach symbole.js geladen – auch auf Datenschutz
   und Nutzungsbedingungen, wo es kein app.js gibt.

   LEGENDE
     1. Dunkler Modus und Sprache
     2. Kopfleiste: Menü-Karte, Darstellungs-Karte, Konto-Karte, Ein-/Ausblenden beim Scrollen
     3. Aktuelle Seite im Menü markieren
     4. Kein Hineinzoomen
     5. Hilfe-Knopf
     6. Fenster (Dialog) öffnen und schließen
     7. Suche

   ZUSAMMENSPIEL MIT app.js
   app.js meldet sich über diese Namen (gibt es sie nicht, macht seite.js es selbst):
     window.tsgThema(modus)       Hell/Dunkel/Gerät speichern (auch auf allen Geräten)
     window.tsgSprache(code)      Sprache wechseln, ohne die Seite neu zu laden
     window.tsgT(text)            Text übersetzen
     window.tsgKontoOeffnen()     Konto-Knopf: als Gast Anmelden, sonst Konto-Karte füllen
     window.tsgSucheOeffnen()     Suche mit Strecken, Neuigkeiten und Stellen
   ===================================================================== */

(function () {
  "use strict";

  // Kurze Helfer: ein Element bzw. alle Elemente finden
  const finde = (auswahl) => document.querySelector(auswahl);
  const findeAlle = (auswahl) => Array.from(document.querySelectorAll(auswahl));
  // Text übersetzen, falls app.js da ist – sonst bleibt er deutsch
  const tt = (text) => (window.tsgT ? window.tsgT(text) : text);
  // Etwas im Browser merken bzw. wieder holen (ohne Fehler, wenn der Speicher gesperrt ist)
  const lade = (name) => { try { return localStorage.getItem(name); } catch (fehler) { return null; } };
  const speichere = (name, wert) => {
    try {
      if (wert === null) localStorage.removeItem(name); else localStorage.setItem(name, wert);
    } catch (fehler) { /* Speicher nicht verfügbar */ }
  };


  /* ---------------------------------------------------------------------
     1. DUNKLER MODUS UND SPRACHE
     Das Farbschema steht als Attribut am <html>-Element:
     data-farbschema="hell" oder "dunkel". variables.css reagiert darauf.
     Gespeichert wird unter „tsg-theme“: "light", "dark" oder nichts (= wie Gerät).
     --------------------------------------------------------------------- */
  function setzeFarbschema() {
    const eigeneWahl = String(lade("tsg-theme") || "").replace(/"/g, "");
    const systemIstDunkel = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dunkel = eigeneWahl ? eigeneWahl === "dark" : systemIstDunkel;
    document.documentElement.dataset.farbschema = dunkel ? "dunkel" : "hell";
    // Knöpfe in der Darstellungs-Karte: Symbol und Text passend setzen
    const knopf = finde("#farbschema-knopf");
    if (knopf) knopf.innerHTML = symbol(dunkel ? "sonne" : "mond") + "<span>" + tt(dunkel ? "Heller Modus" : "Dunkler Modus") + "</span>";
    const geraet = finde("#geraet-knopf");
    if (geraet) {
      geraet.innerHTML = symbol("handy") + "<span>" + tt("Wie mein Gerät") + "</span>";
      geraet.setAttribute("aria-pressed", String(!eigeneWahl));
    }
    const sprachen = finde("#sprachen-knopf");
    if (sprachen) sprachen.innerHTML = symbol("uebersetzen") + "<span>" + tt("Sprache wählen") + "</span>";
    document.dispatchEvent(new Event("farbschema-geaendert"));
  }
  // app.js ruft das auf, wenn sich die Darstellung in den Einstellungen ändert
  window.tsgFarbschemaZeigen = setzeFarbschema;

  // Neues Farbschema wählen: "light", "dark" oder "system"
  function waehleFarbschema(modus) {
    if (window.tsgThema) {
      window.tsgThema(modus);
    } else {
      speichere("tsg-theme", modus === "system" ? null : JSON.stringify(modus));
    }
    setzeFarbschema();
  }

  // Alle Sprachen der Webseite (die Übersetzungen liegen in assets/js/i18n)
  const SPRACHEN = [
    ["de", "Deutsch", "de"], ["en", "English", "gb"], ["fr", "Français", "fr"], ["es", "Español", "es"],
    ["it", "Italiano", "it"], ["nl", "Nederlands", "nl"], ["pl", "Polski", "pl"], ["tr", "Türkçe", "tr"],
  ];
  const aktuelleSprache = () => document.documentElement.lang || "de";

  // Sprachknopf ganz unten im Menü: zeigt immer die ANDERE Sprache mit ihrer Flagge (wie bei der MVB).
  function setzeSprachKnopf() {
    const knopf = finde("#sprach-knopf");
    if (!knopf) return;
    const ziel = aktuelleSprache() === "de" ? "en" : "de";
    const eintrag = SPRACHEN.find((s) => s[0] === ziel);
    knopf.dataset.sprache = ziel;
    knopf.lang = ziel;
    knopf.innerHTML = '<img class="flagge" src="assets/img/flags/' + eintrag[2] + '.svg" alt="" width="20" height="15"><span>' + eintrag[1] + "</span>";
  }
  window.tsgSprachKnopfZeigen = setzeSprachKnopf;

  function wechsleSprache(code) {
    if (window.tsgSprache) {
      window.tsgSprache(code);
      setTimeout(setzeSprachKnopf, 300);
      return;
    }
    speichere("tsg-lang", JSON.stringify(code));
    location.reload();
  }

  // Fenster mit allen Sprachen
  function oeffneSprachen() {
    const inhalt = oeffneFenster(tt("Sprache wählen"),
      '<ul class="pfeil-liste">' + SPRACHEN.map((s) =>
        '<li><a href="#" data-sprache-waehlen="' + s[0] + '" lang="' + s[0] + '"><span><img class="flagge" src="assets/img/flags/' + s[2] +
        '.svg" alt="" width="20" height="15"> ' + s[1] + "</span>" + symbol(s[0] === aktuelleSprache() ? "haken" : "pfeil") + "</a></li>").join("") + "</ul>");
    inhalt.addEventListener("click", (ereignis) => {
      const link = ereignis.target.closest("[data-sprache-waehlen]");
      if (!link) return;
      ereignis.preventDefault();
      schliesseFenster();
      wechsleSprache(link.dataset.spracheWaehlen);
    });
  }

  // Symbole im HTML einsetzen: Aus <span data-symbol="uhr"></span> wird das Bild aus symbole.js.
  if (window.symboleEinsetzen) window.symboleEinsetzen(document);
  setzeFarbschema();
  setzeSprachKnopf();
  // Ändert sich die Einstellung des Geräts, wechseln die Farben mit (nur bei „Wie mein Gerät“)
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", setzeFarbschema);


  /* -----------------------------------------------------------------
     2. KOPFLEISTE
     Drei Karten klappen unter ihren Knöpfen auf:
       #menue-knopf       → #menue        (alle Seiten)
       #darstellung-knopf → #darstellung  (Dunkler Modus, Sprache)
       #konto-knopf       → #konto-karte  (Name, Rang, Abmelden – füllt app.js)
     Es ist immer höchstens eine Karte offen.
     ----------------------------------------------------------------- */
  const kopfbereich = finde("#kopfbereich");
  const PAARE = [["#menue-knopf", "#menue"], ["#darstellung-knopf", "#darstellung"], ["#konto-knopf", "#konto-karte"]]
    .map(([knopf, karte]) => ({ knopf: finde(knopf), karte: finde(karte) }))
    .filter((paar) => paar.knopf && paar.karte);

  // Eine Karte öffnen oder schließen. „offen“ ist true oder false.
  function setzeKarte(paar, offen) {
    paar.karte.hidden = !offen;
    // aria-expanded sagt Bildschirmlesern, ob die Karte offen ist (und färbt den Knopf grau, style.css 4).
    paar.knopf.setAttribute("aria-expanded", String(offen));
    // Der Menü-Knopf zeigt ein Kreuz, solange das Menü offen ist.
    if (paar.knopf.id === "menue-knopf") paar.knopf.innerHTML = symbol(offen ? "schliessen" : "menue");
  }
  function schliesseKarten() {
    PAARE.forEach((paar) => { if (!paar.karte.hidden) setzeKarte(paar, false); });
  }
  window.tsgKartenSchliessen = schliesseKarten;

  PAARE.forEach((paar) => {
    paar.knopf.addEventListener("click", (ereignis) => {
      // stopPropagation: Der Klick soll nicht zum „Klick daneben schließt“-Zuhörer unten wandern.
      ereignis.stopPropagation();
      const offen = paar.karte.hidden;   // war zu → wird jetzt geöffnet
      // Konto-Knopf: als Gast öffnet app.js stattdessen die Anmeldung
      if (offen && paar.knopf.id === "konto-knopf" && window.tsgKontoOeffnen && window.tsgKontoOeffnen() === false) {
        schliesseKarten();
        return;
      }
      schliesseKarten();
      setzeKarte(paar, offen);
    });
  });

  // Klick irgendwo anders auf der Seite schließt die Karten (ein Link in der Karte natürlich auch).
  document.addEventListener("click", (ereignis) => {
    if (!ereignis.target.closest(".menue-karte") || ereignis.target.closest(".menue-karte a")) schliesseKarten();
  });

  // Knöpfe in der Darstellungs-Karte.
  finde("#farbschema-knopf")?.addEventListener("click", () => {
    waehleFarbschema(document.documentElement.dataset.farbschema === "dunkel" ? "light" : "dark");
  });
  finde("#geraet-knopf")?.addEventListener("click", () => waehleFarbschema("system"));
  finde("#sprachen-knopf")?.addEventListener("click", () => { schliesseKarten(); oeffneSprachen(); });
  finde("#sprach-knopf")?.addEventListener("click", (ereignis) => {
    schliesseKarten();
    wechsleSprache(ereignis.currentTarget.dataset.sprache);
  });

  // Leiste beim Herunterscrollen ausblenden, beim Hochscrollen wieder zeigen.
  let letzteScrollPosition = window.scrollY;
  window.addEventListener("scroll", () => {
    const position = window.scrollY;
    // Nur reagieren, wenn mehr als 4 Pixel gescrollt wurde (sonst flackert es).
    if (Math.abs(position - letzteScrollPosition) < 5) return;
    const nachUnten = position > letzteScrollPosition;
    const karteOffen = PAARE.some((paar) => !paar.karte.hidden);
    // Verstecken nur, wenn nach unten gescrollt, nicht ganz oben und keine Karte offen ist.
    if (kopfbereich) kopfbereich.classList.toggle("versteckt", nachUnten && position > 120 && !karteOffen);
    letzteScrollPosition = position;
  }, { passive: true });

  // Lupe öffnet die Suche (Abschnitt 7).
  finde("#suche-knopf")?.addEventListener("click", () => {
    schliesseKarten();
    if (window.tsgSucheOeffnen) window.tsgSucheOeffnen(); else oeffneSuche();
  });


  /* -----------------------------------------------------------------
     3. AKTUELLE SEITE IM MENÜ MARKIEREN
     Jede Seite hat am <body> z. B. data-page="netz".
     Jeder Link mit demselben data-bereich bekommt aria-current="page"
     und wird dadurch markiert (style.css 4).
     ----------------------------------------------------------------- */
  const bereich = document.body.dataset.page;
  findeAlle(".hauptnavigation a, .menue-karte a").forEach((link) => {
    if (link.dataset.bereich === bereich) link.setAttribute("aria-current", "page");
  });


  /* ---------------------------------------------------------------------
     4. KEIN HINEINZOOMEN
     Der Browser würde sonst bei zwei Fingern oder Strg + Mausrad zoomen.
     preventDefault() verhindert das, was der Browser normalerweise tun würde.
     --------------------------------------------------------------------- */
  // Safari (iPhone, iPad, Mac-Touchpad) meldet Zoom-Gesten als „gesturestart“.
  document.addEventListener("gesturestart", (ereignis) => ereignis.preventDefault());
  // Zwei Finger bewegen sich auf dem Bildschirm.
  document.addEventListener("touchmove", (ereignis) => {
    if (ereignis.touches.length > 1) ereignis.preventDefault();
  }, { passive: false });   // passive: false ist nötig, damit preventDefault erlaubt ist
  // Strg + Mausrad (oder Zwei-Finger-Zoom auf dem Touchpad).
  window.addEventListener("wheel", (ereignis) => {
    if (ereignis.ctrlKey) ereignis.preventDefault();
  }, { passive: false });
  // Strg + Plus / Minus / 0
  window.addEventListener("keydown", (ereignis) => {
    if ((ereignis.ctrlKey || ereignis.metaKey) && ["+", "-", "=", "0"].includes(ereignis.key)) ereignis.preventDefault();
  });


  /* -----------------------------------------------------------------
     5. HILFE-KNOPF: öffnet den TSG-Assistenten (assistent.js).
     ----------------------------------------------------------------- */
  const hilfeKnopf = finde("#hilfe-knopf");
  if (hilfeKnopf) {
    // Sprechblasen-Symbol in den runden Knopf setzen. Den Klick übernimmt assistent.js.
    hilfeKnopf.innerHTML = symbol("sprechblase");
    hilfeKnopf.setAttribute("data-assistent-oeffnen", "");
  }


  /* ---------------------------------------------------------------------
     6. FENSTER (Dialog) ÖFFNEN UND SCHLIESSEN
     oeffneFenster("Titel", "<p>Inhalt</p>") legt ein Fenster über die Seite.
     Gibt das Inhalts-Element zurück, damit man darin weiterarbeiten kann.
     --------------------------------------------------------------------- */
  const sichererText = (text) => String(text).replace(/[&<>"']/g, (zeichen) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[zeichen]));

  function oeffneFenster(titel, inhaltHtml) {
    // Ein schon offenes Fenster zuerst schließen.
    schliesseFenster();
    // Dunkler Hintergrund über der ganzen Seite.
    const hintergrund = document.createElement("div");
    hintergrund.className = "fenster-hintergrund";
    hintergrund.id = "fenster";
    // Das Fenster selbst mit Kopf (Titel + Schließen-Knopf) und Inhalt.
    hintergrund.innerHTML =
      '<div class="fenster" role="dialog" aria-modal="true" aria-label="' + sichererText(titel) + '">' +
      '<div class="fenster-kopf"><h2>' + sichererText(titel) + "</h2>" +
      '<button class="symbol-knopf" id="fenster-schliessen" type="button" aria-label="' + tt("Schließen") + '">' + symbol("schliessen") + "</button></div>" +
      '<div class="fenster-inhalt">' + inhaltHtml + "</div></div>";
    document.body.appendChild(hintergrund);
    // Seite dahinter soll nicht mitscrollen.
    document.documentElement.style.overflow = "hidden";
    // Klick auf den dunklen Hintergrund (nicht aufs Fenster) oder auf „Schließen“ schließt.
    hintergrund.addEventListener("click", (ereignis) => {
      if (ereignis.target === hintergrund || ereignis.target.closest("#fenster-schliessen")) schliesseFenster();
    });
    return hintergrund.querySelector(".fenster-inhalt");
  }

  function schliesseFenster() {
    const fenster = finde("#fenster");
    if (fenster) {
      fenster.remove();
      document.documentElement.style.overflow = "";   // Scrollen wieder erlauben
    }
  }
  window.oeffneFenster = oeffneFenster;
  window.schliesseFenster = schliesseFenster;

  // Escape-Taste schließt Fenster und Karten in der Kopfleiste.
  document.addEventListener("keydown", (ereignis) => {
    if (ereignis.key === "Escape") {
      schliesseFenster();
      schliesseKarten();
    }
  });


  /* ---------------------------------------------------------------------
     7. SUCHE
     Mit app.js sucht app.js auch in Strecken, Neuigkeiten und Stellen.
     Ohne app.js (Datenschutz, Nutzungsbedingungen) gibt es diese einfache
     Suche nach Seiten.
     --------------------------------------------------------------------- */
  // Alle Seiten, die man über die Suche finden kann: [Titel, Datei, Symbol]
  const SEITEN_FUER_SUCHE = [
    ["Startseite", "index.html", "haus"], ["Unser Netz", "netz.html", "karte"], ["Server", "server.html", "server"],
    ["Spieler", "spieler.html", "gruppe"], ["Trainings", "trainings.html", "kalender"], ["Neuigkeiten", "neuigkeiten.html", "zeitung"],
    ["Karriere", "karriere.html", "rakete"], ["Das Team", "team.html", "herz"], ["Statistiken", "statistiken.html", "diagramm"],
    ["Häufige Fragen", "faq.html", "info"], ["Einstellungen", "einstellungen.html", "zahnrad"],
    ["Datenschutz", "privacy.html", "schloss"], ["Nutzungsbedingungen", "terms.html", "datei"],
  ];

  function oeffneSuche() {
    const inhalt = oeffneFenster(tt("Suche"),
      '<label class="feld"><span class="feld-beschriftung">' + tt("Suchbegriff") + "</span>" +
      '<input class="feld-eingabe" id="suchbegriff" type="search" autocomplete="off" placeholder="' + tt("Seite …") + '"></label>' +
      '<div class="such-ergebnisse" id="such-ergebnisse"></div>');
    const eingabe = inhalt.querySelector("#suchbegriff");
    const ergebnisse = inhalt.querySelector("#such-ergebnisse");
    eingabe.focus();   // Cursor gleich ins Feld setzen
    eingabe.addEventListener("input", () => {
      const gesucht = eingabe.value.trim().toLowerCase();
      if (!gesucht) { ergebnisse.innerHTML = ""; return; }
      const treffer = SEITEN_FUER_SUCHE.filter((seite) => tt(seite[0]).toLowerCase().includes(gesucht));
      ergebnisse.innerHTML = treffer.length
        ? "<h3>" + tt("Seiten") + '</h3><ul class="pfeil-liste">' + treffer.map((seite) =>
          '<li><a href="' + seite[1] + '"><span>' + sichererText(tt(seite[0])) + "</span>" + symbol("pfeil") + "</a></li>").join("") + "</ul>"
        : '<p class="leer-hinweis">' + tt("Nichts gefunden.") + "</p>";
    });
  }
})();
