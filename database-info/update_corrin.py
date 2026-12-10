"""Add the Boon and Bane fields to Corrin and Corrin M, and nothing else.

Usage, from the project root:
    python database-info/update_corrin.py            (preview only, no database)
    python database-info/update_corrin.py --apply    (update the database)

The preview reads new-characters.json and saves how both characters will look
to corrin-preview.json.
"""

import argparse
import json
import sys

from dotenv import dotenv_values
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from export_collection import DB_NAME, ENV_FILE, OUTPUT_DIR

COLLECTION = "new-characters"
NAMES = ["Corrin", "Corrin M"]
EXPORT_FILE = OUTPUT_DIR / "new-characters.json"
PREVIEW_FILE = OUTPUT_DIR / "corrin-preview.json"

STATS = ["HP", "Str", "Mag", "Skl", "Spd", "Lck", "Def", "Res"]

# name: (chosen stat, base stat change, growth rates HP-Res, max stats Str-Res)
# Only the chosen stat's base value changes.
BOONS = {
    "Robust": ("HP", 3, [15, 0, 0, 0, 0, 0, 5, 5], [1, 1, 0, 0, 2, 2, 2]),
    "Strong": ("Str", 2, [0, 15, 0, 5, 0, 0, 5, 0], [4, 0, 2, 0, 0, 2, 0]),
    "Clever": ("Mag", 3, [0, 0, 20, 0, 5, 0, 0, 5], [0, 4, 0, 2, 0, 0, 2]),
    "Deft": ("Skl", 3, [0, 5, 0, 25, 0, 0, 5, 0], [2, 0, 4, 0, 0, 2, 0]),
    "Quick": ("Spd", 2, [0, 0, 0, 5, 15, 5, 0, 0], [0, 0, 2, 4, 2, 0, 0]),
    "Lucky": ("Lck", 3, [0, 5, 5, 0, 0, 25, 0, 0], [2, 2, 0, 0, 4, 0, 0]),
    "Sturdy": ("Def", 1, [0, 0, 0, 0, 0, 5, 10, 5], [0, 0, 0, 0, 2, 4, 2]),
    "Calm": ("Res", 1, [0, 0, 5, 0, 5, 0, 0, 10], [0, 2, 0, 2, 0, 0, 4]),
}
BANES = {
    "Sickly": ("HP", -2, [-10, 0, 0, 0, 0, 0, -5, -5], [-1, -1, 0, 0, -1, -1, -1]),
    "Weak": ("Str", -1, [0, -10, 0, -5, 0, 0, -5, 0], [-3, 0, -1, 0, 0, -1, 0]),
    "Dull": ("Mag", -2, [0, 0, -15, 0, -5, 0, 0, -5], [0, -3, 0, -1, 0, 0, -1]),
    "Clumsy": ("Skl", -2, [0, -5, 0, -20, 0, 0, -5, 0], [-1, 0, -3, 0, 0, -1, 0]),
    "Slow": ("Spd", -1, [0, 0, 0, -5, -10, -5, 0, 0], [0, 0, -1, -3, -1, 0, 0]),
    "Unlucky": ("Lck", -2, [0, -5, -5, 0, 0, -20, 0, 0], [-1, -1, 0, 0, -3, 0, 0]),
    "Fragile": ("Def", -1, [0, 0, 0, 0, 0, -5, -10, -5], [0, 0, 0, 0, -1, -3, -1]),
    "Excitable": ("Res", -1, [0, 0, -5, 0, -5, 0, 0, -10], [0, -1, 0, -1, 0, 0, -3]),
}


def signed(number):
    """Format like the existing maxStats: "+2", "-1" or "0"."""
    return f"{number:+d}" if number else "0"


def build(table):
    return {
        f"{name} ({chosen})": {
            "baseStats": {s: signed(base if s == chosen else 0) for s in STATS},
            "growthRates": {s: str(g) for s, g in zip(STATS, growths, strict=True)},
            "maxStats": {s: signed(m) for s, m in zip(STATS[1:], caps, strict=True)},
        }
        for name, (chosen, base, growths, caps) in table.items()
    }


NEW_FIELDS = {"Boon": build(BOONS), "Bane": build(BANES)}


def preview():
    characters = json.loads(EXPORT_FILE.read_text(encoding="utf-8"))
    corrins = [{**c, **NEW_FIELDS} for c in characters if c["name"] in NAMES]
    if sorted(c["name"] for c in corrins) != sorted(NAMES):
        sys.exit(f"Expected one each of {NAMES} in {EXPORT_FILE}")

    text = json.dumps(corrins, indent=2, ensure_ascii=False)
    PREVIEW_FILE.write_text(text + "\n", encoding="utf-8")
    print(f"Preview saved to {PREVIEW_FILE}")
    print("The database was not touched. Use --apply to update it.")


def apply():
    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    only_corrins = {"name": {"$in": NAMES}}
    try:
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            collection = client[DB_NAME][COLLECTION]

            found = sorted(c["name"] for c in collection.find(only_corrins))
            if found != sorted(NAMES):
                sys.exit(f"Expected one each of {NAMES}, found {found}. Nothing changed.")

            # $set adds or replaces these two fields and leaves the rest alone.
            collection.update_many(only_corrins, {"$set": NEW_FIELDS})

            for character in collection.find(only_corrins):
                saved = all(character.get(k) == v for k, v in NEW_FIELDS.items())
                print(f"{character['name']}: {'updated' if saved else 'DOES NOT MATCH'}")
    except PyMongoError as err:
        sys.exit(f"MongoDB error: {err}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Add Boon and Bane to both Corrins.")
    parser.add_argument("--apply", action="store_true", help="update the database")
    if parser.parse_args().apply:
        apply()
    else:
        preview()
