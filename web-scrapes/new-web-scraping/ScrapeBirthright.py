"""Scrape every character playable in Birthright, plus Fuga, for the
birthright-characters collection.

Nothing here touches the database. The result is a JSON file to review, in the
same shape as the records in the new-characters collection.

Characters in both routes (Corrin, Azura, Kaze, Kana, Shigure...) start as a copy
of their record in database-info/new-characters.json, so everything added there
by hand is kept. Then their Birthright base stats, class sets and parents
replace the Conquest ones, and Conquest-only characters are left out. The
report at the end lists every change. Corrin and Corrin M are copied as they are.

Usage, from the project root:
    python web-scrapes/new-web-scraping/ScrapeBirthright.py
        data only, saved to database-info/scraped/birthright-characters.json
    python web-scrapes/new-web-scraping/ScrapeBirthright.py --sprites --images
        also download class sprites, portraits and full-size art
    python web-scrapes/new-web-scraping/ScrapeBirthright.py --only Ryoma Shiro "Kana M"
        just these characters (the JSON file then holds only them)
    python web-scrapes/new-web-scraping/ScrapeBirthright.py --cache web-scrapes/cache
        save every fetched page in that folder and reuse it on later runs

Where each field comes from:
    Serenes Forest, Hoshidan character pages:
        startingClass, startLevel, baseStats, growthRates, maxStats,
        personalSkill, pairUpRanks, pairUpSBonus
        (Fuga's base stats are on the Revelation page; his growth rates and
        max stats come from his fandom page, his skill is written in below)
    fandom wiki, through its API (the normal pages are behind a Cloudflare check):
        baseClass, heartSets, partnerSets, buddySets, fathers, mothers, sprites
    database-info/classes.json:
        startingWeapons and startingClassGrowthRates (the starting class's
        weapons and classGrowthRates, the same as every existing record)

Downloads (only with --sprites / --images, existing files are never replaced):
    public/sprites/<Name>/<Name>-<Class>.gif     every class sprite on the fandom page
    public/character_portraits/<Name>.webp       in-game portrait, 512 px tall
    public/fullsize_art/<Name>-fullsize.webp     official art, 1000 px tall, or Heroes art
                                                 when there's no official art

Every record is checked against the shape of an existing record (its own
Conquest record, or Kaze for new adults and Shigure for new children) and
anything odd is listed at the end.

Needs: python -m pip install beautifulsoup4 requests pillow
"""

import argparse
import copy
import io
import json
import re
import sys
import time
from pathlib import Path

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
OUTPUT_FILE = ROOT / "database-info" / "scraped" / "birthright-characters.json"
CLASSES_FILE = ROOT / "database-info" / "classes.json"
EXISTING_FILE = ROOT / "database-info" / "new-characters.json"
SPRITES_DIR = ROOT / "public" / "sprites"
PORTRAITS_DIR = ROOT / "public" / "character_portraits"
FULLSIZE_DIR = ROOT / "public" / "fullsize_art"

SERENES = "https://serenesforest.net/fire-emblem-fates/"
FANDOM_API = "https://fireemblem.fandom.com/api.php"
HEADERS = {"User-Agent": "fe-fates-data-script/1.0 (personal project)"}
DELAY = 1.0  # seconds between requests, to be polite

STATS = ["HP", "Str", "Mag", "Skl", "Spd", "Lck", "Def", "Res"]
MAX_STATS = STATS[1:]
PAIR_UP_STATS = STATS + ["Mov"]
RANKS = ["C", "B", "A", "S"]

# name -> gender (the display order is ORDER below)
ADULTS = {
    "Rinkah": "F", "Sakura": "F", "Hana": "F", "Subaki": "M", "Saizo": "M",
    "Orochi": "F", "Hinoka": "F", "Azama": "M", "Setsuna": "F", "Hayato": "M",
    "Oboro": "F", "Hinata": "M", "Takumi": "M", "Kagero": "F", "Reina": "F",
    "Kaden": "M", "Ryoma": "M", "Scarlet": "F", "Yukimura": "M", "Fuga": "M",
}
CHILDREN = {
    "Shiro": "M", "Kiragi": "M", "Asugi": "M", "Selkie": "F",
    "Hisame": "M", "Mitama": "F", "Caeldori": "F", "Rhajat": "F",
}
# also playable in Birthright, already in new-characters. Their records start as a
# copy of the Conquest record (keeping everything added by hand), then the parts
# that differ in Birthright are replaced, see build_shared_record.
SHARED = [
    "Corrin", "Azura", "Felicia", "Jakob", "Silas", "Kaze", "Mozu", "Shura",
    "Izana", "Kana M", "Kana F", "Shigure", "Dwyer", "Sophie", "Midori", "Corrin M",
]
# Corrin's record has no partner or buddy sets and the same stats in every route
COPIED_AS_IS = {"Corrin", "Corrin M"}
# names the wiki uses in class set tables -> the names in the database
NAME_ALIASES = {"Kana (M)": "Kana M", "Kana (F)": "Kana F"}
# only these names are kept in class sets and parent lists
ROSTER = set(SHARED) | set(ADULTS) | set(CHILDREN)

# The order of the JSON file, which is the order the site shows them in: the
# order of the fandom wiki's List of characters in Fire Emblem Fates, the same
# as new-characters. Groups: All Paths, Birthright and Revelation, Birthright
# Only, Birthright and Conquest Only, Revelation Only, then the children the
# same way, then Corrin M (last, as in new-characters).
ORDER = [
    "Corrin", "Azura", "Felicia", "Jakob", "Silas", "Kaze", "Mozu", "Shura",
    "Ryoma", "Hinoka", "Takumi", "Sakura", "Saizo", "Kagero", "Setsuna", "Azama",
    "Hinata", "Oboro", "Hana", "Subaki", "Hayato", "Rinkah", "Orochi", "Kaden",
    "Reina", "Scarlet",
    "Yukimura",
    "Izana",
    "Fuga",
    "Kana M", "Kana F", "Shigure", "Dwyer", "Sophie", "Midori",
    "Shiro", "Kiragi", "Asugi", "Mitama", "Hisame", "Caeldori", "Rhajat", "Selkie",
    "Corrin M",
]
# database name -> fandom page, when they differ
FANDOM_PAGES = {"Kana M": "Kana", "Kana F": "Kana"}

# Shared characters whose base stats differ in Birthright: (startLevel, baseStats).
# Everyone else's are the same in every route, so their Conquest record's are kept.
# Checked against the per-route tabs on each fandom page and Serenes Forest's
# Hoshidan base stats. Kaze: fandom tab "Chapter 4 - Hoshido" (Conquest's
# record is the "Conquest Chapter 11" tab). Shura: fandom tab "Birthright
# Chapter 22" (Conquest's record is Level 2 once update_shura_conquest.py is applied).
BIRTHRIGHT_BASES = {
    "Kaze": ("3", {"HP": "19", "Str": "7", "Mag": "0", "Skl": "9", "Spd": "12",
                   "Lck": "4", "Def": "5", "Res": "10", "Mov": "5"}),
    "Shura": ("10", {"HP": "34", "Str": "20", "Mag": "11", "Skl": "23", "Spd": "27",
                     "Lck": "15", "Def": "14", "Res": "24", "Mov": "6+1"}),
}
# Kana's page has both Kanas' tables: (heart from mother, heart from father, buddy, partner)
KANA_HEADINGS = {
    "Kana M": ("Inheritance_from_Mother", "Inheritance_from_Father", "Buddy_Sets", "Marriage_Sets"),
    "Kana F": ("Inheritance_from_Mother_2", "Inheritance_from_Father_2", "Friendship_Sets", "Partner_Sets"),
}

# class names the wiki sometimes uses -> the names in classes.json
CLASS_ALIASES = {"Weapon Master": "Master of Arms", "Puppeteer": "Mechanist"}

# Fuga isn't on the Serenes Forest skill tables, this is from his fandom page
FUGA_SKILL = {
    "Wind Disciple": [
        "Grants Hit rate and Avoid +10 when HP is less than full",
        "https://static.wikia.nocookie.net/fireemblem/images/d/de/Wind_Blood.png/revision/latest?cb=20150627032629",
    ]
}

# Files on the fandom wiki, picked by hand from each character's Gallery page:
# (in-game portrait, official full-size art, Heroes art). None = nothing found.
# Change a file name here if you'd rather have a different picture.
IMAGES = {
    "Rinkah": ("Rinka_portrait.png", "Rinkah_Artwork.png", "Rinkah_Heroes.png"),
    "Sakura": ("Sakura_portrait.png", "Sakura_art.png", "Sakura_Heroes.png"),
    "Hana": ("Kazahana_portrait.png", None, "Hana_Heroes.png"),
    "Subaki": ("Tsubaki_portrait.png", "Subaki_Artwork.png", "Subaki_Heroes.png"),
    "Saizo": ("Saizou_portrait.png", "Saizo_Artwork.png", "Saizo_Heroes.png"),
    "Orochi": ("Orochi_portrait.png", None, "Orochi_Heroes.png"),
    "Hinoka": ("Hinoka_portrait.png", "Hinoka_art.png", "Hinoka_Heroes.png"),
    "Azama": ("Azama_portrait.png", None, "Azama_Heroes.png"),
    "Setsuna": ("Setsuna_portrait.png", None, "Setsuna_Fight.png"),
    "Hayato": ("Tsukuyomi_portrait.png", None, "Hayato_Heroes.png"),
    "Oboro": ("Oboro_portrait.png", "Oboro_Official_Art.png", "Oboro_Heroes.png"),
    "Hinata": ("Hinata_portrait.png", "Hinata_by_Yusuke_Kozaki.png", "Hinata_Heroes.png"),
    "Takumi": ("Takumi_portrait.png", "Takumi_art.png", "Takumi_Heroes.png"),
    "Kagero": ("Kagerou_portrait.png", "Kagero_Artwork.png", "Kagero_Heroes.png"),
    "Reina": ("Reina_portrait.png", "Reina_Artwork.png", "Reina_Sanguine_Shinobi_Heroes.png"),
    "Kaden": ("Nishiki_portrait.png", None, "Kaden_Heroes.png"),
    "Ryoma": ("Ryoma_Portrait.png", "Ryoma_art.png", "Ryoma_Heroes.png"),
    "Scarlet": ("Scarlet_Portrait.png", None, "Scarlet_Fight.png"),
    "Yukimura": ("Yukimura_portrait.png", None, "Yukimura_Heroes.png"),
    "Fuga": ("Fuuga_(FE14).png", None, "Fuga_Force_of_Gales_Heroes.png"),
    "Shiro": ("Shinonome_portrait.png", None, "Shiro_Attack.png"),
    "Kiragi": ("Kisaragi_fullportrait.png", None, "Kiragi_Fight.png"),
    "Asugi": ("Grey_portrait.png", "4Koma_Asugi.png", None),
    "Selkie": ("Kinu_portrait.png", "Selkie_Artwork.png", "Selkie_Heroes.png"),
    "Hisame": ("Hisame.png", "4Koma_Hisame.png", None),
    "Mitama": ("Mitama_portrait.png", "4Koma_Mitama.png", None),
    "Caeldori": ("Matoi_portrait.png", None, "Caeldori_Heroes.png"),
    "Rhajat": ("Rhajat_portrait.png", None, "Rhajat_Heroes.png"),
}
PORTRAIT_HEIGHT = 512
# the site shows full-size art at 70% of the screen height: sharp up to 1440p screens
FULLSIZE_HEIGHT = 1000


################## fetching ####################
class Fetcher:
    """Gets pages, waiting between requests, optionally saving them to a folder."""

    def __init__(self, cache_dir=None):
        self.cache_dir = Path(cache_dir) if cache_dir else None
        if self.cache_dir:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.session = requests.Session()
        self.session.headers.update(HEADERS)

    def get(self, url, params=None, cache_name=None, binary=False):
        cache_file = self.cache_dir / cache_name if self.cache_dir and cache_name else None
        if cache_file and cache_file.exists():
            return cache_file.read_bytes() if binary else cache_file.read_text(encoding="utf-8")

        resp = self.session.get(url, params=params, timeout=30)
        resp.raise_for_status()
        time.sleep(DELAY)
        if cache_file:
            if binary:
                cache_file.write_bytes(resp.content)
            else:
                cache_file.write_text(resp.text, encoding="utf-8")
        return resp.content if binary else resp.text

    def serenes(self, path):
        """A Serenes Forest Fates page, e.g. 'hoshidan-characters/base-stats/'"""
        name = "serenes-" + path.strip("/").replace("/", "-") + ".html"
        return BeautifulSoup(self.get(SERENES + path, cache_name=name), "html.parser")

    def _api(self, params, cache_name):
        params = {**params, "format": "json", "formatversion": 2}
        data = json.loads(self.get(FANDOM_API, params=params, cache_name=cache_name))
        if "error" in data:
            raise RuntimeError(f"fandom API error for {params}: {data['error']}")
        return data

    def fandom_page(self, page):
        """The HTML of a fandom wiki page, the same HTML the normal page shows."""
        data = self._api(
            {"action": "parse", "page": page, "prop": "text", "redirects": 1},
            f"fandom-{page.replace('/', '-')}.json",
        )
        return BeautifulSoup(data["parse"]["text"], "html.parser")

    def fandom_file_urls(self, files):
        """{file name: direct image URL} for fandom file names"""
        urls = {}
        for start in range(0, len(files), 50):  # the API takes 50 titles at a time
            chunk = files[start:start + 50]
            data = self._api(
                {"action": "query", "prop": "imageinfo", "iiprop": "url",
                 "titles": "|".join("File:" + f for f in chunk)},
                None,
            )
            for page in data["query"]["pages"]:
                if page.get("imageinfo"):
                    file_name = page["title"].removeprefix("File:").replace(" ", "_")
                    urls[file_name] = page["imageinfo"][0]["url"]
        return urls


################## Serenes Forest tables ####################
def clean_name(text):
    """'Yukimura * 2' -> 'Yukimura'"""
    return re.sub(r"\s*\*\s*\d+$", "", text.strip())


def serenes_rows(soup, name_column=0):
    """{character name: list of <td>} for every data row on a Serenes Forest page.

    A name listed twice is kept as a list of rows, so it can be reported.
    """
    rows = {}
    for table in soup.find_all("table")[1:]:  # the first table is the site's navigation
        for tr in table.find_all("tr"):
            tds = tr.find_all("td")
            if len(tds) <= name_column:
                continue
            name = clean_name(tds[name_column].get_text(" ", strip=True))
            rows.setdefault(name, []).append(tds)
    return rows


def one_row(rows, name, page):
    found = rows.get(name)
    if not found:
        raise LookupError(f"{name} is not on the Serenes Forest {page} page")
    if len(found) > 1:
        raise LookupError(f"{name} is on the Serenes Forest {page} page {len(found)} times")
    return [td.get_text(" ", strip=True) for td in found[0]], found[0]


def signed(value):
    """Max stat modifier: '2' -> '+2', '-1' -> '-1', '' -> '0'"""
    value = value.strip().replace("%", "")
    if value in ("", "0", "+0", "–", "-"):
        return "0"
    return value if value.startswith(("+", "-")) else f"+{value}"


def read_pair_up_cell(cell):
    """'Str +1, Skl +1' -> {"HP": "0", "Str": "+1", ..., "Skl": "+1", ...}"""
    bonus = dict.fromkeys(PAIR_UP_STATS, 0)
    if cell.strip() not in ("–", "-", ""):
        for part in cell.split(","):
            match = re.fullmatch(r"(\w+) \+(\d+)", part.strip())
            if not match or match.group(1) not in bonus:
                raise ValueError(f"can't read pair up cell {cell!r}")
            bonus[match.group(1)] += int(match.group(2))
    return bonus


def format_bonus(bonus):
    return {stat: f"+{n}" if n else "0" for stat, n in bonus.items()}


class SerenesData:
    """The Hoshidan character tables from Serenes Forest, read once."""

    def __init__(self, fetcher):
        page = "hoshidan-characters/"
        self.base = serenes_rows(fetcher.serenes(page + "base-stats/"))
        self.growth = serenes_rows(fetcher.serenes(page + "growth-rates/"))
        self.max = serenes_rows(fetcher.serenes(page + "maximum-stats/"))
        self.skills = serenes_rows(fetcher.serenes(page + "personal-skills"), name_column=3)
        self.pair_up_rows = serenes_rows(fetcher.serenes(page + "pair-up-stats/"))
        self.revelation_base = serenes_rows(fetcher.serenes("revelation/character-base-stats/"))

    def base_stats(self, name):
        rows = self.revelation_base if name == "Fuga" else self.base
        cells, _ = one_row(rows, name, "base stats")
        # Name, Class, Level, HP ... Res, Mov
        stats = dict(zip(STATS + ["Mov"], cells[3:12]))
        return cells[1], cells[2], stats

    def growth_rates(self, name):
        cells, _ = one_row(self.growth, name, "growth rates")
        return dict(zip(STATS, cells[1:9]))

    def max_stats(self, name):
        cells, _ = one_row(self.max, name, "maximum stats")
        return {stat: signed(v) for stat, v in zip(MAX_STATS, cells[1:8])}

    def personal_skill(self, name):
        cells, tds = one_row(self.skills, name, "personal skills")
        # Icon, Name, Effect, Character
        img = tds[0].find("img")
        icon = (img.get("data-src") or img.get("src")) if img else ""
        return {cells[1]: [cells[2], icon]}

    def pair_up(self, name):
        cells, _ = one_row(self.pair_up_rows, name, "pair up stats")
        ranks = {rank: read_pair_up_cell(cell) for rank, cell in zip(RANKS, cells[1:5])}
        total = {stat: sum(ranks[r][stat] for r in RANKS) for stat in PAIR_UP_STATS}
        return {r: format_bonus(b) for r, b in ranks.items()}, format_bonus(total)


################## fandom: stat tables (Fuga only) ####################
def fandom_stat_table(soup, heading_id, stats):
    """The first table after a heading, e.g. Growth_Rates -> {"HP": "40", ...}"""
    heading = soup.find("span", id=heading_id)
    if not heading:
        raise LookupError(f"no {heading_id} heading")
    table = heading.find_parent().find_next("table")
    rows = table.find_all("tr")
    headers = [c.get_text(strip=True) for c in rows[0].find_all(["th", "td"])]
    values = [c.get_text(strip=True) for c in rows[1].find_all(["th", "td"])]
    found = dict(zip(headers, values))
    return {stat: found[stat].replace("%", "") for stat in stats}


################## fandom: class sets ####################
class ClassSets:
    """Reads base, heart, partner and buddy sets (and a child's parents) from a
    fandom character page. Only characters in `roster` are kept.

    This follows ScrapeClass.py, so the results line up with the existing records.
    """

    def __init__(self, soup, roster, is_child):
        self.soup = soup
        self.roster = roster
        self.is_child = is_child

        self.base_class = []
        self.heart_sets = {}
        self.partner_sets = {}
        self.buddy_sets = {}
        self.fathers = []
        self.mothers = []
        self.sprites = {}    # class name -> image URL
        self.warnings = []
        self.dropped = set()  # names left out because they aren't in the roster

    @staticmethod
    def _class_name(td):
        """The class name in a class cell, '' for an empty cell."""
        links = [a for a in td.find_all("a") if "image" not in (a.get("class") or [])]
        name = links[0].get_text(strip=True) if links else ""
        return CLASS_ALIASES.get(name, name)

    def _save_sprite(self, td):
        image_link = td.find("a", class_="image")
        class_name = self._class_name(td)
        if image_link and class_name:
            self.sprites.setdefault(class_name, image_link.get("href"))

    @staticmethod
    def _tables_after(element):
        """The table right after a heading, or every table inside a tabber after it."""
        block = element.find_parent().find_next_sibling()
        if block is None:
            return []
        if block.name == "table":
            return [block]
        return [div.find("table") for div in block.find_all("div", class_="wds-tab__content")
                if div.find("table")]

    def _read_rows(self, tables, kind, is_father=False):
        """Rows of 4 cells: character(s), base class, promoted class, promoted class."""
        sets = {"heart": self.heart_sets, "partner": self.partner_sets, "buddy": self.buddy_sets}[kind]
        for table in tables:
            tds = table.find_all("td")
            for i in range(0, len(tds) - 3, 4):
                char_td, class_tds = tds[i], tds[i + 1:i + 4]
                names = [a.get_text(strip=True) for a in char_td.find_all("a")
                         if "image" not in (a.get("class") or [])]
                names = [NAME_ALIASES.get(n, n) for n in names]
                classes = [self._class_name(td) for td in class_tds]
                for td in class_tds:
                    self._save_sprite(td)

                for name in names:
                    if name in ("Corrin (F)", "Corrin (M)"):
                        # like ScrapeClass.py: Corrin's heart set is their base classes,
                        # and Corrin isn't added to the fathers/mothers lists
                        if kind == "heart":
                            prince = "Nohr Princess" if name == "Corrin (F)" else "Nohr Prince"
                            sets["Corrin"] = [prince, "Nohr Noble", "Hoshido Noble"]
                        continue
                    if name not in self.roster:
                        self.dropped.add(name)
                        continue
                    if not any(classes):
                        continue
                    if name in sets and sets[name] != classes:
                        self.warnings.append(
                            f"{kind} set for {name} is listed twice: {sets[name]} and {classes} (kept the first)"
                        )
                        continue
                    sets.setdefault(name, classes)
                    if kind == "heart" and is_father and name not in self.fathers:
                        self.fathers.append(name)
                    elif kind == "heart" and not is_father and name not in self.mothers:
                        self.mothers.append(name)

    def _standard_sets(self):
        heading = self.soup.find("span", id="Standard_Sets")
        if not heading:
            raise LookupError("no Standard Sets heading")
        table = heading.find_parent().find_next_sibling("table")
        tds = table.find_all("td")
        for td in tds:
            self._save_sprite(td)
        for row_start in range(0, len(tds), 3):
            classes = [self._class_name(td) for td in tds[row_start:row_start + 3]]
            if row_start == 0:
                self.base_class = [c for c in classes if c]
            elif classes[0]:
                self.heart_sets[classes[0]] = classes

    def read(self):
        self._standard_sets()

        sections = []  # (kind, is_father, element before the table)
        if self.is_child:
            for label, is_father in (("Inheritance from Father", True), ("Inheritance from Mother", False)):
                dt = self.soup.find("dt", string=label)
                if not dt:
                    raise LookupError(f"no '{label}' table")
                sections.append(("heart", is_father, dt))
        # Dwyer's partner table is called Marriage Sets
        for heading_id, kind in (("Friendship_Sets", "buddy"), ("Partner_Sets", "partner"),
                                 ("Marriage_Sets", "partner")):
            heading = self.soup.find("span", id=heading_id)
            if heading:
                sections.append((kind, False, heading))
        return self.read_sections(sections)

    def read_kana(self, name):
        """Kana's page: like ScrapeClass.py, only the parent, buddy and partner
        tables of this Kana (base classes stay as they are in the Conquest record)."""
        mother, father, buddy, partner = KANA_HEADINGS[name]
        sections = [("heart", False, mother), ("heart", True, father),
                    ("buddy", False, buddy), ("partner", False, partner)]
        found = []
        for kind, is_father, heading_id in sections:
            heading = self.soup.find("span", id=heading_id)
            if not heading:
                raise LookupError(f"no {heading_id} heading on Kana's page")
            found.append((kind, is_father, heading))
        return self.read_sections(found)

    def read_sections(self, sections):
        for kind, is_father, element in sections:
            self._read_rows(self._tables_after(element), kind, is_father)
        return self


################## building records ####################
def build_record(name, serenes, fetcher, classes):
    is_child = name in CHILDREN
    gender = CHILDREN[name] if is_child else ADULTS[name]
    soup = fetcher.fandom_page(name)

    starting_class, start_level, base_stats = serenes.base_stats(name)
    if name == "Fuga":
        growth_rates = fandom_stat_table(soup, "Growth_Rates", STATS)
        max_stats = {s: signed(v) for s, v in fandom_stat_table(soup, "Max_Stat_Modifiers", MAX_STATS).items()}
        personal_skill = FUGA_SKILL
    else:
        growth_rates = serenes.growth_rates(name)
        # children are always +1 in every stat, like the existing records
        max_stats = dict.fromkeys(MAX_STATS, "+1") if is_child else serenes.max_stats(name)
        personal_skill = serenes.personal_skill(name)

    sets = ClassSets(soup, ROSTER, is_child).read()
    starting = classes.get(starting_class, {})

    record = {
        "name": name,
        "gender": gender,
        "isChild": is_child,
        "fathers": sets.fathers,
        "mothers": sets.mothers,
        "startingClass": starting_class,
        "startLevel": start_level,
        "baseStats": base_stats,
        "personalSkill": personal_skill,
        "growthRates": growth_rates,
        "maxStats": max_stats,
        "baseClass": sets.base_class,
        "heartSets": sets.heart_sets,
        "partnerSets": sets.partner_sets,
        "buddySets": sets.buddy_sets,
        "startingWeapons": starting.get("weapons", {}),
        "startingClassGrowthRates": starting.get("classGrowthRates", {}),
    }
    notes = list(sets.warnings)
    if not is_child:
        try:
            record["pairUpRanks"], record["pairUpSBonus"] = serenes.pair_up(name)
        except LookupError as err:
            notes.append(f"no pair up data: {err}")
    return record, sets.sprites, notes, sorted(sets.dropped)


def names_in_key(key):
    """'Azura(Jakob)' -> ['Azura', 'Jakob']"""
    return [n.strip() for n in re.split(r"[()]", key) if n.strip()]


def merge_sets(scraped, conquest, classes):
    """The Birthright sets from the wiki, plus Conquest entries the wiki doesn't
    have (added by hand, like Shigure's 'Azura(Jakob)') when everyone in them is
    in Birthright. Returns (merged, carried over keys, keys whose classes differ)."""
    merged = dict(scraped)
    carried, differ = [], []
    for key, value in conquest.items():
        if key in merged:
            if merged[key] != value:
                differ.append(f"{key}: wiki {merged[key]}, Conquest record {value}")
            continue
        if key in classes or all(n in ROSTER for n in names_in_key(key)):
            merged[key] = value
            if key not in classes:
                carried.append(key)
    return merged, carried, differ


def build_shared_record(name, conquest, fetcher, classes):
    """A character in both routes: a copy of the Conquest record with the
    Birthright base stats, sets and parents."""
    record = {k: v for k, v in copy.deepcopy(conquest).items() if k != "_id"}
    if name in COPIED_AS_IS:
        return record, {}, [], []
    notes = []

    # Base stats: the Conquest record's, unless BIRTHRIGHT_BASES has others
    if name in BIRTHRIGHT_BASES:
        level, base_stats = BIRTHRIGHT_BASES[name]
        changes = [f"{s} {record['baseStats'].get(s)} -> {v}"
                   for s, v in base_stats.items() if record["baseStats"].get(s) != v]
        if level != record["startLevel"]:
            changes.insert(0, f"level {record['startLevel']} -> {level}")
        if changes:
            notes.append("Birthright base stats: " + ", ".join(changes))
        record["startLevel"] = level
        record["baseStats"] = base_stats

    soup = fetcher.fandom_page(FANDOM_PAGES.get(name, name))
    sets = ClassSets(soup, ROSTER, record["isChild"])
    sets = sets.read_kana(name) if name in KANA_HEADINGS else sets.read()
    if name not in KANA_HEADINGS and sets.base_class != record["baseClass"]:
        notes.append(f"wiki base classes {sets.base_class} differ, kept {record['baseClass']}")

    for field, scraped in (("heartSets", sets.heart_sets), ("partnerSets", sets.partner_sets),
                           ("buddySets", sets.buddy_sets)):
        before = set(record[field])
        record[field], carried, differ = merge_sets(scraped, record[field], classes)
        if carried:
            notes.append(f"{field}: kept from the Conquest record: {carried}")
        notes += [f"{field} {d} (kept the wiki's)" for d in differ]
        added = [k for k in record[field] if k not in before]
        removed = sorted(before - set(record[field]))
        if added:
            notes.append(f"{field}: Birthright adds {added}")
        if removed:
            notes.append(f"{field}: Conquest only, left out {removed}")

    for field, scraped in (("fathers", sets.fathers), ("mothers", sets.mothers)):
        kept = [n for n in record[field] if n in ROSTER and n not in scraped]
        if kept:
            notes.append(f"{field}: kept from the Conquest record: {kept}")
        record[field] = scraped + kept

    return record, sets.sprites, notes + sets.warnings, sorted(sets.dropped)


################## checking against the existing records ####################
def check_record(record, reference, classes):
    """Compare a record's shape with an existing one. Returns a list of problems."""
    problems = []
    keys, ref_keys = set(record), set(reference) - {"_id"}
    if keys != ref_keys:
        if ref_keys - keys:
            problems.append(f"missing fields: {sorted(ref_keys - keys)}")
        if keys - ref_keys:
            problems.append(f"extra fields: {sorted(keys - ref_keys)}")

    for field in ["baseStats", "growthRates", "maxStats", "startingClassGrowthRates", "pairUpSBonus"]:
        if field in record and field in reference:
            if list(record[field]) != list(reference[field]):
                problems.append(f"{field} keys {list(record[field])} != {list(reference[field])}")
            bad = {k: v for k, v in record[field].items() if not isinstance(v, str) or v == ""}
            if bad:
                problems.append(f"{field} has empty or non-text values: {bad}")
    if "pairUpRanks" in record and list(record["pairUpRanks"]) != RANKS:
        problems.append(f"pairUpRanks keys {list(record['pairUpRanks'])}")

    # '6+1' is allowed: Shura's Mov is written that way in new-characters
    if not all(re.fullmatch(r"\d+(\+\d+)?", v) for v in record["baseStats"].values()):
        problems.append(f"baseStats not all numbers: {record['baseStats']}")
    if not all(v.isdigit() for v in record["growthRates"].values()):
        problems.append(f"growthRates not all numbers: {record['growthRates']}")
    if not all(re.fullmatch(r"[+-]\d+|0", v) for v in record["maxStats"].values()):
        problems.append(f"maxStats not all like '+2', '-1' or '0': {record['maxStats']}")
    if not record["startLevel"].isdigit():
        problems.append(f"startLevel {record['startLevel']!r}")

    if record["startingClass"] not in classes:
        problems.append(f"startingClass {record['startingClass']!r} is not in classes.json")
    if not record["startingWeapons"]:
        problems.append("no startingWeapons")
    if not 1 <= len(record["baseClass"]) <= 3:  # Azura has only Songstress
        problems.append(f"baseClass {record['baseClass']}")

    unknown = set(record["baseClass"])
    for field in ["heartSets", "partnerSets", "buddySets"]:
        for key, value in record[field].items():
            if not (isinstance(value, list) and len(value) == 3):
                problems.append(f"{field}[{key}] is not 3 classes: {value}")
            unknown |= set(value)
    unknown = sorted(c for c in unknown if c and c not in classes)
    if unknown:
        problems.append(f"classes not in classes.json: {unknown}")

    if len(record["personalSkill"]) != 1:
        problems.append(f"personalSkill should have one skill: {record['personalSkill']}")
    for skill, value in record["personalSkill"].items():
        if len(value) != 2 or not value[0] or not value[1].startswith("http"):
            problems.append(f"personalSkill {skill}: {value}")

    if record["isChild"] and not (record["fathers"] and record["mothers"]):
        problems.append(f"child without both parent lists: {record['fathers']} / {record['mothers']}")
    if not record["isChild"] and (record["fathers"] or record["mothers"]):
        problems.append("adult with parent lists")
    return problems


################## downloads ####################
def download_sprites(name, sprites, fetcher):
    folder = SPRITES_DIR / name
    folder.mkdir(parents=True, exist_ok=True)
    saved = 0
    for class_name, url in sprites.items():
        path = folder / f"{name}-{class_name}.gif"
        if path.exists():
            continue
        path.write_bytes(fetcher.get(url, binary=True))
        saved += 1
    return saved


def save_webp(data, path, height):
    from PIL import Image  # only needed with --images

    image = Image.open(io.BytesIO(data))
    image = image.convert("RGBA" if "A" in image.getbands() or image.mode == "P" else "RGB")
    if image.height > height:
        width = round(image.width * height / image.height)
        image = image.resize((width, height), Image.LANCZOS)
    image.save(path, "WEBP", quality=90)


def download_images(names, fetcher):
    FULLSIZE_DIR.mkdir(parents=True, exist_ok=True)
    wanted = [f for n in names for f in IMAGES.get(n, ()) if f]
    urls = fetcher.fandom_file_urls(wanted)
    missing = []

    for name in names:
        portrait, art, heroes = IMAGES.get(name, (None, None, None))
        targets = [(portrait, PORTRAITS_DIR / f"{name}.webp", PORTRAIT_HEIGHT, "portrait")]
        # Heroes art only when there's no official art
        targets.append((art or heroes, FULLSIZE_DIR / f"{name}-fullsize.webp", FULLSIZE_HEIGHT,
                        "official or Heroes art"))
        for file_name, path, height, label in targets:
            if not file_name:
                missing.append(f"{name}: no {label} picked")
                continue
            if file_name not in urls:
                missing.append(f"{name}: {file_name} was not found on the wiki")
                continue
            if path.exists():
                continue
            save_webp(fetcher.get(urls[file_name], binary=True), path, height)
        print(f"  images for {name} done")
    return missing


################## main ####################
def main():
    parser = argparse.ArgumentParser(description="Scrape Birthright characters to JSON.")
    parser.add_argument("--sprites", action="store_true", help="download class sprites")
    parser.add_argument("--images", action="store_true", help="download portraits and full-size art")
    parser.add_argument("--only", nargs="+", metavar="NAME", help="just these characters")
    parser.add_argument("--cache", metavar="FOLDER", help="save fetched pages here and reuse them")
    args = parser.parse_args()

    everyone = SHARED + list(ADULTS) + list(CHILDREN)
    if sorted(ORDER) != sorted(everyone):
        sys.exit(f"ORDER doesn't list every character once: {sorted(set(ORDER) ^ set(everyone))}")
    names = ORDER
    if args.only:
        unknown = [n for n in args.only if n not in names]
        if unknown:
            sys.exit(f"Not Birthright characters this script knows: {unknown}")
        names = [n for n in names if n in args.only]

    classes = {c["class"]: c for c in json.loads(CLASSES_FILE.read_text(encoding="utf-8"))}
    existing = {c["name"]: c for c in json.loads(EXISTING_FILE.read_text(encoding="utf-8"))}
    references = {False: existing["Kaze"], True: existing["Shigure"]}

    fetcher = Fetcher(args.cache)
    print("Reading Serenes Forest tables...")
    serenes = SerenesData(fetcher)

    records, report = [], []
    for name in names:
        shared = name in SHARED
        try:
            if shared:
                record, sprites, notes, dropped = build_shared_record(
                    name, existing[name], fetcher, classes)
            else:
                record, sprites, notes, dropped = build_record(name, serenes, fetcher, classes)
        except Exception as err:  # keep going, report it at the end
            report.append(f"{name}: FAILED, {type(err).__name__}: {err}")
            print(f"{name} FAILED")
            continue

        # a shared character is checked against its own Conquest record
        if name not in COPIED_AS_IS:
            reference = existing[name] if shared else references[record["isChild"]]
            notes += check_record(record, reference, classes)
        report += [f"{name}: {n}" for n in notes]
        if dropped and not shared:  # shared characters list theirs in the notes
            report.append(f"{name}: left out (not in Birthright): {', '.join(dropped)}")
        records.append(record)

        sprite_note = ""
        if args.sprites:
            sprite_note = f", {download_sprites(name, sprites, fetcher)} new sprites"
        print(f"{name} added ({len(sprites)} sprites found{sprite_note})")

    OUTPUT_FILE.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nSaved {len(records)} characters to {OUTPUT_FILE}")

    if args.images:
        print("Downloading portraits and full-size art...")
        # shared characters already have their pictures
        report += download_images([r["name"] for r in records if r["name"] in IMAGES], fetcher)

    print("\nCheck these:" if report else "\nNothing odd found.")
    for line in report:
        print("  " + line)


if __name__ == "__main__":
    main()
