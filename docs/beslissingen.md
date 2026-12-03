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
