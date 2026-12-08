---
name: verantwoord-scrapen
description: Regels en werkwijze voor het ophalen van supermarktprijzen voor Weekmand (scripts/ en GitHub Actions). Gebruik bij het bouwen, wijzigen of repareren van een prijs-scraper of bij het toevoegen van een nieuwe prijsbron.
---

# Verantwoord scrapen voor Weekmand

Weekmand is een gratis app zonder winstoogmerk. De scraper haalt alleen op wat de app echt nodig heeft, zegt eerlijk wie hij is en stopt zodra een supermarkt weerstand biedt. Die houding houdt het juridische en technische risico klein. Breek de harde regels nooit, ook niet om een keten "toch werkend" te krijgen: dan blijft de vorige data staan en meld je het probleem.

## Harde regels

1. **Eerlijke identiteit.** Gebruik als User-Agent `WeekmandBot/<versie> (+https://github.com/fiete-onderw/weekmand-)`. Doe je nooit voor als browser of als de app van een supermarkt: geen nagebootste User-Agent, geen app-headers, -tokens of -handtekeningen.
2. **Niets omzeilen.** Werk niet om inloggen, captcha's, bot-detectie, rate limits of IP-blokkades heen. Gebruik geen stealth-browsers, proxies of geroteerde IP-adressen.
3. **robots.txt volgen.** Haal robots.txt bij elke run op en vraag geen pad op dat voor `*` of `WeekmandBot` is uitgesloten. Lukt het ophalen niet, sla die keten dan deze run over.
4. **Alleen openbaar.** Gebruik alleen pagina's en endpoints die zonder account te bereiken zijn. Een API die alleen werkt als je je voordoet als de app van de supermarkt, is verboden (zie regel 1).
5. **Zuinig.** Zoek alleen naar de ingrediënten uit `src/data/ingredients.json` en de producten uit `src/data/basics.json`. Doe verzoeken achter elkaar, nooit parallel, met minstens 2 seconden ertussen per domein, en draai één keer per dag. Stel een maximum aantal verzoeken per run in.
6. **Stoppen bij weerstand.** Bij HTTP 401, 403, 429 of 451, bij een captcha- of blokkadepagina, of na 3 fouten op rij stopt die keten voor deze run. Probeer het in dezelfde run niet opnieuw. De vorige data blijft staan en het probleem komt in het rapport.
7. **Weinig opslaan.** Bewaar alleen productnaam, prijs, verpakking of maat, de productlink en de datum. Geen afbeeldingen, logo's, beschrijvingen of reviews.
8. **Terug linken.** Elk product in de app linkt naar de productpagina op de website van de supermarkt.
9. **Uitzetten op verzoek.** Elke bron heeft een schakelaar (`enabled: false`) in één configuratiebestand. Vraagt een supermarkt om te stoppen, zet de bron dan direct uit en leg dat vast in `docs/beslissingen.md`.

## Werkwijze voor een nieuwe bron

1. Lees de robots.txt en de gebruiksvoorwaarden van de site. Schrijf in `docs/beslissingen.md` wat je vond, welke paden je gebruikt en waarom die zijn toegestaan.
2. Kies de lichtste openbare route. Gestructureerde data (JSON-LD of de JSON in de openbare webpagina) gaat vóór het parsen van HTML.
3. Schrijf de parser als pure functie (HTML of JSON erin, producten eruit) en test hem op opgeslagen voorbeeldbestanden in `tests/fixtures/`. Tests gaan nooit het internet op.
4. Lever de uitvoer in hetzelfde formaat als de Checkjebon-producten (`{ n, l, p, s }`), met daarbij de bron en de datum. Dan werkt de bestaande matching (`src/matching/match.js`) zonder aanpassingen.
5. Controleer de uitkomst:
   - Een prijs ligt tussen € 0,05 en € 100, anders gooi je hem weg.
   - Vindt de run minder dan 70% van de producten van de vorige geslaagde run, dan telt de hele bron als mislukt en blijft de vorige data staan.
   - Is een prijs meer dan 3× hoger of lager dan bij de vorige run, markeer hem dan als twijfelachtig en meld hem in het rapport.
6. Schrijf per run een kort rapport: per keten het aantal opgehaalde producten, wat is overgeslagen en waarom, de fouten en de duur.

## Techniek

- Gebruik Node.js 22 met `.mjs`-bestanden in `scripts/`, net als `scripts/prepare-data.mjs`, en de ingebouwde `fetch`. Voeg alleen een dependency toe als het echt niet anders kan: één klein, veelgebruikt pakket, vastgelegd in `package-lock.json`.
- De scraper draait in de bestaande GitHub Actions-workflow, vóór de app gebouwd wordt. Een mislukte scraper mag het publiceren nooit blokkeren: dan blijft de vorige data staan.
- Checkjebon blijft de bron voor ketens die daar actueel zijn. Per keten kiest de app de bron met de nieuwste prijsdatum.
