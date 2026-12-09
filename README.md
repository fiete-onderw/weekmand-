# Weekmand

Gratis web-app (PWA) die een weekmenu en een complete boodschappenlijst maakt, afgestemd op jouw huishouden, dieet en budget. Geen account: alles blijft op je eigen toestel.

**Status:** profiel, winkels (ook via locatie), weekmenu met uitlegbare scores, boodschappenlijst met prijzen en afvinken, offline gebruik. Op de branch `prijzen-en-ontwerp` daarbij: prijsleeftijd per product, prijzen zelf aanpassen, de goedkoopste opties per product, een vernieuwde lijst en een eigen prijs-scraper (die nu bewust nog uit staat, zie hieronder). Zie `docs/` voor het data-onderzoek, het ontwerp en de genomen beslissingen.

**Live versie:** https://fiete-onderw.github.io/weekmand-/

## Publiceren

Elke push naar de standaardbranch wordt automatisch getest, gebouwd en gepubliceerd op GitHub Pages (zie `.github/workflows/pages.yml`). Falen de tests, dan wordt er niets gepubliceerd. Op andere branches draaien alleen de tests en de build.

Voortgang en fouten zie je op GitHub onder het tabblad **Actions**.

Eenmalige instelling (al gedaan als de live versie werkt): **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Zelf draaien

Je hebt [Node.js](https://nodejs.org/) nodig, versie **22.12 of nieuwer** (kies de "LTS"-versie op de website). Controleer je versie met `node --version`.

```bash
git clone https://github.com/fiete-onderw/weekmand-.git
cd weekmand-
git checkout claude/nice-gauss-uep14h
npm install
npm run data   # prijsdata ophalen (eenmalig, of als je verse prijzen wilt)
npm run dev
```

Open daarna het adres dat in de terminal verschijnt (meestal http://localhost:5173).

**Op je telefoon testen** (telefoon en computer op hetzelfde wifi-netwerk):

```bash
npm run dev -- --host
```

Open dan op je telefoon het adres achter `Network:` (bijvoorbeeld `http://192.168.1.20:5173`).

## Commando's

| Commando | Wat het doet |
|---|---|
| `npm run dev` | Start de ontwikkelserver; de browser ververst vanzelf als je een bestand opslaat |
| `npm test` | Draait de automatische tests (map `tests/`) |
| `npm run build` | Maakt de statische bestanden voor publicatie (map `dist/`) |
| `npm run preview` | Bekijkt het resultaat van `build` lokaal |
| `npm run data` | Haalt Checkjebon-prijzen op en maakt `public/data/` (gebeurt online elke ochtend automatisch) |

De browsertest (`tests/browser/test_lijst.py`) draait bij elke push in GitHub Actions, na `npm run build`. Mislukt hij, dan wordt er niets gepubliceerd. De screenshots staan bij de run onder "Artifacts" (`browser-screenshots`). Zelf draaien staat bovenin het testbestand.

## Opbouw van de code

```
index.html               de pagina: kop, plek voor het scherm, tabbalk
src/main.js              startpunt: koppelt opslag, schermen en router
src/profile.js           profiel: keuzelijsten, standaardwaarden, controles (geen schermcode)
src/storage.js           opslaan/laden op het toestel (localStorage, met versienummer)
src/ui/router.js         welk scherm je ziet (#/profiel, #/menu, …)
src/ui/profileView.js    het profielformulier
src/state.js             wat de app onthoudt (winkels, menu, vinkjes, voorraad, productkeuzes)
src/format.js            bedragen, hoeveelheden en datums in Nederlandse notatie
src/data/                recepten, ingrediënten, ontbijt/lunch-producten, vaste lijsten, prijsdata laden
src/planner/config.js    ★ de gewichten van het scoresysteem — hier mag je mee spelen
src/planner/planner.js   menuplanner (filters, score, budget, uitleg)
src/matching/match.js    ingrediënt → supermarktproduct (zoektermen, verpakking, zekerheid)
src/list/                prijzen kiezen en boodschappenlijst samenstellen
src/list/userPrices.js   eigen productkeuzes en eigen prijzen (alleen logica)
src/list/topOptions.js   de 2 à 3 goedkoopste opties per product
src/stores/nearby.js     supermarkten in de buurt via OpenStreetMap
src/ui/                  de schermen (profiel, winkels, menu, lijst)
src/pwa.js, public/sw.js offline gebruik en "nieuwe versie"-melding
scripts/                 prijsdata verwerken (draait dagelijks in GitHub Actions)
scripts/scrapers/        eigen prijs-scraper: config.mjs (schakelaar per bron), lib.mjs (regels), parsers per keten
tests/fixtures/          voorbeeldantwoorden voor de scraper-tests (tests gaan nooit het internet op)
tests/browser/           browsertest van de lijst in Python (skill webapp-testing), ook in GitHub Actions
src/style.css            opmaak (kleuren bovenaan als variabelen, ook donkere modus)
tests/                   automatische tests van de logica
docs/                    onderzoek, ontwerp (ontwerp.md), review, beslissingen en screenshots
```

Regel: **logica** (`profile.js`, `storage.js`, `planner/`, `matching/`, `list/`) bevat geen HTML, zodat je het los kunt testen. **Schermen** staan in `src/ui/`.

## Prijzen: waar ze vandaan komen

- **Checkjebon** (open data, MIT) is de bron voor alle ketens. Per keten verschilt hoe vers die data is; de app toont bij elk product de bron en de datum van de prijs, en zet een rustige waarschuwing bij prijzen ouder dan 60 dagen.
- **"Gecontroleerd"** staat er alleen als het product zeker past én de prijs hooguit 14 dagen oud is.
- **Eigen prijs-scraper** (`scripts/scrapers/`): ververst alleen bekende productpagina's die bij onze ingrediënten horen, met een eerlijke User-Agent, robots.txt bij elke run, minstens 2 seconden tussen verzoeken, en stoppen bij elke vorm van weerstand (regels in `.claude/skills/verantwoord-scrapen`). Per keten kiest de app de bron met de nieuwste prijsdatum. **Op dit moment staan alle bronnen uit**, elk met een reden in `scripts/scrapers/config.mjs`: AH weigert de bot (HTTP 403), de voorwaarden van Dirk en Hoogvliet verbieden het, PLUS heeft geen prijzen in de openbare pagina's, DekaMarkt-links werken niet meer en bij Vomar zijn de voorwaarden nog niet gecontroleerd. Details: `docs/beslissingen.md`.
- De scraper draait alleen bij het dagelijkse schema of als je hem handmatig start: GitHub → Actions → "Testen en publiceren" → *Run workflow* (met de keuzes `verken` en `ketens`). Hij kan het publiceren nooit blokkeren. Het rapport staat bij de run onder *Artifacts*.

## Prijzen zelf aanpassen

Tik op een prijs in de lijst om hem aan te passen (bijvoorbeeld 2,49; alleen bedragen tussen € 0 en € 100). Jouw prijs krijgt het label "Jouw prijs" met de datum, telt mee in alle totalen en in de menuplanner, en blijft **alleen op je eigen toestel**: er wordt niets verstuurd. Verandert de winkelprijs later, dan zie je "Winkelprijs is nu € …". Met *Terug naar winkelprijs* zet je hem terug.

## Bronnen en licenties

- Prijsdata: [Checkjebon](https://github.com/supermarkt/checkjebon), MIT-licentie, © 2022 supermarkt.
- Lettertype: [Atkinson Hyperlegible](https://github.com/google/fonts/tree/main/ofl/atkinsonhyperlegible), © 2020 Braille Institute of America, SIL Open Font License (zie `src/assets/fonts/OFL.txt`).
- Winkels in de buurt: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-bijdragers (ODbL), via de Overpass API.
- Recepten: zelf geschreven voor Weekmand.

## Spelen met de planner

Open `src/planner/config.js`. Elk gewicht staat erin met uitleg. Verhoog bijvoorbeeld `leftover` om restjes zwaarder te laten wegen, of `repeatMain` (negatief) om herhaling harder te straffen. Draai daarna `npm test` en kijk in de app wat er verandert.
