"""Browsertest (skill webapp-testing): de vernieuwde lijst, prijs aanpassen en de opties.
Maakt screenshots op 375 px breed, licht en donker.

Draait ook in GitHub Actions (.github/workflows/pages.yml), na `npm run data` en `npm run build`.

Zelf draaien (met Python Playwright uit tests/browser/requirements.txt):
    python3 .claude/skills/webapp-testing/scripts/with_server.py \
      --server "npx vite preview --port 4180 --strictPort --base /weekmand-/" --port 4180 \
      -- python3 tests/browser/test_lijst.py docs/screenshots

Optioneel: CHROMIUM_PATH=/pad/naar/chrome als Playwright zijn eigen browser niet vindt.
"""
import atexit
import json
import os
import re
import sys
import urllib.request
from datetime import date

from playwright.sync_api import sync_playwright, expect

URL = "http://localhost:4180/weekmand-/"
SHOTS = sys.argv[1]
CHROMIUM = os.environ.get("CHROMIUM_PATH")  # leeg = de browser van Playwright zelf

PROFIEL = {"version": 1, "data": {"adults": 2, "children": 0, "dinnersPerWeek": 5, "weeklyBudget": 70, "diet": "alles", "maxCookingTimeWeekday": 30}}
results, errors = [], []


def kies_winkels():
    """Kies uit de echte prijsdata één actuele keten en, als die er is, één verouderde.

    De data komen in CI elke keer vers van Checkjebon. Een vaste keuze ("AH is verouderd") zou de test
    laten falen zodra een keten bijgewerkt wordt, ook als de app gewoon goed werkt.
    """
    with urllib.request.urlopen(URL + "data/meta.json") as res:
        chains = json.load(res)["chains"]
    def age(c):
        return (date.today() - date.fromisoformat(c["lastChanged"][:10])).days if c.get("lastChanged") else None
    with_data = sorted((c for c in chains if c.get("productCount") and age(c) is not None), key=lambda c: -c["productCount"])
    fresh = [c["id"] for c in with_data if age(c) <= 14]
    stale = [c["id"] for c in with_data if age(c) > 60]
    assert fresh, "geen enkele keten met actuele prijzen in de data"
    return [fresh[0], stale[0]] if stale else fresh[:2], bool(stale)


WINKEL_IDS, HEEFT_VEROUDERD = kies_winkels()
WINKELS = {"version": 1, "data": WINKEL_IDS}


def ok(msg):
    results.append("✓ " + msg)


@atexit.register
def verslag():
    """Ook als een controle mislukt: laat zien welke stappen al goed gingen (handig in de CI-log)."""
    print("\n".join(results))
    print("CONSOLE-FOUTEN:\n" + "\n".join(errors) if errors else "Geen console-fouten.")


def context(browser, scheme):
    ctx = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme=scheme)
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    page.evaluate("([p, w]) => { localStorage.setItem('weekmand:profiel', p); localStorage.setItem('weekmand:winkels', w); }", [json.dumps(PROFIEL), json.dumps(WINKELS)])
    page.goto(URL + "#/menu")
    page.locator("article.week-row").first.wait_for()  # menu wordt vanzelf gemaakt
    return ctx, page


def total(page):
    return page.locator(".receipt-total .amount").inner_text()


def no_overflow(page, label):
    for width in (375, 320):
        page.set_viewport_size({"width": width, "height": 812})
        over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert over == 0, f"{label}: horizontaal scrollen op {width}px ({over}px)"
    page.set_viewport_size({"width": 375, "height": 812})


def small_targets(page):
    return page.evaluate("""() => [...document.querySelectorAll('.list-view button, .list-view a, .list-view summary, dialog button, dialog a')]
        .filter(el => el.offsetParent && (el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44))
        .map(el => (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40))""")


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, **({"executable_path": CHROMIUM} if CHROMIUM else {}))

    # ---------------- Licht ----------------
    ctx, page = context(browser, "light")
    menu_total_before = page.locator(".receipt-total .amount").inner_text()
    page.goto(URL + "#/lijst")
    page.locator(".bon .item").first.wait_for()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/lijst-licht.png")

    # Fase 1: bron en datum per product, verouderd met rustige waarschuwing
    sources = page.locator(".bon .item-source").all_inner_texts()
    assert any(re.search(r"prijs van \d", s) for s in sources), "bron en datum zichtbaar"
    if HEEFT_VEROUDERD:
        stale_bons = page.locator(".bon:has(.bon-note.warn)")
        assert stale_bons.count() == 1, "de verouderde keten: één rustige zin bovenaan zijn bon"
        assert stale_bons.first.locator(".bon-note.warn").count() == 1
        assert stale_bons.first.locator(".item-source.warn").count() > 0, "per product een oker regel"
        stale_color = stale_bons.first.locator(".item-source.warn").first.evaluate("el => getComputedStyle(el).color")
        ok(f"bron en datum per product; verouderde prijs ({WINKEL_IDS[1]}) rustig gemarkeerd (kleur {stale_color})")
        assert stale_bons.first.locator(".item-source.ok").count() == 0
        ok("een verouderde prijs staat nooit als gecontroleerd")
    else:
        ok(f"bron en datum per product (geen verouderde keten in de data; die controle is overgeslagen, winkels {WINKEL_IDS})")

    # Kassastrook
    expect(page.locator(".receipt")).to_be_visible()
    t0 = total(page)
    ok(f"kassastrook zichtbaar, totaal {t0}")

    # Afvinken
    first_name = page.locator(".bon .item .item-name").first.inner_text()
    page.locator(".bon .item .check").first.tap()
    page.wait_for_timeout(400)
    expect(page.locator(".receipt-count")).to_contain_text("1 van")
    expect(page.locator("summary", has_text="In je mandje (1)")).to_be_visible()
    ok(f"afvinken: '{first_name.split()[0]}' naar 'In je mandje', strook telt mee")

    # Fase 3: prijs aanpassen
    row = page.locator(".bon .item").first
    name = row.locator(".item-name").inner_text().split()[0]
    row.locator(".price-btn").tap()
    sheet = page.locator("dialog.sheet")
    expect(sheet.locator("#own-price")).to_be_visible()
    for bad, msg in (("abc", "geen geldig bedrag"), ("150", "kleiner dan € 100"), ("0", "groter dan € 0")):
        sheet.locator("#own-price").fill(bad)
        sheet.get_by_role("button", name="Prijs opslaan").tap()
        expect(sheet.locator("#own-price-error")).to_contain_text(msg)
    ok("invoer gecontroleerd: 'abc', 150 en 0 geweigerd met duidelijke melding")
    sheet.locator("#own-price").fill("0,50")
    assert sheet.locator("#own-price-error").inner_text() == "", "foutmelding verdwijnt bij opnieuw typen"
    ok("oude foutmelding verdwijnt zodra je opnieuw typt")
    page.wait_for_timeout(250)
    page.screenshot(path=f"{SHOTS}/prijs-aanpassen-licht.png")
    sheet.get_by_role("button", name="Prijs opslaan").tap()
    page.locator(".item-source.own").first.wait_for()
    row = page.locator(".bon .item", has=page.locator(".item-source.own")).first
    expect(row.locator(".item-source.own")).to_contain_text("Jouw prijs, ingevuld op")
    t1 = total(page)
    assert t1 != t0, "totaal verandert door eigen prijs"
    ok(f"'Jouw prijs' met datum bij {name}; totaal {t0} → {t1}")

    # Telt mee in de menuplanner
    page.goto(URL + "#/menu")
    page.locator(".receipt-total .amount").wait_for()
    menu_total_after = page.locator(".receipt-total .amount").inner_text()
    assert menu_total_after != menu_total_before, (menu_total_before, menu_total_after)
    ok(f"eigen prijs telt mee in het menu: {menu_total_before} → {menu_total_after}")
    page.goto(URL + "#/lijst")
    page.locator(".item-source.own").first.wait_for()

    # Terug naar winkelprijs
    page.locator(".bon .item", has=page.locator(".item-source.own")).first.locator(".price-btn").tap()
    page.locator("dialog.sheet").get_by_role("button", name="Terug naar winkelprijs").tap()
    page.wait_for_timeout(400)
    assert page.locator(".item-source.own").count() == 0
    assert total(page) == t0, (total(page), t0)
    ok("terug naar winkelprijs: label weg en totaal weer gelijk")

    # Fase 4: opties
    page.locator(".bon .swap-btn").first.tap()
    sheet = page.locator("dialog.sheet")
    sheet.locator(".option-card").first.wait_for()
    cards = sheet.locator(".option-card")
    n = cards.count()
    assert 1 <= n <= 3, n
    for i in range(n):
        card = cards.nth(i)
        href = card.locator("a").get_attribute("href")
        assert href and href.startswith("https://"), href
        assert re.search(r"€\s\d+,\d\d", card.locator(".option-total").inner_text())
        assert re.search(r"(pak|pakken) van .*, €\s\d+,\d\d/(kg|liter|stuk)", card.inner_text()), card.inner_text()
        assert "prijs van" in card.inner_text() or "via" in card.inner_text()
        assert "aanbieding" not in card.inner_text().lower()
    verified = sheet.locator(".option-status.ok").count()
    ok(f"{n} goedkoopste opties met winkelnaam, verpakking, totaal, prijs per kg/liter, datum en link; {verified} gecontroleerd")
    page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/opties-licht.png")
    if n > 1:
        cards.nth(1).get_by_role("button", name="Kies dit product").tap()
        page.wait_for_timeout(400)
        page.locator(".bon .swap-btn").first.tap()
        expect(page.locator("dialog.sheet .option-card.current")).to_have_count(1)
        ok("gekozen product blijft gekozen ('Nu op je lijst')")
        page.locator("dialog.sheet").get_by_role("button", name="Sluiten").tap()
        page.wait_for_timeout(300)

    # Skiplink zet de focus op de inhoud zonder van scherm te wisselen
    page.keyboard.press("Tab")
    page.locator(".skip-link").press("Enter")
    assert page.evaluate("document.activeElement.id") == "app" and page.evaluate("location.hash") == "#/lijst"
    ok("skiplink zet de focus op de inhoud en blijft op de lijst")
    no_overflow(page, "lijst")
    assert small_targets(page) == [], small_targets(page)
    ok("geen horizontaal scrollen op 375 en 320 px; alle knoppen in de lijst minstens 44 × 44 px")
    ctx.close()

    # ---------------- Donker ----------------
    ctx, page = context(browser, "dark")
    page.goto(URL + "#/lijst")
    page.locator(".bon .item").first.wait_for()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/lijst-donker.png")
    # Zoek een product met optiekaarten (sommige producten hebben geen bekende verpakking).
    for i in range(page.locator(".bon .swap-btn").count()):
        page.locator(".bon .swap-btn").nth(i).tap()
        page.wait_for_timeout(450)
        if page.locator("dialog.sheet .option-card").count():
            break
        assert page.locator("dialog.sheet").inner_text().find("geen producten met een bekende verpakking") >= 0
        page.locator("dialog.sheet").get_by_role("button", name="Sluiten").tap()
        page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/opties-donker.png")
    page.locator("dialog.sheet").get_by_role("button", name="Sluiten").tap()
    page.wait_for_timeout(250)
    page.locator(".bon .price-btn").first.tap()
    page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOTS}/prijs-aanpassen-donker.png")
    ok("donkere modus: lijst, opties en prijs aanpassen")
    ctx.close()
    browser.close()

sys.exit(1 if errors else 0)
