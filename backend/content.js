/*
 * Train Sim Germany – Inhalte aus der App: Trainings, Neuigkeiten, Bilder, Stellen (offen/geschlossen)
 *
 *   content:trainings  → [{ id, type, title, start, dur, slots, text, helpers, host, hostName, hostAvatar, hostId }]
 *                         title  = immer „<Rang> Training“ (z. B. „Qualified Driver Training“) – niemand wählt ihn selbst
 *                         host…  = wer das Training erstellt hat, ist automatisch die Leitung
 *                         helpers = Roblox-Namen der Supervisors (bis zu 6)
 *                         Ort    = kommt NICHT aus dem Formular, sondern aus dem Spiel (siehe trainingsort.js)
 *   content:news       → [{ id, date, edited, cat, tag, title, text, media, buttons, author, authorId }]   cat: siehe NEWS_CATS
 *   content:jobs       → { <stelle>: { open, from, to, limit, received, note, urgent, closedAt, openedAt, updatedBy, log } }
 *   media:<id>         → { type, data }   (Bilder für Neuigkeiten, als Base64)
 */
import { b64u, fromB64u, randomKey, clip } from './lib.js';
import { TRAINING_RANKS } from './ranks.js';
import { trainingsTitel, ortFuerWebseite } from './trainingsort.js';

const bad = (msg = 'bad_request') => Object.assign(new Error(msg), { status: 400 });
const forbidden = () => Object.assign(new Error('forbidden'), { status: 403 });
const notFound = () => Object.assign(new Error('not_found'), { status: 404 });
const MAX_IMAGE = 1000000; // als Base64 unter 2 MB (Grenze pro Eintrag im Durable Object)

export async function getContent(store) {
  const [trainings, news, jobs] = await Promise.all([store.get('content:trainings'), store.get('content:news'), store.get('content:jobs')]);
  const now = Date.now();
  const aktuell = (trainings || []).filter((x) => x.start + x.dur * 60000 > now - 3600000);
  // Titel immer aus dem Rang, dazu der Ort aus dem Spiel (Sub-Game der Leitung)
  const mitOrt = await Promise.all(aktuell.map(async (x) => ({ ...x, title: trainingsTitel(x.type), server: undefined, ort: await ortFuerWebseite(store, x) })));
  return {
    trainings: mitOrt,
    news: news || [],
    jobs: jobs || {},
  };
}

// Erlaubte Links: https (lokal zum Testen auch http://localhost)
function safeUrl(u, { optional = false } = {}) {
  const v = String(u || '').trim();
  if (!v && optional) return '';
  try {
    const url = new URL(v);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol === 'https:' || (local && url.protocol === 'http:')) return url.toString();
  } catch (e) { /* ungültig */ }
  throw bad('bad_url');
}

// ---------- Trainings (ab Supervisor) ----------
export async function addTraining(store, user, body) {
  const type = String(body.type || '');
  if (!TRAINING_RANKS.includes(type)) throw bad('bad_type');
  const start = +body.start;
  const now = Date.now();
  if (!Number.isFinite(start) || start < now - 3600000 || start > now + 60 * 86400000) throw bad('bad_time');
  const dur = Math.round(+body.dur);
  const slots = Math.round(+body.slots);
  if (!(dur >= 15 && dur <= 240) || !(slots >= 1 && slots <= 50)) throw bad();
  // Supervisors neben der Leitung: Roblox-Namen (das Spiel zeigt ihre Profilbilder mit schwarzem Rand)
  const helpers = [...new Set((Array.isArray(body.helpers) ? body.helpers : String(body.helpers || '').split(/[\s,;]+/))
    .map((x) => String(x).trim().replace(/^@/, '')).filter((x) => /^[A-Za-z0-9_]{3,20}$/.test(x)))].slice(0, 6);
  // Titel und Leitung werden NICHT aus dem Formular genommen: Titel = Rang, Leitung = wer angemeldet ist
  const training = {
    id: randomKey(9), type, title: trainingsTitel(type), start, dur, slots,
    text: clip(body.text, 500).trim(), helpers,
    host: user.username, hostName: user.displayName || user.username, hostAvatar: user.avatar || null, hostId: user.sub, created: now,
  };
  const list = ((await store.get('content:trainings')) || []).filter((x) => x.start + x.dur * 60000 > now - 86400000);
  if (list.length >= 200) throw bad('too_many');
  // Schutz vor Spam: höchstens 10 kommende Trainings pro Leitung, und keine zwei gleichzeitig
  const eigene = list.filter((x) => x.hostId === user.sub && x.start + x.dur * 60000 > now);
  if (eigene.length >= 10) throw bad('too_many');
  if (eigene.some((x) => start < x.start + x.dur * 60000 && x.start < start + dur * 60000)) throw bad('ueberschneidung');
  list.push(training);
  list.sort((a, b) => a.start - b.start);
  await store.put('content:trainings', list);
  return training;
}
export async function deleteTraining(store, user, id) {
  const list = (await store.get('content:trainings')) || [];
  const item = list.find((x) => x.id === id);
  if (!item) throw notFound();
  if (item.hostId !== user.sub) throw forbidden();
  await store.put('content:trainings', list.filter((x) => x.id !== id));
  // Das gelöschte Training zurückgeben (damit es auf Discord als „abgesagt“ gemeldet werden kann)
  return item;
}

// ---------- Neuigkeiten (Public Relations Department und alle über Project Engineer, siehe bot.js) ----------
// Kategorien wie in der App (assets/js/app.js → NEWS_CATS)
export const NEWS_CATS = ['update', 'event', 'community', 'strecke', 'fahrzeug', 'training', 'team', 'wartung', 'gewinnspiel', 'hinweis'];
const BUTTON_TYPES = ['discord', 'youtube', 'roblox', 'link'];
const isYouTube = (u) => /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))[\w-]{11}/.test(u);
// Titel, Text, Kategorie, Tag, Foto/Video und Buttons prüfen (für Neu und Bearbeiten)
function newsFields(body) {
  const title = clip(body.title, 120).trim();
  const text = clip(body.text, 4000).trim();
  if (!title || !text) throw bad('missing');
  const cat = NEWS_CATS.includes(body.cat) ? body.cat : 'update';
  const m = body.media || {};
  if (!['image', 'video'].includes(m.type)) throw bad('media_type');
  const media = { type: m.type, url: safeUrl(m.url) };
  if (m.type === 'video' && !isYouTube(media.url) && !/\.(mp4|webm|m4v)(\?|$)/i.test(media.url)) throw bad('video_url');
  if (m.poster) media.poster = safeUrl(m.poster);
  if (m.mediaId && /^[\w-]{8,40}$/.test(m.mediaId) && media.url.includes(`/media/${m.mediaId}`)) media.mediaId = m.mediaId;
  const buttons = (Array.isArray(body.buttons) ? body.buttons : []).slice(0, 2).map((b) => {
    if (!BUTTON_TYPES.includes(b.type)) throw bad('button_type');
    return { type: b.type, label: clip(b.label, 40).trim(), url: safeUrl(b.url) };
  });
  return { cat, tag: clip(body.tag, 30).trim(), title, text, media, buttons };
}
export async function addNews(store, user, body) {
  const item = { id: randomKey(9), date: new Date().toISOString(), ...newsFields(body), author: user.username, authorId: user.sub };
  const list = (await store.get('content:news')) || [];
  list.unshift(item);
  await store.put('content:news', list.slice(0, 100));
  return item;
}
// Eigene Neuigkeit bearbeiten: Datum bleibt, „bearbeitet“ kommt dazu; ein ersetztes hochgeladenes Foto wird gelöscht
export async function updateNews(store, user, id, body) {
  const list = (await store.get('content:news')) || [];
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) throw notFound();
  const old = list[i];
  if (old.authorId !== user.sub) throw forbidden();
  const item = { ...old, ...newsFields(body), edited: new Date().toISOString() };
  if (old.media && old.media.mediaId && old.media.mediaId !== (item.media && item.media.mediaId)) await store.delete(`media:${old.media.mediaId}`);
  list[i] = item;
  await store.put('content:news', list);
  return item;
}
export async function deleteNews(store, user, id) {
  const list = (await store.get('content:news')) || [];
  const item = list.find((x) => x.id === id);
  if (!item) throw notFound();
  if (item.authorId !== user.sub) throw forbidden();
  if (item.media && item.media.mediaId) await store.delete(`media:${item.media.mediaId}`);
  await store.put('content:news', list.filter((x) => x.id !== id));
  // Die gelöschte Neuigkeit zurückgeben (für die Meldung auf Discord)
  return item;
}

// ---------- Bilder ----------
export async function saveMedia(store, req) {
  const type = (req.headers.get('Content-Type') || '').split(';')[0].trim();
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type)) throw bad('image_type');
  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX_IMAGE) throw Object.assign(new Error('too_large'), { status: 413 });
  const id = randomKey(12);
  await store.put(`media:${id}`, { type, data: b64u(buf) });
  return id;
}
export async function mediaResponse(store, id) {
  const m = /^[\w-]{8,40}$/.test(id) && await store.get(`media:${id}`);
  if (!m) return new Response('Nicht gefunden', { status: 404 });
  return new Response(fromB64u(m.data), { headers: { 'Content-Type': m.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' } });
}

// ---------- Stellen: offen/geschlossen und Zeitraum (ab Public Relations Department) ----------
export const jobOpenAt = (state, at) => {
  if (!state) return true;
  if (state.from && at < state.from) return false;
  if (state.to && at > state.to) return false;
  return state.open !== false || (state.closedAt && at < state.closedAt);
};
export async function setJob(store, user, id, body) {
  if (!/^[a-z0-9-]{2,40}$/.test(id)) throw bad();
  const jobs = (await store.get('content:jobs')) || {};
  const old = jobs[id] || {};
  const open = body.open !== false;
  const from = body.from ? +body.from : null;
  const to = body.to ? +body.to : null;
  if ((from && !Number.isFinite(from)) || (to && !Number.isFinite(to)) || (from && to && to <= from)) throw bad('bad_time');
  const limit = Math.max(0, Math.min(500, Math.round(+body.limit || 0)));
  const note = clip(body.note, 200).trim();
  const urgent = body.urgent === true;
  const received = body.resetCount === true ? 0 : (old.received || 0);
  // Was hat sich geändert? (Verlauf in der Verwaltung)
  const changes = [];
  if ((old.open !== false) !== open) changes.push(open ? 'geöffnet' : 'geschlossen');
  if ((old.from || null) !== from || (old.to || null) !== to) changes.push(from || to ? 'Zeitraum geändert' : 'Zeitraum entfernt');
  if ((old.limit || 0) !== limit) changes.push(limit ? `Höchstens ${limit} Bewerbungen` : 'Keine Höchstzahl');
  if ((old.note || '') !== note) changes.push(note ? 'Hinweis geändert' : 'Hinweis entfernt');
  if (!!old.urgent !== urgent) changes.push(urgent ? 'als dringend markiert' : 'nicht mehr dringend');
  if (body.resetCount === true) changes.push('Zähler zurückgesetzt');
  const now = Date.now();
  jobs[id] = {
    open, from, to, limit, note, urgent, received,
    // Wer vor dem Schließen angefangen hat, darf noch absenden
    closedAt: !open ? (old.open === false ? old.closedAt : now) : null,
    openedAt: open && old.open === false ? now : (old.openedAt || null),
    updatedBy: user.username, updated: now,
    log: [...(changes.length ? [{ at: now, by: user.username, text: changes.join(' · ') }] : []), ...(old.log || [])].slice(0, 8),
  };
  await store.put('content:jobs', jobs);
  return jobs[id];
}
