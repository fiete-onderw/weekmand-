# Toestemming vragen aan supermarkten

Conceptmails om Hoogvliet en Vomar om toestemming te vragen voor de eigen prijs-scraper (zie `scripts/scrapers/` en het hoofdstuk over de scraper in `docs/beslissingen.md`). De mails beschrijven precies wat de scraper doet volgens `.claude/skills/verantwoord-scrapen`. Verandert de scraper, pas deze tekst dan mee aan.

Vul de velden tussen [blokhaken] zelf in vóór het versturen.

**Status:** nog niet verstuurd (opgesteld op 8 december 2026).

## Mail aan Hoogvliet

**Versturen via:** het contactformulier of de klantenservice op hoogvliet.com. Vraag of de mail wordt doorgestuurd naar iemand die erover mag beslissen (juridische zaken of marketing). Het e-mailadres is niet bekend; verzin er geen.

```text
Onderwerp: Verzoek om toestemming: productprijzen tonen in gratis boodschappen-app Weekmand

Beste medewerker van Hoogvliet,

Mijn naam is [Je naam]. Ik maak Weekmand, een gratis app zonder winstoogmerk die een weekmenu en boodschappenlijst maakt op basis van iemands huishouden en budget. De app heeft geen advertenties en geen accounts, en verzamelt geen gegevens van gebruikers: https://fiete-onderw.github.io/weekmand-/

In uw algemene voorwaarden staat: "Het is niet toegestaan om zonder toestemming van de Ondernemer de op de websites vermelde informatie te verveelvoudigen, openbaar te maken en/of te bewerken, behalve voor persoonlijk gebruik." Daarom vraag ik u eerst om toestemming, voordat ik iets van uw website gebruik.

Wat ik zou willen doen:
- Eén keer per dag de prijs ophalen van een beperkte set basisproducten (ongeveer 120 ingrediënten, maximaal 200 productpagina's per dag), via uw openbare productpagina's.
- Alleen productnaam, prijs, verpakkingsgrootte, de link naar de productpagina en de datum bewaren. Geen afbeeldingen, beschrijvingen of reviews.
- Deze gegevens tonen in de app en als klein openbaar databestand op de website van de app. Bij elk product staat een link naar de productpagina op hoogvliet.com.

Hoe het ophalen gaat:
- Het programma maakt zich bekend als "WeekmandBot" met een link naar de broncode: https://github.com/fiete-onderw/weekmand-
- Het volgt uw robots.txt, doet één verzoek tegelijk met minstens 2,5 seconden ertussen, en stopt direct als uw website een verzoek weigert.
- Het werkt nergens omheen: geen inlogpagina's, geen beveiliging, geen nagebootste browser of app.
- U kunt op elk moment vragen te stoppen; dan zet ik het dezelfde dag uit.

Heeft u liever een andere manier, bijvoorbeeld een bestand of koppeling die u zelf aanbiedt, andere tijden, een lager aantal pagina's of een bronvermelding? Dan pas ik mij daarop aan. Gaat u niet akkoord, dan respecteer ik dat natuurlijk en gebruik ik niets van uw website.

Ik hoor graag schriftelijk of u toestemming geeft, en onder welke voorwaarden.

Met vriendelijke groet,
[Je naam]
[Je e-mailadres]
Weekmand, https://fiete-onderw.github.io/weekmand-/
```

## Mail aan Vomar

**Versturen via:** de contactpagina https://www.vomar.nl/klantenservice/contact (die link stond op de homepage tijdens de verkenning op 8 december 2026).

```text
Onderwerp: Vraag over toestemming: productprijzen tonen in gratis boodschappen-app Weekmand

Beste medewerker van Vomar,

Mijn naam is [Je naam]. Ik maak Weekmand, een gratis app zonder winstoogmerk die een weekmenu en boodschappenlijst maakt op basis van iemands huishouden en budget. De app heeft geen advertenties en geen accounts, en verzamelt geen gegevens van gebruikers: https://fiete-onderw.github.io/weekmand-/

Ik zou in de app graag de prijzen van Vomar tonen, maar alleen met uw instemming. Op uw website vond ik wel een privacyverklaring, maar geen gebruiksvoorwaarden voor de website. Daarom twee vragen:
1. Heeft u gebruiksvoorwaarden voor de website, en waar kan ik die vinden?
2. Geeft u toestemming voor het gebruik dat ik hieronder beschrijf?

Wat ik zou willen doen:
- Eén keer per dag de prijs ophalen van een beperkte set basisproducten (ongeveer 120 ingrediënten, maximaal 200 productpagina's per dag), via uw openbare productpagina's.
- Alleen productnaam, prijs, verpakkingsgrootte, de link naar de productpagina en de datum bewaren. Geen afbeeldingen, beschrijvingen of reviews.
- Deze gegevens tonen in de app en als klein openbaar databestand op de website van de app. Bij elk product staat een link naar de productpagina op vomar.nl.

Hoe het ophalen gaat:
- Het programma maakt zich bekend als "WeekmandBot" met een link naar de broncode: https://github.com/fiete-onderw/weekmand-
- Het volgt uw robots.txt, doet één verzoek tegelijk met minstens 2,5 seconden ertussen, en stopt direct als uw website een verzoek weigert.
- Bij een paar kleine testverzoeken op 8 december 2026 verbrak uw server enkele keren de verbinding. Het programma is toen meteen gestopt en heeft het niet opnieuw geprobeerd. Als u liever niet heeft dat het programma uw website bezoekt, hoor ik dat graag.
- U kunt op elk moment vragen te stoppen; dan zet ik het dezelfde dag uit.

Heeft u liever een andere manier, bijvoorbeeld een bestand of koppeling die u zelf aanbiedt, andere tijden, een lager aantal pagina's of een bronvermelding? Dan pas ik mij daarop aan. Gaat u niet akkoord, dan respecteer ik dat en gebruik ik niets van uw website.

Ik hoor graag schriftelijk van u.

Met vriendelijke groet,
[Je naam]
[Je e-mailadres]
Weekmand, https://fiete-onderw.github.io/weekmand-/
```

## Prompt voor een andere sessie

Plak deze in een nieuwe sessie als je hulp wilt bij het verfijnen en opvolgen:

```text
Ik maak Weekmand, een gratis Nederlandse boodschappen-app zonder winstoogmerk (https://fiete-onderw.github.io/weekmand-/, code: https://github.com/fiete-onderw/weekmand-). Ik wil Hoogvliet en Vomar om schriftelijke toestemming vragen om dagelijks de prijzen van ongeveer 120 basisproducten (maximaal 200 productpagina's per keten per dag) van hun openbare productpagina's op te halen en in de app te tonen. Ook komen ze in een klein openbaar databestand op de website van de app.

Vaste afspraken voor dat ophalen:
- eerlijke naam "WeekmandBot" met een link naar de code;
- robots.txt volgen, één verzoek tegelijk, minstens 2,5 seconden ertussen, één keer per dag;
- stoppen bij elke weigering;
- niets omzeilen;
- alleen productnaam, prijs, verpakking, link en datum bewaren;
- bij elk product terug linken naar hun site;
- direct stoppen op verzoek.

Wat ik al weet:
- Hoogvliet: de algemene voorwaarden (hoogvliet.com/algemene-voorwaarden) verbieden "de op de websites vermelde informatie te verveelvoudigen, openbaar te maken en/of te bewerken, behalve voor persoonlijk gebruik" zonder toestemming.
- Vomar: ik vond geen gebruiksvoorwaarden voor de website, alleen een privacyverklaring en een contactpagina (vomar.nl/klantenservice/contact). Bij testverzoeken op 8 december 2026 verbrak hun server een paar keer de verbinding; mijn programma stopte toen meteen.

Ik heb al conceptmails. Help me met:
1. De officiële contactroute per keten zoeken op hun eigen website, het liefst een adres voor juridische zaken of zakelijke vragen. Geef de bron-URL. Verzin geen adressen: vind je niets, zeg dat dan.
2. Mijn conceptmails kort en zakelijk houden, in het Nederlands. Doe geen beloftes die verder gaan dan de afspraken hierboven, en geef geen juridische zekerheid die je niet hebt.
3. Een korte herinneringsmail voor als er na 3 weken geen antwoord is.
4. Een checklist voor als er wel antwoord komt: welke voorwaarden ik moet vastleggen, en hoe ik het antwoord bewaar.

Belangrijk: verstuur zelf niets en neem geen contact op met de supermarkten. Ik verstuur alles zelf. Gebruik voor mijn naam en e-mailadres placeholders.
```

## Na het versturen

- **Geen antwoord betekent geen toestemming.** Blijft het stil, dan blijven deze bronnen uit, ook na een herinnering.
- **De toestemming moet over openbaar tonen gaan.** De app toont prijzen voor iedereen. Een "ja" van de klantenservice op een algemene vraag is te mager: vraag om een schriftelijk antwoord van iemand die erover mag beslissen.
- **Een "ja" meteen vastleggen,** met de datum en de voorwaarden die de supermarkt stelt:
  1. Zet in `scripts/scrapers/config.mjs` de bron op `enabled: true` en vervang de reden door een verwijzing naar de toestemming.
  2. Schrijf het op in `docs/beslissingen.md`, en houd hier de status per keten bij.
  3. Start daarna de workflow handmatig met `verken`.
- **Een "nee" of een verzoek om te stoppen:** laat de bron uit en noteer het in `docs/beslissingen.md` (regel 9 van `verantwoord-scrapen`).
- **Controleer vóór het versturen of het citaat van Hoogvliet nog klopt.** Het is gelezen op 8 december 2026; voorwaarden kunnen veranderen.

| Keten | Verstuurd op | Antwoord | Besluit |
|---|---|---|---|
| Hoogvliet | | | |
| Vomar | | | |
