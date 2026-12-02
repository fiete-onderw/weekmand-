# Weekmand

Gratis web-app (PWA) die een weekmenu en een complete boodschappenlijst maakt, afgestemd op jouw huishouden, dieet en budget. Geen account: alles blijft op je eigen toestel.

**Status:** alle 6 fases gebouwd: profiel, winkels (ook via locatie), weekmenu met uitlegbare scores, boodschappenlijst met prijzen en afvinken, offline gebruik. Zie `docs/` voor het data-onderzoek en de genomen beslissingen.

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
src/stores/nearby.js     supermarkten in de buurt via OpenStreetMap
src/ui/                  de schermen (profiel, winkels, menu, lijst)
src/pwa.js, public/sw.js offline gebruik en "nieuwe versie"-melding
scripts/                 prijsdata verwerken (draait dagelijks in GitHub Actions)
src/style.css            opmaak (kleuren bovenaan als variabelen, ook donkere modus)
tests/                   automatische tests van de logica
docs/                    onderzoek en beslissingen
```

Regel: **logica** (`profile.js`, `storage.js`, `planner/`, `matching/`, `list/`) bevat geen HTML, zodat je het los kunt testen. **Schermen** staan in `src/ui/`.

## Bronnen en licenties

- Prijsdata: [Checkjebon](https://github.com/supermarkt/checkjebon), MIT-licentie, © 2022 supermarkt.
- Winkels in de buurt: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-bijdragers (ODbL), via de Overpass API.
- Recepten: zelf geschreven voor Weekmand.

## Spelen met de planner

Open `src/planner/config.js`. Elk gewicht staat erin met uitleg. Verhoog bijvoorbeeld `leftover` om restjes zwaarder te laten wegen, of `repeatMain` (negatief) om herhaling harder te straffen. Draai daarna `npm test` en kijk in de app wat er verandert.
