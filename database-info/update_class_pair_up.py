"""Add the pairUpBonus field to every class, and nothing else.

Usage, from the project root:
    python database-info/update_class_pair_up.py            (preview only, no database)
    python database-info/update_class_pair_up.py --apply    (update the database)

The values come from pair-up-stats.json. pairUpBonus has the same keys as
classMaxStats: "+3" for a bonus, "0" for every stat the class doesn't boost. The preview
saves how each class's new field will look to pair-up-classes-preview.json.
"""

import argparse
import json
import sys

from dotenv import dotenv_values
from pymongo import MongoClient, UpdateOne
from pymongo.errors import PyMongoError

from export_collection import DB_NAME, ENV_FILE, OUTPUT_DIR

COLLECTION = "classes"
SOURCE_FILE = OUTPUT_DIR / "pair-up-stats.json"
EXPORT_FILE = OUTPUT_DIR / "classes.json"
PREVIEW_FILE = OUTPUT_DIR / "pair-up-classes-preview.json"

STATS = ["HP", "Str", "Mag", "Skl", "Spd", "Lck", "Def", "Res", "Mov"]


def build():
    """class name -> pairUpBonus"""
    scraped = json.loads(SOURCE_FILE.read_text(encoding="utf-8"))["classes"]
    return {
        name: {stat: signed(int(bonus.get(stat, 0))) for stat in STATS}
        for name, bonus in scraped.items()
    }


def signed(number):
    """Format a bonus as "+3", or "0" for none."""
    return f"+{number}" if number else "0"


def check_names(found, bonuses):
    """Every class must appear exactly once and have a bonus."""
    if sorted(found) != sorted(bonuses):
        sys.exit(
            "Class names don't match pair-up-stats.json. Nothing changed.\n"
            f"  missing a bonus: {sorted(set(found) - set(bonuses))}\n"
            f"  not found: {sorted(set(bonuses) - set(found))}\n"
            f"  listed twice: {sorted({n for n in found if found.count(n) > 1})}"
        )


def preview():
    bonuses = build()
    classes = json.loads(EXPORT_FILE.read_text(encoding="utf-8"))
    check_names([c["class"] for c in classes], bonuses)

    result = [{"class": c["class"], "pairUpBonus": bonuses[c["class"]]} for c in classes]
    text = json.dumps(result, indent=2, ensure_ascii=False)
    PREVIEW_FILE.write_text(text + "\n", encoding="utf-8")
    print(f"Preview of {len(result)} classes saved to {PREVIEW_FILE}")
    print("The database was not touched. Use --apply to update it.")


def apply():
    bonuses = build()
    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    try:
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            collection = client[DB_NAME][COLLECTION]
            check_names([c["class"] for c in collection.find({}, {"class": 1})], bonuses)

            # $set adds or replaces pairUpBonus and leaves the rest alone.
            collection.bulk_write([
                UpdateOne({"class": name}, {"$set": {"pairUpBonus": bonus}})
                for name, bonus in bonuses.items()
            ])

            wrong = [
                c["class"] for c in collection.find({}, {"class": 1, "pairUpBonus": 1})
                if c.get("pairUpBonus") != bonuses[c["class"]]
            ]
            if wrong:
                sys.exit(f"These classes DO NOT MATCH after the update: {wrong}")
            print(f"Updated all {len(bonuses)} classes.")
    except PyMongoError as err:
        sys.exit(f"MongoDB error: {err}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Add pairUpBonus to every class.")
    parser.add_argument("--apply", action="store_true", help="update the database")
    if parser.parse_args().apply:
        apply()
    else:
        preview()
