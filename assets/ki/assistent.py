"""
=====================================================================
assistent.py – DAS „GEHIRN“ DES TSG-ASSISTENTEN (in Python)

Diese Datei läuft direkt im Browser: assets/js/assistent.js lädt dafür
„Pyodide“ (Python für den Browser) und ruft hier die Funktion antworte() auf.
Es wird nichts an einen fremden KI-Dienst geschickt – der Assistent arbeitet
mit festen Regeln und den echten Daten der Webseite (Trainings, Neuigkeiten,
Strecken, Stellen …), die assistent.js als „kontext“ mitgibt.

SO ARBEITET DER ASSISTENT
  1. Die Nachricht wird vereinfacht (klein geschrieben, ä → ae, ohne Satzzeichen).
  2. Für jedes Thema (Trainings, Neuigkeiten, Feedback …) gibt es Stichwörter.
     Das Thema mit den meisten Treffern gewinnt. Kleine Tippfehler werden
     verziehen („trainigs“ findet „trainings“).
  3. Die passende Antwort-Funktion baut die Antwort zusammen.

WAS ZURÜCKKOMMT (als JSON-Text an assistent.js)
  {
    "text":        "Antwort als Text",
    "liste":       [{"titel": "...", "klein": "...", "link": "seite.html"}],   (darf fehlen)
    "knoepfe":     [{"text": "...", "frage": "..."} oder {"text": "...", "link": "..."}],
    "vorschlaege": ["Frage 1", "Frage 2"],        (Knöpfe über dem Eingabefeld)
    "aktion":      {"gehe": "trainings.html"} / {"thema": "dark"} / {"sprache": "en"}
                   / {"feedback": {"art": "idee", "text": "..."}}   (darf fehlen)
    "zustand":     {...}   (was sich der Assistent für die nächste Nachricht merkt)
  }

LEGENDE
  1. Text vereinfachen und Stichwörter finden
  2. Themen und ihre Stichwörter
  3. Feste Antworten (Häufige Fragen, Ränge, Rechte)
  4. Antwort-Funktionen (eine pro Thema)
  5. Feedback, Fehler, Ideen und Fragen ans Team (in mehreren Schritten)
  6. antworte(): hier kommt jede Nachricht an
=====================================================================
"""

import json
import re
from difflib import get_close_matches


# ---------------------------------------------------------------------
# 1. TEXT VEREINFACHEN UND STICHWÖRTER FINDEN
# ---------------------------------------------------------------------

def vereinfache(text):
    """Macht aus „Wann ist das nächste Training?“ → „wann ist das naechste training“."""
    text = str(text or "").lower()
    for alt, neu in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        text = text.replace(alt, neu)
    # Alles außer Buchstaben, Zahlen, Bindestrich und Leerzeichen wird zu Leerzeichen.
    text = re.sub(r"[^a-z0-9\- ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def woerter(text):
    """Die einzelnen Wörter einer (vereinfachten) Nachricht."""
    return vereinfache(text).split()


def kommt_vor(stichwort, text, wortliste):
    """Steht das Stichwort in der Nachricht? Mehrere Wörter („neues training“) als Ganzes,
    einzelne Wörter auch mit kleinem Tippfehler (ab 5 Buchstaben)."""
    if " " in stichwort:
        return stichwort in text
    if stichwort in wortliste:
        return True
    # Wortanfang reicht bei langen Stichwörtern: „trainings“ passt auch zu „trainingsplan“.
    if len(stichwort) >= 5 and any(wort.startswith(stichwort) for wort in wortliste):
        return True
    # Tippfehler: ähnliches Wort mit gleichem Anfangsbuchstaben („trainigs“ → „trainings“)
    if len(stichwort) >= 5:
        aehnlich = [wort for wort in wortliste if wort[:1] == stichwort[:1]]
        return bool(get_close_matches(stichwort, aehnlich, n=1, cutoff=0.86))
    return False


# ---------------------------------------------------------------------
# 2. THEMEN UND IHRE STICHWÖRTER
#    Reihenfolge = Vorrang, wenn zwei Themen gleich viele Treffer haben.
# ---------------------------------------------------------------------

THEMEN = [
    ("abbrechen", ["abbrechen", "stopp", "vergiss es", "egal"]),
    ("fehler", ["fehler", "bug", "kaputt", "funktioniert nicht", "geht nicht", "problem melden", "absturz"]),
    ("idee", ["idee", "vorschlag", "wunsch", "waere cool", "fehlt mir"]),
    ("feedback", ["feedback", "rueckmeldung", "bewertung", "meinung", "lob", "kritik"]),
    ("frage_team", ["frage ans team", "team fragen", "support", "kontakt", "mensch sprechen", "admin"]),
    ("news_erstellen", ["news erstellen", "neuigkeit erstellen", "neuigkeiten erstellen", "news schreiben",
                        "neuigkeit schreiben", "neuigkeiten schreiben", "news posten"]),
    ("training_erstellen", ["training erstellen", "trainings erstellen", "training anbieten", "trainings anbieten",
                            "training anlegen", "training hosten", "training planen"]),
    ("dunkel", ["dunkel", "dunkler modus", "dark", "nachtmodus", "darkmode"]),
    ("hell", ["hell", "heller modus", "light", "lightmode"]),
    ("wie_geraet", ["wie geraet", "wie mein geraet", "system einstellung", "automatisch"]),
    ("englisch", ["englisch", "english", "auf englisch"]),
    ("deutsch", ["deutsch", "german", "auf deutsch"]),
    ("trainings", ["training", "trainings", "termin", "termine", "ausbildung", "schulung", "pruefung"]),
    ("news", ["news", "neuigkeit", "neuigkeiten", "neues", "update", "updates", "aktuell", "event"]),
    ("online", ["online", "wie viele", "spieler", "server", "live", "gerade im spiel", "voll"]),
    ("strecke", ["strecke", "strecken", "linie", "linien", "netz", "route", "bahnhof", "fahren nach", "von", "nach"]),
    ("rang", ["rang", "raenge", "rank", "aufsteigen", "befoerdert", "befoerderung", "hoeherer rang", "naechster rang"]),
    ("rechte", ["darf ich", "wer darf", "rechte", "berechtigung"]),
    ("karriere", ["bewerben", "bewerbung", "stelle", "stellen", "job", "jobs", "karriere", "mitmachen", "team beitreten", "staff"]),
    ("anmelden", ["anmelden", "anmeldung", "login", "einloggen", "konto", "abmelden"]),
    ("discord", ["discord"]),
    ("spielen", ["spielen", "starten", "spiel", "roblox", "beitreten"]),
    ("symbole", ["symbole", "icons", "icon", "emoji", "herunterladen", "download"]),
    ("datenschutz", ["datenschutz", "daten", "privatsphaere", "cookies", "tracking"]),
    ("kosten", ["kostet", "kosten", "kostenlos", "geld", "robux", "preis"]),
    ("was_ist_tsg", ["was ist tsg", "was ist train sim germany", "worum geht", "was ist das"]),
    ("hilfe", ["hilfe", "was kannst du", "wer bist du", "wie funktionierst du", "help"]),
    ("gruss", ["hallo", "hi", "hey", "moin", "servus", "guten tag", "guten morgen", "guten abend", "huhu"]),
    ("dank", ["danke", "dankeschoen", "vielen dank", "thx", "super", "cool", "top"]),
    ("tschuess", ["tschuess", "bye", "ciao", "bis dann", "auf wiedersehen"]),
]

# Seiten, zu denen der Assistent führen kann („Öffne die Trainings“, „Zeig mir das Netz“).
SEITEN = {
    "startseite": ("index.html", "Startseite"), "start": ("index.html", "Startseite"),
    "trainings": ("trainings.html", "Trainings"), "training": ("trainings.html", "Trainings"),
    "server": ("server.html", "Server"), "spieler": ("spieler.html", "Spieler"),
    "statistik": ("statistiken.html", "Statistiken"), "statistiken": ("statistiken.html", "Statistiken"),
    "neuigkeiten": ("neuigkeiten.html", "Neuigkeiten"), "news": ("neuigkeiten.html", "Neuigkeiten"),
    "chat": ("chat.html", "Chat"), "netz": ("netz.html", "Unser Netz"), "faq": ("faq.html", "Häufige Fragen"),
    "team": ("team.html", "Das Team"), "karriere": ("karriere.html", "Karriere"),
    "einstellungen": ("einstellungen.html", "Einstellungen"), "symbole": ("symbole.html", "Symbole"),
    "datenschutz": ("privacy.html", "Datenschutz"), "nutzungsbedingungen": ("terms.html", "Nutzungsbedingungen"),
}
OEFFNEN_WOERTER = ["oeffne", "oeffnen", "zeig", "zeige", "geh", "gehe", "wechsel", "bring mich", "fuehr mich", "navigier"]


def finde_thema(text):
    """Gibt das Thema mit den meisten Stichwort-Treffern zurück (oder None)."""
    einfach = vereinfache(text)
    liste = einfach.split()
    bestes, beste_punkte = None, 0
    for thema, stichwoerter in THEMEN:
        # Treffer mit mehreren Wörtern („training erstellen“) zählen doppelt – sie sind genauer.
        punkte = sum(2 if " " in wort else 1 for wort in stichwoerter if kommt_vor(wort, einfach, liste))
        if punkte > beste_punkte:
            bestes, beste_punkte = thema, punkte
    return bestes


# ---------------------------------------------------------------------
# 3. FESTE ANTWORTEN
# ---------------------------------------------------------------------

STANDARD_VORSCHLAEGE = ["Nächste Trainings", "Was gibt es Neues?", "Wie bekomme ich einen höheren Rang?", "Feedback geben"]

RANG_TIPPS = (
    "So steigst du auf: Tritt der Roblox-Gruppe bei – dann bist du Learning Driver. "
    "Qualified Driver, Platform Staff, Conductor und Signaller bekommst du in Trainings. "
    "Ab Junior Supervisor gehört man zum Team – dafür bewirbst du dich unter „Karriere“."
)

RECHTE_TEXT = (
    "Trainings erstellen dürfen alle ab Supervisor [SV] (Junior Supervisor noch nicht). "
    "Neuigkeiten schreiben dürfen das Public Relations Department [PRD] und alle Ränge über "
    "Project Engineer: Operation Manager, Community Director und Chief Engineer. "
    "Neue Trainings und Neuigkeiten gehen auch an unseren Discord."
)


# ---------------------------------------------------------------------
# 4. ANTWORT-FUNKTIONEN
#    Jede bekommt die Nachricht und den kontext (Daten der Seite) und gibt ein dict zurück.
# ---------------------------------------------------------------------

def antwort(text, liste=None, knoepfe=None, vorschlaege=None, aktion=None, zustand=None):
    """Baut das Antwort-Paket zusammen (fehlende Teile bleiben leer)."""
    return {
        "text": text,
        "liste": liste or [],
        "knoepfe": knoepfe or [],
        "vorschlaege": STANDARD_VORSCHLAEGE if vorschlaege is None else vorschlaege,
        "aktion": aktion,
        "zustand": zustand or {},
    }


def antwort_gruss(nachricht, kontext):
    name = kontext.get("name") or ""
    hallo = f"Hallo {name}!" if name else "Hallo!"
    return antwort(hallo + " Ich bin der TSG-Assistent. Ich helfe dir bei Trainings, Neuigkeiten, "
                   "Strecken, Rängen und Bewerbungen – und du kannst mir Feedback, Fehler oder Ideen fürs Team geben.")


def antwort_hilfe(nachricht, kontext):
    return antwort(
        "Das kann ich für dich tun:",
        liste=[
            {"titel": "Trainings", "klein": "Die nächsten Termine und wie du teilnimmst", "frage": "Nächste Trainings"},
            {"titel": "Neuigkeiten", "klein": "Was es Neues bei Train Sim Germany gibt", "frage": "Was gibt es Neues?"},
            {"titel": "Strecken", "klein": "z. B. „Wie komme ich von Magdeburg nach Leipzig?“", "frage": "Welche Strecken gibt es?"},
            {"titel": "Ränge und Rechte", "klein": "Aufsteigen, wer Trainings und News erstellen darf", "frage": "Wer darf Trainings erstellen?"},
            {"titel": "Karriere", "klein": "Offene Stellen und Bewerbung", "frage": "Welche Stellen sind offen?"},
            {"titel": "Feedback, Fehler, Ideen", "klein": "Ich schicke es direkt ans Team", "frage": "Feedback geben"},
            {"titel": "Darstellung", "klein": "Dunkler Modus, Englisch …", "frage": "Dunkler Modus"},
        ],
    )


def antwort_trainings(nachricht, kontext):
    trainings = kontext.get("trainings") or []
    if not trainings:
        return antwort(
            "Gerade ist kein Training geplant. Auf der Trainings-Seite kannst du die Glocke aktivieren – dann sagen wir dir Bescheid.",
            knoepfe=[{"text": "Zu den Trainings", "link": "trainings.html"}],
        )
    liste = [{"titel": tn["titel"], "klein": f'{tn["rang"]} · {tn["wann"]} · {tn["plaetze"]} Plätze', "link": tn["link"]} for tn in trainings[:5]]
    return antwort(
        "Das sind die nächsten Trainings. Der Server öffnet 15 Minuten vor Beginn:",
        liste=liste,
        knoepfe=[{"text": "Alle Trainings", "link": "trainings.html"}],
        vorschlaege=["Wie bekomme ich einen höheren Rang?", "Wer darf Trainings erstellen?", "Feedback geben"],
    )


def antwort_news(nachricht, kontext):
    news = kontext.get("news") or []
    if not news:
        return antwort("Gerade gibt es keine Neuigkeiten.", knoepfe=[{"text": "Neuigkeiten", "link": "neuigkeiten.html"}])
    erste = news[0]
    liste = [{"titel": n["titel"], "klein": n["datum"], "link": n["link"]} for n in news[:4]]
    return antwort(
        f'Das Neueste: „{erste["titel"]}“ ({erste["datum"]}). {erste["text"]}',
        liste=liste,
        knoepfe=[{"text": "Alle Neuigkeiten", "link": "neuigkeiten.html"}],
    )


def antwort_online(nachricht, kontext):
    online = kontext.get("online") or 0
    server = kontext.get("server") or 0
    mitglieder = kontext.get("mitglieder") or 0
    if online:
        text = f"Gerade spielen {online} Leute auf {server} Server{'n' if server != 1 else ''}."
    else:
        text = "Gerade ist niemand im Spiel – sei der Erste!"
    if mitglieder:
        text += f" Unsere Roblox-Gruppe hat {mitglieder} Mitglieder."
    return antwort(text, knoepfe=[{"text": "Server live ansehen", "link": "server.html"}, {"text": "Jetzt spielen", "link": (kontext.get("links") or {}).get("play", "index.html")}])


def antwort_strecke(nachricht, kontext):
    strecken = kontext.get("strecken") or []
    einfach = vereinfache(nachricht)
    # Bahnhöfe aus der Nachricht heraussuchen: Wörter wie „magdeburg“ mit den Halten vergleichen.
    treffer = []
    for strecke in strecken:
        orte = vereinfache(strecke["von"] + " " + strecke["nach"]).split()
        orte = [o for o in orte if len(o) > 3 and o not in ("hbf", "saale")]
        punkte = sum(1 for ort in orte if ort in einfach.split() or get_close_matches(ort, einfach.split(), n=1, cutoff=0.85))
        if vereinfache(strecke["linie"]).replace(" ", "") in einfach.replace(" ", "") or vereinfache(strecke["nr"]) in einfach:
            punkte += 3
        if punkte:
            treffer.append((punkte, strecke))
    treffer.sort(key=lambda paar: -paar[0])
    if treffer:
        beste = treffer[0][0]
        passende = [s for punkte, s in treffer if punkte == beste][:5]
        liste = [{"titel": f'{s["linie"]} · {s["von"]} – {s["nach"]}', "klein": f'{s["nr"]} · {s["km"]} km · {s["dauer"]} h', "link": s["link"]} for s in passende]
        return antwort("Diese Strecken passen dazu:", liste=liste, knoepfe=[{"text": "Ganzes Netz", "link": "netz.html"}])
    liste = [{"titel": f'{s["linie"]} · {s["von"]} – {s["nach"]}', "klein": s["nr"], "link": s["link"]} for s in strecken[:6]]
    return antwort(
        f"In unserem Netz gibt es {len(strecken)} Strecken. Schreib mir zum Beispiel „von Magdeburg nach Leipzig“. Hier ein paar davon:",
        liste=liste,
        knoepfe=[{"text": "Ganzes Netz", "link": "netz.html"}],
    )


def finde_rang(nachricht, kontext):
    """Sucht einen Rang in der Nachricht: über das Kürzel (J-SV, OM …) oder den Namen."""
    einfach = vereinfache(nachricht)
    liste = einfach.split()
    for rang in kontext.get("raenge") or []:
        kuerzel = rang["kuerzel"].lower()
        if kuerzel in liste and kuerzel != "g":
            return rang
        if vereinfache(rang["name"]) in einfach:
            return rang
    return None


def antwort_rang(nachricht, kontext):
    rang = finde_rang(nachricht, kontext)
    if rang:
        return antwort(
            f'[{rang["kuerzel"]}] {rang["name"]} – {rang["bezeichnung"]}: {rang["beschreibung"]}.',
            vorschlaege=["Wie bekomme ich einen höheren Rang?", "Wer darf Trainings erstellen?", "Nächste Trainings"],
        )
    text = RANG_TIPPS
    if kontext.get("angemeldet") and kontext.get("rang"):
        text = f'Du bist gerade [{kontext.get("rangKuerzel")}] {kontext.get("rang")}. ' + text
    return antwort(text, knoepfe=[{"text": "Trainings ansehen", "link": "trainings.html"}, {"text": "Karriere", "link": "karriere.html"}])


def antwort_rechte(nachricht, kontext):
    zusatz = ""
    if kontext.get("angemeldet"):
        darf = []
        if kontext.get("darfTrainings"):
            darf.append("Trainings erstellen")
        if kontext.get("darfNews"):
            darf.append("Neuigkeiten schreiben")
        zusatz = " Du darfst: " + " und ".join(darf) + "." if darf else " Mit deinem Rang darfst du beides noch nicht."
    return antwort(RECHTE_TEXT + zusatz, vorschlaege=["Wie bekomme ich einen höheren Rang?", "Welche Stellen sind offen?"])


def antwort_training_erstellen(nachricht, kontext):
    if kontext.get("darfTrainings"):
        return antwort("Du darfst Trainings anbieten. Auf der Trainings-Seite findest du „Training anbieten“ – es erscheint danach auch auf Discord.",
                       knoepfe=[{"text": "Zu den Trainings", "link": "trainings.html"}])
    return antwort_rechte(nachricht, kontext)


def antwort_news_erstellen(nachricht, kontext):
    if kontext.get("darfNews"):
        return antwort("Du darfst Neuigkeiten schreiben. Auf der Neuigkeiten-Seite gibt es oben den Knopf „Neuigkeit“ – sie geht danach auch an Discord.",
                       knoepfe=[{"text": "Zu den Neuigkeiten", "link": "neuigkeiten.html"}])
    return antwort_rechte(nachricht, kontext)


def antwort_karriere(nachricht, kontext):
    stellen = kontext.get("stellen") or []
    offen = [s for s in stellen if s.get("offen")]
    if not offen:
        return antwort("Gerade ist keine Stelle offen. Schau bald wieder vorbei!", knoepfe=[{"text": "Karriere", "link": "karriere.html"}])
    liste = [{"titel": s["titel"], "klein": s["team"], "link": s["link"]} for s in offen]
    return antwort(
        f"Gerade {'ist 1 Stelle' if len(offen) == 1 else f'sind {len(offen)} Stellen'} offen. "
        "Die Bewerbung dauert nur ein paar Minuten – dein Text wird nebenbei gespeichert:",
        liste=liste,
        knoepfe=[{"text": "Alle Stellen", "link": "karriere.html"}],
    )


def antwort_anmelden(nachricht, kontext):
    if kontext.get("angemeldet"):
        return antwort(f'Du bist schon angemeldet als {kontext.get("name")}. Abmelden kannst du über dein Profilbild oben rechts.')
    return antwort("Melde dich oben rechts über das Personen-Symbol mit deinem Roblox-Konto an. "
                   "Wir bekommen nie dein Passwort – nur deinen Namen, dein Profilbild und deinen Rang.")


def antwort_discord(nachricht, kontext):
    link = (kontext.get("links") or {}).get("discord", "")
    return antwort("Auf unserem Discord-Server triffst du die Community und das Team.", knoepfe=[{"text": "Discord öffnen", "link": link}] if link else [])


def antwort_spielen(nachricht, kontext):
    link = (kontext.get("links") or {}).get("play", "")
    return antwort("Train Sim Germany läuft auf Roblox – kostenlos auf PC, Handy, Tablet und Konsole.",
                   knoepfe=[{"text": "Auf Roblox spielen", "link": link}] if link else [])


def antwort_symbole(nachricht, kontext):
    return antwort("Alle Symbole der Webseite gibt es zum Herunterladen – auch in Roblox- und Discord-Größe.",
                   knoepfe=[{"text": "Symbole herunterladen", "link": "symbole.html"}])


def antwort_datenschutz(nachricht, kontext):
    return antwort("Wir nutzen keine Werbung und kein Tracking. Ich, der Assistent, laufe direkt in deinem Browser. "
                   "Nur wenn du Feedback abschickst, geht dein Text ans Team.",
                   knoepfe=[{"text": "Datenschutzerklärung", "link": "privacy.html"}])


def antwort_kosten(nachricht, kontext):
    return antwort("Train Sim Germany ist kostenlos.")


def antwort_was_ist_tsg(nachricht, kontext):
    return antwort("Train Sim Germany ist eine Bahnsimulation auf Roblox. Du fährst Züge nach Fahrplan, fertigst Bahnhöfe ab, "
                   "begleitest Züge oder stellst im Stellwerk die Fahrstraßen – zusammen mit anderen Spielern.")


def antwort_dank(nachricht, kontext):
    return antwort("Gern geschehen! Kann ich noch etwas für dich tun?")


def antwort_tschuess(nachricht, kontext):
    return antwort("Bis bald und gute Fahrt!", vorschlaege=[])


def antwort_darstellung(modus):
    texte = {"dark": "Ich schalte auf den dunklen Modus.", "light": "Ich schalte auf den hellen Modus.",
             "system": "Die Farben folgen jetzt deinem Gerät."}
    return antwort(texte[modus], aktion={"thema": modus})


def antwort_seite(nachricht):
    """„Öffne die Trainings“ → zur Seite wechseln. Gibt None zurück, wenn keine Seite gemeint ist."""
    einfach = vereinfache(nachricht)
    if not any(wort in einfach for wort in OEFFNEN_WOERTER):
        return None
    for wort in einfach.split():
        if wort in SEITEN:
            datei, name = SEITEN[wort]
            return antwort(f"Ich öffne „{name}“.", aktion={"gehe": datei})
    return None


# ---------------------------------------------------------------------
# 5. FEEDBACK, FEHLER, IDEEN UND FRAGEN ANS TEAM
#    Schritt 1: Assistent fragt nach dem Text.
#    Schritt 2: Assistent fragt „Soll ich das so abschicken?“.
#    Schritt 3: Bei „Ja“ schickt assistent.js den Text ans Backend (→ Discord-Kanal des Teams).
# ---------------------------------------------------------------------

ARTEN = {
    "feedback": ("Feedback", "Was möchtest du uns sagen? Schreib dein Feedback in eine Nachricht."),
    "fehler": ("Fehler", "Was funktioniert nicht? Beschreib kurz, wo und was passiert ist."),
    "idee": ("Idee", "Super! Was ist deine Idee für Train Sim Germany?"),
    "frage": ("Frage ans Team", "Was möchtest du das Team fragen?"),
}
JA = ["ja", "jo", "jap", "klar", "ok", "okay", "senden", "abschicken", "ja senden", "passt", "gerne", "yes"]
NEIN = ["nein", "ne", "nee", "abbrechen", "nicht", "stopp", "no"]


def frage_nach_text(art, kontext):
    titel, frage = ARTEN[art]
    return antwort(frage, vorschlaege=["Abbrechen"], zustand={"wartet_auf": "text", "art": art})


def bitte_bestaetigen(art, text):
    titel, _ = ARTEN[art]
    kurz = text if len(text) <= 300 else text[:300] + " …"
    return antwort(
        f"Soll ich das als „{titel}“ ans Team schicken?\n„{kurz}“",
        knoepfe=[{"text": "Ja, abschicken", "frage": "ja"}, {"text": "Nein", "frage": "nein"}],
        vorschlaege=[],
        zustand={"wartet_auf": "bestaetigung", "art": art, "text": text},
    )


def weiter_im_gespraech(nachricht, kontext, zustand):
    """Läuft gerade ein Gespräch in mehreren Schritten? Dann hier weitermachen (sonst None)."""
    wartet = zustand.get("wartet_auf")
    einfach = vereinfache(nachricht)
    if wartet == "text":
        if einfach in ("abbrechen", "stopp") or finde_thema(nachricht) == "abbrechen":
            return antwort("Okay, abgebrochen.")
        if len(einfach) < 3:
            return antwort("Das ist ein bisschen kurz. Schreib mir bitte ein paar Worte mehr.", vorschlaege=["Abbrechen"], zustand=zustand)
        return bitte_bestaetigen(zustand.get("art", "feedback"), str(nachricht).strip())
    if wartet == "bestaetigung":
        wortliste = einfach.split()
        if any(wort in wortliste for wort in JA) or einfach in JA:
            return antwort("Ich schicke es ab …", vorschlaege=[],
                           aktion={"feedback": {"art": zustand.get("art", "feedback"), "text": zustand.get("text", "")}})
        if any(wort in wortliste for wort in NEIN):
            return antwort("Okay, ich habe nichts abgeschickt.")
        # Etwas ganz anderes gefragt? Dann die Rückfrage vergessen und normal antworten.
        if finde_thema(nachricht) or antwort_seite(nachricht):
            return None
        return antwort("Bitte antworte mit „Ja“ oder „Nein“.",
                       knoepfe=[{"text": "Ja, abschicken", "frage": "ja"}, {"text": "Nein", "frage": "nein"}], vorschlaege=[], zustand=zustand)
    return None


# ---------------------------------------------------------------------
# 6. ANTWORTE(): HIER KOMMT JEDE NACHRICHT AN
# ---------------------------------------------------------------------

ANTWORTEN = {
    "gruss": antwort_gruss, "hilfe": antwort_hilfe, "trainings": antwort_trainings, "news": antwort_news,
    "online": antwort_online, "strecke": antwort_strecke, "rang": antwort_rang, "rechte": antwort_rechte,
    "training_erstellen": antwort_training_erstellen, "news_erstellen": antwort_news_erstellen,
    "karriere": antwort_karriere, "anmelden": antwort_anmelden, "discord": antwort_discord,
    "spielen": antwort_spielen, "symbole": antwort_symbole, "datenschutz": antwort_datenschutz,
    "kosten": antwort_kosten, "was_ist_tsg": antwort_was_ist_tsg, "dank": antwort_dank, "tschuess": antwort_tschuess,
}


def denke(nachricht, kontext, zustand):
    """Sucht die passende Antwort (als dict)."""
    # 1. Läuft ein Gespräch in mehreren Schritten (Feedback)?
    weiter = weiter_im_gespraech(nachricht, kontext, zustand)
    if weiter:
        return weiter
    # 2. Soll eine Seite geöffnet werden?
    seite = antwort_seite(nachricht)
    if seite:
        return seite
    # 3. Welches Thema?
    thema = finde_thema(nachricht)
    # Ein Rang-Kürzel in der Nachricht („Was ist J-SV?“) → Rang erklären
    if thema in (None, "was_ist_tsg") and finde_rang(nachricht, kontext):
        thema = "rang"
    if thema in ("feedback", "fehler", "idee"):
        return frage_nach_text(thema, kontext)
    if thema == "frage_team":
        return frage_nach_text("frage", kontext)
    if thema == "abbrechen":
        return antwort("Okay. Womit kann ich dir sonst helfen?")
    if thema == "dunkel":
        return antwort_darstellung("dark")
    if thema == "hell":
        return antwort_darstellung("light")
    if thema == "wie_geraet":
        return antwort_darstellung("system")
    if thema == "englisch":
        return antwort("I'll switch the website to English.", aktion={"sprache": "en"})
    if thema == "deutsch":
        return antwort("Ich stelle die Webseite auf Deutsch um.", aktion={"sprache": "de"})
    if thema in ANTWORTEN:
        return ANTWORTEN[thema](nachricht, kontext)
    # 4. Steht ein Bahnhof aus unserem Netz in der Nachricht („Stellwerk Leipzig“)? Dann passende Strecken zeigen.
    strecken = antwort_strecke(nachricht, kontext)
    if strecken["text"].startswith("Diese Strecken"):
        return strecken
    # 5. Nichts verstanden: anbieten, die Frage ans Team zu schicken.
    return antwort(
        "Das weiß ich leider nicht. Soll ich deine Frage ans Team schicken? Sie antworten dir auf Discord oder im Chat.",
        knoepfe=[{"text": "Ja, ans Team schicken", "frage": "ja"}, {"text": "Nein", "frage": "nein"}],
        vorschlaege=STANDARD_VORSCHLAEGE,
        zustand={"wartet_auf": "bestaetigung", "art": "frage", "text": str(nachricht).strip()},
    )


def antworte(nachricht, kontext_json="{}", zustand_json="{}"):
    """Wird von assistent.js aufgerufen. Bekommt Text und JSON, gibt JSON-Text zurück."""
    try:
        kontext = json.loads(kontext_json or "{}")
    except ValueError:
        kontext = {}
    try:
        zustand = json.loads(zustand_json or "{}")
    except ValueError:
        zustand = {}
    ergebnis = denke(str(nachricht or "")[:500], kontext, zustand)
    return json.dumps(ergebnis, ensure_ascii=False)


def begruessung(kontext_json="{}"):
    """Erste Nachricht, wenn das Fenster zum ersten Mal aufgeht."""
    kontext = json.loads(kontext_json or "{}")
    return json.dumps(antwort_gruss("", kontext), ensure_ascii=False)


# Zum Ausprobieren ohne Browser:  python3 assets/ki/assistent.py
if __name__ == "__main__":
    beispiel = {"name": "Max", "trainings": [], "news": [], "raenge": [
        {"name": "Junior Supervisor", "kuerzel": "J-SV", "bezeichnung": "Aufsicht in Ausbildung", "beschreibung": "Hilft bei Trainings"}], "strecken": [
        {"nr": "R002", "linie": "RE 13", "von": "Magdeburg Hbf", "nach": "Leipzig Hbf", "km": 118, "dauer": "1:37", "link": "netz.html#/R002"}]}
    zustand = {}
    for frage in ["Hallo", "Wie komme ich von Magdeburg nach Leipzig?", "Was ist J-SV?", "Ich habe eine Idee", "Mehr Strecken in Bayern", "ja"]:
        ergebnis = json.loads(antworte(frage, json.dumps(beispiel), json.dumps(zustand)))
        zustand = ergebnis["zustand"]
        print("Du:", frage)
        print("Assistent:", ergebnis["text"], ergebnis.get("aktion") or "")
        print()
