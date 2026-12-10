"""Add the pairUpSBonus and pairUpRanks fields to every character who isn't a
child, and nothing else.

Usage, from the project root:
    python database-info/update_character_pair_up.py            (preview only, no database)
    python database-info/update_character_pair_up.py --apply    (update the database)

Both fields hold the character's own bonus from pair-up-stats.json. The class
bonus is not included. Every bonus has the same keys as classMaxStats: "+2"
for a bonus, "0" for every stat the character doesn't boost.

    pairUpSBonus   the bonus at an S Support: C, B, A and S added together
    pairUpRanks    each rank on its own: {"C": {...}, "B": {...}, "A": {...}, "S": {...}}

pairUpRanks is there for children, whose bonus is
father's C + mother's B + father's A + mother's S.

Corrin and Corrin M's bonus depends on their Boon and Bane, so both of their
fields are keyed by Bane, then Boon, using the same names as their Boon and
Bane fields:
    pairUpSBonus["Weak (Str)"]["Calm (Res)"] -> {"HP": "0", ...}
    pairUpRanks["Weak (Str)"]["Calm (Res)"]  -> {"C": {...}, "B": {...}, ...}
A Boon and Bane on the same stat can't be chosen, so those pairs are left out.

Children are not changed: their bonus comes from their parents.

The preview saves how each character's new fields will look to
pair-up-characters-preview.json.
"""

import argparse
import json
import re
import sys

from dotenv import dotenv_values
from pymongo import MongoClient, UpdateOne
from pymongo.errors import PyMongoError

from export_collection import DB_NAME, ENV_FILE, OUTPUT_DIR

COLLECTION = "new-characters"
SOURCE_FILE = OUTPUT_DIR / "pair-up-stats.json"
EXPORT_FILE = OUTPUT_DIR / "new-characters.json"
PREVIEW_FILE = OUTPUT_DIR / "pair-up-characters-preview.json"

AVATARS = ["Corrin", "Corrin M"]
FIELDS = ["pairUpSBonus", "pairUpRanks"]
RANKS = ["C", "B", "A", "S"]
STATS = ["HP", "Str", "Mag", "Skl", "Spd", "Lck", "Def", "Res", "Mov"]
CELL = re.compile(r"(\w+) \+(\d+)")


def read_cell(cell):
    """'Str +1, Skl +1' -> {"Str": 1, "Skl": 1, every other stat: 0}"""
    bonus = dict.fromkeys(STATS, 0)
    if cell == "–":  # the site's dash for "no bonus"
        return bonus
    for part in cell.split(", "):
        match = CELL.fullmatch(part)
        if not match or match[1] not in bonus:
            sys.exit(f"Can't read the pair-up cell {cell!r}")
        bonus[match[1]] += int(match[2])
    return bonus


def signed(bonus):
    """Format each value as "+2", or "0" for none."""
    return {stat: f"+{value}" if value else "0" for stat, value in bonus.items()}


def fields_for(ranks):
    """The site's C/B/A/S cells -> {"pairUpSBonus": ..., "pairUpRanks": ...}"""
    per_rank = {rank: read_cell(ranks[rank]) for rank in RANKS}
    total = {stat: sum(per_rank[rank][stat] for rank in RANKS) for stat in STATS}
    return {
        "pairUpSBonus": signed(total),
        "pairUpRanks": {rank: signed(per_rank[rank]) for rank in RANKS},
    }


def stat_of(talent):
    """'Weak (Str)' -> 'Str'"""
    return talent[talent.index("(") + 1:-1]


def build():
    """character name -> {"pairUpSBonus": ..., "pairUpRanks": ...}"""
    scraped = json.loads(SOURCE_FILE.read_text(encoding="utf-8"))
    result = {name: fields_for(ranks) for name, ranks in scraped["characters"].items()}

    # bane -> boon -> both fields, then turned inside out so each field is bane -> boon
    avatar = {
        bane: {
            boon: fields_for(ranks)
            for boon, ranks in boons.items()
            if stat_of(boon) != stat_of(bane)
        }
        for bane, boons in scraped["avatar"].items()
    }
    avatar_fields = {
        field: {
            bane: {boon: both[field] for boon, both in boons.items()}
            for bane, boons in avatar.items()
        }
        for field in FIELDS
    }
    for name in AVATARS:
        result[name] = avatar_fields
    return result


def check(characters, updates):
    """Every adult needs the fields, each once, and the Corrins' talent names must match."""
    names = [c["name"] for c in characters if not c.get("isChild")]
    if sorted(names) != sorted(updates):
        sys.exit(
            "Character names don't match pair-up-stats.json. Nothing changed.\n"
            f"  missing a bonus: {sorted(set(names) - set(updates))}\n"
            f"  not found: {sorted(set(updates) - set(names))}\n"
            f"  listed twice: {sorted({n for n in names if names.count(n) > 1})}"
        )
    for c in characters:
        if c["name"] in AVATARS:
            for field in FIELDS:
                table = updates[c["name"]][field]
                boons = {boon for boons in table.values() for boon in boons}
                if set(table) != set(c.get("Bane", {})) or boons != set(c.get("Boon", {})):
                    sys.exit(f"{c['name']}'s Boon/Bane names don't match. Nothing changed.")


def preview():
    updates = build()
    characters = json.loads(EXPORT_FILE.read_text(encoding="utf-8"))
    check(characters, updates)

    result = [
        {"name": c["name"], **updates[c["name"]]}
        for c in characters
        if not c.get("isChild")
    ]
    text = json.dumps(result, indent=2, ensure_ascii=False)
    PREVIEW_FILE.write_text(text + "\n", encoding="utf-8")
    print(f"Preview of {len(result)} characters saved to {PREVIEW_FILE}")
    print("The database was not touched. Use --apply to update it.")


def apply():
    updates = build()
    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    projection = {"name": 1, "isChild": 1, "Boon": 1, "Bane": 1, **dict.fromkeys(FIELDS, 1)}
    try:
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            collection = client[DB_NAME][COLLECTION]
            check(list(collection.find({}, projection)), updates)

            # $set adds or replaces only these two fields and leaves the rest alone.
            # isChild is in the filter so a child is never changed.
            collection.bulk_write([
                UpdateOne({"name": name, "isChild": False}, {"$set": fields})
                for name, fields in updates.items()
            ])

            wrong = [
                c["name"] for c in collection.find({"isChild": False}, projection)
                if any(c.get(field) != updates[c["name"]][field] for field in FIELDS)
            ]
            if wrong:
                sys.exit(f"These characters DO NOT MATCH after the update: {wrong}")
            print(f"Updated all {len(updates)} characters.")
    except PyMongoError as err:
        sys.exit(f"MongoDB error: {err}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Add pairUpSBonus and pairUpRanks to every adult character."
    )
    parser.add_argument("--apply", action="store_true", help="update the database")
    if parser.parse_args().apply:
        apply()
    else:
        preview()
