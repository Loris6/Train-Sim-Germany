/*
 * Train Sim Germany – Wo findet ein Training statt, und wer darf hinein?
 *
 * SO LÄUFT ES AB
 *   1. Ein Supervisor erstellt auf der Webseite ein Training. Er ist automatisch die Leitung (hostId).
 *   2. Jeder Server im Spiel meldet über /api/game/sync, in welchem Ort (placeId) er läuft und ob das
 *      das Hauptspiel ist (main = true) oder ein Sub-Game (main = false).
 *   3. Ort des Trainings = das Sub-Game, in dem die Leitung gerade ist. Ist die Leitung im Hauptspiel
 *      oder offline, gilt der zuletzt bekannte Ort. Gibt es noch keinen, heißt es „Ort folgt“.
 *   4. „Beitreten“ auf der Webseite startet immer das HAUPTSPIEL mit der Trainings-ID (launchData).
 *      Der Server im Hauptspiel fragt hier nach (/api/game/training/zugang) und bekommt nur dann
 *      ein Einlass-Ticket, wenn der Spieler wirklich dabei sein darf. Danach teleportiert er ihn.
 *   5. Im Sub-Game prüft der Server das Ticket (/api/game/training/einlass). Ein Ticket gilt nur
 *      für genau diesen Spieler, nur 5 Minuten und nur einmal – gefälschte Teleport-Daten nützen nichts.
 *
 * WER DARF HINEIN?
 *   • die Leitung (wer das Training erstellt hat)
 *   • die eingetragenen Supervisors (Roblox-Namen)
 *   • Spieler, deren nächster Rang genau dieser Trainings-Rang ist UND die die Theorie bestanden haben
 *     – solange Plätze frei sind (wer schon einen Platz hat, behält ihn)
 *   Immer nur im Zeitfenster: 15 Minuten vor Beginn bis zum Ende.
 *
 * GESPEICHERT
 *   tort:<trainingId>     zuletzt bekannter Ort { placeId, jobId, name, at }
 *   tplatz:<trainingId>   [userId, …] wer einen Platz hat
 *   tticket:<ticket>      { userId, trainingId, placeId } – 5 Minuten gültig, nur einmal
 */
import { randomKey, clip } from './lib.js';
import { RANKS } from './ranks.js';
import { kuerzelVon, stufeFuer } from './theory.js';

const VORHER_MS = 15 * 60000; // Server öffnet 15 Minuten vor Beginn
const FRISCH_MS = 3 * 60000; // ein Server gilt als „läuft“, wenn er sich in den letzten 3 Minuten gemeldet hat
const TICKET_S = 5 * 60; // Ticket gilt 5 Minuten

const gleich = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

// Titel kommt immer aus dem Rang – niemand kann ihn selbst wählen
export const trainingsTitel = (type) => `${type} Training`;

// Wo ist ein Spieler gerade? → { placeId, jobId, main } oder null
async function serverVon(store, userId) {
  const alle = (await store.get('game:servers')) || {};
  const t = Date.now();
  for (const [jobId, s] of Object.entries(alle)) {
    if (t - s.at > FRISCH_MS) continue;
    if ((s.online || []).includes(String(userId))) return { jobId, placeId: s.place || null, main: s.main !== false, name: s.placeName || null };
  }
  return null;
}

/*
 * Ort eines Trainings (für Webseite und Spiel)
 *   status: 'subgame'  – Leitung ist gerade im Sub-Game (live)
 *           'zuletzt'  – Leitung ist nicht im Sub-Game, wir nehmen den letzten bekannten Ort
 *           'folgt'    – noch kein Ort bekannt (Leitung war noch in keinem Sub-Game)
 */
export async function ortVon(store, training) {
  const jetzt = await serverVon(store, training.hostId);
  if (jetzt && !jetzt.main && jetzt.placeId) {
    const ort = { placeId: jetzt.placeId, jobId: jetzt.jobId, name: jetzt.name, at: Date.now() };
    const alt = await store.get(`tort:${training.id}`);
    // Nur schreiben, wenn sich etwas geändert hat (spart Speicherzugriffe)
    if (!alt || alt.jobId !== ort.jobId || Date.now() - alt.at > 60000) await store.put(`tort:${training.id}`, ort, { ttl: 2 * 86400 });
    return { status: 'subgame', ...ort, leitungOnline: true };
  }
  const alt = await store.get(`tort:${training.id}`);
  if (alt) return { status: 'zuletzt', ...alt, leitungOnline: !!jetzt };
  return { status: 'folgt', leitungOnline: !!jetzt };
}

// Ort für die Webseite: ohne jobId (die braucht nur das Spiel)
export async function ortFuerWebseite(store, training) {
  const o = await ortVon(store, training);
  return { status: o.status, name: o.name || null, leitungOnline: o.leitungOnline };
}

// Darf dieser Spieler in dieses Training? → { ok, rolle, grund }
async function darfHinein(store, training, spieler) {
  const t = Date.now();
  if (t < training.start - VORHER_MS) return { ok: false, grund: 'zu_frueh' };
  if (t > training.start + training.dur * 60000) return { ok: false, grund: 'vorbei' };
  if (String(training.hostId) === String(spieler.userId)) return { ok: true, rolle: 'leitung' };
  if ((training.helpers || []).some((n) => gleich(n, spieler.name))) return { ok: true, rolle: 'helfer' };

  // Teilnehmer: der nächste Rang muss genau der Trainings-Rang sein
  const stufe = stufeFuer(kuerzelVon(spieler.rang));
  if (!stufe || stufe.ziel !== kuerzelVon(training.type)) return { ok: false, grund: 'falscher_rang' };
  // … und die Theorie für diesen Rang muss bestanden sein
  const theorie = (await store.get(`theory:${spieler.userId}`)) || {};
  const s = (theorie.stufen || {})[stufe.ziel] || {};
  if (!s.bestanden) return { ok: false, grund: 'theorie_fehlt' };

  // Platz vergeben (wer schon einen hat, behält ihn)
  const plaetze = (await store.get(`tplatz:${training.id}`)) || [];
  if (!plaetze.includes(String(spieler.userId))) {
    if (plaetze.length >= training.slots) return { ok: false, grund: 'voll' };
    plaetze.push(String(spieler.userId));
    await store.put(`tplatz:${training.id}`, plaetze, { ttl: 2 * 86400 });
  }
  return { ok: true, rolle: 'teilnehmer' };
}

// Spieler-Angaben vom Spiel säubern (das Spiel ist über GAME_API_KEY angemeldet)
function spielerAus(body) {
  const userId = String(body.userId || '');
  if (!/^\d{1,20}$/.test(userId)) return null;
  const name = /^[A-Za-z0-9_]{2,20}$/.test(body.name || '') ? body.name : '';
  const rang = RANKS.some(([n, k]) => n === body.rang || k === body.rang) ? body.rang : 'Guest';
  return { userId, name, rang };
}
async function trainingVon(store, id) {
  if (!/^[\w-]{4,20}$/.test(String(id || ''))) return null;
  const liste = (await store.get('content:trainings')) || [];
  return liste.find((x) => x.id === id) || null;
}

/*
 * Hauptspiel fragt: Darf <userId> in Training <trainingId>? Wenn ja: Ort + Ticket.
 * body = { userId, name, rang, trainingId }
 */
export async function trainingZugang(store, body) {
  const spieler = spielerAus(body);
  if (!spieler) return { ok: false, grund: 'spieler_unbekannt' };
  const training = await trainingVon(store, body.trainingId);
  if (!training) return { ok: false, grund: 'training_unbekannt' };
  const titel = trainingsTitel(training.type);
  const recht = await darfHinein(store, training, spieler);
  if (!recht.ok) return { ok: false, grund: recht.grund, titel };
  const ort = await ortVon(store, training);
  // Die Leitung selbst geht ohne Ort weiter (sie bestimmt den Ort ja erst)
  if (ort.status === 'folgt') return { ok: false, grund: recht.rolle === 'leitung' ? 'leitung_waehlt_ort' : 'ort_folgt', titel, rolle: recht.rolle };
  const ticket = randomKey(18);
  await store.put(`tticket:${ticket}`, { userId: spieler.userId, trainingId: training.id, placeId: ort.placeId }, { ttl: TICKET_S });
  return {
    ok: true, titel, rolle: recht.rolle, ticket,
    ort: { placeId: ort.placeId, jobId: ort.status === 'subgame' ? ort.jobId : null, name: ort.name || null },
  };
}

/*
 * Sub-Game fragt bei der Ankunft: Ist das Ticket echt?
 * body = { userId, name, rang, ticket, placeId }
 * Ohne Ticket: nur Leitung und Supervisors eines laufenden Trainings dürfen bleiben.
 */
export async function trainingEinlass(store, body) {
  const spieler = spielerAus(body);
  if (!spieler) return { ok: false, grund: 'spieler_unbekannt' };
  const ticket = String(body.ticket || '');
  if (ticket) {
    if (!/^[\w-]{10,40}$/.test(ticket)) return { ok: false, grund: 'ticket_ungueltig' };
    const rec = await store.get(`tticket:${ticket}`);
    if (!rec) return { ok: false, grund: 'ticket_abgelaufen' };
    if (rec.userId !== spieler.userId) return { ok: false, grund: 'ticket_fremd' };
    await store.delete(`tticket:${ticket}`); // nur einmal benutzbar
    if (body.placeId && rec.placeId && String(rec.placeId) !== String(body.placeId)) return { ok: false, grund: 'falscher_ort' };
    const training = await trainingVon(store, rec.trainingId);
    if (!training) return { ok: false, grund: 'training_unbekannt' };
    return { ok: true, trainingId: training.id, titel: trainingsTitel(training.type) };
  }
  // Ohne Ticket: Leitung oder Supervisor eines Trainings, das gerade läuft
  const t = Date.now();
  const liste = (await store.get('content:trainings')) || [];
  const laufend = liste.filter((x) => t >= x.start - VORHER_MS && t <= x.start + x.dur * 60000);
  const hit = laufend.find((x) => String(x.hostId) === spieler.userId || (x.helpers || []).some((n) => gleich(n, spieler.name)));
  if (!hit) return { ok: false, grund: 'kein_ticket' };
  return { ok: true, trainingId: hit.id, titel: trainingsTitel(hit.type), rolle: String(hit.hostId) === spieler.userId ? 'leitung' : 'helfer' };
}

// Säubern, was ein Server über seinen Ort meldet (für game.js)
export function ortAusMeldung(sv) {
  const place = Math.round(+sv.placeId);
  return {
    place: Number.isFinite(place) && place > 0 ? place : null,
    main: sv.main !== false,
    placeName: clip(sv.placeName, 60).replace(/[\u0000-\u001f]/g, '').trim() || null,
  };
}
