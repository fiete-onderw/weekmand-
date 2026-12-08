# Ontwerp: de vernieuwde boodschappenlijst

Gemaakt met de skill `frontend-design` (december 2026). Geldt voor het lijstscherm en de panelen "Kies een product" en "Prijs aanpassen". De rest van de app neemt de kleuren, het lettertype en de zinsletters over.

## Onderwerp, publiek en hoofdtaak

- **Onderwerp:** de wekelijkse boodschappen van een Nederlands huishouden.
- **Publiek:** mensen die met één hand en weinig tijd door de supermarkt lopen, vaak met een vast weekbudget.
- **Hoofdtaak van het scherm:** snel afvinken wat je pakt, en op elk moment eerlijk zien wat het kost, hoe oud een prijs is en waar hij vandaan komt.

## Concept: de lijst als kassabon

Een boodschappenlijst en een kassabon zijn de twee papiertjes die iedereen kent van de supermarkt. De lijst krijgt de rust en de rechte kolommen van een bon:

- Bedragen staan rechts in één kolom, met cijfers van gelijke breedte, zodat je ze in één oogopslag vergelijkt.
- Per winkel één "bon" (één vlak), geen stapel losse kaartjes.
- Afdelingen zijn een dunne lijn met een woord, zoals de kopjes op een bon.
- **Het ene memorabele element:** onderaan een **kassastrook** met een gekartelde bovenrand. Die loopt mee terwijl je scrolt en toont je totaal, wat er nog over is van je budget en hoeveel er al in je mandje zit.

## Kleuren

| Naam | Licht | Donker | Gebruik |
|---|---|---|---|
| Inkt | `#18221D` | `#E6ECE8` | tekst |
| Potlood | `#5B6760` | `#A3B0A8` | bijzaken (product, bron, datum) |
| Bladgroen | `#1C6B44` | `#5CC48D` | acties, afgevinkt, "gecontroleerd" |
| Bon | `#FFFFFF` | `#18201C` | vlak van de lijst en de kassastrook |
| Grond | `#EDF1EC` | `#0F1512` | achtergrond (koel saliegroen, geen warm crème) |
| Oker | `#8A5A00` op `#FBEFD6` | `#E5B160` op `#33270F` | rustige waarschuwing: verouderde prijs, controleer product |

Contrast: inkt en potlood op bon halen WCAG AA voor tekst (potlood `#5B6760` op wit ≈ 5,9 : 1). Bladgroen `#1C6B44` op wit ≈ 6,4 : 1.

## Lettertype

**Atkinson Hyperlegible** (Braille Institute, SIL Open Font License), regular en bold, meegeleverd in `public/fonts/` zodat het offline werkt en er niets naar een externe dienst gaat. Gekozen omdat het is ontworpen om letters en cijfers zo goed mogelijk uit elkaar te houden (1/l/I, 0/O): precies wat je nodig hebt als je in een volle winkel snel een bedrag of hoeveelheid leest. Eén familie voor alles; hiërarchie via grootte en gewicht.

Schaal (mobiel): 28 / 20 / 17 / 15 / 13 px. Bedragen gebruiken `font-variant-numeric: tabular-nums`.

## Wireframe op 375 px

```
┌─────────────────────────────────────┐
│ ▣ Weekmand                          │  kopbalk
├─────────────────────────────────────┤
│ Boodschappen                        │  titel 28 px
│ Nog 31 van 32 producten             │
│ ┌ Alles ┬ Jumbo ┬ Lidl ┐            │  winkelkeuze (bij 2 winkels)
│                                     │
│ ┌─────────────────────────────────┐ │  bon van één winkel
│ │ Jumbo                  € 19,67  │ │
│ │ Groente en fruit ────────────── │ │  afdeling: woord + lijn
│ │ ◯ Paprika 3 stuks      € 2,37 ✎ │ │  vinkje · naam · prijsknop
│ │   Jumbo Paprika rood, per stuk ⇄│ │  product · ander product
│ │   ✓ Checkjebon, prijs van 1 dec │ │  bron en datum
│ │ ◯ Ui 2 stuks           € 1,29 ✎ │ │
│ │   …                             │ │
│ └─────────────────────────────────┘ │
│ In je mandje (1)                  › │
│ Voorraadkast                      › │
│ Over de prijzen                   › │
│ /\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/\/ │  gekartelde rand
│ Totaal € 37,03     nog € 52,97 over │  kassastrook (plakt onderaan)
│ ████████████░░░░░░░  12 van 32      │
├─────────────────────────────────────┤
│  Menu   Lijst   Winkels   Profiel   │  tabbalk
└─────────────────────────────────────┘
```

Paneel "Kies een product":

```
┌─────────────────────────────────────┐
│ Kipfilet, 600 g             Sluiten │
│ Goedkoopste opties voor 600 g       │
│ ┌─────────────────────────────────┐ │
│ │ Jumbo                   € 6,98  │ │  winkelnaam als tekst, totaal rechts
│ │ Jumbo Kipfilet 300 g            │ │
│ │ 2 pakken van 300 g, € 11,63/kg  │ │
│ │ ✓ Gecontroleerd, prijs van 1 dec│ │  of: oker "prijs kan verouderd zijn"
│ │ [ Kies dit product ] Bekijk ↗   │ │
│ └─────────────────────────────────┘ │
│ (nog 1 à 2 opties)                  │
│ Meer producten (12)               › │
└─────────────────────────────────────┘
```

Uitlijning: alles links uitgelijnd, bedragen rechts. Geen gecentreerde tekst behalve in lege toestanden.

## Principes

1. **Eén memorabel ding:** de kassastrook. Al het andere is rustig: geen schaduw-op-schaduw, één vlak per winkel.
2. **Eerlijk over prijzen, in gewone woorden:** elke prijs zegt waar hij vandaan komt en hoe oud hij is ("Checkjebon, prijs van 1 dec"). Verouderd is oker en rustig, nooit rood alarm. "Gecontroleerd" staat er alleen bij een zekere match met een actuele prijs. Het woord "aanbieding" gebruiken we niet, tenzij een bron het zelf aangeeft.
3. **Eén hand:** afvinken is de hele rij; alle knoppen zijn minstens 44 × 44 px en zitten rechts, binnen duimbereik.
4. **Zinsletters, geen hoofdletterlabels** (zie `CLAUDE.md`), en geen ketens van middenpunten: we schrijven gewone zinsdelen met komma's.
5. **Beweging alleen als antwoord op een actie:** een afgevinkt product schuift weg, een paneel schuift omhoog. Geen animaties bij het laden. `prefers-reduced-motion` wordt gerespecteerd.

## Toets aan de brief (wat ik bewust heb aangepast)

- Het oude ontwerp gebruikte de "SaaS-kaartjes" (veel identieke witte kaarten met dezelfde zachte schaduw) en labels in hoofdletters ("JOUW WEEK"). Beide zijn generieke standaarden. Vervangen door één bon-vlak per winkel en kopjes in zinsletters.
- Meta-regels als "15 min · Italiaans · € 0,41" (middenpunten) vervangen door gewone zinsdelen met komma's in de nieuwe lijst.
- Geen warm crème met terracotta en geen zwarte achtergrond met felle accentkleur: de grond is koel saliegroen en de accentkleur is het bladgroen dat Weekmand al had.
- Geen monospace-lettertype voor bedragen: tabulaire cijfers van het gewone lettertype zijn rustiger en beter leesbaar.
