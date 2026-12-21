/* =====================================================================
   bausteine.js – TEILE, DIE AUF MEHREREN SEITEN VORKOMMEN
   (Aufbau wie bausteine.js der MVB, nur mit TSG-Inhalten)

   LEGENDE
     1. Kleine Helfer (sicherer Text, gekürzter Text)
     2. Neuigkeiten-Karte mit Bild (HTML)
     3. Bilder: ©-Kasten, große Ansicht, kein Speichern
     4. Eigener Videoplayer im TSG-Design
     5. Automatisch: neue Bilder und Videos auf der Seite vorbereiten
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. KLEINE HELFER
   --------------------------------------------------------------------- */
// Text so umwandeln, dass er sicher ins HTML darf (< > & " ' werden ersetzt).
function sichererText(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Langen Text kürzen: „Ein langer Satz …“
function gekuerzt(text, laenge) {
  text = String(text || "");
  return text.length > laenge ? text.slice(0, laenge - 1).trim() + " …" : text;
}

// Datum kurz: „20.12.2026“
function datumKurz(wert) {
  const datum = new Date(wert);
  if (isNaN(datum)) {
    return "";
  }
  return datum.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}


/* ---------------------------------------------------------------------
   2. NEUIGKEITEN-KARTE MIT BILD
   Wie die Karten der MVB (Datum mit rotem Strich, fetter Titel, Pfeil unten),
   nur mit einem Bild oben. Das Bild ist leicht durchsichtig und wird beim
   Überfahren mit der Maus sanft in alle Richtungen gleich größer (style.css, tsg.css).
   meldung = { link, bild, datum, titel, text, video }
   --------------------------------------------------------------------- */
function neuigkeitKarte(meldung) {
  const bild = meldung.bild
    ? '<span class="neuigkeit-bild"><img src="' + sichererText(meldung.bild) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-ohne-copyright>' +
      (meldung.video ? '<span class="neuigkeit-video">' + symbol("abspielen") + "</span>" : "") + "</span>"
    : "";
  return '<a class="neuigkeit' + (meldung.bild ? " neuigkeit-mit-bild" : "") + '" href="' + sichererText(meldung.link) + '">' +
    bild +
    '<span class="neuigkeit-datum">' + sichererText(meldung.datum) + "</span>" +
    '<span class="neuigkeit-titel">' + sichererText(meldung.titel) + "</span>" +
    (meldung.text ? '<span class="neuigkeit-text">' + sichererText(gekuerzt(meldung.text, 120)) + "</span>" : "") +
    symbol("pfeil", "kachel-pfeil") + "</a>";
}


/* ---------------------------------------------------------------------
   3. BILDER: ©-KASTEN, GROSSE ANSICHT, KEIN SPEICHERN
   bereiteBilderVor(behaelter, { vergroessern: true })
     – setzt unten rechts an jedes Bild einen kleinen runden Kasten mit ©.
       Ein Klick darauf zeigt, von wem das Bild ist.
     – vergroessern: true → Klick aufs Bild öffnet die große Ansicht (Zoomen und Verschieben).
   Von wem ist das Bild? <img data-urheber="Name"> – sonst „Train Sim Germany“.
   Ohne ©: kleine Bilder (Profilbilder, Flaggen, Logos) und <img data-ohne-copyright>.
   --------------------------------------------------------------------- */
const STANDARD_URHEBER = "Train Sim Germany";

function urheberEinesBildes(bild) {
  return bild.dataset.urheber || STANDARD_URHEBER;
}

// Lange drücken (Handy) oder Rechtsklick auf ein Bild: kein Menü zum Speichern oder Kopieren.
// Ziehen eines Bildes (z. B. auf den Schreibtisch) ist ebenfalls aus.
document.addEventListener("contextmenu", function (ereignis) {
  if (ereignis.target.closest(".bild-rahmen, .video-spieler, .neuigkeit-bild")) {
    ereignis.preventDefault();
  }
});
document.addEventListener("dragstart", function (ereignis) {
  if (ereignis.target.tagName === "IMG") {
    ereignis.preventDefault();
  }
});

// Den ©-Kasten an einen Rahmen hängen. rahmen = Element mit position: relative, bild = das <img>.
function setzeBildquelle(rahmen, bild) {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "bild-copyright";
  knopf.setAttribute("aria-label", "Bildquelle anzeigen");
  knopf.innerHTML = symbol("copyright");
  rahmen.appendChild(knopf);
  knopf.addEventListener("click", function (ereignis) {
    // Klick soll nicht zusätzlich das Bild vergrößern oder einen Link öffnen.
    ereignis.preventDefault();
    ereignis.stopPropagation();
    // Schon offen? Dann schließen.
    const offen = rahmen.querySelector(".bild-quelle");
    if (offen) {
      offen.remove();
      return;
    }
    document.querySelectorAll(".bild-quelle").forEach(function (andere) {
      andere.remove();
    });
    const karte = document.createElement("div");
    karte.className = "bild-quelle";
    karte.innerHTML = "<strong>" + symbol("copyright") + sichererText(urheberEinesBildes(bild)) + "</strong>" +
      (bild.alt ? "<span>" + sichererText(gekuerzt(bild.alt, 160)) + "</span>" : "");
    rahmen.appendChild(karte);
  });
}

// Klick irgendwo anders schließt die Bildquelle wieder.
document.addEventListener("click", function (ereignis) {
  if (!ereignis.target.closest(".bild-quelle, .bild-copyright")) {
    document.querySelectorAll(".bild-quelle").forEach(function (karte) {
      karte.remove();
    });
  }
});

// Bilder, die keinen ©-Kasten bekommen (Profilbilder, Flaggen, Logos, Symbole …)
const OHNE_COPYRIGHT = ".bild-rahmen, .video-spieler, .logo, .avatar, .konto-bild, .flag, .bildansicht, [data-ohne-copyright], .kopfbereich, .fussbereich, .fenster-kopf";

function bereiteBilderVor(behaelter, optionen) {
  optionen = optionen || {};
  behaelter.querySelectorAll("img").forEach(function (bild) {
    if (bild.closest(OHNE_COPYRIGHT) || bild.matches(OHNE_COPYRIGHT)) {
      return;
    }
    bild.draggable = false;
    // Rahmen um das Bild legen: <span class="bild-rahmen"><img>…©…</span>
    const rahmen = document.createElement("span");
    rahmen.className = "bild-rahmen";
    bild.replaceWith(rahmen);
    rahmen.appendChild(bild);
    setzeBildquelle(rahmen, bild);
    // In Links und Knöpfen nicht vergrößern (dort führt der Klick woandershin).
    if (optionen.vergroessern && !bild.closest("a, button")) {
      rahmen.classList.add("vergroesserbar");
      bild.addEventListener("click", function () {
        oeffneBildansicht(bild);
      });
    }
    // Kleine Bilder (unter 200 Bildpunkte breit) bekommen weder © noch Vergrößern.
    function pruefeGroesse() {
      if (bild.naturalWidth && bild.naturalWidth < 200 && !/\.svg(\?|$)/i.test(bild.src)) {
        rahmen.classList.add("bild-klein");
      }
    }
    if (bild.complete) {
      pruefeGroesse();
    } else {
      bild.addEventListener("load", pruefeGroesse);
    }
  });
}

// Große Ansicht eines Bildes: dunkler Hintergrund, Bild in voller Größe.
// Klick aufs Bild oder „+“ zoomt hinein, mit der Maus oder dem Finger verschieben, Esc schließt.
function oeffneBildansicht(bild) {
  const ansicht = document.createElement("div");
  ansicht.className = "bildansicht";
  ansicht.setAttribute("role", "dialog");
  ansicht.setAttribute("aria-modal", "true");
  ansicht.setAttribute("aria-label", "Bild vergrößert");
  ansicht.innerHTML =
    '<div class="bildansicht-leiste">' +
      '<button class="symbol-knopf" type="button" data-aktion="kleiner" aria-label="Verkleinern">' + symbol("minus") + "</button>" +
      '<span class="bildansicht-stufe">100 %</span>' +
      '<button class="symbol-knopf" type="button" data-aktion="groesser" aria-label="Vergrößern">' + symbol("plus") + "</button>" +
      '<button class="symbol-knopf" type="button" data-aktion="schliessen" aria-label="Schließen">' + symbol("schliessen") + "</button>" +
    "</div>" +
    '<div class="bildansicht-flaeche"><img alt="' + sichererText(bild.alt) + '" draggable="false" src="' + sichererText(bild.currentSrc || bild.src) + '"></div>' +
    '<div class="bildansicht-unten"><strong>' + symbol("copyright") + sichererText(urheberEinesBildes(bild)) + "</strong>" +
    (bild.alt ? "<span>" + sichererText(bild.alt) + "</span>" : "") + "</div>";
  document.body.appendChild(ansicht);
  document.documentElement.style.overflow = "hidden";
  const flaeche = ansicht.querySelector(".bildansicht-flaeche");
  const grossesBild = flaeche.querySelector("img");

  // Zoom-Stufe und Verschiebung (in Bildschirmpunkten).
  let stufe = 1;
  let verschiebungX = 0;
  let verschiebungY = 0;
  function anwenden() {
    // Nicht weiter schieben, als das Bild groß ist.
    const grenzeX = (grossesBild.clientWidth * stufe - grossesBild.clientWidth) / 2;
    const grenzeY = (grossesBild.clientHeight * stufe - grossesBild.clientHeight) / 2;
    verschiebungX = Math.max(-grenzeX, Math.min(grenzeX, verschiebungX));
    verschiebungY = Math.max(-grenzeY, Math.min(grenzeY, verschiebungY));
    grossesBild.style.transform = "translate(" + verschiebungX + "px, " + verschiebungY + "px) scale(" + stufe + ")";
    ansicht.querySelector(".bildansicht-stufe").textContent = Math.round(stufe * 100) + " %";
    ansicht.classList.toggle("gezoomt", stufe > 1);
  }
  function zoome(neueStufe, punktX, punktY) {
    neueStufe = Math.max(1, Math.min(5, neueStufe));
    // Um den angeklickten Punkt herum zoomen (sonst springt das Bild weg).
    if (punktX !== undefined) {
      const rechteck = flaeche.getBoundingClientRect();
      const abstandX = punktX - (rechteck.left + rechteck.width / 2) - verschiebungX;
      const abstandY = punktY - (rechteck.top + rechteck.height / 2) - verschiebungY;
      verschiebungX -= abstandX * (neueStufe / stufe - 1);
      verschiebungY -= abstandY * (neueStufe / stufe - 1);
    }
    if (neueStufe === 1) {
      verschiebungX = 0;
      verschiebungY = 0;
    }
    stufe = neueStufe;
    anwenden();
  }

  // Ziehen mit Maus oder Finger (Pointer-Ereignisse decken beides ab).
  let ziehen = null;
  let gezogen = false;
  flaeche.addEventListener("pointerdown", function (ereignis) {
    ziehen = { x: ereignis.clientX, y: ereignis.clientY, startX: verschiebungX, startY: verschiebungY };
    gezogen = false;
  });
  flaeche.addEventListener("pointermove", function (ereignis) {
    if (!ziehen || stufe === 1) {
      return;
    }
    const dx = ereignis.clientX - ziehen.x;
    const dy = ereignis.clientY - ziehen.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) {
      gezogen = true;
      flaeche.setPointerCapture(ereignis.pointerId);
    }
    verschiebungX = ziehen.startX + dx;
    verschiebungY = ziehen.startY + dy;
    anwenden();
  });
  flaeche.addEventListener("pointerup", function (ereignis) {
    const warZiehen = gezogen;
    ziehen = null;
    if (warZiehen) {
      return;
    }
    // Einfacher Klick: aufs Bild → zoomen / zurück; daneben → schließen.
    if (ereignis.target === grossesBild) {
      zoome(stufe > 1 ? 1 : 2.5, ereignis.clientX, ereignis.clientY);
    } else if (stufe === 1) {
      schliessen();
    }
  });
  // Mausrad zoomt.
  flaeche.addEventListener("wheel", function (ereignis) {
    ereignis.preventDefault();
    zoome(stufe * (ereignis.deltaY < 0 ? 1.2 : 1 / 1.2), ereignis.clientX, ereignis.clientY);
  }, { passive: false });

  function schliessen() {
    ansicht.remove();
    document.documentElement.style.overflow = "";
    document.removeEventListener("keydown", tasten);
  }
  function tasten(ereignis) {
    if (ereignis.key === "Escape") {
      schliessen();
    }
  }
  document.addEventListener("keydown", tasten);
  ansicht.querySelector(".bildansicht-leiste").addEventListener("click", function (ereignis) {
    const knopf = ereignis.target.closest("[data-aktion]");
    if (!knopf) {
      return;
    }
    if (knopf.dataset.aktion === "schliessen") {
      schliessen();
    } else {
      zoome(stufe * (knopf.dataset.aktion === "groesser" ? 1.5 : 1 / 1.5));
    }
  });
  ansicht.querySelector("[data-aktion='schliessen']").focus();
}


/* ---------------------------------------------------------------------
   4. EIGENER VIDEOPLAYER IM TSG-DESIGN
   bereiteVideosVor(behaelter) macht aus jedem Platzhalter
     <div class="video-spieler" data-art="youtube|datei" data-quelle="…"></div>
   einen Player mit eigener Steuerung: kleiner roter Start-Knopf in der Mitte,
   Leiste mit Abspielen/Pause, Zeit, Fortschritt, Ton und Vollbild.
   – „datei“: MP4-Datei mit dem <video>-Element des Browsers.
   – „youtube“: YouTube spielt nur das Bild ab, gesteuert wird über unsere Leiste.
   --------------------------------------------------------------------- */
let youtubeSchnittstelle = null;   // wird beim ersten YouTube-Video geladen

function ladeYoutubeSchnittstelle() {
  if (!youtubeSchnittstelle) {
    youtubeSchnittstelle = new Promise(function (fertig, fehler) {
      if (window.YT && window.YT.Player) {
        fertig(window.YT);
        return;
      }
      // YouTube ruft diese Funktion auf, sobald die Schnittstelle bereit ist.
      window.onYouTubeIframeAPIReady = function () {
        fertig(window.YT);
      };
      const skript = document.createElement("script");
      skript.src = "https://www.youtube.com/iframe_api";
      skript.onerror = fehler;
      document.head.appendChild(skript);
    });
  }
  return youtubeSchnittstelle;
}

// Sekunden → „1:05“
function videoZeit(sekunden) {
  sekunden = Math.max(0, Math.floor(sekunden || 0));
  return Math.floor(sekunden / 60) + ":" + String(sekunden % 60).padStart(2, "0");
}

function bereiteVideosVor(behaelter) {
  behaelter.querySelectorAll(".video-spieler[data-quelle]:not(.bereit)").forEach(baueVideoplayer);
}

function baueVideoplayer(spieler) {
  const art = spieler.dataset.art;
  const quelle = spieler.dataset.quelle;
  spieler.classList.add("bereit");
  spieler.tabIndex = 0;   // mit der Tastatur erreichbar (Leertaste = Abspielen/Pause)
  spieler.setAttribute("aria-label", "Video");
  // Vorschaubild: bei YouTube das Standbild von YouTube, bei Dateien das erste Bild des Videos.
  const vorschau = art === "youtube"
    ? '<img class="video-vorschau" alt="" draggable="false" src="https://i.ytimg.com/vi/' + encodeURIComponent(quelle) + '/hqdefault.jpg">'
    : "";
  spieler.innerHTML =
    '<div class="video-buehne">' +
      (art === "datei" ? '<video class="video-bild" preload="metadata" playsinline src="' + sichererText(quelle) + '#t=0.1"></video>' : '<div class="video-bild"></div>') +
      vorschau +
      '<button class="video-start" type="button" aria-label="Video abspielen">' + symbol("abspielen") + "</button>" +
      '<div class="video-laden lade-kreisel" hidden></div>' +
      '<div class="video-leiste">' +
        '<button class="video-knopf" type="button" data-aktion="abspielen" aria-label="Abspielen">' + symbol("abspielen") + "</button>" +
        '<span class="video-zeit" data-zeit="jetzt">0:00</span>' +
        '<input class="video-fortschritt" type="range" min="0" max="1000" value="0" step="1" aria-label="Stelle im Video">' +
        '<span class="video-zeit" data-zeit="gesamt">0:00</span>' +
        '<button class="video-knopf" type="button" data-aktion="ton" aria-label="Ton aus">' + symbol("lautsprecher") + "</button>" +
        '<button class="video-knopf" type="button" data-aktion="vollbild" aria-label="Vollbild">' + symbol("vollbild") + "</button>" +
      "</div>" +
    "</div>";
  const buehne = spieler.querySelector(".video-buehne");
  const fortschritt = spieler.querySelector(".video-fortschritt");
  const zeitJetzt = spieler.querySelector("[data-zeit='jetzt']");
  const zeitGesamt = spieler.querySelector("[data-zeit='gesamt']");
  const knopfAbspielen = spieler.querySelector("[data-aktion='abspielen']");
  const knopfTon = spieler.querySelector("[data-aktion='ton']");
  let wirdGezogen = false;   // Fortschrittsbalken wird gerade bewegt

  // Einheitliche Steuerung – egal ob <video> oder YouTube. Die Funktionen setzt unten der passende Teil.
  const steuerung = { abspielen: null, pause: null, laeuft: null, zeit: null, dauer: null, springe: null, stumm: null, istStumm: null };

  // Anzeige an den Zustand anpassen.
  function zeigeZustand() {
    const laeuft = steuerung.laeuft && steuerung.laeuft();
    spieler.classList.toggle("laeuft", !!laeuft);
    knopfAbspielen.innerHTML = symbol(laeuft ? "pause" : "abspielen");
    knopfAbspielen.setAttribute("aria-label", laeuft ? "Pause" : "Abspielen");
    const stumm = steuerung.istStumm && steuerung.istStumm();
    knopfTon.innerHTML = symbol(stumm ? "stumm" : "lautsprecher");
    knopfTon.setAttribute("aria-label", stumm ? "Ton an" : "Ton aus");
  }
  function zeigeZeit() {
    if (!steuerung.zeit) {
      return;
    }
    const dauer = steuerung.dauer() || 0;
    const zeit = steuerung.zeit() || 0;
    zeitJetzt.textContent = videoZeit(zeit);
    zeitGesamt.textContent = videoZeit(dauer);
    if (!wirdGezogen && dauer) {
      fortschritt.value = Math.round(zeit / dauer * 1000);
    }
    // --fortschritt färbt den Balken bis zur aktuellen Stelle rot (style.css).
    fortschritt.style.setProperty("--fortschritt", (fortschritt.value / 10) + "%");
  }

  // Erstes Abspielen: Player vorbereiten (bei YouTube erst jetzt laden).
  let gestartet = false;
  async function starte() {
    if (gestartet) {
      umschalten();
      return;
    }
    gestartet = true;
    spieler.classList.add("gestartet");
    spieler.classList.remove("fehler");
    const alteMeldung = buehne.querySelector(".video-fehler");
    if (alteMeldung) {
      alteMeldung.remove();
    }
    if (art === "datei") {
      const video = spieler.querySelector("video");
      steuerung.abspielen = function () { video.play(); };
      steuerung.pause = function () { video.pause(); };
      steuerung.laeuft = function () { return !video.paused && !video.ended; };
      steuerung.zeit = function () { return video.currentTime; };
      steuerung.dauer = function () { return video.duration; };
      steuerung.springe = function (sekunden) { video.currentTime = sekunden; };
      steuerung.stumm = function (an) { video.muted = an; };
      steuerung.istStumm = function () { return video.muted; };
      ["play", "pause", "ended", "volumechange"].forEach(function (name) {
        video.addEventListener(name, zeigeZustand);
      });
      video.addEventListener("timeupdate", zeigeZeit);
      video.addEventListener("loadedmetadata", zeigeZeit);
      video.addEventListener("ended", function () {
        spieler.classList.add("zu-ende");
      });
      video.play();
      return;
    }
    // YouTube
    const laden = spieler.querySelector(".video-laden");
    laden.hidden = false;
    try {
      const YT = await ladeYoutubeSchnittstelle();
      await new Promise(function (fertig) {
        const player = new YT.Player(spieler.querySelector(".video-bild"), {
          host: "https://www.youtube-nocookie.com",   // ohne Cookies
          videoId: quelle,
          playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, playsinline: 1, rel: 0 },
          events: {
            onReady: function () {
              steuerung.abspielen = function () { player.playVideo(); };
              steuerung.pause = function () { player.pauseVideo(); };
              steuerung.laeuft = function () { return player.getPlayerState() === YT.PlayerState.PLAYING; };
              steuerung.zeit = function () { return player.getCurrentTime(); };
              steuerung.dauer = function () { return player.getDuration(); };
              steuerung.springe = function (sekunden) { player.seekTo(sekunden, true); };
              steuerung.stumm = function (an) {
                if (an) {
                  player.mute();
                } else {
                  player.unMute();
                }
                setTimeout(zeigeZustand, 50);
              };
              steuerung.istStumm = function () { return player.isMuted(); };
              player.playVideo();
              fertig();
            },
            onStateChange: function (ereignis) {
              laden.hidden = ereignis.data !== YT.PlayerState.BUFFERING;
              spieler.classList.toggle("zu-ende", ereignis.data === YT.PlayerState.ENDED);
              zeigeZustand();
            }
          }
        });
      });
      // YouTube meldet die Zeit nicht von selbst → viermal pro Sekunde nachfragen.
      setInterval(zeigeZeit, 250);
    } catch (fehler) {
      laden.hidden = true;
      spieler.classList.add("fehler");
      spieler.classList.remove("gestartet");
      if (!buehne.querySelector(".video-fehler")) {
        buehne.insertAdjacentHTML("beforeend", '<p class="video-fehler">Das Video kann gerade nicht geladen werden. Zum erneuten Versuchen tippen.</p>');
      }
      // Beim nächsten Klick noch einmal versuchen.
      gestartet = false;
      youtubeSchnittstelle = null;
    }
  }
  function umschalten() {
    if (!steuerung.laeuft) {
      return;
    }
    spieler.classList.remove("zu-ende");
    if (steuerung.laeuft()) {
      steuerung.pause();
    } else {
      steuerung.abspielen();
    }
  }

  // Klicks: Start-Knopf, Fläche des Videos, Knöpfe in der Leiste.
  buehne.addEventListener("click", function (ereignis) {
    const knopf = ereignis.target.closest("[data-aktion]");
    if (ereignis.target.closest(".video-fortschritt")) {
      return;
    }
    if (!knopf) {
      starte();
      return;
    }
    if (knopf.dataset.aktion === "abspielen") {
      starte();
    } else if (knopf.dataset.aktion === "ton" && steuerung.stumm) {
      steuerung.stumm(!steuerung.istStumm());
      zeigeZustand();
    } else if (knopf.dataset.aktion === "vollbild") {
      schalteVollbild();
    }
  });
  // Fortschrittsbalken: ziehen = Stelle wählen.
  fortschritt.addEventListener("input", function () {
    wirdGezogen = true;
    fortschritt.style.setProperty("--fortschritt", (fortschritt.value / 10) + "%");
    if (steuerung.dauer) {
      zeitJetzt.textContent = videoZeit(fortschritt.value / 1000 * steuerung.dauer());
    }
  });
  fortschritt.addEventListener("change", function () {
    wirdGezogen = false;
    if (steuerung.springe) {
      steuerung.springe(fortschritt.value / 1000 * steuerung.dauer());
    }
  });
  // Tastatur: Leertaste oder k = Abspielen/Pause, f = Vollbild, m = Ton.
  spieler.addEventListener("keydown", function (ereignis) {
    if (ereignis.target.closest(".video-fortschritt")) {
      return;
    }
    if (ereignis.key === " " || ereignis.key === "k") {
      ereignis.preventDefault();
      starte();
    } else if (ereignis.key === "f") {
      schalteVollbild();
    } else if (ereignis.key === "m" && steuerung.stumm) {
      steuerung.stumm(!steuerung.istStumm());
      zeigeZustand();
    }
  });
  // Vollbild für den ganzen Player (damit unsere Leiste sichtbar bleibt).
  function schalteVollbild() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (spieler.requestFullscreen) {
      spieler.requestFullscreen();
    } else if (spieler.querySelector("video") && spieler.querySelector("video").webkitEnterFullscreen) {
      spieler.querySelector("video").webkitEnterFullscreen();   // iPhone: nur das Video selbst
    }
  }
  document.addEventListener("fullscreenchange", function () {
    const aktiv = document.fullscreenElement === spieler;
    spieler.querySelector("[data-aktion='vollbild']").innerHTML = symbol(aktiv ? "vollbildEnde" : "vollbild");
  });
  // Steuerleiste nach 2,5 Sekunden ohne Mausbewegung ausblenden (nur während das Video läuft).
  let ruheZeit = null;
  spieler.addEventListener("pointermove", function () {
    spieler.classList.add("aktiv");
    clearTimeout(ruheZeit);
    ruheZeit = setTimeout(function () {
      spieler.classList.remove("aktiv");
    }, 2500);
  });
}


/* ---------------------------------------------------------------------
   5. AUTOMATISCH: NEUE BILDER UND VIDEOS VORBEREITEN
   Die Seiten zeichnen ihre Inhalte mit JavaScript (app.js). Sobald neue Bilder
   oder Video-Platzhalter im Hauptbereich (<main>) oder im Fenster auftauchen,
   bekommen sie den ©-Kasten bzw. den eigenen Player.
   --------------------------------------------------------------------- */
function bereiteMedienVor(behaelter) {
  if (!behaelter) {
    return;
  }
  bereiteVideosVor(behaelter);
  bereiteBilderVor(behaelter, { vergroessern: true });
}

(function beobachteSeite() {
  const bereiche = [document.querySelector("main"), document.querySelector("[data-modal-body]")].filter(Boolean);
  let geplant = false;
  function spaeterVorbereiten() {
    if (geplant) {
      return;
    }
    geplant = true;
    // Kurz warten, bis app.js mit dem Zeichnen fertig ist.
    requestAnimationFrame(function () {
      geplant = false;
      bereiche.forEach(bereiteMedienVor);
    });
  }
  bereiche.forEach(function (bereich) {
    new MutationObserver(spaeterVorbereiten).observe(bereich, { childList: true, subtree: true });
  });
  spaeterVorbereiten();
})();
