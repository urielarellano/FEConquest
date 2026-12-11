"""Export one collection from the FEConquest database to a JSON file.

This script only reads from the database. It never changes it.

Usage, from the project root:
    python database-info/export_collection.py new-characters
    python database-info/export_collection.py new-characters --force

The result is saved as database-info/<collection>.json. An existing file is
only replaced with --force, so local edits aren't lost by accident.

The connection string is MONGODB_URI from .env.local in the project root.
"""

import argparse
import sys
from pathlib import Path

from bson import json_util
from dotenv import dotenv_values
from pymongo import MongoClient
from pymongo.errors import PyMongoError

DB_NAME = "FEConquest"
COLLECTIONS = [
    "new-characters", "birthright-characters", "classes", "characters", "sprites",
]

OUTPUT_DIR = Path(__file__).resolve().parent
ENV_FILE = OUTPUT_DIR.parent / ".env.local"


def fetch_documents(uri, collection_name):
    with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
        # The site orders characters by _id, so keep the same order here.
        return list(client[DB_NAME][collection_name].find().sort("_id", 1))


def main():
    parser = argparse.ArgumentParser(
        description="Export one FEConquest collection to JSON (read-only)."
    )
    parser.add_argument("collection", choices=COLLECTIONS)
    parser.add_argument(
        "--force", action="store_true", help="replace the JSON file if it exists"
    )
    args = parser.parse_args()

    output_file = OUTPUT_DIR / f"{args.collection}.json"
    if output_file.exists() and not args.force:
        sys.exit(f"{output_file} already exists. Use --force to replace it.")

    uri = dotenv_values(ENV_FILE, interpolate=False).get("MONGODB_URI")
    if not uri:
        sys.exit(f"MONGODB_URI was not found in {ENV_FILE}")

    try:
        documents = fetch_documents(uri, args.collection)
    except PyMongoError as err:
        sys.exit(f"Could not read from MongoDB: {err}")

    if not documents:
        sys.exit(f"'{args.collection}' is empty or doesn't exist. Nothing was saved.")

    # json_util keeps MongoDB types such as _id intact: {"_id": {"$oid": "..."}}
    text = json_util.dumps(
        documents,
        json_options=json_util.RELAXED_JSON_OPTIONS,
        indent=2,
        ensure_ascii=False,
    )
    output_file.write_text(text + "\n", encoding="utf-8")
    print(f"Saved {len(documents)} documents to {output_file}")


if __name__ == "__main__":
    main()
