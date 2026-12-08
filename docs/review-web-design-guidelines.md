# Review met web-design-guidelines

Review van de UI na het herontwerp van menu, winkels en profiel, met de regels uit `.claude/skills/web-design-guidelines/references/command.md` (vastgepinde versie, SHA-256 `d246b026…0234`). De regelnummers horen bij commit `72051ee`.

Bereik: `index.html`, `src/main.js`, `src/format.js`, `src/style.css`, `src/ui/*.js` en de teksten uit `src/stores/nearby.js`, `src/profile.js` en `src/list/userPrices.js` die op het scherm komen.

De regel "Title Case for headings/buttons" geldt niet: `CLAUDE.md` schrijft gewone zinsletters voor.

## Bevindingen

### src/ui/menuView.js

- `src/ui/menuView.js:172` - `role="button"` op de hele regel, met een echte `<button>` (ander gerecht) erin; kinderen van role=button zijn presentational, dus de wisselknop kan voor schermlezers wegvallen → gerecht als echte `<button>`, rij klikbaar via een uitgerekt vlak
- `src/ui/menuView.js:60` - "Nieuw menu" vervangt het hele menu meteen, zonder bevestiging of ongedaan maken → ongedaan-maken in de melding
- `src/ui/menuView.js:70` - "Ander gerecht" gooit het oude gerecht meteen weg → ongedaan-maken in de melding

### src/ui/listView.js

- `src/ui/listView.js:313` - "Terug naar winkelprijs" wist je eigen prijs meteen → ongedaan-maken in de melding
- `src/ui/listView.js:155` - checkbox "al in huis" zonder `name`
- `src/ui/listView.js:184` - afvink-checkbox zonder `name`
- `src/ui/listView.js:14` - bedrag met `toFixed().replace('.', ',')` → `Intl.NumberFormat`

### src/ui/storesView.js

- `src/ui/storesView.js:117` - afstand met `toFixed(1).replace('.', ',')` → `Intl.NumberFormat`
- `src/ui/storesView.js:128` - lijdende vorm: "Je locatie wordt afgerond en niet bewaard"
- `src/ui/storesView.js:133` - eerste persoon: "Gebruik mijn locatie"
- `src/ui/storesView.js:141` - placeholder eindigt niet op `…`; postcode zonder `spellcheck="false"`
- `src/ui/storesView.js:171` - lijdende vorm: "prijzen worden geschat"
- `src/ui/storesView.js:89` - ketennaam zonder `translate="no"` (automatisch vertalen kan "Plus" of "Spar" verhaspelen)

### src/ui/profileView.js

- `src/ui/profileView.js:296` - eerste persoon: "Dit lust ik niet"
- `src/ui/profileView.js:297` - rechte aanhalingstekens `"vis"`, `"vlees"` en `komma's` → `“vis”`, `komma’s`
- `src/ui/profileView.js:298` - placeholder eindigt niet op `…`
- `src/ui/profileView.js:329` - placeholder "75" eindigt niet op `…` en toont geen voorbeeld
- `src/ui/profileView.js:339` - `<img>` zonder `width`/`height` (verspringen bij laden)
- `src/ui/profileView.js:362` - lijdende vorm: "Wijzigingen worden automatisch bewaard"
- `src/ui/profileView.js:369` - eerste persoon: "Naar mijn weekmenu"
- `src/ui/profileView.js:380` - getalveld zonder `autocomplete`
- `src/ui/profileView.js:254` - bedrag met `toFixed().replace('.', ',')` → `Intl.NumberFormat`

### src/style.css

- `src/style.css:576` - `outline: none` op de invoer van de −/+ knoppen zonder vervanging → `.stepper:focus-within`
- `src/style.css:2168` - wel `scroll-padding-bottom`, geen `scroll-padding-top`: de plakkende kop kan het element met focus bedekken
- `src/style.css:1625` - bij `prefers-reduced-motion` blijven oneindige animaties (laad-shimmer) doorlopen → ook `animation-iteration-count: 1`
- `src/style.css:2072` - kassastrook-balk animeert `width` → `transform: scaleX()`
- `src/style.css:863` - voortgangsbalk welkomstflow animeert `width` → `transform: scaleX()`
- `src/style.css:1181` - `.progress-bar` wordt nergens meer gebruikt → weg
- `src/style.css:2185` - geen hover-toestand voor de klikbare regels (`.week-row`, `.store`) en keuzepillen

### src/ui/dom.js

- `src/ui/dom.js:124` - breedte van de balk via `width` (zie style.css:2072)
- `src/ui/dom.js:34` - melding kan geen actie dragen → nodig voor ongedaan maken

### index.html

- `index.html:22` - merknaam "Weekmand" zonder `translate="no"`

### src/stores/nearby.js

- `src/stores/nearby.js:106` - rechte aanhalingstekens rond de zoekterm
- `src/stores/nearby.js:154` - rechte aanhalingstekens in de hulpstappen
- `src/stores/nearby.js:155` - rechte aanhalingstekens in de hulpstappen

### src/profile.js

- `src/profile.js:149` - foutmelding "Vul je weekbudget in." zegt niet hoe → voorbeeld erbij

### src/main.js, src/format.js

✓ pass

## Gevonden tijdens het oplossen

- `src/ui/listView.js:316` - lijdende vorm: "Er wordt niets verstuurd"
- `src/ui/menuView.js:115` - eerste persoon: "Maak mijn weekmenu"
- `src/stores/nearby.js:156` - hulpstappen noemden de oude knoptekst "Gebruik mijn locatie"
- `src/style.css:1521` - melding gecentreerd met `left: 50%` + `translate(-50%)`: daardoor kreeg hij maar de halve schermbreedte en brak de tekst over drie regels
- `src/ui/menuView.js:56` - "Nieuw menu" gaf bij een krap budget ongeveer 1 op de 5 keer exact hetzelfde menu, met de melding "Nieuw weekmenu gemaakt" (geen guideline-regel, wel een bug)

## Opgelost

| Commit | Wat |
| --- | --- |
| `830bd4a` | weekregel als echte knop; focus bij −/+; `scroll-padding-top`; oneindige animaties stoppen bij reduced motion; balken met `transform`; hover voor regels en pillen; `.progress-bar` weg |
| `af7f577` | `planNewWeek`: "Nieuw menu" geeft een ander menu, of zegt eerlijk dat dat niet kan |
| `21fc7e4` | ongedaan maken na "Nieuw menu", "Ander gerecht" en "Terug naar winkelprijs"; melding op volle breedte |
| volgende commit | formulieren (`name`, `autocomplete`, `spellcheck`, placeholders met `…`), `<img>`-maten, `translate="no"`, gekrulde aanhalingstekens, bedrijvende vorm en tweede persoon, `Intl.NumberFormat` voor invoerbedragen en afstanden, foutmelding budget met voorbeeld |

## Bewust niet aangepast

- `src/style.css:171` - `outline: none` op `<main>`: die krijgt alleen focus via de skiplink (`tabindex="-1"`). Een rand om het hele scherm helpt dan niet; de skiplink zelf heeft wel een zichtbare focus.
- "URL reflects state": het winkelfilter op de lijst staat niet in de URL. De router kent geen query-parameters, en het filter is een tijdelijke weergave in de winkel. Dat kost een routerwijziging voor weinig winst.
- "Numerals for counts": "Eén gerecht past niet meer…" begint een zin; een cijfer aan het begin van een Nederlandse zin leest slechter.
- Animaties op `background-color` en `border-color` (pillen, vinkjes): kort (≤ 0,2 s), klein van oppervlak en uitgezet bij `prefers-reduced-motion`.
- "Volgende" en "Terug" in de welkomstflow: dat zijn stappen in een reeks, met de staptitel erboven; specifiekere labels maken de knoppen alleen langer.
