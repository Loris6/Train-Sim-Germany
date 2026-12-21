/*
 * Train Sim Germany – Daten für einen Discord-Bot und Feedback aus dem TSG-Assistenten
 *
 * LEGENDE
 *   1. Wer darf was? (News und Trainings)
 *   2. Discord: neue/geänderte/gelöschte News und Trainings melden (Webhooks)
 *   3. Bot-Schnittstelle: GET /api/bot/news und GET /api/bot/trainings
 *   4. Feedback aus dem TSG-Assistenten (KI): POST /api/feedback
 *
 * SECRETS (nur mit „wrangler secret put NAME“ setzen – NIE in eine Datei im Repository schreiben!)
 *   DISCORD_NEWS_WEBHOOK_URL       Webhook des Discord-Kanals für Neuigkeiten
 *   DISCORD_TRAININGS_WEBHOOK_URL  Webhook des Discord-Kanals für Trainings
 *   DISCORD_FEEDBACK_WEBHOOK_URL   Webhook des Team-Kanals für Feedback, Fehler und Ideen aus dem Assistenten
 *   BOT_API_KEY                    Langes, zufälliges Passwort für deinen Discord-Bot (für /api/bot/…)
 *
 * Fehlt ein Secret, passiert an dieser Stelle einfach nichts (die Webseite funktioniert trotzdem).
 */
import { clip } from './lib.js';
import { atLeast } from './ranks.js';

// ---------- 1. Wer darf was? ----------
// Trainings erstellen: ab Supervisor (also NICHT Junior Supervisor).
export const TRAINING_MIN = 'Supervisor';
// Neuigkeiten erstellen: das Public Relations Department (das ist seine Aufgabe)
// und alle Ränge ÜBER Project Engineer: Operation Manager, Community Director, Chief Engineer.
export const mayNews = (rank) => rank === 'Public Relations Department' || atLeast(rank, 'Operation Manager');

// ---------- 2. Discord-Meldungen ----------
const ROT = 0xEC0016;
const GRAU = 0x5B635F;

// Nachricht an einen Discord-Webhook schicken. Fehler werden nur protokolliert (die App läuft weiter).
async function sendeWebhook(url, inhalt) {
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // allowed_mentions: niemand wird angepingt (auch nicht durch @everyone im Text)
      body: JSON.stringify({ username: 'Train Sim Germany', allowed_mentions: { parse: [] }, ...inhalt }),
    });
    if (!res.ok) console.error(`Discord ${res.status}`);
  } catch (e) {
    console.error('Discord nicht erreichbar', e.message);
  }
}

// Neuigkeit melden. art = 'neu' | 'geaendert' | 'geloescht'
export async function meldeNews(env, art, n) {
  const titel = { neu: 'Neue Neuigkeit', geaendert: 'Neuigkeit bearbeitet', geloescht: 'Neuigkeit gelöscht' }[art];
  await sendeWebhook(env.DISCORD_NEWS_WEBHOOK_URL, {
    embeds: [{
      title: clip(`${titel}: ${n.title}`, 256),
      description: art === 'geloescht' ? '' : clip(n.text, 1500),
      color: art === 'geloescht' ? GRAU : ROT,
      image: art !== 'geloescht' && n.media && n.media.type === 'image' ? { url: n.media.url } : undefined,
      fields: [
        { name: 'Kategorie', value: clip(n.tag || n.cat || '–', 100), inline: true },
        { name: 'Von', value: clip(n.author || '–', 100), inline: true },
      ],
      footer: { text: `Train Sim Germany · News-ID ${n.id}` },
      timestamp: new Date().toISOString(),
    }],
  });
}

// Training melden. art = 'neu' | 'geloescht'
export async function meldeTraining(env, art, tn) {
  const start = Math.floor(tn.start / 1000);
  await sendeWebhook(env.DISCORD_TRAININGS_WEBHOOK_URL, {
    embeds: [{
      title: clip(`${art === 'neu' ? 'Neues Training' : 'Training abgesagt'}: ${tn.title}`, 256),
      description: art === 'neu' ? clip(tn.text || '', 1000) : '',
      color: art === 'neu' ? ROT : GRAU,
      fields: [
        // <t:…:F> zeigt Discord in der Zeitzone jedes Lesers an, <t:…:R> als „in 3 Stunden“
        { name: 'Wann', value: `<t:${start}:F> (<t:${start}:R>)`, inline: false },
        { name: 'Rang', value: clip(tn.type, 100), inline: true },
        { name: 'Dauer', value: `${tn.dur} Min.`, inline: true },
        { name: 'Plätze', value: String(tn.slots), inline: true },
        { name: 'Ort', value: 'Sub-Game der Leitung (Beitritt über die Webseite)', inline: true },
        { name: 'Leitung', value: clip(tn.hostName || tn.host || '–', 100), inline: true },
      ],
      footer: { text: `Train Sim Germany · Training-ID ${tn.id}` },
      timestamp: new Date().toISOString(),
    }],
  });
}

// ---------- 3. Bot-Schnittstelle ----------
// Zwei Texte sicher vergleichen (immer gleich lange Rechenzeit, damit niemand das Passwort erraten kann).
function gleich(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let unterschied = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) unterschied |= (x[i] || 0) ^ (y[i] || 0);
  return unterschied === 0;
}

// Darf der Bot lesen? Er schickt „Authorization: Bearer <BOT_API_KEY>“ mit.
export function botErlaubt(req, env) {
  if (!env.BOT_API_KEY || env.BOT_API_KEY.length < 24) return false;
  const kopf = req.headers.get('Authorization') || '';
  return gleich(kopf, `Bearer ${env.BOT_API_KEY}`);
}

// Neuigkeiten für den Bot: die neuesten zuerst, nur die Felder, die ein Bot braucht.
export function botNews(content, anzahl = 20) {
  return (content.news || []).slice(0, Math.min(50, Math.max(1, anzahl))).map((n) => ({
    id: n.id, datum: n.date, bearbeitet: n.edited || null, kategorie: n.cat, tag: n.tag || '',
    titel: n.title, text: n.text, bild: n.media && n.media.type === 'image' ? n.media.url : null,
    video: n.media && n.media.type === 'video' ? n.media.url : null, autor: n.author || '',
  }));
}

// Trainings für den Bot: nur kommende, das nächste zuerst. Zeiten als Unix-Sekunden (für <t:…> in Discord).
export function botTrainings(content) {
  const jetzt = Date.now();
  return (content.trainings || []).filter((tn) => tn.start + tn.dur * 60000 > jetzt).map((tn) => ({
    id: tn.id, titel: tn.title, rang: tn.type, start: Math.floor(tn.start / 1000), dauerMinuten: tn.dur,
    plaetze: tn.slots, ort: tn.ort ? { status: tn.ort.status, name: tn.ort.name } : null, text: tn.text || '', leitung: tn.hostName || tn.host || '', helfer: tn.helpers || [],
  }));
}

// ---------- 4. Feedback aus dem TSG-Assistenten ----------
const ARTEN = { feedback: 'Feedback', fehler: 'Fehler gemeldet', idee: 'Idee', frage: 'Frage ans Team' };

// Höchstens 5 Meldungen pro 10 Minuten von derselben Adresse (gegen Spam)
async function zuOft(store, req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'unbekannt';
  const schluessel = `feedback:${ip}`;
  const jetzt = Date.now();
  const liste = ((await store.get(schluessel)) || []).filter((t) => jetzt - t < 600000);
  if (liste.length >= 5) return true;
  liste.push(jetzt);
  await store.put(schluessel, liste);
  return false;
}

export async function feedbackSenden(req, env, store, body, user) {
  const art = ARTEN[body.art] ? body.art : 'feedback';
  const text = clip(body.text, 2000).trim();
  if (text.length < 3) throw Object.assign(new Error('missing'), { status: 400 });
  if (!env.DISCORD_FEEDBACK_WEBHOOK_URL) throw Object.assign(new Error('feedback_off'), { status: 503 });
  if (await zuOft(store, req)) throw Object.assign(new Error('too_many'), { status: 429 });
  const felder = [
    { name: 'Seite', value: clip(body.seite || '–', 100), inline: true },
    { name: 'Von', value: user ? clip(`${user.username} (${user.rank})`, 100) : 'Gast (nicht angemeldet)', inline: true },
  ];
  if (body.kontakt) felder.push({ name: 'Kontakt (freiwillig)', value: clip(body.kontakt, 100), inline: false });
  await sendeWebhook(env.DISCORD_FEEDBACK_WEBHOOK_URL, {
    embeds: [{
      title: ARTEN[art],
      description: text,
      color: art === 'fehler' ? 0xC62828 : ROT,
      fields: felder,
      footer: { text: 'Train Sim Germany · TSG-Assistent' },
      timestamp: new Date().toISOString(),
    }],
  });
  return { ok: true };
}
