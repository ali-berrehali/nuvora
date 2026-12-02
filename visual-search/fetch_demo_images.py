"""Fetch openly licensed demo product photos from Openverse.

Writes images into demo-catalog/ and test-queries/ and records the
source (title, creator, license, landing page) of every image in
demo-sources.json. Run once; the downloaded files are the demo data.
"""

import io
import json
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

BASE = Path(__file__).resolve().parent
API = "https://api.openverse.org/v1/images/"
HEADERS = {"User-Agent": "RadarMapper-visual-search-demo/1.0 (portfolio demo)"}

# (product_id, display name, search terms, result index to take)
CATALOG = [
    ("backpack", "Red Backpack", "red backpack", 0),
    ("handbag", "Leather Handbag", "leather handbag", 0),
    ("bottle", "Water Bottle", "water bottle", 0),
    ("laptop", "Laptop", "laptop computer", 0),
    ("phone", "Smartphone", "smartphone", 0),
    ("book", "Book", "book", 0),
    ("chair", "Wooden Chair", "wooden chair", 0),
    ("clock", "Wall Clock", "wall clock", 0),
    ("cup", "Coffee Mug", "coffee mug", 0),
    ("tie", "Necktie", "necktie", 0),
]

# Held-out query photos: a different photo of the same product type.
QUERIES = [
    ("backpack", "Hiking Backpack", "hiking backpack", 1),
    ("handbag", "Handbag", "handbag", 2),
    ("bottle", "Glass Bottle", "glass bottle", 1),
    ("laptop", "Laptop on Desk", "laptop on desk", 1),
]


def search(query, index):
    params = urllib.parse.urlencode(
        {"q": query, "page_size": 5, "license_type": "commercial"}
    )
    req = urllib.request.Request(API + "?" + params, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    results = data.get("results", [])
    if index >= len(results):
        raise RuntimeError(f"not enough results for {query!r}")
    return results[index]


def download(url, dest):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read()
    img = Image.open(io.BytesIO(raw))
    img.verify()
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    if max(img.size) > 1024:
        img.thumbnail((1024, 1024))
    img.save(dest, "JPEG", quality=88)
    return img.size


def main():
    sources = []
    for product_id, name, query, idx in CATALOG:
        item = search(query, idx)
        dest = BASE / "demo-catalog" / f"{product_id}.jpg"
        size = download(item["url"], dest)
        sources.append(
            {
                "product_id": product_id,
                "name": name,
                "file": f"demo-catalog/{product_id}.jpg",
                "size": size,
                "title": item.get("title"),
                "creator": item.get("creator"),
                "license": item.get("license"),
                "source_page": item.get("foreign_landing_url"),
            }
        )
        print(f"catalog {product_id}: {dest} {size} [{item.get('license')}]")
    for product_id, name, query, idx in QUERIES:
        item = search(query, idx)
        dest = BASE / "test-queries" / f"{product_id}-query.jpg"
        size = download(item["url"], dest)
        sources.append(
            {
                "product_id": product_id,
                "name": name,
                "file": f"test-queries/{product_id}-query.jpg",
                "size": size,
                "title": item.get("title"),
                "creator": item.get("creator"),
                "license": item.get("license"),
                "source_page": item.get("foreign_landing_url"),
            }
        )
        print(f"query   {product_id}: {dest} {size} [{item.get('license')}]")
    with open(BASE / "demo-sources.json", "w") as fh:
        json.dump(sources, fh, indent=2)
    print(f"wrote {len(sources)} sources to demo-sources.json")


if __name__ == "__main__":
    main()
