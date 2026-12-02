# Weekmand

Gratis web-app (PWA) die een weekmenu en een complete boodschappenlijst maakt, afgestemd op jouw huishouden, dieet en budget. Geen account: alles blijft op je eigen toestel.

**Status:** fase 1 van 6 (projectopzet + profielscherm + opslag). Zie `docs/` voor het data-onderzoek en de genomen beslissingen.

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

## Opbouw van de code

```
index.html               de pagina: kop, plek voor het scherm, tabbalk
src/main.js              startpunt: koppelt opslag, schermen en router
src/profile.js           profiel: keuzelijsten, standaardwaarden, controles (geen schermcode)
src/storage.js           opslaan/laden op het toestel (localStorage, met versienummer)
src/ui/router.js         welk scherm je ziet (#/profiel, #/menu, …)
src/ui/profileView.js    het profielformulier
src/ui/placeholderView.js tijdelijke schermen voor latere fases
src/style.css            opmaak (kleuren bovenaan als variabelen, ook donkere modus)
tests/                   automatische tests van de logica
docs/                    onderzoek en beslissingen
```

Regel: **logica** (`profile.js`, `storage.js`, straks `planner/`, `matching/`) bevat geen HTML, zodat je het los kunt testen. **Schermen** staan in `src/ui/`.

## Bronnen en licenties

- Prijsdata (vanaf fase 3): [Checkjebon](https://github.com/supermarkt/checkjebon), MIT-licentie, © 2022 supermarkt.
