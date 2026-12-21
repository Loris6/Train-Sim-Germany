/* =====================================================================
   assistent.js – DER TSG-ASSISTENT (Fenster unten rechts)

   Der rote Sprechblasen-Knopf unten rechts (.hilfe-knopf) und jeder Link mit
   data-assistent-oeffnen öffnen das Chat-Fenster (Aufbau wie OTTO bei der MVB).

   WER DENKT?
     Die Antworten kommen aus assets/ki/assistent.py – also aus PYTHON.
     Damit Python im Browser läuft, lädt diese Datei beim ersten Öffnen
     „Pyodide“ (Python für den Browser, von cdn.jsdelivr.net).
     Diese Datei hier zeigt nur das Fenster an, schickt die Nachricht an
     Python und führt aus, was Python zurückgibt (Seite öffnen, Feedback senden …).

   LEGENDE
     1. Einstellungen
     2. Gespräch merken (bleibt beim Seitenwechsel erhalten)
     3. Fenster bauen, öffnen und schließen
     4. Nachrichten anzeigen (Buchstabe für Buchstabe, wie OTTO)
     5. Python starten (Pyodide) und fragen
     6. Aktionen ausführen (Seite, Darstellung, Sprache, Feedback)
     7. Klicks und Eingabe
   ===================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     1. EINSTELLUNGEN
     --------------------------------------------------------------------- */
  // Woher Pyodide kommt. In config.js kann man mit „pyodide: '…/'“ eine andere Adresse eintragen.
  const CFG = window.TSG_CONFIG || {};
  const PYODIDE_ADRESSE = CFG.pyodide || 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
  // Das Python-„Gehirn“ des Assistenten
  const PYTHON_DATEI = 'assets/ki/assistent.py';
  const SPEICHER = 'tsg-assistent-gespraech';

  /* ---------------------------------------------------------------------
     2. GESPRÄCH MERKEN
     sessionStorage gilt, solange der Tab offen ist – wechselt man die Seite,
     geht das Gespräch weiter.
     Eine Nachricht: { von: 'assistent' | 'du', text, liste, knoepfe }
     --------------------------------------------------------------------- */
  let gespraech = { offen: false, nachrichten: [], zustand: {}, vorschlaege: [] };
  try {
    const gespeichert = JSON.parse(sessionStorage.getItem(SPEICHER) || 'null');
    if (gespeichert && Array.isArray(gespeichert.nachrichten)) gespraech = gespeichert;
  } catch (e) { /* privater Modus: ohne Gedächtnis */ }

  function merken() {
    try {
      gespraech.nachrichten = gespraech.nachrichten.slice(-40);
      sessionStorage.setItem(SPEICHER, JSON.stringify(gespraech));
    } catch (e) { /* nichts zu tun */ }
  }

  // Text sicher machen: < und > werden nicht als HTML gelesen.
  const sicher = (text) => String(text == null ? '' : text).replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
  const sym = (name) => (window.symbol ? window.symbol(name) : '');
  // Nur Links auf eigene Seiten oder https erlauben
  const sichererLink = (link) => (/^(https:\/\/|[a-z0-9-]+\.html)/i.test(String(link || '')) ? String(link) : 'index.html');

  /* ---------------------------------------------------------------------
     3. FENSTER BAUEN, ÖFFNEN UND SCHLIESSEN
     --------------------------------------------------------------------- */
  function fensterBauen() {
    const fenster = document.createElement('section');
    fenster.className = 'assistent-fenster';
    fenster.id = 'assistent';
    fenster.setAttribute('role', 'dialog');
    fenster.setAttribute('aria-label', 'TSG-Assistent');
    fenster.hidden = true;
    fenster.innerHTML = `
      <header class="assistent-kopf">
        <span class="assistent-bild" aria-hidden="true">${sym('funkeln')}</span>
        <div class="assistent-name"><strong>TSG-Assistent</strong><span>Infos, Fragen und Feedback</span></div>
        <button class="symbol-knopf" type="button" data-assistent="neu" aria-label="Neues Gespräch" title="Neues Gespräch">${sym('neuLaden')}</button>
        <button class="symbol-knopf" type="button" data-assistent="schliessen" aria-label="Schließen">${sym('schliessen')}</button>
      </header>
      <div class="assistent-verlauf" aria-live="polite"></div>
      <div class="assistent-vorschlaege" hidden></div>
      <form class="assistent-eingabe" autocomplete="off">
        <div class="assistent-eingabe-feld">
          <input class="assistent-text-eingabe" type="text" placeholder="Frag den Assistenten …" aria-label="Nachricht an den Assistenten" maxlength="500" enterkeyhint="send">
          <button class="assistent-symbol-knopf assistent-senden" type="submit" aria-label="Senden">${sym('senden')}</button>
        </div>
      </form>`;
    document.body.appendChild(fenster);
    return fenster;
  }
  const fenster = () => document.querySelector('#assistent') || fensterBauen();

  async function oeffnen() {
    const f = fenster();
    f.hidden = false;
    document.body.classList.add('assistent-offen');
    gespraech.offen = true;
    merken();
    const verlauf = f.querySelector('.assistent-verlauf');
    // Gespräch von der letzten Seite wieder anzeigen (ohne Animation)
    if (!verlauf.children.length) gespraech.nachrichten.forEach((n) => zeigeNachricht(n, false));
    zeigeVorschlaege();
    nachUnten();
    setTimeout(() => f.querySelector('.assistent-text-eingabe').focus(), 50);
    // Erstes Öffnen: Begrüßung von Python
    if (!gespraech.nachrichten.length) {
      const antwort = await frage(null);
      if (antwort) verarbeite(antwort);
    }
  }

  function schliessen() {
    const f = document.querySelector('#assistent');
    if (f) f.hidden = true;
    document.body.classList.remove('assistent-offen');
    gespraech.offen = false;
    merken();
  }

  function neuesGespraech() {
    gespraech = { offen: true, nachrichten: [], zustand: {}, vorschlaege: [] };
    fenster().querySelector('.assistent-verlauf').innerHTML = '';
    merken();
    oeffnen();
  }

  /* ---------------------------------------------------------------------
     4. NACHRICHTEN ANZEIGEN
     Assistent: der Text erscheint Buchstabe für Buchstabe (jeder Buchstabe
     blendet schnell ein, einer nach dem anderen – genau wie OTTO bei der MVB).
     Danach erscheint der Zusatz (Liste und Knöpfe).
     Du: dein Text in einer Box mit leichten Rundungen.
     --------------------------------------------------------------------- */
  function nachUnten() {
    const verlauf = document.querySelector('#assistent .assistent-verlauf');
    if (verlauf) verlauf.scrollTop = verlauf.scrollHeight;
  }

  // Wartet die angegebene Zeit (für „await warte(300)“)
  const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

  // Liste und Knöpfe unter einer Antwort (HTML)
  function zusatzHtml(n) {
    // Liste: Zeilen mit Titel, kleiner Zeile und Pfeil (Link oder neue Frage)
    const liste = (n.liste || []).length ? `<ul class="assistent-liste">${n.liste.map((z) => {
      const inhalt = `<span class="assistent-zeile-text">${sicher(z.titel)}${z.klein ? `<small>${sicher(z.klein)}</small>` : ''}</span>${sym('pfeil')}`;
      return z.link ? `<li><a href="${sicher(sichererLink(z.link))}"${/^https:/.test(z.link) ? ' target="_blank" rel="noopener"' : ''}>${inhalt}</a></li>`
        : `<li><button type="button" data-assistent-frage="${sicher(z.frage || z.titel)}">${inhalt}</button></li>`;
    }).join('')}</ul>` : '';
    // Knöpfe: Link (öffnet Seite) oder Frage (wird als Nachricht geschickt). Der erste ist rot.
    const knoepfe = (n.knoepfe || []).length ? `<div class="assistent-knoepfe">${n.knoepfe.map((k, i) => (k.link
      ? `<a class="knopf${i === 0 ? ' knopf-rot' : ''} knopf-klein" href="${sicher(sichererLink(k.link))}"${/^https:/.test(k.link) ? ' target="_blank" rel="noopener"' : ''}>${sicher(k.text)}</a>`
      : `<button class="knopf${i === 0 ? ' knopf-rot' : ''} knopf-klein" type="button" data-assistent-frage="${sicher(k.frage || k.text)}">${sicher(k.text)}</button>`)).join('')}</div>` : '';
    return liste + knoepfe;
  }

  // Zeigt eine Nachricht. animiert = true: Buchstabe für Buchstabe.
  // Gibt ein Promise zurück, das fertig ist, wenn die Animation vorbei ist.
  function zeigeNachricht(n, animiert) {
    const verlauf = fenster().querySelector('.assistent-verlauf');
    const zeile = document.createElement('div');
    zeile.className = `assistent-nachricht von-${n.von}`;
    verlauf.appendChild(zeile);

    // Du: einfache Box
    if (n.von === 'du') {
      zeile.innerHTML = `<div class="assistent-du-box">${sicher(n.text)}</div>`;
      nachUnten();
      return Promise.resolve();
    }

    // Assistent: Text + Zusatz
    const zusatz = zusatzHtml(n);
    zeile.innerHTML = `<p class="assistent-text"></p>${zusatz ? `<div class="assistent-zusatz">${zusatz}</div>` : ''}`;
    const textFeld = zeile.querySelector('.assistent-text');
    const zusatzFeld = zeile.querySelector('.assistent-zusatz');
    const fertigerText = sicher(n.text).replace(/\n/g, '<br>');
    // Ohne Animation (oder im Betriebssystem ist „Bewegung reduzieren“ an): sofort alles zeigen
    if (!animiert || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      textFeld.innerHTML = fertigerText;
      if (zusatzFeld) zusatzFeld.classList.add('sichtbar');
      nachUnten();
      return Promise.resolve();
    }
    // Jeden Buchstaben in ein eigenes <span> mit Verzögerung packen
    const buchstaben = Array.from(String(n.text || ''));
    // Lange Texte etwas schneller, damit niemand warten muss (höchstens ca. 2,5 Sekunden)
    const abstand = Math.min(16, 2500 / Math.max(1, buchstaben.length));
    textFeld.innerHTML = buchstaben.map((zeichen, stelle) => {
      if (zeichen === '\n') return '<br>';
      // style="animation-delay" verschiebt den Start jedes Buchstabens (style.css Abschnitt 27)
      return `<span class="assistent-buchstabe" style="animation-delay:${Math.round(stelle * abstand)}ms">${sicher(zeichen)}</span>`;
    }).join('');
    nachUnten();
    // Während der Animation mitscrollen
    const scrollen = setInterval(nachUnten, 120);
    return warte(buchstaben.length * abstand + 180).then(() => {
      clearInterval(scrollen);
      // Aufräumen: die vielen <span> durch normalen Text ersetzen
      textFeld.innerHTML = fertigerText;
      if (zusatzFeld) zusatzFeld.classList.add('sichtbar');
      nachUnten();
    });
  }

  function zeigeVorschlaege() {
    const box = fenster().querySelector('.assistent-vorschlaege');
    const liste = gespraech.vorschlaege || [];
    box.hidden = !liste.length;
    box.innerHTML = liste.map((v) => `<button class="knopf knopf-klein" type="button" data-assistent-frage="${sicher(v)}">${sicher(v)}</button>`).join('');
  }

  // „Assistent schreibt …“ (drei hüpfende Punkte, wie bei OTTO), solange die Antwort lädt
  function zeigeSchreibt(an) {
    const verlauf = fenster().querySelector('.assistent-verlauf');
    let punkte = verlauf.querySelector('.assistent-schreibt');
    if (an && !punkte) {
      punkte = document.createElement('div');
      punkte.className = 'assistent-nachricht von-assistent assistent-schreibt';
      punkte.innerHTML = '<span></span><span></span><span></span><span class="nur-fuer-bildschirmleser">Der Assistent schreibt …</span>';
      verlauf.appendChild(punkte);
      nachUnten();
    } else if (!an && punkte) punkte.remove();
  }

  /* ---------------------------------------------------------------------
     5. PYTHON STARTEN (PYODIDE) UND FRAGEN
     --------------------------------------------------------------------- */
  let pythonStart = null;   // Promise: fertig, wenn Python bereit ist

  function skriptLaden(adresse) {
    return new Promise((fertig, fehler) => {
      const s = document.createElement('script');
      s.src = adresse;
      s.onload = fertig;
      s.onerror = fehler;
      document.head.appendChild(s);
    });
  }

  function pythonBereit() {
    if (!pythonStart) {
      pythonStart = (async () => {
        if (!window.loadPyodide) await skriptLaden(`${PYODIDE_ADRESSE}pyodide.js`);
        const py = await window.loadPyodide({ indexURL: PYODIDE_ADRESSE });
        const code = await (await fetch(PYTHON_DATEI, { cache: 'no-cache' })).text();
        py.runPython(code);
        return py;
      })();
      // Klappt es nicht (z. B. offline), beim nächsten Mal neu versuchen
      pythonStart.catch(() => { pythonStart = null; });
    }
    return pythonStart;
  }

  // Daten der Seite für Python (aus app.js)
  const kontext = () => (window.TSG_ASSISTENT ? window.TSG_ASSISTENT.kontext() : {});

  // Fragt Python. nachricht = null → Begrüßung. Gibt die Antwort (Objekt) zurück.
  async function frage(nachricht) {
    zeigeSchreibt(true);
    try {
      const py = await pythonBereit();
      const k = JSON.stringify(kontext());
      const text = nachricht === null
        ? py.globals.get('begruessung')(k)
        : py.globals.get('antworte')(nachricht, k, JSON.stringify(gespraech.zustand || {}));
      return JSON.parse(text);
    } catch (e) {
      return {
        text: 'Der Assistent konnte gerade nicht starten (keine Verbindung?). Bis dahin helfen dir diese Seiten:',
        liste: [{ titel: 'Häufige Fragen', link: 'faq.html' }, { titel: 'Trainings', link: 'trainings.html' }, { titel: 'Neuigkeiten', link: 'neuigkeiten.html' }],
        vorschlaege: [], zustand: gespraech.zustand,
      };
    } finally {
      zeigeSchreibt(false);
    }
  }

  // Antwort von Python anzeigen (Buchstabe für Buchstabe), merken und Aktion ausführen
  async function verarbeite(antwort) {
    const n = { von: 'assistent', text: antwort.text, liste: antwort.liste || [], knoepfe: antwort.knoepfe || [] };
    gespraech.nachrichten.push(n);
    gespraech.zustand = antwort.zustand || {};
    gespraech.vorschlaege = antwort.vorschlaege || [];
    merken();
    await zeigeNachricht(n, true);
    // Vorschläge erst, wenn der Text fertig getippt ist
    zeigeVorschlaege();
    if (antwort.aktion) ausfuehren(antwort.aktion);
  }

  async function senden(text) {
    const nachricht = String(text || '').trim();
    if (!nachricht) return;
    const n = { von: 'du', text: nachricht };
    gespraech.nachrichten.push(n);
    gespraech.vorschlaege = [];
    merken();
    zeigeNachricht(n, false);
    zeigeVorschlaege();
    await verarbeite(await frage(nachricht));
  }

  /* ---------------------------------------------------------------------
     6. AKTIONEN AUSFÜHREN
     --------------------------------------------------------------------- */
  async function ausfuehren(aktion) {
    const app = window.TSG_ASSISTENT;
    if (aktion.gehe) {
      if (app) app.gehe(aktion.gehe); else location.href = sichererLink(aktion.gehe);
    } else if (aktion.thema && app) app.thema(aktion.thema);
    else if (aktion.sprache && app) app.sprache(aktion.sprache);
    else if (aktion.feedback) await feedbackSenden(aktion.feedback);
  }

  // Feedback, Fehler, Ideen und Fragen ans Backend schicken (das leitet sie an den Discord-Kanal des Teams weiter)
  async function feedbackSenden({ art, text }) {
    const app = window.TSG_ASSISTENT;
    const api = app && app.api;
    const melde = (inhalt) => verarbeite({ text: inhalt, vorschlaege: ['Nächste Trainings', 'Was gibt es Neues?'] });
    if (!api) { melde('Der Server der App ist gerade nicht verbunden. Schreib uns bitte auf Discord.'); return; }
    try {
      const kopf = { 'Content-Type': 'application/json' };
      const sitzung = app.sitzung && app.sitzung();
      if (sitzung) kopf.Authorization = `Bearer ${sitzung}`;
      const res = await fetch(`${api}/api/feedback`, {
        method: 'POST', headers: kopf,
        body: JSON.stringify({ art, text, seite: location.pathname.split('/').pop() || 'index.html' }),
      });
      if (res.status === 429) melde('Du hast gerade schon einiges geschickt. Bitte versuch es in ein paar Minuten noch einmal.');
      else if (!res.ok) melde('Das hat leider nicht geklappt. Schreib uns bitte auf Discord.');
      else melde('Danke! Deine Nachricht ist beim Team angekommen.');
    } catch (e) {
      melde('Keine Verbindung. Bitte versuch es später noch einmal.');
    }
  }

  /* ---------------------------------------------------------------------
     7. KLICKS UND EINGABE
     --------------------------------------------------------------------- */
  document.addEventListener('click', (e) => {
    const oeffner = e.target.closest('[data-assistent-oeffnen]');
    if (oeffner) {
      e.preventDefault();
      const f = document.querySelector('#assistent');
      if (f && !f.hidden && oeffner.classList.contains('hilfe-knopf')) schliessen(); else oeffnen();
      return;
    }
    const knopf = e.target.closest('[data-assistent]');
    if (knopf) {
      if (knopf.dataset.assistent === 'schliessen') schliessen();
      if (knopf.dataset.assistent === 'neu') neuesGespraech();
      return;
    }
    const frageKnopf = e.target.closest('[data-assistent-frage]');
    if (frageKnopf) senden(frageKnopf.dataset.assistentFrage);
  });

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('.assistent-eingabe');
    if (!form) return;
    e.preventDefault();
    const eingabe = form.querySelector('.assistent-text-eingabe');
    const text = eingabe.value;
    eingabe.value = '';
    senden(text);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('assistent-offen')) schliessen();
  });

  // War das Fenster auf der letzten Seite offen? Dann gleich wieder öffnen.
  if (gespraech.offen) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', oeffnen); else oeffnen();
  }
})();
