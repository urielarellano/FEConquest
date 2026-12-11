"""Scrape the capturable characters for both routes.

Nothing here touches the database. The result is two JSON files to review, in
the same shape as the adult records in new-characters, plus:
    isCapturable    true
    capturedIn      where they're captured, e.g. "Conquest Chapter 9 - Another Trial"
    difficultyStats only for the three with fixed stats (Daniela, Haitaka, Kumagera):
                    {"Normal": {"startLevel": ..., "baseStats": {...}}, "Hard": ..., "Lunatic": ...}

Capturables have no personal skill, supports or children, so personalSkill,
heartSets, partnerSets, buddySets, fathers and mothers are empty, and there is
no pair up data. Their startLevel and baseStats are the Lunatic ones. The
other ten are paralogue bosses whose level, stats (and sometimes class) scale
with story progress: their startLevel is "Varies" and every stat but Mov is "–".

Usage, from the project root:
    python web-scrapes/new-web-scraping/ScrapeCapturables.py
        data only, saved to database-info/scraped/capturables-birthright.json and
        database-info/scraped/capturables-conquest.json
    python web-scrapes/new-web-scraping/ScrapeCapturables.py --sprites --images --cache web-scrapes/cache
        also download class sprites, portraits and full-size art

Downloads (existing files are never replaced):
    public/sprites/<Name>/<Name>-<Class>.gif
    public/character_portraits/<Name>.webp
    public/fullsize_art/<Name>-fullsize.webp   (Heroes art, Haitaka and Candace only, 1000 px tall;
        the others have no full-size art, the site can show their portrait instead)

Uses the fetching and parsing code in ScrapeBirthright.py.
Needs: python -m pip install beautifulsoup4 requests pillow
"""

import argparse
import json
import sys
from pathlib import Path

from ScrapeBirthright import (
    CLASSES_FILE, EXISTING_FILE, FULLSIZE_HEIGHT, MAX_STATS, PORTRAIT_HEIGHT,
    PORTRAITS_DIR, ROOT, STATS, ClassSets, Fetcher, download_sprites,
    fandom_stat_table, save_webp, signed,
)

OUTPUT_FILES = {
    "birthright": ROOT / "database-info" / "scraped" / "capturables-birthright.json",
    "conquest": ROOT / "database-info" / "scraped" / "capturables-conquest.json",
}
FULLSIZE_DIR = ROOT / "public" / "fullsize_art"

DIFFICULTIES = ["Normal", "Hard", "Lunatic"]
DEFAULT_DIFFICULTY = "Lunatic"
VARIES_LEVEL = "Varies"
VARIES_STAT = "–"

# In each route's order on the fandom wiki's List of characters in Fire Emblem
# Fates (Capturable: All Paths, then the route only, then route and Revelation).
ROUTES = {
    "birthright": ["Lloyd", "Llewelyn", "Nichol", "Candace", "Daniela", "Tarba", "Funke", "Daichi"],
    "conquest": ["Lloyd", "Llewelyn", "Nichol", "Candace", "Haitaka", "Kumagera", "Gazak", "Senno", "Zhara"],
}
# database name -> fandom page, when they differ
FANDOM_PAGES = {"Lloyd": "Lloyd (Fates)"}
# The wiki's stat tables for the twins only cover DLC maps, but they're first
# captured in Kana's paralogue (Paralogue 2), on Turn 8.
CAPTURED_IN = {"Lloyd": "Paralogue 2 - Dragon Blood", "Llewelyn": "Paralogue 2 - Dragon Blood"}
# Candace's page has no class set table
FALLBACK_BASE_CLASS = {"Candace": ["Outlaw", "Adventurer", "Bow Knight"]}

# fandom files, picked by hand: (in-game portrait, Heroes art). None = nothing found.
IMAGES = {
    "Lloyd": ("William_portrait.png", None),
    "Llewelyn": ("Hormone_portrait.png", None),
    "Nichol": ("Nacht_portrait.png", None),
    "Candace": ("Dragée_portrait.png", "Candace_Heroes.png"),
    "Daniela": ("Daniela_portrait.png", None),
    "Haitaka": ("Haitaka_portrait.png", "Haitaka_Heroes.png"),
    "Kumagera": ("Kumagera_portrait.png", None),
    "Tarba": ("Banba_portrait.png", None),
    "Funke": ("Funk_portrait.png", None),
    "Daichi": ("Daichi_portrait.png", None),
    "Gazak": ("Gazzack_portrait.png", None),
    "Senno": ("Senou_portrait.png", None),
    "Zhara": ("Vashala_portrait.png", None),
}


################## fandom: enemy stats ####################
def read_statbox(table):
    """(class, [Level, HP ... Res, Mov]) from an enemy statbox"""
    rows = table.find_all("tr")
    class_name = rows[1].get_text(" ", strip=True)
    values = [c.get_text(" ", strip=True) for c in rows[3].find_all(["th", "td"])]
    return class_name, values


def encounters(soup):
    """[(encounter name, {difficulty or "All": statbox}), ...] from the As an Enemy section.

    An encounter is a heading followed by either a single statbox or a tabber of
    Normal/Hard/Lunatic statboxes. Senno's page uses tabs named after encounters instead.
    """
    heading = soup.find("span", id="As_an_Enemy")
    if not heading:
        raise LookupError("no As an Enemy section")
    found, current = [], None
    element = heading.find_parent()
    while True:
        element = element.find_next_sibling()
        if element is None or element.name in ("h2", "h3"):
            break
        text = element.get_text(" ", strip=True)
        if element.name == "h4" and ("Growth" in text or "Max Stat" in text):
            break
        if element.name in ("h4", "h5"):
            current = (text.replace("[ ]", "").strip(), {})
            found.append(current)
        elif element.name == "div" and "wds-tabber" in (element.get("class") or []):
            labels = [l.get_text(strip=True) for l in element.find_all(class_="wds-tabs__tab-label")]
            tables = [d.find("table", class_="statbox") for d in element.find_all("div", class_="wds-tab__content")]
            if set(labels) <= set(DIFFICULTIES) and current:
                current[1].update({l: t for l, t in zip(labels, tables) if t})
            else:  # each tab is its own encounter
                found += [(l, {"All": t}) for l, t in zip(labels, tables) if t]
        elif element.name == "table" and "statbox" in (element.get("class") or []):
            if current is None:
                current = ("", {})
                found.append(current)
            current[1].setdefault("All", element)
    return [e for e in found if e[1]]


def pick_encounter(name, found):
    """The first encounter that isn't a DLC xenologue."""
    for encounter in found:
        if not encounter[0].startswith("Xenologue"):
            return encounter
    return found[0]


def class_mov(class_name, classes):
    return classes[class_name]["classMaxStats"]["Mov"]


def stat_dict(values, class_name, classes):
    """[Level, HP ... Res, Mov] -> (level, baseStats). An unknown Mov ('-') is the class's."""
    stats = dict(zip(STATS, values[1:9]))
    mov = values[9].replace("*", "").strip() if len(values) > 9 else "-"
    stats["Mov"] = mov if mov[:1].isdigit() else class_mov(class_name, classes)
    return values[0], stats


################## building records ####################
def gender_of(soup):
    cell = soup.find(attrs={"data-source": "gender"})
    text = cell.get_text(" ", strip=True) if cell else ""
    if "Female" in text:
        return "F"
    if "Male" in text:
        return "M"
    raise LookupError(f"can't read gender from {text!r}")


def build_capturable(name, fetcher, classes):
    soup = fetcher.fandom_page(FANDOM_PAGES.get(name, name))
    notes = []

    encounter_name, boxes = pick_encounter(name, encounters(soup))
    # the wiki writes both "Paralogue 20: Ultimate Power" and "Paralogue 2 - Dragon Blood"
    captured_in = CAPTURED_IN.get(name, encounter_name).replace(": ", " - ", 1)

    record = {
        "name": name,
        "gender": gender_of(soup),
        "isChild": False,
        "fathers": [],
        "mothers": [],
    }

    if set(DIFFICULTIES) <= set(boxes):
        # fixed stats for every difficulty
        difficulty_stats, class_names = {}, set()
        for difficulty in DIFFICULTIES:
            class_name, values = read_statbox(boxes[difficulty])
            class_names.add(class_name)
            level, stats = stat_dict(values, class_name, classes)
            difficulty_stats[difficulty] = {"startLevel": level, "baseStats": stats}
        if len(class_names) > 1:
            notes.append(f"class differs by difficulty: {sorted(class_names)}")
        starting_class = class_names.pop()
        start_level = difficulty_stats[DEFAULT_DIFFICULTY]["startLevel"]
        base_stats = difficulty_stats[DEFAULT_DIFFICULTY]["baseStats"]
    else:
        # stats scale with story progress
        difficulty_stats = None
        class_text, _ = read_statbox(next(iter(boxes.values())))
        starting_class = class_text.split(" or ")[0].strip()
        if " or " in class_text:
            notes.append(f"class is '{class_text}' depending on progress, used {starting_class}")
        start_level = VARIES_LEVEL
        base_stats = dict.fromkeys(STATS, VARIES_STAT)
        base_stats["Mov"] = class_mov(starting_class, classes)

    try:
        sets = ClassSets(soup, set(), False).read()
        base_class, sprites = sets.base_class, sets.sprites
    except LookupError:
        base_class, sprites = FALLBACK_BASE_CLASS[name], {}
        notes.append(f"no class set table on the wiki, used {base_class}")

    max_stats = {s: signed(v) for s, v in fandom_stat_table(soup, "Max_Stat_Modifiers", MAX_STATS).items()}
    record.update({
        "startingClass": starting_class,
        "startLevel": start_level,
        "baseStats": base_stats,
        "personalSkill": {},
        "growthRates": fandom_stat_table(soup, "Growth_Rates", STATS),
        "maxStats": max_stats,
        "baseClass": base_class,
        "heartSets": {},
        "partnerSets": {},
        "buddySets": {},
        "startingWeapons": classes[starting_class]["weapons"],
        "startingClassGrowthRates": classes[starting_class]["classGrowthRates"],
        "isCapturable": True,
        "capturedIn": captured_in,
    })
    if difficulty_stats:
        record["difficultyStats"] = difficulty_stats
    return record, sprites, notes


################## checking ####################
def check_capturable(record, reference, classes):
    """Compare with the shape of an existing adult (Kaze), minus pair up data."""
    import re

    problems = []
    expected = (set(reference) - {"_id", "pairUpRanks", "pairUpSBonus"}) | {"isCapturable", "capturedIn"}
    keys = set(record) - {"difficultyStats"}
    if keys != expected:
        problems.append(f"fields differ: missing {sorted(expected - keys)}, extra {sorted(keys - expected)}")
    for field in ["baseStats", "growthRates", "maxStats", "startingClassGrowthRates"]:
        if list(record[field]) != list(reference[field]):
            problems.append(f"{field} keys {list(record[field])}")
    if not all(v.isdigit() for v in record["growthRates"].values()):
        problems.append(f"growthRates: {record['growthRates']}")
    if not all(re.fullmatch(r"[+-]\d+|0", v) for v in record["maxStats"].values()):
        problems.append(f"maxStats: {record['maxStats']}")

    stats_ok = r"\d+(\+\d+)?" if "difficultyStats" in record else rf"{VARIES_STAT}"
    if not all(re.fullmatch(stats_ok, v) for s, v in record["baseStats"].items() if s != "Mov"):
        problems.append(f"baseStats: {record['baseStats']}")
    if not record["baseStats"]["Mov"].isdigit():
        problems.append(f"Mov: {record['baseStats']['Mov']}")
    if "difficultyStats" in record and list(record["difficultyStats"]) != DIFFICULTIES:
        problems.append(f"difficultyStats keys {list(record['difficultyStats'])}")

    unknown = [c for c in [record["startingClass"], *record["baseClass"]] if c not in classes]
    if unknown:
        problems.append(f"classes not in classes.json: {unknown}")
    if record["startingClass"] not in record["baseClass"]:
        problems.append(f"startingClass {record['startingClass']} isn't in baseClass {record['baseClass']}")
    return problems


################## downloads ####################
def download_images(names, fetcher):
    FULLSIZE_DIR.mkdir(parents=True, exist_ok=True)
    files = [f for n in names for f in IMAGES[n] if f]
    urls = fetcher.fandom_file_urls(files)
    missing = []
    for name in names:
        portrait, heroes = IMAGES[name]
        targets = [(portrait, PORTRAITS_DIR / f"{name}.webp", PORTRAIT_HEIGHT),
                   (heroes, FULLSIZE_DIR / f"{name}-fullsize.webp", FULLSIZE_HEIGHT)]
        for file_name, path, height in targets:
            if not file_name or path.exists():
                continue
            if file_name not in urls:
                missing.append(f"{name}: {file_name} was not found on the wiki")
                continue
            save_webp(fetcher.get(urls[file_name], binary=True), path, height)
        print(f"  images for {name} done")
    return missing


################## main ####################
def main():
    parser = argparse.ArgumentParser(description="Scrape capturable characters to JSON.")
    parser.add_argument("--sprites", action="store_true", help="download class sprites")
    parser.add_argument("--images", action="store_true", help="download portraits and Heroes art")
    parser.add_argument("--cache", metavar="FOLDER", help="save fetched pages here and reuse them")
    args = parser.parse_args()

    classes = {c["class"]: c for c in json.loads(CLASSES_FILE.read_text(encoding="utf-8"))}
    existing = {c["name"]: c for c in json.loads(EXISTING_FILE.read_text(encoding="utf-8"))}
    reference = existing["Kaze"]
    fetcher = Fetcher(args.cache)

    names = list(dict.fromkeys(ROUTES["birthright"] + ROUTES["conquest"]))
    built, report = {}, []
    for name in names:
        try:
            record, sprites, notes = build_capturable(name, fetcher, classes)
        except Exception as err:  # keep going, report it at the end
            report.append(f"{name}: FAILED, {type(err).__name__}: {err}")
            print(f"{name} FAILED")
            continue
        notes += check_capturable(record, reference, classes)
        report += [f"{name}: {n}" for n in notes]
        built[name] = record

        sprite_note = ""
        if args.sprites:
            sprite_note = f", {download_sprites(name, sprites, fetcher)} new sprites"
        stats = "fixed stats" if "difficultyStats" in record else "stats vary"
        print(f"{name} added ({record['startingClass']}, {stats}, {record['capturedIn']}{sprite_note})")

    for route, route_names in ROUTES.items():
        records = [built[n] for n in route_names if n in built]
        OUTPUT_FILES[route].write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Saved {len(records)} characters to {OUTPUT_FILES[route]}")

    if args.images:
        print("Downloading portraits and Heroes art...")
        report += download_images(list(built), fetcher)

    print("\nCheck these:" if report else "\nNothing odd found.")
    for line in report:
        print("  " + line)


if __name__ == "__main__":
    main()
