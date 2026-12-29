// Guck mal: Es kommt eine Situation („Dein Essen kommt nicht“), und jeder macht ein Selfie mit dem Gesicht dazu.
// Dann gibt jeder jedem fremden Selfie eine Note von eins bis zehn, der Durchschnitt sind die Punkte.
//
// Ablauf pro Runde: (idee: reihum denkt sich jemand die Situation aus) → knipsen → noten → aufloesung.
// Die Situation sieht man erst nach dem eigenen „Los“, wenn die Kamera schon läuft; ab dann zählt die eigene Uhr
// (geht auch, wenn nicht alle gleichzeitig da sind). Ist sie um, löst die Kamera selbst aus.
//
// Die Selfies bleiben bis zum Spielende (past[].imgs), dann kommen alle noch einmal, Runde für Runde. Startet danach
// ein neues Spiel oder geht jemand in die Lobby, löscht die Plattform die Dateien.
//
// Bildschirm: wer schon geknipst hat, die Situation erst, wenn alle auf Los getippt haben, dann alle Selfies groß.
// Am Ende blättern die Handys dort durch die Runden (epilogue, show).

import { setNote, allNoted, notesFor, average, ratePanel, notesHtml, NT_STYLE } from '../lib/noten.js';
import {
  zehntel, zehntelWort, shuffle, clean, ids, nameOf, isFile, standingsResult,
  put, frame, waitText, nextHtml, next, standingsHtml, later, zeige, fernHtml, fern, photos, forget, ruf, CHECK, SP_STYLE,
} from '../lib/bausteine.js';
import { openCamera, CAM_STYLE } from '../lib/kamera.js';
import { EYE_CAMERA, ROSETTE, viewfinder } from '../lib/spiele-art.js';

export const meta = {
  name: 'Guck mal',
  description: 'Eine Situation, und jeder macht ein Selfie mit dem Gesicht dazu. Ihr bewertet euch gegenseitig, am Ende kommen alle Bilder noch einmal.',
  players: [2, 6],
  options: [
    { id: 'runden', label: 'Runden', choices: [{ value: 5, label: 'Fünf' }, { value: 3, label: 'Drei' }, { value: 8, label: 'Acht' }] },
    {
      id: 'zeit',
      label: 'Zeit fürs Selfie',
      choices: [{ value: 60, label: 'Eine Minute' }, { value: 30, label: 'Dreißig Sekunden' }, { value: 0, label: 'Ohne Limit' }],
    },
    {
      id: 'quelle',
      label: 'Situationen',
      choices: [{ value: 'liste', label: 'Aus der Liste' }, { value: 'selbst', label: 'Denkt ihr euch aus' }],
    },
  ],
};

const MAX_TEXT = 90;
const GRACE = 12_000; // ms nach Ablauf: Das Selfie, das beim Ablauf entsteht, muss noch hochgeladen werden

// Situationen: neue nur hinten anhängen (laufende Partien merken sich die Nummern). Höchstens neunzig Zeichen.
const SITUATIONS = `Dein Essen kommt seit einer Stunde nicht.
Der Kellner bringt dein Essen, aber an den Nachbartisch.
Du hast gerade in eine Zitrone gebissen.
Jemand hat dein letztes Stück Pizza gegessen.
Du merkst im Bus, dass du die falschen Schuhe anhast.
Dein Handy fällt dir aufs Gesicht.
Du hast „dir auch“ gesagt, als der Kellner guten Appetit gewünscht hat.
Du trittst nachts barfuß auf einen Legostein.
Der Wecker klingelt und du hast noch zwei Minuten.
Du merkst, dass heute doch erst Donnerstag ist.
Deine Karte wird an der Kasse abgelehnt.
Du hörst deine eigene Stimme auf einer Aufnahme.
Du öffnest die Tür und niemand ist da.
Jemand erzählt dir das Ende deiner Lieblingsserie.
Du hast die Sprachnachricht an die falsche Person geschickt.
Dein Ex steht plötzlich vor dir im Supermarkt.
Du wachst auf und weißt nicht, wo du bist.
Du siehst am Morgen danach deine Nachrichten von gestern Nacht.
Deine Mutter kommentiert dein altes Foto.
Du hast aus Versehen ein Bild von vor drei Jahren geliked.
Dein Date erzählt seit einer Stunde von seinem Hund.
Dein Date sagt: „Eigentlich bin ich noch verheiratet.“
Du hast beim ersten Date Spinat zwischen den Zähnen.
Jemand macht dir auf einer Party einen Heiratsantrag.
Du hast den Schnaps getrunken, der angeblich nach nichts schmeckt.
Der Türsteher sagt: „Du heute nicht.“
Dein Mitbewohner kommt nackt aus dem Bad.
Du hörst die Nachbarn durch die Wand. Schon wieder.
Du hast in der Kirche einen Lachanfall.
Dir entfährt in der stillen Yogastunde ein Pups.
Jemand anderes hat gepupst und alle schauen dich an.
Du gewinnst im Lotto, aber dein Schein ist von letzter Woche.
Du findest zwanzig Euro in deiner alten Jacke.
Der Friseur fragt: „Gefällt es Ihnen?“ Es gefällt dir nicht.
Du winkst zurück, aber die Person hat jemand anderen gemeint.
Eine Spinne sitzt auf deinem Kopfkissen.
Eine Spinne saß auf deinem Kopfkissen. Jetzt ist sie weg.
Dein Chef sagt: „Hast du kurz fünf Minuten?“
Dein Mikrofon war die ganze Videokonferenz an.
Du musst im Meeting erklären, warum du gelacht hast.
Du hast der Chefin „Hab dich lieb“ unter die Mail geschrieben.
Es ist Freitag, sechzehn Uhr, und jemand schickt eine dringende Mail.
Du öffnest die Dusche und das Wasser ist eiskalt.
Das Klopapier ist alle. Das merkst du zu spät.
Du kommst aus dem Klo und merkst, dass deine Hose offen war.
Der Aufzug bleibt stecken, neben dir steht ein Pantomime.
Ein Baby schaut dich in der Bahn seit zehn Minuten an.
Du entdeckst ein Haar in der Suppe. Es ist nicht deins.
Oma fragt, wann du endlich heiratest.
Du bekommst zu Weihnachten schon wieder Socken.
Du tust so, als würdest du dich über das Geschenk freuen.
Alle singen dir ein Geburtstagslied und du weißt nicht, wohin mit dir.
Du hast den Namen der Person vergessen, die gerade vor dir steht.
Deine Lehrerin nimmt dich dran. Du hast nicht zugehört.
Du hast gerade erfahren, dass die Klausur heute ist.
Der Zahnarzt sagt: „Das könnte jetzt ein bisschen ziehen.“
Du siehst dein Spiegelbild und erschrickst.
Du bist ein Goldfisch und hast gerade vergessen, warum.
Du bist eine Katze und jemand hat deinen Karton weggeworfen.
Du bist ein Hund und hörst die Leckerlidose.
Du bist ein Pfau und niemand schaut hin.
Du bist ein Vampir und hast Knoblauchbrot bestellt.
Außerirdische landen und fragen nach dem Weg.
Ein Geist sitzt auf deinem Sofa und schaut deine Serie weiter.
Du hast Superkräfte bekommen: Du kannst Joghurt sprechen hören.
Du bist auf dem Passfoto und darfst nicht lächeln.
Du bist das Model für einen sehr teuren Käse.
Du bist auf dem Cover einer Zeitschrift über Traktoren.
Du bist der Bösewicht und dein Plan geht auf.
Du bist der Bösewicht und deine Mutter ruft an.
Du hast gerade die Weltherrschaft übernommen.
Du bist seit drei Stunden im Möbelhaus.
Du suchst deine Brille. Du hast sie auf.
Du suchst dein Handy, während du damit telefonierst.
Du hast den Satz „Wir müssen reden“ bekommen.
Jemand schreibt seit fünf Minuten und schickt dann nur „ok“.
Du hast den Witz erst nach zehn Minuten verstanden.
Niemand lacht über deinen besten Witz.
Du bist der Einzige, der sich zur Party verkleidet hat.
Der Kater ist da und die Nachbarn bohren.
Du trinkst Orangensaft direkt nach dem Zähneputzen.
Du hast dir die Zunge am Kaffee verbrannt und tust ganz cool.
Der Chilikäse war doch nicht mild.
Du hast heimlich die Schokolade gegessen und wirst gefragt.
Du wirst beim Mitsingen im Auto beobachtet.
Du tanzt allein in der Küche und jemand steht in der Tür.
Du hast auf dem Weg zum Flughafen gemerkt, dass der Pass zu Hause liegt.
Dein Koffer kommt nicht auf dem Band. Alle anderen schon.
Im Flugzeug zieht jemand hinter dir die Schuhe aus.
Im Urlaub kackt dir eine Möwe auf den Kopf.
Eine Möwe klaut dir das Fischbrötchen.
Du bist im Meer und etwas berührt dein Bein.
Du hast im FKK-Bereich deinen Lehrer getroffen.
In der Sauna sitzt plötzlich dein Chef neben dir.
Du hast den Bauch eingezogen und musst jetzt lachen.
Du versuchst im Fitnessstudio, dein Gewicht nicht zu zeigen.
Du steigst die Treppe hoch und da ist keine Stufe mehr.
Du verlierst haushoch und sagst: „Hauptsache dabei.“
Du gewinnst und tust so, als wäre das nichts Besonderes.
Dein Freund erzählt dieselbe Geschichte zum zehnten Mal.
Du sollst ein Geheimnis für dich behalten. Du platzt gleich.
Du wurdest beim Lügen erwischt.
Du musst so tun, als könntest du Wein beurteilen.
Dir hat jemand auf der Straße „Schöne Beine“ hinterhergerufen. Es war dein Opa.
Du bekommst eine Nachricht: „Ich weiß, was du gestern gemacht hast.“
Du hast versehentlich „Papa“ zu deinem Chef gesagt.
Jemand liest über deine Schulter deine Nachrichten mit.
Dein Handy klingelt laut im Theater.
Du gehst an einen Tisch und merkst: falsche Hochzeit.
Der Strauß fliegt genau auf dich zu.
Du findest heraus, dass du adoptiert bist. Von Pinguinen.
Du hast drei Tage nicht geschlafen, aber alles ist gut.
Du stellst fest, dass die Kamera schon lief.
Du hast Salz statt Zucker in den Kaffee getan.
Das Eis fällt dir beim ersten Schlecken aus der Waffel.
Du beißt in den Keks und es sind Rosinen statt Schokolade.
Deine Schwiegermutter hat gekocht. Es schmeckt nach Seife.
Du probierst die Milch und sie ist seit zwei Wochen abgelaufen.
Der letzte Schluck Kaffee war Satz.
Du hast das schärfste Curry bestellt und behauptest, es sei mild.
Jemand schneidet die Spaghetti klein.
Dein Toast fällt runter. Natürlich auf die Butterseite.
Du riechst, dass etwas anbrennt. Du hast gekocht.
Der Käse zieht Fäden bis zum Boden und das Date schaut zu.
Du stehst um drei Uhr nachts vor dem offenen Kühlschrank.
Jemand sagt: „Ich wollte nichts“, und isst dann deine Pommes.
Es gibt Kuchen, aber er ist mit Stevia.
Du hast eine Olive für eine Weintraube gehalten.
Beim Bezahlen teilt jemand die Rechnung auf den Cent genau.
Du ziehst an der Tür. Auf der Tür steht „Drücken“.
Dein Regenschirm klappt mitten im Sturm um.
Ein Auto fährt durch die Pfütze, direkt neben dir.
Der Bus fährt genau vor deiner Nase los.
Die Bahn hat neunzig Minuten Verspätung und es gibt nur Stehplätze.
Du bist eingeschlafen und fünf Haltestellen zu weit gefahren.
Jemand setzt sich im leeren Zug genau neben dich.
Der Kontrolleur kommt. Dein Akku ist bei null.
Du musst rückwärts einparken und das ganze Café schaut zu.
Das Navi sagt: „Bitte wenden.“ Zum siebten Mal.
Vor dir im Stau steigt jemand aus und fängt an zu grillen.
Du wirst geblitzt und versuchst noch schnell, gut auszusehen.
Dein Sitznachbar im Flugzeug schläft auf deiner Schulter ein.
Der Pilot sagt: „Machen Sie sich bitte keine Sorgen.“
Dein Hotelzimmer hat Meerblick. Man muss sich nur weit rauslehnen.
Du hast dich in der ersten Stunde Urlaub komplett verbrannt.
Du ziehst nach dem Strand die Hose aus und da ist überall Sand.
Du bestellst auf Spanisch und bekommst Leber.
Ein Affe hat deine Sonnenbrille und schaut dich herausfordernd an.
Der Reiseführer erzählt jetzt schon eine Stunde von einer Mauer.
Du sitzt auf einem Kamel und es läuft in die falsche Richtung.
Die Achterbahn bleibt ganz oben stehen.
Du springst vom Dreimeterbrett und deine Badehose nicht.
Du hast im See etwas Weiches unter den Füßen.
Eine Wespe interessiert sich sehr für dein Eis.
Eine Mücke summt im dunklen Zimmer. Du findest sie nicht.
Dein Zelt steht. Es regnet. Innen auch.
Du hörst nachts vor dem Zelt ein Grunzen.
Du bist wandern und das Schild sagt: noch sechs Stunden.
Du stehst zum ersten Mal auf Skiern und die Piste ist schwarz.
Du liegst im Schnee und ein Dreijähriger fährt elegant vorbei.
Jemand steckt dir einen Schneeball in den Nacken.
Dein Schuh bleibt im Matsch stecken, du nicht.
Du trittst in etwas Warmes. Es ist nicht deine Pfütze.
Die Waschmaschine hat deinen Lieblingspulli geschrumpft.
Alles, was weiß war, ist jetzt rosa.
Du ziehst die neue Hose an und hörst ein Reißen.
Du kommst auf die Party und jemand trägt genau dein Outfit.
Du hast den Pulli den ganzen Tag falsch herum getragen.
Dir klebt Klopapier am Schuh und alle wissen es schon.
Du hast dir selbst den Pony geschnitten.
Die neue Haarfarbe heißt Karamell. Sie ist orange.
Du hast ein graues Haar entdeckt. Und noch eins. Und noch eins.
Der Tätowierer sagt: „Ups.“
Du hast dir den Namen deines Ex tätowieren lassen.
Du machst eine Gesichtsmaske und der Paketbote klingelt.
Du niest und die Maske ist noch auf.
Du musst niesen, aber es kommt einfach nicht.
Du hast Schluckauf bei der Schweigeminute.
Dir läuft die Nase und du hast kein Taschentuch.
Dein Magen knurrt in der stillsten Sekunde der Prüfung.
Dein Fuß ist eingeschlafen und du musst jetzt aufstehen.
Du stößt dir den kleinen Zeh am Bettpfosten.
Du hast dir den Musikantenknochen gestoßen und musst weiterlächeln.
Der Arzt sagt: „So etwas habe ich noch nie gesehen.“
Du googelst deine Symptome. Schlimmer Fehler.
Die Nadel ist größer, als du gedacht hast.
Du wachst nach der Zahnbehandlung auf und deine Lippe hängt.
Du hast so starken Muskelkater, dass du nicht vom Klo hochkommst.
Die Yogalehrerin sagt: „Und jetzt ganz entspannt atmen.“
Du hältst seit zwei Minuten die Planke.
Du hast beim Laufen jemanden überholt. Er war hundert.
Der Trainer sagt: „Das war das Aufwärmen.“
Du fällst vom Laufband und stehst auf, als wäre nichts.
Du bekommst den Ball ins Gesicht.
Du schießt das Siegtor. Ins eigene Tor.
Du stehst im Finale und musst dringend aufs Klo.
Dein Verein steigt gerade ab.
Du hast bei der Tombola gewonnen: ein Fass Senf.
Du hast beim Kartenspielen das perfekte Blatt und darfst nichts zeigen.
Du verlierst gegen ein Kind im Memory.
Ein Kind sagt: „Du bist aber alt.“
Ein Kind fragt im Bus laut, warum du so aussiehst.
Ein Kind zeigt dir stolz, was es in der Nase gefunden hat.
Du wirst Babysitter und es ist plötzlich ganz still.
Das Baby lacht dich an und spuckt dir dann auf die Schulter.
Du musst dem Kind erklären, wo der Hamster ist.
Deine Eltern haben ein Handy und entdecken die Sprachnachrichten.
Dein Vater zeigt deinem Date die Babyfotos.
Deine Mutter ruft dich mit vollem Namen.
Deine Mutter fragt: „Willst du wirklich so rausgehen?“
Deine Eltern erzählen, wie du entstanden bist.
Deine Tante kneift dir in die Wange. Du bist erwachsen.
Onkel Uwe fängt an, über Politik zu reden.
Oma sagt: „Iss, Kind“, und legt den vierten Kloß auf den Teller.
Opa erklärt dir das Internet.
Die ganze Familie schaut einen Film und dann kommt diese eine Szene.
Du packst das Geschenk aus und es ist das, was du letztes Jahr verschenkt hast.
Alle haben Geschenke mitgebracht. Du nicht.
Deine Überraschungsparty. Du hast es seit Wochen gewusst.
Du hast den Geburtstag deiner besten Freundin vergessen und sie steht vor dir.
Du bekommst einen Gutschein für gemeinsames Fensterputzen.
Dein Date sieht ganz anders aus als auf dem Foto.
Dein Date hat die Mutter mitgebracht.
Dein Date isst die Pizza mit Messer und Gabel. Von innen nach außen.
Dein Date fragt nach drei Minuten, wie viele Kinder du willst.
Du beugst dich zum Kuss vor und bekommst einen Handschlag.
Du sagst zum ersten Mal „Ich liebe dich“. Antwort: „Danke.“
Dein Schwarm schaut rüber. Du kaust gerade.
Du flirtest seit einer Stunde und dann kommt der Freund dazu.
Du findest heraus, dass dein Date dein Cousin ist.
Du triffst die Eltern zum ersten Mal und nennst sie beim falschen Namen.
Jemand macht mit dir Schluss. Per Brieftaube.
Dein Ex heiratet und du bist als DJ gebucht.
Der Pfarrer fragt, ob jemand etwas dagegen hat. Du musst husten.
Du hältst die Trauzeugenrede und hast den Zettel vergessen.
Du bist auf einer Hochzeit und kennst wirklich niemanden.
Du erwischst beim Tanzen die Braut mit dem Ellbogen.
Jemand zieht dich auf die Tanzfläche. Es ist Limbo.
Beim Karaoke kommt der hohe Ton.
Du klatschst im Konzert. Als Einziger. Zwischen den Sätzen.
Der Zauberer sucht einen Freiwilligen und schaut dich an.
Der Komiker auf der Bühne hat dich in der ersten Reihe entdeckt.
Im Kino sitzt jemand mit Hochsteckfrisur genau vor dir.
Im Horrorfilm geht sie wirklich allein in den Keller.
Du hast behauptet, dass du bei Horrorfilmen keine Angst hast.
Der Hund stirbt am Ende. Du weinst nicht. Du weinst gar nicht.
Die Serie wurde nach dem spannendsten Moment abgesetzt.
Der Stream bleibt beim Elfmeter stehen.
Dein Handy hat noch ein Prozent und du brauchst die Fahrkarte.
Dein Handy liegt im Klo.
Du hast das Handy entsperrt weitergegeben und jemand wischt nach links.
Du bekommst eine Nachricht und sie wird sofort wieder gelöscht.
Die Familiengruppe hat dreihundert neue Nachrichten.
Du hast dein Passwort zum fünften Mal falsch eingegeben.
Du sollst alle Bilder mit Ampeln anklicken. Schon wieder.
Der Computer macht ein Update. Du hast in einer Minute Abgabe.
Du hast nicht gespeichert.
Du bist aus Versehen live gegangen.
Du siehst dich selbst in der Videokonferenz und die Nase ist riesig.
Du teilst den Bildschirm. Es ist der falsche Tab.
Du drückst auf „Allen antworten“.
Der Chef macht einen Witz und alle schauen, ob du lachst.
Die Kollegin wärmt in der Büroküche Fisch auf.
Jemand hat deinen beschrifteten Joghurt gegessen.
Im Meeting sagt jemand genau deine Idee und bekommt Applaus.
Du wirst im Vorstellungsgespräch nach deinen Schwächen gefragt.
Du bekommst eine Gehaltserhöhung. Drei Euro.
Es ist dein letzter Arbeitstag und du darfst endlich alles sagen.
Du hast Urlaub und die Arbeit ruft an.
Der Drucker will nicht. Er weiß, dass du es eilig hast.
Du hast im Aufzug gepupst und jetzt steigt jemand ein.
Der Aufzug ist voll und alle schauen dich an.
Du hältst jemandem die Tür auf, der noch sehr weit weg ist.
Du verabschiedest dich und dann geht ihr in dieselbe Richtung.
Jemand erzählt eine Geschichte und du hast vor fünf Minuten abgeschaltet.
Du hast zum dritten Mal „Wie bitte?“ gesagt und nickst jetzt einfach.
Du lästerst über jemanden und die Person steht hinter dir.
Der Mann mit dem Klemmbrett hat dich schon gesehen.
Eine zweite Kasse macht auf. Du bist zu langsam.
Dein Einkaufswagen fährt nur nach links.
Du hast die Selbstbedienungskasse verärgert.
Du wolltest nur Milch kaufen und kommst mit einem Schlauchboot zurück.
Das Regal ist fertig. Es sind noch acht Schrauben übrig.
Der Nachbar fängt sonntags um sieben an zu laubblasen.
Die Vermieterin steht vor der Tür. Hinter dir läuft die Badewanne über.
Du hast dich ausgesperrt. In Unterhose.
Du hörst nachts ein Geräusch in der Küche. Du wohnst allein.
Der Rauchmelder piept. Alle dreißig Sekunden. Um vier Uhr nachts.
Der Staubsaugervertreter hat gehört, dass du zu Hause bist.
Die Polizei klingelt und fragt, ob du kurz Zeit hast.
Deine Katze bringt dir ein Geschenk. Es lebt noch.
Dein Hund hat das Sofa neu gestaltet.
Dein Hund macht mitten auf den roten Teppich.
Der Papagei wiederholt, was du gestern gesagt hast.
Eine Gans hat beschlossen, dass du hier nicht vorbeikommst.
Eine Taube sitzt auf deinem Kopf und du willst sie nicht erschrecken.
Du bist eine Kuh und siehst zum ersten Mal einen Zug.
Du bist ein Faultier und jemand sagt: „Beeil dich.“
Du bist ein Lama und dir hat jemand etwas Unverschämtes gesagt.
Du bist ein Frosch und wartest seit Jahren auf einen Kuss.
Du bist eine Eule und jemand hat das Licht angemacht.
Du bist ein Kugelfisch und regst dich gerade auf.
Du bist eine Kartoffel und hörst das Wort „Püree“.
Du bist ein Toast und gleich ist es so weit.
Du bist die Banane, die ganz unten in der Tasche lag.
Du bist ein Gartenzwerg und es hat geschneit.
Du bist die Mona Lisa und hast Feierabend.
Du bist eine Statue und eine Taube landet.
Du bist ein Werwolf und der Mond geht gerade auf.
Du bist ein Zombie und jetzt Vegetarier.
Du bist ein Gespenst und niemand hat Angst.
Du bist der Weihnachtsmann am siebenundzwanzigsten Dezember.
Du bist ein Roboter und fühlst zum ersten Mal etwas.
Du bist ein Pirat und seekrank.
Du bist ein Ritter und die Rüstung juckt.
Du bist ein Geheimagent und hast dich gerade mit Namen vorgestellt.
Du bist Astronautin und hast die Herdplatte angelassen.
Du bist der König und das Volk steht mit Fackeln vor der Tür.
Du bist im Museum und hast etwas umgeworfen. Etwas Teures.
Du bist auf einem Klassenfoto und die Sonne scheint dir ins Gesicht.
Du machst Werbung für Zahnpasta.
Du machst Werbung für ein Abführmittel.
Du machst Werbung für Parfüm und niemand versteht, worum es geht.
Du bist auf dem Plakat zur Bürgermeisterwahl.
Du bist auf dem Cover deines ersten Schlageralbums.
Du bekommst einen Oscar und tust überrascht.
Du bekommst den Oscar nicht und klatschst trotzdem.
Du hast bei einer Quizshow die Millionenfrage und keine Ahnung.
Du wirst interviewt und hast die Frage nicht verstanden.
Du stehst hinter der Reporterin und bist live im Bild.
Die Wahrsagerin schaut in die Kugel und sagt: „Oh.“
Du drehst dich um und da steht ein Clown.
Du findest eine Tür in deiner Wohnung, die vorher nicht da war.
Du kannst Gedanken lesen und bereust es sofort.
Du bist unsichtbar und merkst, dass es nicht stimmt.
Du triffst dich selbst aus der Zukunft. Du siehst müde aus.
Die Zeitmaschine funktioniert, aber nur bis letzten Dienstag.
Du bist aufgewacht und alle sprechen plötzlich Schwäbisch.
Der Flaschengeist erfüllt dir nur einen Wunsch und du hast schon „Moment“ gesagt.
Du sollst ganz natürlich schauen.
Du tust so, als hättest du das Buch gelesen.
Du tust so, als würdest du den Preis nicht schlimm finden.
Du hast den Hochzeitstag vergessen und suchst schnell eine Ausrede.
Du bist sehr betrunken und versuchst, nüchtern zu wirken.
Du hast den Wodka für Wasser gehalten.
Jemand sagt: „Noch ein letzter.“ Es ist fünf Uhr morgens.
Du warst nur kurz auf ein Bier. Es ist Montag.
Du hast gestern allen eine Runde ausgegeben und siehst jetzt dein Konto.
Du wachst neben jemandem auf und überlegst, wie die Person heißt.
Du findest in deiner Tasche den Schlüssel einer fremden Wohnung.
Es ist das Lied, zu dem du einfach nicht stillhalten kannst.
Die Sauna hat neunzig Grad und jemand macht noch einen Aufguss.
Der Masseur findet genau die Stelle.
Jemand kitzelt dich und du willst ernst bleiben.
Du hast die letzte Reihe Schokolade versteckt und findest sie nach Wochen wieder.
Du duschst schön warm, und jemand dreht in der Küche den Hahn auf.
Du bist endlich auf dem Sofa und die Fernbedienung liegt ganz weit weg.
Du liegst im Bett und dir fällt etwas Peinliches von vor zehn Jahren ein.`
  .split('\n')
  .map((t) => t.trim())
  .filter(Boolean);

// ---------- Spielablauf (Server) ----------

const withImg = (s) => ids(s).filter((id) => s.shots[id]?.img);
const targets = (s, me) => withImg(s).filter((id) => id !== me);
const noted = (s, id) => allNoted(s.votes, id, targets(s, id));
const words = (t, form) => {
  if (form === 'mit') return t === 10 ? 'einem Punkt' : `${zehntelWort(t)} Punkten`;
  if (form === 'haben') return t === 10 ? 'einen Punkt' : `${zehntelWort(t)} Punkte`;
  return zehntelWort(t);
};

export function setup(players, options = {}) {
  const s = {
    players: players.map(({ id, name }) => ({ id, name })),
    runden: [3, 5, 8].includes(options.runden) ? options.runden : 5,
    zeit: [0, 30, 60].includes(options.zeit) ? options.zeit : 60,
    quelle: options.quelle === 'selbst' ? 'selbst' : 'liste',
    deck: shuffle(SITUATIONS.map((_, i) => i)),
    pos: 0,
    round: 0,
    totals: Object.fromEntries(players.map((p) => [p.id, 0])), // in Zehnteln
    past: [], // [{ text, sums, imgs: { [id]: Bild } }], in Partien von früher ohne imgs
  };
  startRound(s);
  return s;
}

const draw = (s) => SITUATIONS[s.deck[s.pos++ % s.deck.length] % SITUATIONS.length];

function startRound(s) {
  const own = s.quelle === 'selbst';
  Object.assign(s, {
    phase: own ? 'idee' : 'knipsen',
    from: own ? ids(s)[s.round % s.players.length] : null, // wer sich die Situation ausdenkt
    ideas: own ? [draw(s), draw(s), draw(s)] : null,
    text: own ? null : draw(s),
    shots: Object.fromEntries(ids(s).map((id) => [id, { at: null, end: null, done: false, img: null }])),
    votes: {},
    sums: null, // Durchschnitt pro Selfie in Zehnteln
    ready: [],
  });
}

export function action(s, { player, type, data }) {
  if (s.result || !ids(s).includes(player)) return;
  const now = Date.now();
  const shot = s.shots[player];
  switch (type) {
    case 'idee': {
      if (s.phase !== 'idee') return;
      if (player !== s.from) throw new Error(`Diesmal denkt sich ${nameOf(s, s.from)} etwas aus.`);
      const text = clean(data?.text, MAX_TEXT);
      if (text.length < 3) throw new Error('Beschreib kurz eine Situation.');
      s.text = text;
      s.ideas = null;
      s.phase = 'knipsen';
      return;
    }
    case 'los':
      if (s.phase !== 'knipsen' || shot.at) return;
      shot.at = now;
      shot.end = s.zeit ? now + s.zeit * 1000 : null;
      return;
    case 'selfie':
      if (s.phase !== 'knipsen' || !shot.at || shot.done) return;
      if (!isFile(data?.id)) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
      shot.img = data.id;
      shot.done = true;
      if (allShot(s, now)) startNotes(s);
      return;
    case 'ohne': // kein Selfie in dieser Runde (keine Kamera, keine Lust)
      if (s.phase !== 'knipsen' || shot.done) return;
      shot.done = true;
      if (allShot(s, now)) startNotes(s);
      return;
    case 'note':
      if (s.phase !== 'noten') return;
      setNote(s.votes, player, targets(s, player), data?.k, data?.n);
      if (ids(s).every((id) => noted(s, id))) resolve(s);
      return;
    case 'weiter':
      if (s.phase !== 'aufloesung' || data?.r !== s.round) return;
      if (!s.ready.includes(player)) s.ready.push(player);
      if (s.ready.length === s.players.length) nextRound(s);
      return;
  }
}

const allShot = (s, now) => ids(s).every((id) => s.shots[id].done || (s.shots[id].end && now >= s.shots[id].end + GRACE));

export function tick(s, now) {
  if (s.phase === 'knipsen' && allShot(s, now)) startNotes(s);
}

function startNotes(s) {
  s.phase = 'noten';
  if (ids(s).every((id) => noted(s, id))) resolve(s); // höchstens niemand hat geknipst
}

function resolve(s) {
  s.phase = 'aufloesung';
  s.sums = Object.fromEntries(ids(s).map((id) => [id, s.shots[id].img ? average(s.votes, id) : 0]));
  for (const id of ids(s)) s.totals[id] += s.sums[id];
}

function nextRound(s) {
  s.past.push({ text: s.text, sums: s.sums, imgs: Object.fromEntries(withImg(s).map((id) => [id, s.shots[id].img])) });
  s.round++;
  if (s.round < s.runden) return startRound(s);
  Object.assign(s, { phase: 'ende', shots: {}, votes: {}, sums: null, ready: [], text: null });
  s.result = standingsResult(s, { words, nothing: 'Kein einziges Selfie. Niemand gewinnt.' });
}

export const epilogue = (s, msg) => zeige(s, s.past.length + 1, msg);

export function waitingFor(s) {
  if (s.result) return [];
  if (s.phase === 'idee') return [s.from];
  if (s.phase === 'knipsen') return ids(s).filter((id) => !s.shots[id].done);
  if (s.phase === 'noten') return ids(s).filter((id) => !noted(s, id));
  return ids(s).filter((id) => !s.ready.includes(id));
}

export function notices(s, before) {
  if (s.result) return [];
  const all = ids(s);
  if (s.round !== before.round || (before.phase === 'idee' && s.phase === 'knipsen')) {
    if (s.phase === 'idee') return [{ to: s.from, text: 'Neue Runde. Denk dir eine Situation aus.' }];
    return all.map((to) => ({ to, text: 'Eine neue Situation wartet. Zeig dein Gesicht dazu.' }));
  }
  if (before.phase === 'knipsen' && s.phase === 'noten') return all.map((to) => ({ to, text: 'Alle Selfies sind da. Jetzt wird bewertet.' }));
  if (before.phase === 'noten' && s.phase === 'aufloesung') return all.map((to) => ({ to, text: 'Die Noten stehen fest.' }));
  return [];
}

// Geheim: die Situation bis zum eigenen „Los“ (außer für den, der sie sich ausgedacht hat), die Selfies der anderen
// bis zum Bewerten, die Noten der anderen bis zur Auflösung.
export function view(s, me) {
  const { deck, pos, ideas, ...v } = s;
  if (s.phase === 'idee' && me === s.from) v.ideas = ideas;
  if (s.phase === 'knipsen') {
    if (!s.shots[me]?.at && !(me && me === s.from)) v.text = null; // me ist am Bildschirm null, from oft auch
    v.shots = Object.fromEntries(ids(s).map((id) => [id, id === me ? s.shots[id] : { ...s.shots[id], img: null }]));
  }
  if (s.phase === 'noten') {
    v.votes = s.votes[me] ? { [me]: s.votes[me] } : {};
    v.noted = ids(s).filter((id) => noted(s, id));
  }
  return v;
}

export function screen(s) {
  const v = view(s, null);
  if (s.phase === 'knipsen' && ids(s).every((id) => s.shots[id].at || s.shots[id].done)) v.text = s.text;
  return v;
}

export function points(s) {
  return Object.fromEntries(ids(s).map((id) => [id, s.totals[id] / 10]));
}

export function present(el, s, game) {
  render(el, s, { ...game, tv: true });
}

// ---------- Anzeige ----------

const foto = (id, alt) => `<span class="sp-foto"><img data-foto="${id}" alt="${alt}"></span>`;
const situation = (s, game) => ruf(s.text, game, 'gm-text');
const schild = (s, game, cls = '') => `<div class="buehne rot gm-schild ${cls}">${situation(s, game)}</div>`;

export function render(el, s, game) {
  const me = game.me;
  const shot = s.shots?.[me];
  const step = s.phase !== 'knipsen' || game.tv ? '' : shot.done ? 'fertig' : 'offen';
  const show = (game.tv && s.phase === 'ende' && s.show) || 0; // Bildschirm am Ende: null Endstand, dann Runde für Runde
  const body = frame(el, s, game, {
    cls: 'gm',
    key: `${s.round}:${s.phase}:${step}:${show}:${s.phase === 'ende' && game.screen ? 1 : 0}`,
    back: show ? show - 1 : null,
    round: s.round,
    rounds: s.runden,
    note: s.phase === 'ende' ? '' : 'Nach dem Spiel gelöscht',
    fmt: zehntel,
    build: (b) => BUILD[s.phase](b, s, game),
  });
  UPDATE[s.phase]?.(body, s, game);
  photos(body, game);
  forget([...withImg(s).map((id) => s.shots[id].img), ...s.past.flatMap((r) => Object.values(r.imgs ?? {}))]); // schon geladen, wenn das Ende kommt
}

// Reihe der Spieler im Sucher; wer fertig ist, bekommt einen Abzug von hinten mit Haken
const tiles = (s, game, animate) => `<ul class="gm-tiles">${s.players
  .map((p, k) => `<li data-id="${game.esc(p.id)}" style="--c:${game.color(p.id)};--k:${k}" class="${animate ? 'deal' : ''}">
    <span class="gm-tile"><span class="gm-find">${viewfinder(k)}</span><span class="gm-back">${CHECK}</span></span>
    <span class="sp-name">${p.id === game.me ? 'Du' : game.esc(p.name)}</span></li>`)
  .join('')}</ul>`;

const BUILD = {
  idee(b, s, game) {
    const mine = game.me === s.from;
    b.innerHTML = mine
      ? `<div class="gm-idee"><form data-action="idee" autocomplete="off" class="gm-form buehne rot wisch">
          <label for="gm-in">Du denkst dir die Situation aus</label>
          <input id="gm-in" name="text" maxlength="${MAX_TEXT}" required placeholder="Dein Essen kommt nicht." enterkeyhint="send">
          <button class="btn primary">Los geht’s</button></form>
          <p class="gm-or">Oder nimm eine von diesen:</p>
          <ul class="gm-ideas">${s.ideas.map((t, i) => `<li class="sp-in" style="--d:${i}"><button type="button">${game.esc(t)}</button></li>`).join('')}</ul></div>`
      : `<div class="gm-wait buehne rot wisch"><div class="gm-cam sp-in">${EYE_CAMERA}</div>${ruf(`${game.name(s.from)} denkt sich eine Situation aus.`, game, 'gm-text')}</div>`;
    for (const btn of b.querySelectorAll('.gm-ideas button')) {
      btn.addEventListener('click', () => {
        b.querySelector('#gm-in').value = btn.textContent;
        b.querySelector('#gm-in').focus();
      });
    }
  },

  knipsen(b, s, game) {
    const fresh = game.first || game.prev?.phase !== 'knipsen';
    const shot = s.shots[game.me];
    if (game.tv) {
      b.innerHTML = `<div class="gm-shoot"><div class="gm-start buehne rot wisch"><div class="gm-cam sp-in">${EYE_CAMERA}</div><div class="gm-say"></div></div>${tiles(s, game, fresh)}<p class="sp-status"></p></div>`;
      return;
    }
    if (shot.done) {
      b.innerHTML = `<div class="gm-done buehne rot">${shot.img ? `<div class="gm-mine sp-in">${foto(shot.img, 'Dein Selfie')}</div>` : ''}
        <div class="gm-done-text">${s.text ? situation(s, game) : ''}</div></div><p class="sp-status" aria-live="polite"></p>${tiles(s, game, false)}`;
      return;
    }
    const time = { 0: 'Du hast so viel Zeit, wie du willst.', 30: 'Dann hast du dreißig Sekunden.', 60: 'Dann hast du eine Minute.' }[s.zeit];
    b.innerHTML = `<div class="gm-start buehne rot ${fresh ? 'wisch' : ''}"><div class="gm-cam ${fresh ? 'sp-in' : ''}">${EYE_CAMERA}</div>
      <div class="gm-start-text"><div class="gm-say"><p class="gm-rule">Tipp auf Los: Die Kamera geht an, und du siehst die Situation. Mach das Gesicht dazu. ${time}</p></div>
      <div class="row"><button type="button" class="btn primary gm-los">Los</button><button type="button" class="link gm-ohne">Diese Runde ohne Selfie</button></div>
      </div></div><p class="sp-status" aria-live="polite"></p>${tiles(s, game, fresh)}`;
    b.querySelector('.gm-los').addEventListener('click', () => startCamera(b, game));
    const skip = b.querySelector('.gm-ohne');
    skip.addEventListener('click', () => {
      if (skip.dataset.armed) return game.send('ohne');
      skip.dataset.armed = '1';
      skip.textContent = 'Wirklich ohne?';
      later(game, () => {
        delete skip.dataset.armed;
        skip.textContent = 'Diese Runde ohne Selfie';
      }, 3500);
    });
  },

  noten(b, s, game) {
    if (game.tv) {
      b.innerHTML = `<div class="gm-rate-tv">${schild(s, game, 'wisch')}${wall(s, game)}<p class="sp-status"></p></div>`;
    } else {
      b.innerHTML = `<div class="gm-rate">${schild(s, game, 'wisch')}<div class="gm-panel"></div><p class="sp-status" aria-live="polite"></p></div>`;
    }
  },

  aufloesung(b, s, game) {
    b.innerHTML = `<div class="gm-reveal" style="--wait:${game.prev?.phase === 'noten' ? s.players.length * 240 + 500 : 0}ms">${schild(s, game)}${wall(s, game, true)}
      ${game.tv ? '<div class="sp-next"><p class="sp-status"></p></div>' : `<div class="gm-foot">${standingsHtml(s, game, { fmt: zehntel, gains: s.sums })}${nextHtml(s.round, s.round + 1 >= s.runden)}</div>`}</div>`;
  },

  ende(b, s, game) {
    if (!game.tv) {
      b.innerHTML = `<div class="gm-end">${fernHtml(game)}${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
        <section class="gm-alle"><h3 class="sp-title">Alle Selfies</h3>
        ${s.past.map((r) => `<section class="gm-runde">${schild(r, game)}${rueckblick(r, s, game)}</section>`).join('')}
        <p class="muted gm-gone">Beim nächsten Spiel oder zurück in der Lobby werden alle Selfies gelöscht.</p></section></div>`;
      return;
    }
    if (s.show) {
      const r = s.past[s.show - 1];
      b.innerHTML = `<div class="gm-rate-tv">${schild(r, game, 'wisch')}${rueckblick(r, s, game)}</div>`;
      return;
    }
    const rows = s.past.map((r) => {
      const top = Math.max(...Object.values(r.sums));
      const best = ids(s).filter((id) => top && r.sums[id] === top);
      return `<li><span class="gm-past-text">${game.esc(r.text)}</span><span class="gm-past-best">${best
        .map((id) => `<span class="gm-past-who" style="--c:${game.color(id)}">${game.esc(game.name(id))}</span>`)
        .join('') || 'niemand'} <b class="num">${zehntel(top)}</b></span></li>`;
    });
    b.innerHTML = `<div class="gm-end">${standingsHtml(s, game, { fmt: zehntel, winners: s.result.winners, title: 'Endstand' })}
      <section class="gm-past ${rows.length > 5 ? 'long' : ''}"><h3 class="sp-title">Die besten Gesichter</h3><ol>${rows.join('')}</ol><p class="muted gm-gone">Mit Weiter auf euren Handys kommen alle Selfies noch einmal.</p></section></div>`;
  },
};

// Eine vergangene Runde: alle Selfies mit ihrer Note, das beste mit Rosette
function rueckblick(r, s, game) {
  if (!r.imgs) return '<p class="gm-no">Die Selfies dieser Runde sind schon gelöscht.</p>';
  const players = s.players.filter((p) => r.imgs[p.id]);
  if (!players.length) return '<p class="gm-no">In dieser Runde gab es kein Selfie.</p>';
  return wall({ players, sums: r.sums, shots: Object.fromEntries(players.map((p) => [p.id, { img: r.imgs[p.id] }])) }, game, true);
}

// Alle Selfies nebeneinander. Bei der Auflösung drehen sich die Durchschnitte um, der beste zuletzt.
function wall(s, game, reveal = false) {
  const show = reveal ? ids(s) : withImg(s);
  const order = reveal ? [...show].sort((a, b) => s.sums[a] - s.sums[b]) : show;
  const top = reveal ? Math.max(...Object.values(s.sums)) : 0;
  const live = reveal && game.prev?.phase === 'noten';
  return `<ul class="gm-wall n${show.length} ${live ? 'live' : ''}" style="--m:${show.length}">${show
    .map((id, i) => {
      const k = order.indexOf(id);
      const img = s.shots[id].img;
      return `<li class="${reveal && s.votes ? '' : 'sp-in'}" style="--c:${game.color(id)};--d:${i};--k:${k}">
        <div class="gm-print">${img ? foto(img, `Selfie von ${game.esc(game.name(id))}`) : `<span class="sp-foto gm-empty">${viewfinder(ids(s).indexOf(id))}</span>`}
          ${reveal ? `<b class="gm-score num">${zehntel(s.sums[id])}</b>` : ''}${reveal && top && s.sums[id] === top ? `<span class="gm-best">${ROSETTE}</span>` : ''}</div>
        <p class="gm-who"><span class="marker"></span><span class="sp-name">${id === game.me ? 'Du' : game.esc(game.name(id))}</span></p>
        ${reveal && s.votes ? (img ? notesHtml(notesFor(s.votes, id), game) : '<p class="gm-no">Kein Selfie.</p>') : ''}</li>`;
    })
    .join('')}</ul>`;
}

const UPDATE = {
  knipsen(b, s, game) {
    const done = ids(s).filter((id) => s.shots[id].done);
    for (const li of b.querySelectorAll('.gm-tiles > li')) {
      li.classList.toggle('done', done.includes(li.dataset.id));
      li.classList.toggle('busy', Boolean(s.shots[li.dataset.id].at) && !done.includes(li.dataset.id));
    }
    const open = ids(s).filter((id) => !done.includes(id));
    if (game.tv) {
      const started = ids(s).every((id) => s.shots[id].at || s.shots[id].done);
      put(b.querySelector('.gm-say'), started && s.text ? `<div class="sp-in">${situation(s, game)}</div>` : '<p class="gm-rule">Tippt auf euren Handys auf Los. Dann geht die Kamera an, und ihr seht die Situation.</p>');
      put(b.querySelector('.sp-status'), waitText(open, game, 'knipsen'));
      return refreshAt(b, s, game);
    }
    const shot = s.shots[game.me];
    if (!shot.done && shot.at) {
      const over = shot.end && game.now() >= shot.end;
      put(b.querySelector('.gm-say'), situation(s, game));
      const btn = b.querySelector('.gm-los');
      const label = over ? 'Zeit ist um' : 'Kamera öffnen';
      if (btn.textContent !== label) btn.textContent = label;
      btn.disabled = Boolean(over);
      b.__cam?.set({ title: s.text, deadline: shot.end });
    }
    const others = open.filter((id) => id !== game.me);
    put(b.querySelector('.sp-status'), shot.done ? waitText(others, game, '') : !others.length ? (s.players.length === 2 ? `${game.esc(game.name(done[0]))} ist fertig. Jetzt du.` : 'Alle anderen sind fertig. Jetzt du.') : '');
    refreshAt(b, s, game);
  },

  noten(b, s, game) {
    const open = ids(s).filter((id) => !s.noted.includes(id));
    if (game.tv) return void put(b.querySelector('.sp-status'), waitText(open, game, 'bewerten'));
    const mine = withImg(s).filter((id) => id !== game.me);
    const panel = b.querySelector('.gm-panel');
    if (!mine.length) put(panel, '<p class="gm-rule">Außer deinem gibt es kein Selfie. Du wirst gerade bewertet.</p>');
    else {
      ratePanel(panel, {
        game,
        votes: s.votes[game.me] ?? {},
        ask: 'Wie gut passt dieses Gesicht?',
        items: mine.map((id) => ({ key: id, label: game.esc(game.name(id)), thumb: `<img data-foto="${s.shots[id].img}" alt="">` })),
        show(stage, it) {
          stage.innerHTML = `${foto(s.shots[it.key].img, `Selfie von ${it.label}`)}<p class="gm-who" style="--c:${game.color(it.key)}"><span class="marker"></span><span class="sp-name">${it.label}</span></p>`;
          photos(stage, game);
        },
      });
    }
    put(b.querySelector('.sp-status'), s.noted.includes(game.me) ? waitText(open, game, '') : '');
  },

  aufloesung(b, s, game) {
    next(b, s, game);
  },

  ende(b, s, game) {
    fern(b, s, game, s.past.length + 1);
  },
};

// Kamera: Erst wenn sie läuft (oder feststeht, dass sie nicht darf), beginnt die Uhr und die Situation kommt.
async function startCamera(b, game) {
  if (b.__cam?.open) return;
  const cam = (b.__cam = openCamera({
    game,
    facing: 'user',
    aspect: 4 / 5,
    title: 'Gleich kommt die Situation.',
    send: 'Abschicken',
    async onShot(canvas) {
      if (!canvas) {
        if ((await game.send('ohne')) === false) throw new Error('Keine Verbindung. Bitte nochmal.');
        return;
      }
      const { id } = await game.upload(canvas);
      if ((await game.send('selfie', { id })) === false) throw new Error('Das Bild ist nicht angekommen. Bitte nochmal.');
    },
    onClose: () => {
      b.__cam = null;
    },
  }));
  await cam.ready;
  if (cam.open) await game.send('los');
}

// Ist die Zeit der Letzten abgelaufen, einmal beim Server nachfragen (er schaltet dann weiter)
function refreshAt(b, s, game) {
  const ends = ids(s).filter((id) => !s.shots[id].done).map((id) => s.shots[id].end);
  if (!ends.length || ends.some((e) => !e)) return;
  const at = Math.max(...ends) + GRACE + 300;
  if (b.__at === at) return;
  b.__at = at;
  later(game, () => game.refresh(), Math.max(500, at - game.now()));
}

export const style = `${SP_STYLE}${NT_STYLE}${CAM_STYLE}
  .gm-cam { width: 12rem; max-width: 100%; }
  .gm-cam svg { display: block; width: 100%; }
  .ka-iris { animation: gm-look 6s cubic-bezier(.6,0,.2,1) infinite; }
  .ka-lid { transform-box: fill-box; transform-origin: 50% 0; animation: gm-blink 6s ease-in-out infinite; }
  @keyframes gm-look { 0%, 18% { transform: none; } 24%, 42% { transform: translate(-9px, 1px); } 50%, 66% { transform: translate(9px, 1px); } 74%, 100% { transform: none; } }
  @keyframes gm-blink { 0%, 46%, 50%, 92%, 96%, 100% { transform: none; } 48%, 94% { transform: scaleY(2.7); } }

  /* Rote Fläche: Situation, Kamera und Los */
  .gm-rule { max-width: 40ch; font-size: var(--t-md); line-height: 1.35; font-weight: 600; }
  .gm-start, .gm-wait { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .gm-start-text { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .gm-say { min-height: 9.4rem; }
  .gm-start .row { display: grid; justify-items: start; gap: 8px; }
  .gm-los { min-width: 11em; min-height: 60px; font: var(--fett) var(--t-lg) / 1.2 var(--font-display); text-transform: uppercase; }
  .gm-wait { min-height: 21rem; align-content: space-between; }
  .gm-schild { padding-block: 16px 18px; }
  @media (min-width: 700px) { .gm-start { grid-template-columns: 15rem minmax(0, 1fr); gap: 28px; align-items: start; } .gm-cam { width: 15rem; } }

  /* Ein Feld pro Person: Kopf im Sucher, wer fertig ist, dreht sich auf Weiß mit Haken */
  .gm-tiles { display: grid; grid-template-columns: repeat(min(var(--n), 3), minmax(0, 1fr)); gap: 3px; margin-inline: -16px; }
  .gm-tiles li { min-width: 0; position: relative; }
  .gm-tiles li > .sp-name { display: block; padding: 2px 8px; background: var(--c); color: #fff; font: var(--fett) var(--t-base) / 1.55 var(--font-display); text-transform: uppercase; }
  .gm-tile { position: relative; display: block; aspect-ratio: 1; perspective: 700px; background: var(--c); }
  .gm-find, .gm-back { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; transition: transform 480ms cubic-bezier(.2,.8,.2,1); }
  .gm-find { background: var(--c); }
  .gm-find svg { display: block; width: 100%; height: 100%; }
  .gm-back { display: grid; place-items: center; transform: rotateY(180deg); border: 6px solid var(--c); color: var(--c); background: #fff; }
  .gm-back .sp-check { width: 58%; height: 58%; }
  .gm-tiles .done .gm-find { transform: rotateY(-180deg); }
  .gm-tiles .done .gm-back { transform: none; }
  .gm-tiles .done .sp-check path { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset 320ms cubic-bezier(.2,.8,.2,1) 320ms; }
  .gm-tiles .deal { animation: sp-in 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 80ms + 260ms); }
  .su-kopf { transform-box: fill-box; transform-origin: 50% 100%; }
  .gm-tiles .busy .su-kopf { animation: gm-pose 1.5s cubic-bezier(.6,0,.2,1) infinite alternate; }
  @keyframes gm-pose { 0%, 20% { transform: rotate(-5deg); } 80%, 100% { transform: rotate(6deg); } }
  @media (min-width: 700px) { .gm-tiles { margin-inline: 0; grid-template-columns: repeat(min(var(--n), 6), minmax(0, 11rem)); } }

  .gm-done { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .gm-done:has(.gm-mine) { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
  .gm-done .gm-text { font-size: clamp(1.3rem, calc(2.4rem - var(--len, 30) * .018rem), 2.1rem); }

  .gm-idee, .gm-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .gm-form label { margin: 0; font: var(--fett) var(--t-xl) / 1.14 var(--font-display); text-transform: uppercase; text-wrap: balance; }
  .gm-form input { background: #fff; color: #0c0c0c; border-color: #0c0c0c; }
  .gm-form .btn { justify-self: start; }
  .gm-or { margin-top: 4px; font-weight: 700; }
  .gm-ideas li { border-top: 3px solid var(--ink); }
  .gm-ideas li:last-child { border-bottom: 3px solid var(--ink); }
  .gm-ideas button { width: 100%; min-height: 52px; padding: 11px 0; border: 0; background: none; text-align: left; color: inherit; font: 700 var(--t-base) / 1.3 var(--font-body); cursor: pointer; transition: transform 160ms ease-out; }
  .gm-ideas button:hover { background: var(--ink); color: var(--paper); box-shadow: -12px 0 0 var(--ink), 12px 0 0 var(--ink); }

  .gm-rate, .gm-rate-tv, .gm-reveal { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .gm-rate .nt-stage { width: min(100%, 21rem, 40vh); }
  .gm-who { min-width: 0; padding: 1px 10px; background: var(--c); color: #fff; font: var(--fett) var(--t-md) / 1.55 var(--font-display); text-transform: uppercase; display: flex; }
  .gm-who .marker { display: none; }
  .gm-rate .nt-chip img { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; background: #dcdcdc; }
  @media (min-width: 560px) { .gm-rate .nt { grid-template-columns: minmax(0, 18rem) minmax(0, 1fr); gap: 24px; } .gm-rate .nt-scale { grid-template-columns: repeat(5, minmax(0, 1fr)); margin-inline: 0; } }

  /* Alle Gesichter als Wand: Rahmen in der Farbe der Person, die Note als Stempel darauf */
  .gm-wall { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 3px; }
  .gm-wall li { min-width: 0; display: grid; gap: 6px; align-content: start; }
  .gm-print { position: relative; }
  .gm-print .sp-foto { border: 5px solid var(--c); }
  .gm-empty svg { display: block; width: 100%; aspect-ratio: 4 / 5; opacity: .55; }
  .gm-score { position: absolute; right: -2px; bottom: -4px; min-width: 1.9em; padding: .04em .2em; text-align: center; background: #fff; color: #0c0c0c; outline: 5px solid var(--c); font: var(--fett) var(--t-2xl) / 1.15 var(--font-display); transform: rotate(-4deg); }
  .gm-best { position: absolute; left: -8px; top: -12px; width: 4rem; }
  .gm-no { font-size: var(--t-sm); font-weight: 700; }
  .gm-wall .gm-who { margin-top: -6px; }
  .gm-wall:has(.gm-score) .gm-who { padding-right: 5.4rem; }
  .gm-wall.live .gm-score { animation: gm-flip 420ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--k) * 240ms + 350ms); }
  .gm-wall.live .nt-notes { animation: gm-fade 260ms ease-out both; animation-delay: calc(var(--k) * 240ms + 560ms); }
  .gm-wall.live .gm-best { animation: gm-stamp 380ms cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--m) * 240ms + 520ms); }
  @keyframes gm-flip { from { opacity: 0; transform: rotate(-4deg) perspective(300px) rotateX(-90deg) scale(1.2); } }
  @keyframes gm-fade { from { opacity: 0; } }
  @keyframes gm-stamp { from { opacity: 0; transform: rotate(-30deg) scale(2.2); } }
  .gm-foot { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; margin-top: 8px; }

  .gm-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: 28px; }
  .gm-alle { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .gm-runde { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding-bottom: 18px; }
  .gm-runde .gm-text { font-size: clamp(1.3rem, calc(2.2rem - var(--len, 30) * .014rem), 1.9rem); }
  .gm-runde .gm-score { bottom: 9px; right: 0; }
  .gm-runde .gm-wall .gm-who { padding-right: 10px; }
  .gm-past ol { margin-top: 8px; }
  .gm-past li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 16px; padding: 10px 0; border-top: 3px solid var(--ink); }
  .gm-past-text { flex: 1 1 14em; min-width: 0; font-weight: 700; }
  .gm-past-best { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; min-width: 0; font: var(--fett) var(--t-base) / 1.5 var(--font-display); text-transform: uppercase; }
  .gm-past-who { padding: 0 .5em; background: var(--c); color: #fff; max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gm-past-best b { padding-left: .3em; font-weight: var(--fett); font-size: var(--t-lg); line-height: 1.2; }
  .gm-gone { margin-top: 10px; font-size: var(--t-sm); }

  /* Bildschirm: alles in einer Reihe, Höhe aus dem Fenster */
  .sp-tv .gm-rule { font-size: var(--t-lg); max-width: 44ch; }
  .sp-tv .gm-wait { min-height: calc(100vh - 11rem); grid-template-columns: 24rem minmax(0, 1fr); gap: 3rem; align-content: center; align-items: center; }
  .sp-tv .gm-wait .gm-cam { width: 24rem; }
  .sp-tv .gm-shoot { display: grid; gap: 1.6vh; }
  .sp-tv .gm-shoot > .gm-start { grid-template-columns: 12rem minmax(0, 1fr); gap: 2.5rem; align-items: center; padding-block: 1.2rem; }
  .sp-tv .gm-shoot .gm-cam { width: 12rem; }
  .sp-tv .gm-say { min-height: 8.6rem; display: grid; align-content: center; }
  .sp-tv .gm-tiles { grid-template-columns: repeat(var(--n), minmax(0, calc(100vh - 32rem))); justify-content: center; margin: 0; }
  .sp-tv .gm-tiles li > .sp-name { font-size: var(--t-md); }
  .sp-tv .gm-rate-tv, .sp-tv .gm-reveal { gap: 2.4vh; }
  .sp-tv .gm-schild { padding: .8rem 1.6rem .9rem; }
  .sp-tv .gm-schild .gm-text { font-size: clamp(1.8rem, calc(3.4rem - var(--len, 30) * .02rem), 3rem); min-height: 1.14em; }
  .sp-tv .gm-wall { grid-template-columns: repeat(var(--m), minmax(0, calc((100vh - 26.5rem) * .8))); justify-content: center; gap: 0 1.2rem; }
  .sp-tv .gm-reveal .gm-wall { grid-template-columns: repeat(var(--m), minmax(0, calc((100vh - 28.5rem) * .8))); }
  .sp-tv .gm-rate-tv .sp-status, .sp-tv .gm-reveal .sp-status { text-align: center; justify-content: center; }
  .sp-tv .gm-score { font-size: var(--t-3xl); }
  .sp-tv .gm-best { width: 5.4rem; }
  .sp-tv .gm-wall:has(.gm-score) .gm-who { padding-right: 6.2rem; }
  .sp-tv .nt-notes li { font-size: var(--t-md); }
  .sp-tv .gm-end { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 3vw; }
  .sp-tv .gm-past li { padding: 1vh 0; font-size: var(--t-md); flex-wrap: nowrap; }
  .sp-tv .gm-past-text { flex: 1 1 0; }
  .sp-tv .gm-past.long li { padding: .55vh 0; font-size: var(--t-base); }
  .sp-tv .gm-gone { font-size: var(--t-md); }
`;
