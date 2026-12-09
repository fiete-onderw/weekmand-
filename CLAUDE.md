# Weekmand

## Skills (in .claude/skills/, herkomst in BRONNEN.md)

- `incremental-implementation`: bouw in kleine, geteste stappen en commit na elke stap.
- `verantwoord-scrapen`: verplicht bij alles wat met prijs-scrapers of prijsbronnen te maken heeft. De harde regels daarin gaan boven elk ander doel.
- `frontend-design`: bij nieuw of vernieuwd UI-werk. Laat daarna `web-design-guidelines` de gewijzigde bestanden controleren.
- `webapp-testing`: om de app in een browser te testen en screenshots te maken (Python Playwright).

## Design

- De app is Nederlandstalig. Gebruik in koppen en knoppen gewone zinsletters ("Lijst opslaan"), geen Engelse Title Case. Die regel uit `web-design-guidelines` geldt hier niet.
- Ontwerp mobiel eerst: de app is bedoeld voor gebruik op de telefoon (iOS en Android).

## Geheimen (API-sleutels, tokens, wachtwoorden)

- Zet nooit een API-sleutel, token of wachtwoord in code, config of commits. Ook niet tijdelijk, ook niet "alleen om te testen".
- Krijg je een sleutel van de gebruiker? Stop eerst en vraag toestemming voordat je er iets mee doet.
- Geheimen horen in GitHub: Settings → Secrets and variables → Actions. Gebruik ze in workflows als `${{ secrets.NAAM }}`.
- De app draait op GitHub Pages: alles in de browsercode is openbaar. Een geheime sleutel mag dus alleen in een workflow, nooit in `src/` of `public/`.
