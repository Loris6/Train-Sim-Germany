/*
 * Train Sim Germany – Theorie für die Trainings (Webseite und Roblox gemeinsam)
 *
 * Die Fragen stehen in fragen.js. Diese Datei mischt sie für jeden Versuch, bewertet die Antworten
 * (mit KI-Prüfung für Text-Antworten) und speichert den Stand – egal, ob jemand auf der Webseite oder
 * im Spiel antwortet. So steht ein Ergebnis aus Roblox sofort auf der Webseite und umgekehrt.
 *
 *   Webseite (angemeldet):
 *     GET  /api/theory            → Status für den nächsten Rang (offen, bestanden, gesperrt bis …)
 *     POST /api/theory/start      → 10 Fragen ohne Lösungen
 *     POST /api/theory/submit     → { id, antworten } → Ergebnis
 *   Spiel (Schlüssel GAME_API_KEY, Antworten auf Englisch):
 *     POST /api/game/theory/<userId>/sync    → { rank, anf, lokal } – Anforderungen und Stand aus dem Spiel abgleichen
 *     POST /api/game/theory/<userId>/start   → { rank } – Fragen für das Menü im Spiel
 *     POST /api/game/theory/<userId>/submit  → { rank, id, antworten }
 *
 * GESPEICHERT
 *   theory:<userId>    { stufen: { QD: { bestanden, prozent, versuche, sperreBis, letzter, quelle } }, anf: { … } }
 *   tquiz:<userId>     der laufende Versuch (welche Fragen, wie gemischt) – 3 Stunden gültig
 *
 * LEGENDE
 *   1. Ränge und Stufen
 *   2. KI-Prüfung für Text- und Zahl-Antworten
 *   3. Stand lesen
 *   4. Versuch starten (Fragen mischen)
 *   5. Antworten bewerten, Sperre setzen
 *   6. Abgleich mit dem Spiel
 */
import { STUFEN, BESTEHEN, SPERRE_MS, FRAGEN_PRO_VERSUCH } from './fragen.js';
import { RANKS } from './ranks.js';
import { randomKey, clip } from './lib.js';

const bad = (msg = 'bad_request', status = 400) => Object.assign(new Error(msg), { status });
const QUIZ_STUNDEN = 3;

/* ---------------------------------------------------------------------
   1. RÄNGE UND STUFEN
   --------------------------------------------------------------------- */
// „Qualified Driver“ → „QD“ (Kürzel kommen so auch vom Spiel)
export function kuerzelVon(rang) {
  const hit = RANKS.find(([name, kurz]) => name === rang || kurz === rang);
  return hit ? hit[1] : 'G';
}
const rangName = (kurz) => (RANKS.find(([, k]) => k === kurz) || ['Guest'])[0];

// Welche Theorie ist für diesen Rang als nächstes dran? (null = alle Trainings geschafft)
export function stufeFuer(kurz) {
  return STUFEN.find((s) => s.von.includes(kurz)) || null;
}

/* ---------------------------------------------------------------------
   2. KI-PRÜFUNG FÜR TEXT- UND ZAHL-ANTWORTEN
   Die KI-Prüfung arbeitet in drei Schritten:
     a) genau: gleiche Antwort (Groß/Klein, Umlaute, Satzzeichen egal)
     b) Tippfehler: fast gleich (Abstand nach Levenshtein, höchstens ~20 % der Buchstaben)
     c) Stichworte: alle nötigen Wörter kommen vor, auch in einem ganzen Satz
   --------------------------------------------------------------------- */
export function normal(text) {
  return String(text || '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

// Wie viele Buchstaben muss man ändern, damit aus a b wird?
function abstand(a, b) {
  const zeile = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let links = i;
    let oben = i - 1;
    for (let j = 1; j <= b.length; j++) {
      const neu = Math.min(zeile[j] + 1, links + 1, oben + (a[i - 1] === b[j - 1] ? 0 : 1));
      oben = zeile[j];
      zeile[j] = neu;
      links = neu;
    }
  }
  return zeile[b.length];
}

// Ergebnis: { richtig, art: 'genau' | 'tippfehler' | 'stichworte' | 'falsch' | 'leer' }
export function kiPruefen(frage, eingabe) {
  const a = normal(clip(eingabe, 300));
  if (!a) return { richtig: false, art: 'leer' };
  if (frage.typ === 'zahl') {
    const zahl = Number((String(eingabe).match(/-?\d+(?:[.,]\d+)?/) || [''])[0].replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(zahl) && Math.abs(zahl - frage.zahl) <= (frage.toleranz || 0)
      ? { richtig: true, art: 'genau' } : { richtig: false, art: 'falsch' };
  }
  const erlaubt = (frage.antworten || []).map(normal);
  if (erlaubt.includes(a)) return { richtig: true, art: 'genau' };
  // Tippfehler: ab 4 Buchstaben ist pro 5 Buchstaben ein Fehler erlaubt
  if (a.length >= 4 && erlaubt.some((r) => abstand(a, r) <= Math.floor(r.length / 5))) return { richtig: true, art: 'tippfehler' };
  // Stichworte: jede Gruppe muss mit mindestens einem Wortanfang vorkommen (auch zusammengeschrieben)
  if (frage.stichworte && frage.stichworte.length) {
    const ohneLeer = a.replace(/ /g, '');
    const passt = frage.stichworte.every((gruppe) => gruppe.some((w) => ohneLeer.includes(normal(w).replace(/ /g, ''))));
    if (passt && a.length <= 120) return { richtig: true, art: 'stichworte' };
  }
  return { richtig: false, art: 'falsch' };
}

/* ---------------------------------------------------------------------
   3. STAND LESEN
   --------------------------------------------------------------------- */
async function laden(store, userId) {
  const rec = await store.get(`theory:${userId}`);
  return rec && typeof rec === 'object' ? { stufen: {}, ...rec } : { stufen: {} };
}

// Status einer Stufe: offen, bestanden oder gesperrt (mit genauer Endzeit)
function statusVon(rec, stufe, t = Date.now()) {
  const s = (rec.stufen || {})[stufe.ziel] || {};
  if (s.bestanden) return { status: 'bestanden', prozent: s.prozent ?? null, am: s.bestanden, versuche: s.versuche || 1, quelle: s.quelle || null };
  if (s.sperreBis && s.sperreBis > t) return { status: 'sperre', prozent: s.prozent ?? null, bis: s.sperreBis, versuche: s.versuche || 1, quelle: s.quelle || null };
  return { status: 'offen', prozent: s.prozent ?? null, versuche: s.versuche || 0, quelle: s.quelle || null };
}

// Anforderungen (XP, Spielzeit, Gruppe …) prüft nur das Spiel – die Webseite zeigt den letzten Stand
function anforderungen(rec, stufe) {
  const anf = rec.anf;
  if (!anf || anf.ziel !== stufe.ziel) return { bekannt: false, ok: false, liste: [] };
  return { bekannt: true, ok: !!anf.ok, liste: anf.liste || [], am: anf.at };
}

export async function theorieStatus(store, userId, rang) {
  const kurz = kuerzelVon(rang);
  const stufe = stufeFuer(kurz);
  if (!stufe) return { fertig: true, rang: kurz };
  const rec = await laden(store, userId);
  return {
    fertig: false, rang: kurz, ziel: stufe.ziel, zielName: stufe.name, grenze: BESTEHEN, sperreTage: SPERRE_MS / 86400000,
    fragen: Math.min(FRAGEN_PRO_VERSUCH, stufe.fragen.length),
    anforderungen: anforderungen(rec, stufe), ...statusVon(rec, stufe),
  };
}

/* ---------------------------------------------------------------------
   4. VERSUCH STARTEN (Fragen mischen)
   --------------------------------------------------------------------- */
function mischen(liste) {
  const a = liste.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Eine Frage so, wie sie angezeigt wird – OHNE Lösung
function fuerAnzeige(frage, reihenfolge, sprache, spiel) {
  const t = (x) => (x && (x[sprache] || x.de)) || '';
  const optionen = frage.typ === 'wahrfalsch'
    ? (sprache === 'en' ? ['True', 'False'] : ['Wahr', 'Falsch'])
    : reihenfolge.map((k) => t(frage.optionen[k - 1]));
  const aus = { typ: frage.typ, text: t(frage.text), punkte: frage.punkte || 1, optionen, einheit: frage.einheit || '' };
  if (!spiel) return aus;
  // Das Spiel kennt nur Auswahl, Mehrfach und Text – die anderen Arten werden dort so angezeigt
  const typSpiel = { auswahl: 'Auswahl', liste: 'Auswahl', wahrfalsch: 'Auswahl', mehrfach: 'Mehrfach', text: 'Text', zahl: 'Text' }[frage.typ];
  const hinweis = { liste: ' (Choose one)', wahrfalsch: ' (True or false?)', zahl: ` (Enter a number${frage.einheit ? ` in ${frage.einheit}` : ''})` }[frage.typ] || '';
  return { Typ: typSpiel, Text: aus.text + hinweis, Punkte: aus.punkte, Optionen: frage.typ === 'text' || frage.typ === 'zahl' ? [] : optionen };
}

export async function theorieStarten(store, userId, rang, { sprache = 'de', quelle = 'web' } = {}) {
  const kurz = kuerzelVon(rang);
  const stufe = stufeFuer(kurz);
  if (!stufe) throw bad('no_theory', 409);
  const rec = await laden(store, userId);
  const st = statusVon(rec, stufe);
  if (st.status !== 'offen') throw bad(st.status === 'sperre' ? 'locked' : 'passed', 409);
  if (quelle === 'web' && !anforderungen(rec, stufe).ok) throw bad('requirements', 409);
  // Laufenden Versuch weiter nutzen (neu laden mischt nicht neu – so kann niemand „durchprobieren“)
  let quiz = await store.get(`tquiz:${userId}`);
  if (!quiz || quiz.ziel !== stufe.ziel || Date.now() - quiz.at > QUIZ_STUNDEN * 3600000) {
    const auswahl = mischen(stufe.fragen).slice(0, FRAGEN_PRO_VERSUCH);
    quiz = {
      id: randomKey(9), ziel: stufe.ziel, at: Date.now(),
      fragen: auswahl.map((f) => ({ id: f.id, reihenfolge: f.optionen && f.typ !== 'wahrfalsch' ? mischen(f.optionen.map((_, i) => i + 1)) : [] })),
    };
    await store.put(`tquiz:${userId}`, quiz, { ttl: QUIZ_STUNDEN * 3600 });
  }
  const spiel = quelle === 'roblox';
  const fragen = quiz.fragen.map((q) => {
    const f = stufe.fragen.find((x) => x.id === q.id);
    return f ? fuerAnzeige(f, q.reihenfolge, sprache, spiel) : null;
  }).filter(Boolean);
  return { id: quiz.id, ziel: stufe.ziel, zielName: stufe.name, grenze: BESTEHEN, fragen };
}

/* ---------------------------------------------------------------------
   5. ANTWORTEN BEWERTEN, SPERRE SETZEN
   antworten: { "1": 2, "2": [1, 3], "3": "Bremsprobe" } – Nummern wie angezeigt (ab 1)
   --------------------------------------------------------------------- */
function pruefeFrage(frage, reihenfolge, antwort) {
  if (frage.typ === 'text' || frage.typ === 'zahl') return kiPruefen(frage, typeof antwort === 'string' || typeof antwort === 'number' ? String(antwort) : '');
  if (frage.typ === 'wahrfalsch') {
    const k = Number(antwort);
    return { richtig: (k === 1 && frage.richtig === true) || (k === 2 && frage.richtig === false), art: 'auswahl' };
  }
  // Angezeigte Nummer → Nummer im Katalog
  const original = (k) => reihenfolge[Number(k) - 1];
  if (frage.typ === 'mehrfach') {
    const gewaehlt = new Set((Array.isArray(antwort) ? antwort : []).slice(0, 10).map(original).filter(Boolean));
    const soll = new Set(frage.richtig);
    const richtig = gewaehlt.size === soll.size && [...soll].every((k) => gewaehlt.has(k));
    return { richtig, art: 'auswahl' };
  }
  return { richtig: original(antwort) === frage.richtig, art: 'auswahl' };
}

export async function theorieAbsenden(store, userId, rang, body, quelle = 'web') {
  const kurz = kuerzelVon(rang);
  const stufe = stufeFuer(kurz);
  if (!stufe) throw bad('no_theory', 409);
  const quiz = await store.get(`tquiz:${userId}`);
  if (!quiz || quiz.id !== clip(body.id, 20) || quiz.ziel !== stufe.ziel) throw bad('quiz_changed', 409);
  const rec = await laden(store, userId);
  const vorher = statusVon(rec, stufe);
  if (vorher.status !== 'offen') throw bad(vorher.status === 'sperre' ? 'locked' : 'passed', 409);
  const antworten = body.antworten && typeof body.antworten === 'object' ? body.antworten : {};
  let punkte = 0;
  let max = 0;
  const ergebnis = quiz.fragen.map((q, i) => {
    const f = stufe.fragen.find((x) => x.id === q.id);
    if (!f) return null;
    const gewicht = f.punkte || 1;
    max += gewicht;
    const p = pruefeFrage(f, q.reihenfolge, antworten[String(i + 1)]);
    if (p.richtig) punkte += gewicht;
    // Zurück an die Webseite: nur richtig/falsch und was die KI erkannt hat – keine Lösungen
    return { nr: i + 1, richtig: p.richtig, ki: f.typ === 'text' || f.typ === 'zahl' ? p.art : null };
  }).filter(Boolean);
  const anteil = max ? punkte / max : 0;
  const prozent = Math.round(anteil * 100);
  // Zeitpunkt des Absendens – genau ab dieser Millisekunde laufen bei „nicht bestanden“ die 4 Tage
  const t = Date.now();
  const alt = rec.stufen[stufe.ziel] || {};
  const versuche = (alt.versuche || 0) + 1;
  const bestanden = anteil + 1e-9 >= BESTEHEN;
  rec.stufen[stufe.ziel] = bestanden
    ? { bestanden: t, prozent, versuche, letzter: t, quelle }
    : { sperreBis: t + SPERRE_MS, prozent, versuche, letzter: t, quelle };
  await store.put(`theory:${userId}`, rec);
  await store.delete(`tquiz:${userId}`);
  return { bestanden, prozent, punkte, max, grenze: BESTEHEN, abgesendet: t, bis: bestanden ? null : t + SPERRE_MS, fragen: ergebnis, ziel: stufe.ziel, zielName: stufe.name };
}

/* ---------------------------------------------------------------------
   6. ABGLEICH MIT DEM SPIEL
   Das Spiel schickt: rank (Kürzel), anf (Anforderungen) und lokal (Stand aus dem DataStore, Zeiten in Sekunden).
   Zurück kommt der gemeinsame Stand – ebenfalls in Sekunden, wie Roblox (os.time) es braucht.
   --------------------------------------------------------------------- */
export async function spielAbgleich(store, userId, body) {
  const rec = await laden(store, userId);
  let geaendert = false;
  // Anforderungen aus dem Spiel merken (nur die Liste für die Anzeige auf der Webseite)
  if (body.anf && typeof body.anf === 'object' && stufeFuer(kuerzelVon(clip(body.rank, 8)))) {
    const liste = (Array.isArray(body.anf.liste) ? body.anf.liste : []).slice(0, 12)
      .map((a) => ({ text: clip(a.text, 120), ok: a.ok === true, anzeige: a.anzeige ? clip(a.anzeige, 40) : null }));
    const neu = { ziel: clip(body.anf.ziel, 8), ok: body.anf.ok === true, liste, at: Date.now() };
    if (JSON.stringify({ ...rec.anf, at: 0 }) !== JSON.stringify({ ...neu, at: 0 }) || !rec.anf || Date.now() - rec.anf.at > 600000) {
      rec.anf = neu;
      geaendert = true;
    }
  }
  // Stand aus dem Spiel übernehmen, wenn er neuer bzw. weiter ist
  const lokal = body.lokal && typeof body.lokal === 'object' ? body.lokal : {};
  STUFEN.forEach(({ ziel }) => {
    const l = lokal[ziel];
    if (!l || typeof l !== 'object') return;
    const r = rec.stufen[ziel] || {};
    if (l.Bestanden && !r.bestanden) {
      rec.stufen[ziel] = { bestanden: Number(l.Bestanden) * 1000, prozent: Number(l.Prozent) || null, versuche: Number(l.Versuche) || 1, letzter: Number(l.Bestanden) * 1000, quelle: 'roblox' };
      geaendert = true;
    } else if (!r.bestanden && !l.Bestanden && l.GesperrtBis && Number(l.GesperrtBis) * 1000 > (r.sperreBis || 0)) {
      rec.stufen[ziel] = { sperreBis: Number(l.GesperrtBis) * 1000, prozent: Number(l.Prozent) || null, versuche: Number(l.Versuche) || 1, letzter: Date.now(), quelle: 'roblox' };
      geaendert = true;
    }
  });
  if (geaendert) await store.put(`theory:${userId}`, rec);
  const aus = {};
  Object.entries(rec.stufen).forEach(([ziel, s]) => {
    aus[ziel] = s.bestanden
      ? { Bestanden: Math.floor(s.bestanden / 1000), Prozent: s.prozent, Versuche: s.versuche, Quelle: s.quelle }
      : { GesperrtBis: s.sperreBis ? Math.ceil(s.sperreBis / 1000) : null, Prozent: s.prozent, Versuche: s.versuche, Quelle: s.quelle };
  });
  return { stufen: aus, rang: rangName(kuerzelVon(clip(body.rank, 8))) };
}
