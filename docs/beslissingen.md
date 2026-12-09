# Beslissingen

Een logboek van keuzes die afwijken van het oorspronkelijke plan of die later belangrijk zijn. Nieuwste onderaan.

## 2026-12-02: Aanbiedingen (na fase 0)

**Probleem:** Checkjebon heeft geen aanbiedingsveld (zie `fase-0-data-onderzoek.md`).
**Besluit:**
- **v1 (optie A):** geen aanbiedingen. De score beloont ingrediënten die **goedkoop per kg/liter** zijn bij de gekozen winkels. De uitleg bij een gerecht wordt bijvoorbeeld "kipfilet het goedkoopst per kg bij Jumbo", niet "in de aanbieding".
- **Later (optie B):** aanbiedingen afleiden uit de prijsgeschiedenis ("nu X% goedkoper dan normaal"), via een eigen GitHub Action. Pas als de basis werkt.

## 2026-12-02: Stack (fase 1)

**Besluit:** Vite + gewoon JavaScript (geen TypeScript, geen framework) + Vitest voor tests.
**Waarom:** het minste om te leren; Vite maakt statische bestanden voor GitHub Pages; tests vangen fouten in de rekenlogica op.

## 2026-12-02: Profiel-keuzes (fase 1)

- **Automatisch opslaan** bij elke wijziging (geen opslaan-knop die je kunt vergeten).
- **Opslag:** localStorage met versienummer per waarde. De prijsdata (megabytes) past daar straks niet in; die gaat in fase 6 naar de cache van de service worker.
- **Weekbudget** heeft bewust geen standaardwaarde: een verzonnen bedrag zou misleidend zijn. Zolang het leeg is, meldt de app "nog in te vullen".
- **Voorkeuren** (goedkoop / gezond / afwisselend) zijn drie schuifjes van 0 t/m 4. Die worden in fase 2 gewichten in de scorefunctie.
- **Halal:** de app belooft alleen recepten zonder varkensvlees en alcohol; of het vlees halal is, staat op het etiket. Dit staat als uitleg in de app.

## 2026-12-02: GitHub Pages naar voren gehaald (uit fase 6)

**Waarom:** zo kan elke fase direct op de telefoon getest worden, zonder Node lokaal te draaien.
**Hoe:** GitHub Actions-workflow `.github/workflows/pages.yml`. Tests + build bij elke push; publiceren alleen vanaf de standaardbranch en alleen als de tests slagen.
**Wat blijft in fase 6:** manifest, service worker en offline gebruik (de "installeerbare app"-kant).

## 2026-12-02: Verouderde ketens en eigen dataverwerking (fase 3)

De gebruiker vroeg om alle fases door te bouwen; deze twee open vragen zijn beslist volgens het advies uit fase 0. Terugdraaien kan.
- **Verouderde ketens:** alle ketens zijn kiesbaar, met per keten de datum van de prijzen. Label: *actueel* (≤ 14 dagen), *x weken oud* (≤ 60 dagen), *verouderd* (> 60 dagen). Ketens zonder data (ALDI, Ekoplaza) zijn niet kiesbaar.
- **Dataverwerking:** geen apart kopieerproces, maar een stap in de bestaande workflow (`npm run data`, `scripts/prepare-data.mjs`), die ook elke ochtend draait. Het script bewaart per keten alleen producten die bij onze ingrediënten passen (≈ 10 MB → enkele tientallen kB per keten) en houdt per keten bij wanneer de prijzen echt veranderden (vergelijking met de vorige live versie; startwaarden in `scripts/freshness-seed.json`).
- **Matching gebeurt vooraf** (in de workflow); de app kiest per ingrediënt het product met de laagste totaalprijs voor de benodigde hoeveelheid.

## 2026-12-02: Profiel uitgebreid met favoriete keukens

11 keukens, ingedeeld naar Allerhande (AH): Hollands, Italiaans, Mediterraan, Midden-Oosters, Indiaas, Indisch, Surinaams, Chinees, Thais, Japans & Koreaans, Mexicaans. Aangevinkte keukens krijgen pluspunten (geen harde filter).

## 2026-12-02: Kleine ontwerpkeuzes fase 2-6

- **Kind = halve portie** (`childPortion` in `src/planner/config.js`).
- **Voorraadkast** (zout, olie, kruiden …): eenmalig aanvinken wat je in huis hebt; de rest komt met prijs op de lijst.
- **Afdeling "Brood"** toegevoegd aan de 6 afdelingen uit het plan.
- **Gezond** = gram groente per portie (Voedingscentrum adviseert 250 g per dag), min punten voor bewerkt vlees.
- **Budget:** past de week niet, dan ruilt de planner gerechten voor goedkopere (vastgezette dagen blijven). Lukt het niet, dan zegt de app hoeveel je erboven zit.
- **Service worker met de hand geschreven** (± 70 regels) in plaats van een plugin: kleiner en te begrijpen.

## 2026-12-03: Geen lege dagen meer + nieuw ontwerp

**Probleem (gemeld door gebruiker):** steeds "Geen passend recept gevonden".
**Oorzaak:** (1) bij kooktijd 15 min was er geen enkel recept (snelste was 20 min); (2) "niet lusten" zocht stukjes tekst: "ui" sloot ook "kruiden" en "fruit" uit (33 van 40 recepten weg).
**Oplossing:**
- 27 snelle recepten erbij (nu 67; 13 van ≤ 15 min). Tests eisen genoeg snelle recepten per dieet.
- Planner laat nooit een dag leeg: past er niets binnen de kooktijd, dan het snelste passende recept; zijn er te weinig verschillende, dan een herhaling (niet op een buurdag). De app zegt dat er eerlijk bij. Dieet, allergieën en niet lusten worden nooit opgerekt.
- "Niet lusten" werkt met hele woorden, meervouden, samenstellingen en groepen ("vis", "vlees").
- Het profiel toont live hoeveel recepten passen, per kooktijd en per niet-lusten-woord.

**Ontwerp:** welkomstflow in 4 stappen, eigen lijn-iconen, lichte kopbalk, kaarten met zachte schaduw, recept in een paneel van onderen, afgevinkte producten naar "In je mandje", winkelfilter, statusregels voor prijsversheid. Bij "Nieuw menu" volgt het aantal avonden weer het profiel.

## 2026-12-03: Winkels in de buurt robuuster + 114 recepten

**Probleem (gemeld):** "in de buurt" vroeg geen toestemming. Waarschijnlijke oorzaken: toestemming eerder geweigerd of locatie uit op het toestel (browsers vragen dan niets meer), en de locatievraag werd pas ná een schermverversing gesteld.
**Oplossing:** locatievraag direct bij de tik; vooraf controleren of locatie geblokkeerd is en dan stap-voor-stap uitleg (iPhone / Android / computer); **zoeken op postcode of plaats** (Nominatim van OpenStreetMap) als alternatief zonder toestemming; bij een drukke server één keer opnieuw proberen; laatst gevonden winkels worden onthouden (alleen namen en afstanden, géén locatie).

**Recepten:** 47 snelle recepten erbij (nu 114; 36 van ≤ 15 min, 80 van ≤ 20 min, ook 10 vegan ≤ 15 min). Tijden van twijfelgevallen zijn getoetst aan online recepten (Allerhande, Plus, Conimex, Verstegen); gerechten die daar 25+ min bleken (shakshuka, rode linzensoep, pad thai) zijn vervangen of vereenvoudigd. Tekst is zelf geschreven. Simulatie: 160 weekmenu's (4 diëten × 15/20 min × 20) zonder lege dag, te lange kooktijd of herhaling.

## 2026-12-08: Eigen prijs-scraper (fase 2 van "prijzen-en-ontwerp")

**Gebouwd:** `scripts/scrapers/` met één configuratiebestand (`config.mjs`, schakelaar en reden per bron), de harde regels van `verantwoord-scrapen` als code (`lib.mjs`: eerlijke User-Agent `WeekmandBot/0.1`, robots.txt bij elke run, 2,5 s pauze, nooit parallel, maximaal 200 productpagina's per keten, stoppen bij 401/403/429/451, blokkadepagina of 3 fouten op rij), een algemene parser voor JSON-LD en meta-tags (`parse.mjs`), één bestand per keten en `run.mjs`. Uitvoer in Checkjebon-formaat `{ n, l, p, s }` met bron en datum; `prepare-data.mjs` kiest per keten de bron met de nieuwste prijsdatum en laat de vorige geslaagde scraperrun staan als een run mislukt. De matching (`match.js`) is niet aangepast.

**Route:** we zoeken niet op de sites, maar verversen alleen bekende productpagina's die bij onze ingrediënten horen (links uit Checkjebon, maximaal 2 per ingrediënt). Dat is de lichtste openbare route.

**Workflow:** de scraper draait alleen bij het dagelijkse schema en bij handmatig starten (`workflow_dispatch`, met de invoer `verken` en `ketens`), met `continue-on-error`. Rapport en ruwe antwoorden gaan als artifact mee. Deze sessie kon de supermarktsites en de artifact-opslag niet bereiken; de fixtures in `tests/fixtures/` zijn daarom ingekorte stukken van echte antwoorden uit het log van de runs (bron en run staan in elk bestand).

**Testruns:** 48097884594 (alle zes, verkenning), 48098921528 (Dirk, DekaMarkt, Vomar), 48099530839 (Vomar). Maximaal 3 per keten, zoals afgesproken.

| Keten | robots.txt | Voorwaarden | Uitkomst |
|---|---|---|---|
| Albert Heijn | **HTTP 403** voor WeekmandBot (niet te lezen) | niet bereikt | **Uit.** Weerstand bij de eerste aanvraag (regel 6). Niet omzeild. |
| Dirk | productpagina's toegestaan | `dirk.nl/algemene-voorwaarden` verbiedt "via robots … te spideren, scrapen, doorzoeken" en het "herhaald en systematisch opvragen en hergebruiken" van inhoud | **Uit.** Parser werkte (3 van 3 prijzen via JSON-LD), maar de voorwaarden verbieden het: harde grens. |
| PLUS | productpagina's toegestaan | niet gevonden | **Uit.** Pagina's zijn een lege JavaScript-schil zonder prijs of gestructureerde data. De interne API nabootsen mag niet (regel 1 en 4). |
| DekaMarkt | productpagina's toegestaan | algemene voorwaarden en disclaimer gelezen: geen expliciet verbod gevonden, wel "alle rechten van intellectuele eigendom" voorbehouden | **Uit.** De bekende productlinks geven allemaal "Het artikel is niet gevonden"; de site heeft een nieuwe structuur (`/producten/<categorie>`). Een zwaardere route (categoriepagina's doorlopen) is bewust niet gebouwd. |
| Hoogvliet | productpagina's toegestaan | `hoogvliet.com/algemene-voorwaarden`: "Het is niet toegestaan om zonder toestemming … de op de websites vermelde informatie te verveelvoudigen, openbaar te maken en/of te bewerken, behalve voor persoonlijk gebruik." | **Uit.** Technisch werkt het (prijs via JSON-LD), maar Weekmand maakt prijzen openbaar: eerst toestemming nodig. |
| Vomar | productpagina's toegestaan | geen voorwaardenpagina gevonden (alleen klantenservice en privacyverklaring) | **Uit.** In run 1 werkte de parser op de echte pagina (prijs uit de beschrijving), maar in run 2 en 3 verbrak de server 3 verbindingen op rij en stopte de scraper. Voorwaarden eerst handmatig controleren. |

**Gevolg:** voor alle ketens blijft Checkjebon voorlopig de bron. De scraper staat klaar: zodra een supermarkt toestemming geeft (of de voorwaarden het toelaten), is het `enabled: true` zetten in `config.mjs`.

**Kleine keuzes:** een 404 (product bestaat niet meer) telt niet als weerstand, maar wel als "niet gevonden" in het rapport. robots.txt die niet met HTTP 200 terugkomt, telt als "niet op te halen" (keten overslaan), ook bij 404. De drempel van 70% en de "3× hoger of lager"-controle vergelijken met de vorige geslaagde run (in `meta.json`) en met de Checkjebon-prijs van hetzelfde product.

## 2026-12-08: Prijsleeftijd, eigen prijzen, opties en ontwerp (fase 1, 3, 4, 5 van "prijzen-en-ontwerp")

**Fase 1, prijsleeftijd:** elke prijsoptie krijgt bron, datum en leeftijd (`actueel` ≤ 14 dagen, `oud` ≤ 60, `verouderd` > 60). "Gecontroleerd" = zekere match (`confident === true`) én actuele prijs (`isVerified` in `src/list/pricing.js`); verouderd en geschat zijn het nooit. Per product één status (`priceStatus`). Is een hele keten verouderd, dan staat er één rustige zin bovenaan die bon in plaats van een waarschuwing per product (die werd te luid).

**Fase 3, eigen prijzen:**
- De productkeuzes gingen van versie 1 (`{ ingId: { chainId, l } }`) naar versie 2 (`{ ingId: { product?, price? } }`); `storage.js` kreeg migraties (`load(key, versie, { migrate })`) en slaat de nieuwe versie meteen op.
- Een eigen prijs geldt per verpakking van het product waarbij hij is ingevuld (zonder product: als totaal). Hij telt mee in `best()` en `unitPrice()`, dus ook in de menuplanner.
- Kies je daarna een ander product, dan vervalt de eigen prijs (die hoorde bij het vorige product); de app meldt dat.
- De knop "Prijs aanpassen" is het bedrag zelf (met potloodje en schermlezerlabel "Prijs aanpassen voor …"), in plaats van een extra tekstknop per product: dat hield de rijen rustig op 375 px.

**Fase 4, opties:** `topOptions()` (`src/list/topOptions.js`) neemt alleen echte producten met een link en een bekende verpakking, sorteert op totaalprijs voor de benodigde hoeveelheid, zet zekere matches vóór onzekere en toont er maximaal 3. Het woord "aanbieding" gebruiken we niet: Dirk zet "Aanbieding:" voor élke producttitel, dus dat is geen betrouwbaar signaal, en Checkjebon geeft het niet aan.

**Fase 5, ontwerp:** plan in `docs/ontwerp.md` (de lijst als kassabon, kassastrook als enige opvallende element). Lettertype Atkinson Hyperlegible wordt meegebundeld (OFL), zodat het offline werkt en er niets naar Google gaat. Koppen overal in zinsletters. Bevindingen van `web-design-guidelines` zijn opgelost, behalve:
- Title Case (geldt niet, zie `CLAUDE.md`);
- het lettertype voorladen (`preload`): Vite geeft het bestand een hash, en `font-display: swap` voorkomt onzichtbare tekst;
- de winkelfilter in de URL: die is tijdelijk, zoals in een app.

**Testen:** de browsertest staat in `tests/browser/test_lijst.py` (Python Playwright, skill `webapp-testing`). In deze sessie is het Python-pakket met `pip` geïnstalleerd en is de al aanwezige Chromium gebruikt (geen extra browserdownload).

**Gevonden en opgelost:** "Citroen" matchte bij AH een "Grolsch Radler citroen 0.0%"; de uitsluitwoorden van citroen zijn aangevuld (radler, bier, frisdrank, limonade, siroop, thee, water). `match.js` is niet aangepast.

## 2026-12-08: Toestemming vragen aan Hoogvliet en Vomar

Conceptmails en een vervolgplan staan in `docs/toestemming-mails.md`. Tot er een schriftelijk "ja" is, blijven beide bronnen uit (`enabled: false`); geen antwoord telt als geen toestemming.

## 2026-12-08: Menu, winkels en profiel op papier; review; browsertest in CI

**Ontwerp (skill `frontend-design`, plan in `docs/ontwerp.md` deel 2):** de andere schermen horen nu bij dezelfde familie als de kassabon: één vel per onderwerp, dunne lijnen in plaats van losse kaarten met schaduw.
- Menu = weekbriefje: zeven regels met dagafkorting en het teken van het hoofdingrediënt, meta in woorden ("15 min, Italiaans, € 0,57 per portie") en één korte reden ("Goedkoop, en nog 2 redenen"). De volledige redenen staan in het receptpaneel. De weekkosten staan in dezelfde kassastrook als op de lijst. Overal "per portie" (een kind telt als halve portie, dus "per persoon" klopte niet).
- Winkels = keuzelijstje: geen gekleurde letter-vakjes meer (willekeurige kleur, geen informatie). "Verouderd" is oker, niet rood.
- Profiel = formulier: −/+ naast het label, het inzicht als gewone zin in plaats van een tegel met een groot getal.
- Bewust niet: twee kooktijd-knoppen naast elkaar. Met "35 recepten" erin past er maar één per regel op 375 px; een korter label ("15 min (35)") is minder duidelijk.

**Review (skill `web-design-guidelines`):** alle bevindingen in `bestand:regel` staan in `docs/review-web-design-guidelines.md`, met per commit wat is opgelost en wat bewust niet. De belangrijkste: de weekregel had `role="button"` met een echte knop erin (die kan voor schermlezers wegvallen); nu is het gerecht een echte knop met een uitgerekt klikvlak. "Nieuw menu", "Ander gerecht" en "Terug naar winkelprijs" zijn ongedaan te maken via de melding.

**Gevonden bug:** "Nieuw menu" gaf bij een krap budget ongeveer 1 op de 5 keer precies hetzelfde menu. `planNewWeek` probeert nu tot 12 seeds en zegt eerlijk als er geen ander menu is. De gewichten van de planner zijn niet aangepast; dat is een aparte keuze (meer toeval = minder goedkoop of gezond).

**Browsertest in CI:** `tests/browser/test_lijst.py` draait na de build in GitHub Actions, met Playwright in een venv (versie vast in `tests/browser/requirements.txt`) en zonder nieuwe externe action. Hij blokkeert het publiceren, ook bij de dagelijkse run: liever een dag de vorige versie online dan een kapotte lijst. Omdat de prijsdata elke run vers zijn, kiest de test zelf een actuele en een verouderde keten uit `meta.json` in plaats van "AH is verouderd" vast te zetten.

