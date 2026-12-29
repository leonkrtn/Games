// Karten für Sperrwort (games/tabu.js): „Begriff: Tabuwort, Tabuwort, …“, immer fünf, die naheliegendsten zuerst,
// denn bei drei oder vier Tabuwörtern pro Karte gelten nur die ersten.
// Der Zustand einer Partie zeigt mit Nummern auf diese Listen: Neues nur hinten in einer Liste anhängen, nichts
// umsortieren oder löschen. Reines Modul ohne Importe.

const ALLTAG = `
Regenschirm: nass, Wetter, aufspannen, trocken, Griff
Zahnbürste: putzen, Mund, Pasta, elektrisch, morgens
Waschmaschine: Kleidung, sauber, schleudern, Trommel, Wäsche
Kühlschrank: kalt, Küche, Essen, Tür, frisch
Fahrrad: treten, Reifen, Pedale, Sattel, Helm
Flughafen: Koffer, Reise, Start, Terminal, Pilot
Schneemann: Winter, Karotte, Kugel, bauen, kalt
Briefkasten: Post, gelb, einwerfen, Umschlag, Zeitung
Wecker: aufstehen, klingeln, morgens, Uhr, schlafen
Toaster: Brot, Scheibe, Frühstück, knusprig, heiß
Staubsauger: Teppich, Boden, sauber, Beutel, Schlauch
Aufzug: Knopf, Stockwerk, Treppe, hoch, stecken bleiben
Einkaufswagen: Supermarkt, schieben, Euro, Chip, Rollen
Führerschein: Auto, Prüfung, fahren, achtzehn, Polizei
Zahnarzt: bohren, Mund, Loch, Praxis, Angst
Grillparty: Würstchen, Sommer, Kohle, Garten, Steak
Hochzeit: heiraten, Ring, Kleid, Braut, Kirche
Geburtstag: Kuchen, Geschenk, Kerzen, Jahr, feiern
Weihnachtsbaum: Kugeln, Tanne, Geschenke, Lichter, Dezember
Osterhase: Eier, verstecken, Frühling, Schokolade, Ohren
Sonnenbrand: rot, Haut, Creme, Strand, Sommer
Hängematte: liegen, Baum, schaukeln, entspannen, Garten
Taschenlampe: dunkel, Licht, Batterie, leuchten, Zelt
Schlafsack: Zelt, Camping, warm, Nacht, Reißverschluss
Kopfkissen: Bett, schlafen, weich, Federn, Decke
Fernbedienung: Fernseher, Knopf, umschalten, Sofa, Batterie
Steckdose: Strom, Kabel, Wand, Stecker, laden
Ladekabel: Handy, Akku, Strom, Steckdose, leer
Kaffeemaschine: Bohnen, trinken, morgens, Tasse, Filter
Feuerwehr: löschen, brennen, rot, Schlauch, Sirene
Krankenhaus: Arzt, Bett, Operation, Patient, Schwester
Friseur: Haare, schneiden, Schere, Salon, Föhn
Bibliothek: Bücher, leihen, leise, lesen, Regal
Spielplatz: Kinder, Rutsche, Schaukel, Sand, klettern
Achterbahn: Looping, Freizeitpark, schnell, Schienen, schreien
Riesenrad: Kirmes, hoch, Gondel, drehen, Aussicht
Schwimmbad: Wasser, Becken, Badehose, Chlor, tauchen
Leuchtturm: Meer, Licht, Schiff, Küste, hoch
Vulkan: Lava, Berg, ausbrechen, Asche, heiß
Regenbogen: Farben, Sonne, Himmel, bunt, Gold
Gewitter: Blitz, Donner, Regen, Wetter, laut
Erdbeben: wackeln, Boden, einstürzen, Skala, Katastrophe
Mondlandung: Rakete, Astronaut, Fahne, Neil Armstrong, Weltraum
Kaktus: stachelig, Wüste, Pflanze, grün, Wasser
Pinguin: Antarktis, Vogel, Frack, Eis, watscheln
Giraffe: Hals, lang, Afrika, Flecken, Tier
Elefant: Rüssel, grau, groß, Stoßzahn, Afrika
Känguru: Australien, Beutel, hüpfen, boxen, Tier
Chamäleon: Farbe, wechseln, Echse, Zunge, tarnen
Schmetterling: Raupe, Flügel, bunt, fliegen, Bauch
Maulwurf: graben, blind, Hügel, Garten, Erde
Faultier: langsam, schlafen, hängen, Baum, müde
Hamster: Rad, Käfig, Backen, Haustier, klein
Igel: Stacheln, Kugel, Garten, Laub, überfahren
Eule: Nacht, Vogel, Augen, weise, Wald
Biene: Honig, stechen, Blüte, summen, gelb
Krokodil: Zähne, Fluss, gefährlich, Leder, grün
Spaghetti: Nudeln, Italien, Tomaten, lang, Bolognese
Pizza: Italien, Käse, Teig, rund, bestellen
Döner: Fleisch, Brot, Soße, Türkei, scharf
Currywurst: Soße, Pommes, Imbiss, Berlin, Ketchup
Brezel: Bayern, Laugen, Salz, Bäcker, Bier
Popcorn: Kino, Mais, süß, salzig, Mikrowelle
Pfannkuchen: Teig, Ei, süß, wenden, Zucker
Sushi: Fisch, Reis, Japan, roh, Stäbchen
Knoblauch: stinken, Zehe, Vampir, Atem, Gewürz
Wassermelone: grün, Kerne, rot, Sommer, Obst
Ananas: Hawaii, Pizza, gelb, Obst, tropisch
Zwiebel: weinen, schneiden, Schichten, Augen, Gemüse
Schokolade: süß, Kakao, Tafel, braun, Milka
Kaugummi: kleben, Blase, Minze, Zähne, Schuh
Zuckerwatte: Kirmes, Stiel, rosa, süß, kleben
Sauna: schwitzen, heiß, Handtuch, nackt, Aufguss
Yoga: Matte, dehnen, atmen, Übung, entspannen
Marathon: laufen, Kilometer, Strecke, Läufer, vierzig
Elfmeter: Fußball, Tor, Schuss, Torwart, Punkt
Trampolin: springen, hoch, Garten, Netz, federn
Schlittschuhe: Eis, Winter, Kufen, fahren, Halle
Fallschirm: Flugzeug, springen, landen, Himmel, öffnen
Schatzkarte: Pirat, suchen, Kreuz, Gold, Insel
Ritterburg: Mittelalter, König, Schwert, Mauer, Graben
Pyramide: Ägypten, Pharao, Dreieck, Wüste, Mumie
Eiffelturm: Paris, Frankreich, hoch, Metall, Wahrzeichen
Oktoberfest: München, Bier, Dirndl, Zelt, Maß
Karneval: Kostüm, Köln, verkleiden, Umzug, Kamelle
Autobahn: schnell, Stau, Straße, fahren, Tempolimit
Stau: Auto, stehen, Autobahn, warten, Verkehr
Parkuhr: Auto, Münzen, Strafzettel, stehen, Zeit
Kreisverkehr: Auto, rund, Straße, Ausfahrt, Ampel
Blitzer: schnell, Foto, Polizei, Strafe, Auto
Verspätung: Bahn, Zug, warten, pünktlich, zu spät
Schaffner: Zug, Fahrkarte, kontrollieren, Bahn, Uniform
Klassenfahrt: Schule, Bus, Lehrer, Jugendherberge, Ausflug
Hausaufgaben: Schule, Lehrer, abschreiben, machen, Heft
Spickzettel: Schule, Test, klauen, verstecken, schummeln
Abitur: Schule, Prüfung, Abschluss, Gymnasium, zwölf
Mathe: rechnen, Zahlen, Schule, Fach, Formel
Praktikum: arbeiten, Schule, Betrieb, Kaffee, Wochen
Steuererklärung: Finanzamt, Geld, Formular, Jahr, Belege
Kündigung: Arbeit, Chef, Job, Vertrag, beenden
Lottogewinn: Zahlen, Geld, Millionen, Glück, Kugeln
Umzug: Wohnung, Kisten, Möbel, tragen, neu
Nachbar: wohnen, Haus, nebenan, laut, Zaun
Mülltrennung: gelb, Tonne, Papier, Plastik, wegwerfen
Pfandflasche: Automat, leer, Geld, Supermarkt, zurück
Bohrmaschine: Loch, Wand, Dübel, laut, Werkzeug
Sekundenkleber: fest, Finger, schnell, reparieren, Tube
Klopapier: Rolle, Hintern, Bad, weiß, abwischen
Lippenstift: Mund, rot, schminken, küssen, Farbe
Parfüm: riechen, Flasche, Duft, sprühen, Hals
Krawatte: Anzug, Hals, Knoten, Büro, binden
Sonnenbrille: Augen, dunkel, Sommer, cool, Gestell
Gummistiefel: Regen, Pfütze, Schuhe, Matsch, wasserdicht
Rollkoffer: Reise, ziehen, packen, Flughafen, Räder
Tätowierung: Haut, Nadel, stechen, Farbe, Arm
Muskelkater: Sport, Schmerzen, Training, trainieren, weh
Schluckauf: hicks, Luft anhalten, erschrecken, trinken, Zwerchfell
Gänsehaut: kalt, Arm, Haare, gruselig, Schauer
Albtraum: schlafen, Nacht, schlecht, Angst, aufwachen
Schnarchen: schlafen, laut, Nase, Nacht, Bett
Kitzeln: lachen, Füße, Finger, Bauch, anfassen
Niesen: Nase, Gesundheit, Taschentuch, hatschi, erkältet
Handstand: Kopf, Beine, Turnen, umgekehrt, Wand
Purzelbaum: rollen, vorwärts, Turnen, Matte, Rolle
Zaubertrick: Magier, Hut, Kaninchen, Karten, verschwinden
Bauchredner: Puppe, sprechen, Mund, Stimme, Hand
Dreirad: Kind, fahren, klein, treten, zwei
Kuckucksuhr: Schwarzwald, Vogel, Zeit, Wand, Holz
Gartenzwerg: Mütze, klein, Rasen, Figur, rot
Seifenblase: pusten, platzen, rund, Kinder, fliegen
Luftballon: aufblasen, Helium, platzen, Party, rund
Papierflieger: falten, werfen, Schule, fliegen, basteln
Zahnfee: Kopfkissen, Milchzahn, Geld, Nacht, Kind
Hexe: Besen, zaubern, Warze, Märchen, böse
Vampir: Blut, Zähne, beißen, Sarg, Dracula
Gespenst: Geist, spuken, Laken, weiß, Schloss
Meerjungfrau: Fisch, Flosse, Wasser, Arielle, singen
Einhorn: Pferd, Regenbogen, Stirn, Fabelwesen, rosa
Skelett: Knochen, Tod, Halloween, Körper, Gerippe
Halloween: Kürbis, Süßigkeiten, verkleiden, Oktober, gruselig
Kater: Alkohol, Kopfschmerzen, Katze, trinken, Morgen
Blind Date: treffen, kennen, verlieben, Restaurant, Fremde
Schwiegermutter: heiraten, Familie, Frau, Mann, Eltern
Lagerfeuer: Marshmallow, brennen, Holz, Gitarre, Zelt
Sandburg: Strand, Schaufel, bauen, Eimer, Meer`;

const FILME = `
Titanic: Schiff, Eisberg, sinken, Leonardo DiCaprio, Rose
Harry Potter: Zauberer, Hogwarts, Narbe, Brille, Voldemort
Star Wars: Lichtschwert, Weltraum, Darth Vader, Jedi, Yoda
Der König der Löwen: Simba, Afrika, Disney, Mufasa, Tier
Findet Nemo: Fisch, Clown, suchen, Meer, Dorie
Shrek: grün, Esel, Oger, Sumpf, Fiona
Die Eiskönigin: Elsa, Schnee, Olaf, Disney, Schwester
Jurassic Park: Dinosaurier, Insel, T-Rex, ausbrechen, Gene
Spider-Man: Spinne, Netz, klettern, Superheld, Peter Parker
Batman: Fledermaus, Robin, Joker, Gotham, Superheld
James Bond: Agent, Martini, null null sieben, geheim, Aston Martin
Der Herr der Ringe: Gandalf, Frodo, Hobbit, Mordor, Zauberer
Fluch der Karibik: Pirat, Jack Sparrow, Schiff, Johnny Depp, Rum
Matrix: Pille, Neo, Kugeln, grün, Keanu Reeves
Avatar: blau, Planet, Pandora, James Cameron, Alien
E.T.: Alien, telefonieren, Finger, nach Hause, Fahrrad
King Kong: Affe, Hochhaus, riesig, Gorilla, New York
Der weiße Hai: Fisch, beißen, Meer, Strand, Zähne
Kevin allein zu Haus: Weihnachten, Einbrecher, Kind, Fallen, vergessen
Ghostbusters: Geister, jagen, Schleim, New York, anrufen
Zurück in die Zukunft: Zeit, Auto, DeLorean, Marty, Reise
Forrest Gump: laufen, Pralinen, Bank, Tom Hanks, Leben
Rocky: boxen, Treppe, Stallone, Kampf, Ring
Terminator: Roboter, Schwarzenegger, wiederkommen, Zukunft, Maschine
Das Dschungelbuch: Mowgli, Balu, Bär, Tiger, Affen
Schneewittchen: Zwerge, Apfel, Spiegel, Stiefmutter, sieben
Aschenputtel: Schuh, Ball, Mitternacht, Prinz, Tauben
Rapunzel: Haare, Turm, lang, Prinz, blond
Pinocchio: Nase, lügen, Holz, Puppe, Geppetto
Peter Pan: fliegen, Nimmerland, Hook, Tinkerbell, erwachsen
Die Schöne und das Biest: Rose, Schloss, Belle, Disney, verwandeln
Arielle: Meerjungfrau, Disney, Krabbe, Flosse, Stimme
Toy Story: Spielzeug, Woody, Cowboy, Buzz, Pixar
Cars: Autos, rennen, Lightning McQueen, Pixar, rot
Ratatouille: Ratte, kochen, Paris, Küche, Mütze
Oben: Haus, Luftballons, alt, fliegen, Mann
Minions: gelb, Banane, Brille, klein, Gru
Madagascar: Zoo, Löwe, Pinguine, Zebra, Insel
Ice Age: Mammut, Eichhörnchen, Eis, Faultier, Nuss
Kung Fu Panda: Bär, kämpfen, China, dick, schwarz
Drachenzähmen leicht gemacht: Hicks, Ohnezahn, Wikinger, fliegen, Feuer
Bambi: Reh, Wald, Mutter, Jäger, Disney
Die Simpsons: gelb, Homer, Bart, Springfield, Donut
SpongeBob: Schwamm, Ananas, Patrick, Meer, gelb
Tom und Jerry: Katze, Maus, jagen, fangen, Zeichentrick
Die Sendung mit der Maus: orange, Kinder, Elefant, Sonntag, erklären
Pokémon: Pikachu, fangen, Ball, Ash, Karten
Die Schlümpfe: blau, klein, Gargamel, Mütze, Pilz
Asterix: Gallier, Zaubertrank, Obelix, Römer, Dorf
Pippi Langstrumpf: Zöpfe, Pferd, stark, rot, Affe
Haus des Geldes: Spanien, Maske, Überfall, Bank, Professor
Squid Game: Korea, Spiele, grün, sterben, Puppe
Stranger Things: Monster, Eleven, Achtziger, Kinder, Netflix
Game of Thrones: Drachen, Westeros, Winter, König, Schwert
Breaking Bad: Chemie, Lehrer, Drogen, kochen, Wüste
The Walking Dead: Zombies, Apokalypse, beißen, überleben, Rick
Friends: Kaffee, sechs, New York, Ross, Serie
How I Met Your Mother: Ted, Kinder, Barney, Regenschirm, Bar
The Big Bang Theory: Sheldon, Nerds, Physik, Penny, Sofa
Sherlock Holmes: Detektiv, Watson, London, Lupe, Pfeife
Tatort: Sonntag, Kommissar, Mord, ARD, Krimi
Dschungelcamp: Australien, Prüfung, Ekel, Stars, Insekten
Germany's Next Topmodel: Heidi Klum, Laufsteg, Foto, schön, Modell
Der Bachelor: Rosen, Frauen, Liebe, RTL, Mann
Deutschland sucht den Superstar: singen, Dieter Bohlen, Jury, Casting, RTL
Wer wird Millionär: Günther Jauch, Fragen, Geld, Joker, Antwort
Let's Dance: tanzen, Jury, Promis, RTL, Llambi
The Masked Singer: Kostüm, verkleiden, raten, ProSieben, Promi
Bauer sucht Frau: Land, Liebe, RTL, Inka Bause, Hof
Wetten, dass: Gottschalk, Sofa, Samstag, Show, Kandidat
Barbie: Puppe, rosa, Ken, blond, Margot Robbie
Oppenheimer: Bombe, Atom, Physiker, Christopher Nolan, Krieg
Joker: Clown, Batman, lachen, Gotham, Treppe
Avengers: Superhelden, Marvel, Thanos, Team, Iron Man
Iron Man: Anzug, Tony Stark, Marvel, fliegen, Metall
Hulk: grün, wütend, stark, Marvel, verwandeln
Superman: Umhang, fliegen, Kryptonit, Clark Kent, rot
Deadpool: rot, Marvel, Ryan Reynolds, Superheld, Sprüche
Men in Black: Aliens, Anzug, Sonnenbrille, blitzen, Will Smith
Indiana Jones: Peitsche, Hut, Archäologe, Schatz, Harrison Ford
Dirty Dancing: tanzen, Melone, Hebefigur, Baby, Sommer
Pretty Woman: Julia Roberts, Hotel, reich, einkaufen, Richard Gere
Mission Impossible: Tom Cruise, Agent, Seil, unmöglich, Maske
Fast and Furious: Autos, Rennen, Vin Diesel, Familie, Paul Walker
Ziemlich beste Freunde: Rollstuhl, Pfleger, reich, Frankreich, Paris
Fack ju Göhte: Schule, Lehrer, Elyas M'Barek, Klasse, Chantal
Der Schuh des Manitu: Indianer, Bully, Cowboy, Western, Winnetou
Die Tribute von Panem: Katniss, Bogen, kämpfen, Distrikt, Spiele
Twilight: Vampir, Edward, Bella, glitzern, Werwolf
Charlie und die Schokoladenfabrik: Willy Wonka, Ticket, süß, golden, Johnny Depp`;

const MUSIK = `
Gitarre: Saiten, Instrument, zupfen, Akkord, Rock
Schlagzeug: Trommel, Stöcke, laut, Becken, Rhythmus
Klavier: Tasten, schwarz, weiß, Flügel, Instrument
Geige: Bogen, Saiten, Streicher, Kinn, Instrument
Triangel: Dreieck, schlagen, Metall, klingeln, Instrument
Blockflöte: blasen, Löcher, Schule, Holz, Instrument
Dudelsack: Schottland, blasen, Rock, Luft, Pfeifen
Saxofon: Jazz, blasen, golden, Instrument, Lisa Simpson
Mundharmonika: blasen, Lippen, Cowboy, klein, Blues
Akkordeon: ziehen, Tasten, Luft, Seemann, Volksmusik
Karaoke: singen, Text, Mikrofon, Bar, Bildschirm
Luftgitarre: spielen, ohne, Rock, unsichtbar, Hände
Kopfhörer: Ohren, Musik, hören, Kabel, Bluetooth
Ohrwurm: Lied, Kopf, hängen bleiben, hören, Melodie
Schallplatte: rund, schwarz, Nadel, Vinyl, alt
Discokugel: tanzen, drehen, glitzern, Spiegel, Decke
Orchester: Dirigent, Instrumente, Geigen, klassisch, viele
Dirigent: Orchester, Stab, Hände, klassisch, Takt
Oper: singen, laut, Theater, Bühne, klassisch
Musical: singen, Bühne, Theater, tanzen, Show
Festival: Zelt, Bands, Sommer, Bühne, Camping
Zugabe: Konzert, Ende, noch, Publikum, rufen
Playback: singen, Lippen, Band, falsch, bewegen
Eurovision Song Contest: Länder, Punkte, singen, Europa, zwölf
Nationalhymne: Land, singen, Fußball, Hand, Deutschland
Schlager: Helene Fischer, deutsch, Party, Volksmusik, Mallorca
Techno: Bass, Berlin, elektronisch, Club, Beat
Heavy Metal: laut, Haare, hart, Gitarre, schreien
Rap: sprechen, reimen, Hip-Hop, schnell, Beat
Beatbox: Mund, Geräusche, Rhythmus, Schlagzeug, Mikrofon
Autotune: Stimme, singen, verändern, schief, Computer
Remix: Lied, neu, DJ, verändern, Version
DJ: auflegen, Platten, Club, mischen, Party
Boygroup: Jungs, singen, tanzen, Backstreet Boys, Band
Refrain: Lied, wiederholen, Strophe, mitsingen, Teil
Tonleiter: Noten, hoch, do re mi, Stufen, singen
Notenschlüssel: Linien, Musik, Violine, Blatt, Zeichen
Bohemian Rhapsody: Queen, Freddie Mercury, Galileo, Mama, Lied
Atemlos durch die Nacht: Helene Fischer, Schlager, Party, Luft, singen
Neunundneunzig Luftballons: Nena, Zahl, fliegen, Achtziger, Horizont
Last Christmas: Wham, Weihnachten, Herz, Jahr, Radio
Happy Birthday: Geburtstag, Kuchen, singen, Kerzen, Lied
Stille Nacht: Weihnachten, leise, heilig, Lied, singen
Alle meine Entchen: schwimmen, See, Kinder, Lied, Vögel
Thriller: Michael Jackson, Zombies, tanzen, Album, Video
Moonwalk: Michael Jackson, rückwärts, tanzen, gleiten, Mond
Macarena: tanzen, Arme, Spanien, Sommer, Neunziger
Gangnam Style: Korea, Psy, Pferd, tanzen, YouTube
Despacito: spanisch, langsam, Sommer, Luis Fonsi, Lied
Baby Shark: Hai, Kinder, Familie, Meer, dudu
We Will Rock You: Queen, klatschen, stampfen, Stadion, Lied
Highway to Hell: AC/DC, Straße, Hölle, Rock, Teufel
Smells Like Teen Spirit: Nirvana, Kurt Cobain, Deo, Grunge, Neunziger
Eye of the Tiger: Rocky, Boxen, Auge, Tier, Training
Major Tom: Peter Schilling, Weltall, schwerelos, Fußball, Raumschiff
Marmor, Stein und Eisen bricht: Liebe, Drafi Deutscher, Schlager, kaputt, Herz
Skandal im Sperrbezirk: Rosi, München, Telefon, Spider Murphy Gang, Achtziger
Über den Wolken: Reinhard Mey, Himmel, fliegen, Freiheit, grenzenlos
Lollapalooza: Festival, Berlin, Bands, Chicago, Bühne
Rock am Ring: Festival, Nürburgring, Bands, Zelt, laut`;

const PROMIS = `
Angela Merkel: Kanzlerin, Raute, Politik, CDU, Deutschland
Olaf Scholz: Kanzler, SPD, Hamburg, Politik, Merkel
Barack Obama: Präsident, USA, Michelle, Amerika, Yes we can
Donald Trump: Präsident, USA, Haare, orange, Golf
Queen Elizabeth: England, Königin, Krone, London, Charles
König Charles: England, Diana, Krone, Camilla, Sohn
Prinz Harry: Meghan, England, rot, William, Königshaus
Papst: Rom, Kirche, katholisch, Vatikan, weiß
Dalai Lama: Tibet, Mönch, Buddhismus, orange, weise
Albert Einstein: Physik, Relativität, Zunge, schlau, Haare
Leonardo da Vinci: Mona Lisa, malen, Italien, Erfinder, Künstler
Vincent van Gogh: Ohr, malen, Sonnenblumen, Holland, Bild
Pablo Picasso: malen, Spanien, Kunst, Gesichter, Bild
Ludwig van Beethoven: taub, Komponist, Klavier, klassisch, Bonn
Mozart: Komponist, Salzburg, klassisch, Kugeln, Wunderkind
Johann Wolfgang von Goethe: Faust, Dichter, Schiller, schreiben, Weimar
William Shakespeare: Romeo, Hamlet, Theater, England, Dichter
Kleopatra: Ägypten, Königin, Schlange, Nase, Cäsar
Julius Cäsar: Rom, Salat, Kaiser, Brutus, Messer
Napoleon: klein, Frankreich, Kaiser, Hut, Krieg
Christoph Kolumbus: Amerika, entdecken, Schiff, Indien, Seefahrer
Neil Armstrong: Mond, Schritt, Astronaut, erster, Rakete
Marie Curie: Chemie, Nobelpreis, Strahlung, Frau, Forscherin
Karl Marx: Kommunismus, Bart, Kapital, Trier, Arbeiter
Che Guevara: Kuba, Revolution, Shirt, Mütze, Castro
Martin Luther: Kirche, Reformation, Thesen, Bibel, Wittenberg
Jesus: Kreuz, Gott, Bibel, Weihnachten, Wasser
Michael Jackson: Thriller, Moonwalk, Pop, singen, Handschuh
Elvis Presley: Rock and Roll, König, Hüfte, singen, Tolle
Freddie Mercury: Queen, Schnurrbart, singen, Band, Bohemian Rhapsody
Taylor Swift: singen, blond, Swifties, Shake It Off, Country
Beyoncé: singen, Jay-Z, Destiny's Child, Single Ladies, Tanz
Rihanna: Umbrella, singen, Barbados, Schminke, Diamonds
Lady Gaga: Fleisch, singen, Poker Face, Kleid, verrückt
Madonna: singen, Like a Virgin, Pop, Achtziger, Maria
Ed Sheeran: Gitarre, rot, singen, Perfect, England
Justin Bieber: Baby, Kanada, singen, Frisur, Teenie
Billie Eilish: grün, singen, Bad Guy, weit, Bruder
Adele: Hello, singen, London, Stimme, James Bond
Eminem: Rap, Slim Shady, Mütze, Detroit, Lose Yourself
Shakira: Hüften, Kolumbien, Waka Waka, tanzen, singen
Helene Fischer: Atemlos, Schlager, singen, blond, Florian Silbereisen
Herbert Grönemeyer: Männer, Bochum, singen, nuscheln, Mensch
Udo Lindenberg: Hut, Sonnenbrille, Hamburg, singen, Eierlikör
Heino: blond, Sonnenbrille, Volksmusik, Enzian, singen
Nena: Luftballons, Achtziger, singen, Leuchtturm, Hagen
Apache 207: Roller, Mannheim, singen, Rap, Haare
Shirin David: Rap, blond, YouTube, Bauch Beine Po, Hamburg
Dieter Bohlen: Modern Talking, Jury, DSDS, Sprüche, Superstar
Heidi Klum: Model, Topmodel, Halloween, ProSieben, Foto
Günther Jauch: Millionär, Fragen, RTL, Moderator, Potsdam
Thomas Gottschalk: Wetten dass, Locken, Haribo, Moderator, Anzug
Stefan Raab: TV total, Metzger, ProSieben, Maschendrahtzaun, Moderator
Joko und Klaas: ProSieben, duellieren, zwei, Moderatoren, wetten
Barbara Schöneberger: Moderatorin, blond, Radio, Verstehen Sie Spaß, lachen
Jan Böhmermann: Satire, ZDF, Magazin, Köln, Podcast
Helge Schneider: Katzenklo, Jazz, Mülheim, lustig, Klavier
Loriot: Nudel, Sofa, Knollennase, lustig, Jodeldiplom
Otto Waalkes: Ostfriesland, Zwerge, Ottifanten, lustig, Elefant
Bully Herbig: Schuh des Manitu, Traumschiff, Comedy, München, Regisseur
Til Schweiger: Keinohrhasen, Schauspieler, Mallorca, Honig, Stimme
Elyas M'Barek: Fack ju Göhte, Lehrer, Schauspieler, München, Türkisch für Anfänger
Arnold Schwarzenegger: Terminator, Muskeln, Österreich, Kalifornien, wiederkommen
Leonardo DiCaprio: Titanic, Oscar, Schauspieler, Bär, Eisberg
Brad Pitt: Schauspieler, Angelina Jolie, schön, Fight Club, Troja
Will Smith: Ohrfeige, Oscar, Bel Air, Schauspieler, Männer in Schwarz
Johnny Depp: Pirat, Jack Sparrow, Schauspieler, Prozess, Karibik
Dwayne Johnson: The Rock, Glatze, Muskeln, Wrestling, Vaiana
Emma Watson: Hermine, Harry Potter, Schauspielerin, Belle, England
Marilyn Monroe: blond, Kleid, Happy Birthday, Schauspielerin, Luftschacht
Charlie Chaplin: Stummfilm, Schnurrbart, Hut, Stock, schwarz-weiß
Walt Disney: Micky Maus, Zeichentrick, Film, Schloss, Amerika
Lionel Messi: Argentinien, Fußball, Barcelona, klein, Weltmeister
Cristiano Ronaldo: Portugal, Fußball, sieben, Real Madrid, Siuuu
Thomas Müller: Bayern, Fußball, Raum, Weltmeister, München
Manuel Neuer: Torwart, Bayern, Handschuhe, Fußball, Schalke
Bastian Schweinsteiger: Fußball, Weltmeister, Bayern, Blut, Experte
Jürgen Klopp: Trainer, Liverpool, Dortmund, Brille, Zähne
Lukas Podolski: Köln, Fußball, Döner, Poldi, Weltmeister
Franz Beckenbauer: Kaiser, Fußball, Bayern, Weltmeister, München
Dirk Nowitzki: Basketball, Dallas, groß, Würzburg, Korb
Michael Jordan: Basketball, Schuhe, Chicago, Bulls, Sprung
Michael Schumacher: Formel eins, Ferrari, rennen, Weltmeister, Kerpen
Sebastian Vettel: Formel eins, Red Bull, rennen, Weltmeister, Heppenheim
Boris Becker: Tennis, Wimbledon, Hecht, Leimen, rot
Steffi Graf: Tennis, Agassi, Wimbledon, gewinnen, Schläger
Usain Bolt: schnell, Jamaika, Sprint, Blitz, hundert
Mike Tyson: boxen, Ohr, beißen, Ring, Tiger
Muhammad Ali: boxen, Schmetterling, Biene, Kampf, Größter
Elon Musk: Tesla, Rakete, reich, Twitter, Mars
Steve Jobs: Apple, iPhone, Rollkragen, Gründer, Computer
Bill Gates: Microsoft, Windows, reich, Computer, Brille
Mark Zuckerberg: Facebook, Instagram, reich, Gründer, Meta
Jeff Bezos: Amazon, reich, Glatze, Pakete, Rakete
Greta Thunberg: Schweden, Klima, Freitag, Schulstreik, Zöpfe
Kim Kardashian: Kanye West, reich, Familie, Reality, Instagram
Paris Hilton: Hotel, blond, reich, Hund, Party
Die Geissens: reich, Millionäre, Carmen, Monaco, RTL
Reiner Calmund: Fußball, Leverkusen, Essen, Manager, Köln
Tim Mälzer: kochen, Koch, Hamburg, Küche, Kitchen Impossible`;

const INTERNET = `
Selfie: Foto, selbst, Handy, Kamera, Stick
Hashtag: Raute, Zeichen, Instagram, Twitter, Wort
Influencer: Instagram, Werbung, Follower, Produkte, berühmt
Follower: folgen, Instagram, Anzahl, Fans, Abo
Like: Daumen, gefallen, Herz, drücken, Bild
Meme: lustig, Bild, Internet, teilen, Text
Emoji: Gesicht, Smiley, schreiben, gelb, WhatsApp
WhatsApp: Nachricht, schreiben, grün, Gruppe, Haken
TikTok: Videos, tanzen, kurz, China, wischen
Instagram: Fotos, Story, App, Follower, Bilder
YouTube: Videos, Kanal, rot, schauen, Abo
Netflix: Serien, streamen, schauen, Filme, Abo
Spotify: Musik, Playlist, grün, streamen, hören
Snapchat: Geist, gelb, Flammen, verschwinden, Foto
BeReal: Foto, gleichzeitig, zwei Minuten, App, echt
Discord: Server, Gamer, sprechen, Chat, lila
Twitch: streamen, Gamer, lila, live, zuschauen
Reddit: Forum, Amerika, orange, Beiträge, Fragen
Google: suchen, Internet, Seite, Frage, Maschine
Wikipedia: nachschlagen, Lexikon, Artikel, Internet, Referat
Amazon: bestellen, Paket, liefern, Prime, kaufen
Tinder: wischen, Dating, Flamme, rechts, App
Match: Tinder, zwei, gefallen, Dating, passen
Ghosting: melden, verschwinden, Nachricht, Geist, ignorieren
Podcast: hören, reden, Folge, Spotify, Mikrofon
Blog: schreiben, Internet, Tagebuch, Beiträge, Seite
Streamer: live, Twitch, Gamer, zuschauen, spielen
Cookies: Kekse, akzeptieren, Webseite, Internet, ablehnen
Passwort: geheim, anmelden, Konto, vergessen, eingeben
WLAN: Internet, Router, Passwort, kabellos, Verbindung
Router: Internet, WLAN, Kasten, blinken, neu starten
Akku: leer, laden, Handy, Prozent, Strom
Flugmodus: Handy, aus, Flugzeug, Empfang, Netz
Update: neu, Version, installieren, Handy, warten
Screenshot: Bildschirm, Foto, Handy, aufnehmen, drücken
Sprachnachricht: aufnehmen, WhatsApp, hören, reden, lang
Autokorrektur: schreiben, falsch, Wort, Handy, verbessern
Tippfehler: schreiben, falsch, Buchstabe, Tastatur, vertippen
Spam: Mail, Werbung, unerwünscht, Ordner, nervig
Hacker: Computer, Passwort, knacken, illegal, Kapuze
Virus: krank, Computer, anstecken, Corona, Schutz
Shitstorm: Internet, Kritik, viele, wütend, Kommentare
Hater: Kommentare, böse, Internet, hassen, neidisch
Troll: Internet, provozieren, Kommentare, Brücke, nerven
Clickbait: Titel, klicken, übertrieben, YouTube, neugierig
Filter: Foto, schöner, Instagram, Gesicht, Kaffee
Photoshop: Bild, bearbeiten, Programm, verändern, Adobe
Deepfake: falsch, Gesicht, Video, künstlich, echt
ChatGPT: künstlich, fragen, schreiben, Hausaufgaben, Computer
QR-Code: scannen, schwarz, weiß, Kamera, Quadrat
Unboxing: auspacken, Paket, YouTube, Video, neu
Tutorial: erklären, YouTube, Anleitung, zeigen, lernen
Vlog: YouTube, Video, Tag, filmen, Leben
Challenge: Herausforderung, TikTok, mitmachen, Video, nachmachen
Trend: angesagt, alle, neu, Mode, TikTok
viral: Video, teilen, Klicks, verbreiten, berühmt
Livestream: direkt, zuschauen, Twitch, jetzt, Video
Trailer: Film, Kino, kurz, Ausschnitt, Vorschau
Spoiler: verraten, Ende, Film, Serie, Auto
Binge-Watching: Serie, hintereinander, Netflix, Folgen, schauen
Cringe: peinlich, fremdschämen, unangenehm, Jugendwort, komisch
Digga: Freund, Kumpel, Hamburg, Bruder, Anrede
Sus: verdächtig, Among Us, komisch, Verräter, misstrauisch
Rizz: flirten, Charme, ansprechen, gut, Ausstrahlung
Slay: cool, super, gut, töten, Königin
Side Eye: schauen, Augen, seitlich, Blick, skeptisch
Aura: Punkte, Ausstrahlung, plus, minus, cool
Goofy: albern, Disney, Hund, lustig, komisch
Jugendwort des Jahres: Sprache, Langenscheidt, wählen, cool, Teenager
Smash: Super Mario, kämpfen, Nintendo, pass, schlagen
Lost: ahnungslos, verloren, planlos, verwirrt, Serie
Wild: verrückt, Tier, krass, heftig, zahm
NPC: Spiel, Figur, Computer, langweilig, Person
Main Character: Hauptrolle, Film, wichtig, Person, Mittelpunkt
Red Flag: Warnung, Beziehung, rot, Fahne, Zeichen
Ick: eklig, Date, abstoßend, plötzlich, Gefühl
Situationship: Beziehung, zusammen, unklar, Liebe, Freunde
Crush: verliebt, verknallt, Schwarm, heimlich, mögen
Bestie: beste, Freundin, Tier, wild, BFF
FOMO: verpassen, Angst, Party, dabei, Abkürzung
YOLO: leben, einmal, Abkürzung, Risiko, machen
LOL: lachen, laut, Abkürzung, lustig, schreiben
Noob: Anfänger, schlecht, Spiel, neu, Gamer
Lag: Internet, ruckeln, Spiel, langsam, hängen
Respawn: Spiel, tot, wieder, neu, leben
Skin: Spiel, Aussehen, Fortnite, kaufen, Haut
Fortnite: Spiel, Bus, bauen, hundert, tanzen
Minecraft: Blöcke, bauen, Creeper, Würfel, Spiel
Among Us: Verräter, Raumschiff, abstimmen, Crew, Spiel
FIFA: Fußball, Spiel, Konsole, Karten, Verband
Mario Kart: rennen, Nintendo, Panzer, Bananen, fahren
Tetris: Steine, fallen, Reihe, drehen, Spiel
Candy Crush: Süßigkeiten, Handy, Reihe, drei, Spiel
Pokémon Go: Handy, draußen, fangen, laufen, Pikachu
Gaming-Stuhl: sitzen, zocken, Computer, bequem, Rücken
Jogginghose: grau, Sport, bequem, Sofa, anziehen
Bubble Tea: trinken, Perlen, Strohhalm, Asien, Kugeln
Energydrink: Red Bull, wach, trinken, Dose, Koffein
E-Scooter: Roller, fahren, Stadt, elektrisch, leihen
Meal Prep: vorkochen, Woche, Dose, gesund, Fitness
Glow-up: hübscher, verändern, vorher, nachher, besser
Aesthetic: schön, Bilder, Stil, Instagram, aussehen
Stalken: Profil, beobachten, heimlich, Instagram, folgen
Blockieren: Kontakt, Nummer, Handy, schreiben, sperren
Gruppenchat: WhatsApp, viele, schreiben, Freunde, Nachrichten
Zuletzt online: WhatsApp, Uhrzeit, sehen, gestern, da
Blaue Haken: WhatsApp, gelesen, zwei, Nachricht, Farbe
Klapphandy: aufklappen, alt, telefonieren, früher, Motorola`;

const parse = (text) =>
  text
    .trim()
    .split('\n')
    .map((line) => {
      const [wort, rest] = line.split(': ');
      return { wort, tabu: rest.split(', ') };
    });

/** Karten nach Stapel. Eine Karte im Zustand ist „alltag-12“. */
export const KARTEN = {
  alltag: parse(ALLTAG),
  filme: parse(FILME),
  musik: parse(MUSIK),
  promis: parse(PROMIS),
  internet: parse(INTERNET),
};
/** Karte zu einer Nummer wie „alltag-12“ (Listen können gekürzt worden sein: Rest nehmen) */
export function karte(id) {
  const [stapel, nr] = id.split('-');
  const liste = KARTEN[stapel] ?? KARTEN.alltag;
  return liste[Number(nr) % liste.length];
}
