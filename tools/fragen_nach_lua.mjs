/*
 * Schreibt die Ersatz-Fragen für das Spiel aus backend/fragen.js in game/training/TSGTrainingKonfig.lua
 * (zwischen „-- FRAGEN-ANFANG“ und „-- FRAGEN-ENDE“). Das Spiel braucht sie nur, wenn das Backend
 * nicht erreichbar ist oder K.Echtzeit = false (Simulation) – sonst kommen die Fragen direkt vom Backend.
 *
 * Aufruf (im Ordner des Projekts):   node tools/fragen_nach_lua.mjs
 *
 * Das Spiel kennt drei Arten. So werden die Arten der Webseite umgewandelt:
 *   auswahl, liste  → "Auswahl"
 *   wahrfalsch      → "Auswahl" mit den Optionen True / False
 *   mehrfach        → "Mehrfach"
 *   text, zahl      → "Text" (Zahl: erlaubt mit und ohne Einheit)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { STUFEN } from '../backend/fragen.js';

const DATEI = new URL('../game/training/TSGTrainingKonfig.lua', import.meta.url);
const lua = (s) => JSON.stringify(String(s)); // "Text" mit \" usw. – passt auch für Lua
const liste = (a) => `{ ${a.map(lua).join(', ')} }`;

function frage(f) {
  const text = f.text.en;
  const p = f.punkte || 1;
  switch (f.typ) {
    case 'auswahl':
    case 'liste':
      return `{ Typ = "Auswahl", Punkte = ${p}, Text = ${lua(text + (f.typ === 'liste' ? ' (Choose one)' : ''))},\n\t\t\tOptionen = ${liste(f.optionen.map((x) => x.en))}, Richtig = ${f.richtig} }`;
    case 'wahrfalsch':
      return `{ Typ = "Auswahl", Punkte = ${p}, Text = ${lua(`${text} (True or false?)`)},\n\t\t\tOptionen = { "True", "False" }, Richtig = ${f.richtig ? 1 : 2} }`;
    case 'mehrfach':
      return `{ Typ = "Mehrfach", Punkte = ${p}, Text = ${lua(text)},\n\t\t\tOptionen = ${liste(f.optionen.map((x) => x.en))}, Richtig = { ${f.richtig.join(', ')} } }`;
    case 'zahl': {
      const mitEinheit = f.einheit ? [`${f.zahl} ${f.einheit}`] : [];
      return `{ Typ = "Text", Punkte = ${p}, Text = ${lua(`${text} (Enter a number${f.einheit ? ` in ${f.einheit}` : ''})`)},\n\t\t\tAntworten = ${liste([String(f.zahl), ...mitEinheit])} }`;
    }
    default: {
      const stich = f.stichworte ? `,\n\t\t\tStichworte = { ${f.stichworte.map(liste).join(', ')} }` : '';
      return `{ Typ = "Text", Punkte = ${p}, Text = ${lua(text)},\n\t\t\tAntworten = ${liste(f.antworten)}${stich} }`;
    }
  }
}

const block = [
  '-- FRAGEN-ANFANG (erzeugt von tools/fragen_nach_lua.mjs aus backend/fragen.js – hier nicht von Hand ändern)',
  'K.Fragen = {',
  ...STUFEN.map((s) => `\t${s.ziel} = {\n${s.fragen.map((f) => `\t\t${frage(f)},`).join('\n')}\n\t},`),
  '}',
  '-- FRAGEN-ENDE',
].join('\n');

const alt = readFileSync(DATEI, 'utf8');
const anfang = alt.indexOf('-- FRAGEN-ANFANG');
const ende = alt.indexOf('-- FRAGEN-ENDE');
if (anfang < 0 || ende < 0) throw new Error('Markierungen -- FRAGEN-ANFANG / -- FRAGEN-ENDE fehlen in TSGTrainingKonfig.lua');
writeFileSync(DATEI, alt.slice(0, anfang) + block + alt.slice(ende + '-- FRAGEN-ENDE'.length));
console.log(`${STUFEN.reduce((n, s) => n + s.fragen.length, 0)} Fragen nach TSGTrainingKonfig.lua geschrieben.`);
