# Fase 0 — Data-onderzoek Checkjebon

Onderzocht op 1 december 2026. Bron: `github.com/supermarkt/checkjebon`, bestand `data/supermarkets.json` (MIT-licentie).

## 1. Samenvatting in vijf punten

1. Het bestand is **10,1 MB** (2,3 MB gecomprimeerd over de lijn) en kan **direct vanuit de browser** worden opgehaald: CORS is open (`access-control-allow-origin: *`).
2. Per product zijn er maar **4 velden**: naam, link, prijs, maat. Er is **geen aanbiedingsveld**, geen normale prijs, geen categorie, geen barcode en geen allergeneninformatie.
3. De laatste commit is van **30 november 2026**, maar dat zegt weinig: **6 van de 10 ketens met data zijn bevroren**. Hun prijzen zijn al maanden tot jaren niet veranderd (AH sinds nov 2025, Plus sinds juli 2024).
4. Alleen **Jumbo, SPAR, Poiesz en (onregelmatig) Lidl** worden echt bijgewerkt. ALDI en Ekoplaza staan erin, maar hebben **0 producten**.
5. Bij Poiesz (en deels SPAR) lijkt de prijs tijdelijk te dalen tijdens acties. Aanbiedingen zijn dus soms *indirect* af te leiden, maar nooit als vast gegeven.

## 2. Structuur van het bestand

Het bestand is een lijst met één object per keten:

| Veld | Betekenis | Voorbeeld |
|---|---|---|
| `n` | code van de keten | `"jumbo"` |
| `c` | weergavenaam | `"Jumbo"` |
| `u` | basis-URL voor productpagina's | `"https://www.jumbo.com/producten/"` |
| `i` | URL van het logo | |
| `d` | lijst met producten | |

Elk product in `d` heeft precies deze velden (bij álle 108.156 producten gecontroleerd, er zijn geen extra velden):

| Veld | Betekenis | Type | Voorbeeld |
|---|---|---|---|
| `n` | productnaam | tekst | `"AH Bloemkoolroosjes"` |
| `l` | link-deel (achter `u` plakken) | tekst | `"wi415202/100-coconut-grove"` |
| `p` | prijs in euro per verpakking | getal | `1.49` |
| `s` | verpakking/maat, **vrije tekst** | tekst | `"450 g"` |

**Wat er níet in zit:** aanbieding/korting, normale prijs naast actieprijs, afdeling/categorie, merk (los veld), EAN/barcode, prijs per kg, allergenen, datum per keten.

## 3. Ketens, aantallen en versheid

"Laatst veranderd" = de laatste keer dat er ook maar één prijs of product van die keten veranderde (bepaald door alle versies in de git-geschiedenis te vergelijken).

| Keten | Producten | Prijzen laatst veranderd | Status |
|---|---:|---|---|
| Jumbo | 16.533 | 25 nov 2026 (elke 3–6 dagen) | ✅ actueel |
| SPAR | 7.553 | 30 nov 2026 (bijna dagelijks) | ✅ actueel |
| Poiesz | 1.741 | 30 nov 2026 (bijna dagelijks) | ✅ actueel, klein assortiment, regionaal |
| Lidl (via boodschaapje.nl) | 23.564 | 30 nov 2026; daarvoor begin sept 2026 | ⚠️ onregelmatig |
| Vomar | 887 | 28 mei 2026 | ❌ ±6 maanden oud, klein assortiment |
| Dirk | 7.438 | 8 dec 2025 | ❌ ±1 jaar oud |
| DekaMarkt | 10.728 | 24 nov 2025 | ❌ ±1 jaar oud |
| AH | 16.173 | 13 nov 2025 | ❌ ±1 jaar oud |
| Hoogvliet | 7.410 | 12 feb 2025 | ❌ ±22 maanden oud |
| Plus | 16.129 | 17 jul 2024 | ❌ ±2,5 jaar oud |
| ALDI | 0 | had 1.738 producten tot juni 2026 | ❌ leeg |
| Ekoplaza | 0 | had data in nov 2025 | ❌ leeg |

Verdere bevindingen:
- Het bestand wordt bijna dagelijks rond 07:00 gecommit (1.135 commits sinds 6 nov 2022), met gaten van enkele dagen (bv. 20 → 25 nov 2026).
- Op **15 nov 2026 had SPAR 0 producten** (mislukte scrape). De app moet dus tegen een keten kunnen die plotseling leeg is.
- **De README klopt niet met de data.** Coop, Jan Linders en Picnic staan als "ondersteund" vermeld, maar zitten niet in het bestand. Lidl en Poiesz staan als "niet beschikbaar", maar zitten er wél in.
- De scraper zelf staat niet in de repository. We kunnen dus niet in de code nagaan hoe prijzen worden verzameld.
- Het bestand heeft geen datum per keten, en raw.githubusercontent.com stuurt ook geen `Last-Modified`-header. De app kan de versheid dus **niet zelf** uit het bestand halen.

## 4. Aanbiedingen

**Er is geen aanbiedingsveld.** Gecontroleerd:
- Op woorden als bonus/actie/korting/1+1/gratis in naam en maat zijn de treffers valse positieven: "voordeelverpakking" (grootverpakking) en multipacks zoals "tandenborstel 2+1".
- Via prijsgeschiedenis (laatste 6 weken, 28 versies): tijdelijke prijsdalingen die terugveren naar de oude prijs.

| Keten | Prijsdalingen | Teruggeveerd naar oude prijs | Waarvan binnen 14 dagen | Interpretatie |
|---|---:|---:|---:|---|
| Poiesz | 516 | 346 | 341 | sterke aanwijzing: actieprijs zit in `p` |
| SPAR | 741 | 149 | 91 | deels |
| Jumbo | 1.735 | 133 | 119 | vooral blijvende prijswijzigingen |
| Lidl | 2.102 | 0 | 0 | niet meetbaar (maar één update in deze periode) |
| bevroren ketens | 0 | – | – | geen enkele informatie |

Let op: "tijdelijk lager en daarna terug" is een **afleiding**, geen bevestiging dat het een actie was. Acties als "1+1 gratis", "2e halve prijs" of "2 voor €5" passen sowieso niet in één prijsveld.

## 5. Datakwaliteit (belangrijk voor fase 3, de matching)

- **Maatveld (`s`) heeft tientallen notaties:** `500 g`, `Per 250 g`, `250 gram`, `0,75 l`, `1.5 liter`, `ca. 805 g`, `per stuk`, `2 x 330 ml`, `500GR`, `319.50 Gram` …
- **Maat ontbreekt vaak:** Jumbo 7.300× (maar bij 6.250 daarvan staat de hoeveelheid in de naam), Lidl 18.180× (bijna nooit in de naam: prijs per kg is bij Lidl meestal niet te berekenen), Vomar 370×.
- **Lidl heeft 392 producten van €0,01:** neppe of placeholder-prijzen die we moeten wegfilteren.
- **Naïef zoeken gaat mis:** op "kipfilet" vind je ook kattenvoer (Sheba), vega-kipfilet en vleeswaren; op "bloemkool" babyvoeding; op "paprika" vooral chips en kruiden. Uitsluitwoorden en prijs per kg zijn nodig.

## 6. CORS en laden

- `raw.githubusercontent.com/supermarkt/checkjebon/main/data/supermarkets.json` stuurt `access-control-allow-origin: *` mee. **Een browser mag dit dus ophalen.** Een GitHub Action is voor CORS **niet nodig**.
- Overdracht met gzip: 2,3 MB; uitgepakt: 10,1 MB. Te doen, maar fors voor mobiel bij elke vernieuwing.
- De eigen site van Checkjebon laadt via `www.checkjebon.nl/data/supermarkets.json` (GitHub Pages). Die host kon vanuit de onderzoeksomgeving niet getest worden (geblokkeerd door de sandbox).

## 7. Licentie

MIT-licentie (© 2022 supermarkt): hergebruik is toegestaan, mits de copyright- en licentietekst bewaard blijft. In de app komt dus een bronvermelding. Kanttekening: MIT regelt de rechten van de Checkjebon-maker. Of supermarkten zelf rechten hebben op hun prijsdata (databankrecht), regelt de licentie niet. Voor een gratis hobby-app is dat een klein risico, maar het is goed om te weten.
