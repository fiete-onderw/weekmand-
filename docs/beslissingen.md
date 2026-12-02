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

## Nog open (nodig vóór fase 3)

- Wat doen we met ketens waarvan de prijzen verouderd zijn (AH, Plus, Dirk, …)?
- Komt er een eigen GitHub Action (per-keten datum, kleinere bestanden), ook al is die voor CORS niet nodig?
