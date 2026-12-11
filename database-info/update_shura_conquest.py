"""Fix Shura's Conquest base stats in new-characters, and nothing else.

Shura's record has his Birthright base stats (Level 10, from the fandom tab
"Birthright Chapter 22"). In Conquest he joins in Chapter 16 at Level 2.
The values below are the fandom tab "Conquest Chapter 16", and match Serenes
Forest's Nohrian base stats (which write his Mov as 6; the record keeps the
fandom's "6+1", as before).

Usage, from the project root:
    python database-info/update_shura_conquest.py            (preview only)
    python database-info/update_shura_conquest.py --apply    (update the database)
"""

import argparse
import json
import sys

from dotenv import dotenv_values
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from export_collection import DB_NAME, ENV_FILE

COLLECTION = "new-characters"
NEW_VALUES = {
    "startLevel": "2",
    "baseStats": {
        "HP": "31", "Str": "18", "Mag": "10", "Skl": "21", "Spd": "24",
        "Lck": "13", "Def": "13", "Res": "21", "Mov": "6+1",
    },
}


def main():
    parser = argparse.ArgumentParser(description="Fix Shura's Conquest base stats.")
    parser.add_argument("--apply", action="store_true", help="update the database")
    apply = parser.parse_args().apply

    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    try:
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            characters = client[DB_NAME][COLLECTION]
            shura = characters.find_one({"name": "Shura"})
            if not shura:
                sys.exit("Shura was not found. Nothing changed.")

            print("Shura now:")
            print(json.dumps({k: shura.get(k) for k in NEW_VALUES}, indent=2))
            print("Shura after the fix:")
            print(json.dumps(NEW_VALUES, indent=2))

            if not apply:
                print("The database was not touched. Use --apply to update it.")
                return

            characters.update_one({"name": "Shura"}, {"$set": NEW_VALUES})
            updated = characters.find_one({"name": "Shura"})
            if any(updated.get(k) != v for k, v in NEW_VALUES.items()):
                sys.exit("Shura's stats DO NOT MATCH after the update.")
            print("Updated Shura.")
    except PyMongoError as err:
        sys.exit(f"MongoDB error: {err}")


if __name__ == "__main__":
    main()
