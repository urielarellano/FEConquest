"""Add the scraped Birthright characters and the capturables to the database.

What it does:
    birthright-characters   created from scraped/birthright-characters.json,
                            then scraped/capturables-birthright.json added last
    new-characters          scraped/capturables-conquest.json added at the end

The site orders characters by _id, and new _ids always sort after existing
ones, so each file is inserted in its own order and capturables come last.

A character whose name is already in the collection is skipped, so running
this twice can't create duplicates. Nothing already in the database changes.

Usage, from the project root:
    python database-info/insert_birthright.py            (preview only)
    python database-info/insert_birthright.py --apply    (write to the database)

Afterwards, refresh the JSON copies:
    python database-info/export_collection.py birthright-characters --force
    python database-info/export_collection.py new-characters --force
"""

import argparse
import json
import sys
from pathlib import Path

from dotenv import dotenv_values
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from export_collection import DB_NAME, ENV_FILE

SCRAPED_DIR = Path(__file__).resolve().parent / "scraped"

# collection -> files to insert, in this order
PLAN = {
    "birthright-characters": ["birthright-characters.json", "capturables-birthright.json"],
    "new-characters": ["capturables-conquest.json"],
}


def load_records(file_names):
    records = []
    for file_name in file_names:
        path = SCRAPED_DIR / file_name
        if not path.exists():
            sys.exit(f"{path} was not found. Nothing changed.")
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list) or not all(isinstance(r, dict) and r.get("name") for r in data):
            sys.exit(f"{path} should be a list of characters that each have a name. Nothing changed.")
        if any("_id" in r for r in data):
            sys.exit(f"{path} has _id values; MongoDB should create them. Nothing changed.")
        records.extend(data)

    names = [r["name"] for r in records]
    repeated = sorted({n for n in names if names.count(n) > 1})
    if repeated:
        sys.exit(f"These names appear more than once in {file_names}: {repeated}. Nothing changed.")
    return records


def main():
    parser = argparse.ArgumentParser(description="Insert Birthright characters and capturables.")
    parser.add_argument("--apply", action="store_true", help="write to the database")
    apply = parser.parse_args().apply

    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    # Check every file before touching anything.
    plan = {collection: load_records(files) for collection, files in PLAN.items()}

    try:
        with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
            db = client[DB_NAME]
            to_insert = {}
            for collection, records in plan.items():
                existing = {d["name"] for d in db[collection].find({}, {"name": 1})}
                new = [r for r in records if r["name"] not in existing]
                skipped = [r["name"] for r in records if r["name"] in existing]
                to_insert[collection] = new

                print(f"\n{collection}: {len(existing)} characters now")
                print(f"  will add {len(new)}: {', '.join(r['name'] for r in new) or '(none)'}")
                if skipped:
                    print(f"  already there, skipped: {', '.join(skipped)}")

            if not apply:
                print("\nThe database was not touched. Use --apply to write.")
                return

            for collection, new in to_insert.items():
                if new:
                    # ordered=True keeps the file order, which becomes the _id order
                    db[collection].insert_many(new, ordered=True)

            print("\nDone. Each collection now ends with:")
            for collection in PLAN:
                docs = list(db[collection].find({}, {"name": 1}).sort("_id", 1))
                tail = [d["name"] for d in docs[-10:]]
                print(f"  {collection} ({len(docs)} characters): ... {', '.join(tail)}")
    except PyMongoError as err:
        sys.exit(f"MongoDB error: {err}")


if __name__ == "__main__":
    main()
