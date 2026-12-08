# Herkomst van de skills

De overgenomen skills zijn niet aangepast. Werk ze alleen bij na dezelfde controle.

| Skill | Bron | Commit | Licentie |
|---|---|---|---|
| `frontend-design` | https://github.com/anthropics/skills/tree/main/skills/frontend-design | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 (zie `frontend-design/LICENSE.txt`) |
| `webapp-testing` | https://github.com/anthropics/skills/tree/main/skills/webapp-testing | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 (zie `webapp-testing/LICENSE.txt`) |
| `web-design-guidelines` | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | MIT (Vercel, volgens de README van de repo) |
| `incremental-implementation` | https://github.com/addyosmani/agent-skills/tree/main/skills/incremental-implementation | `57d90c8b288b6d87787e6451f24af6e095ef4488` | MIT (zie `incremental-implementation/LICENSE`) |
| `verantwoord-scrapen` | Zelf geschreven voor Weekmand | — | Hoort bij deze repo |

## Veiligheidscontrole (7 en 8 december 2026)

- Alle bestanden zijn volledig gelezen. Er zitten geen verborgen opdrachten in, geen verzoeken om wachtwoorden of tokens, en geen hooks: er draait niets automatisch.
- `frontend-design`, `web-design-guidelines` en `incremental-implementation` bestaan alleen uit Markdown-tekst.
- `webapp-testing` bevat Python-scripts: `scripts/with_server.py` start je eigen ontwikkelserver lokaal en stopt hem weer, en de drie voorbeelden in `examples/` testen alleen `localhost` of lokale bestanden. Geen enkel script maakt verbinding met internet.
- `web-design-guidelines/references/command.md` komt overeen met de SHA-256 die in de skill staat
  (`d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`), en de skill haalt bewust niets van internet op.
- Openbare scraping-skills zijn bewust níet overgenomen: de bekende varianten draaien om het omzeilen van bot-detectie (stealth, het nabootsen van browsers), en dat botst met de regels in `verantwoord-scrapen`.
- `incremental-implementation` verwijst naar skills die hier niet geïnstalleerd zijn (zoals `test-driven-development`). Die verwijzingen werken dus niet, en dat is geen probleem.
