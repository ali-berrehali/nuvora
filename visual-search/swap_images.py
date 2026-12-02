"""Replace weak catalog photos with the better candidates found by
pick_images.py, and try cleaner query photos for handbag and laptop.

Re-searches the same Openverse terms, verifies the downloaded bytes
match the candidate file picked earlier (hash check), then swaps the
catalog photo and updates demo-sources.json with the real source.
Query candidates are only reported, not installed.
"""

import hashlib
import io
import json
import shutil
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

API = "https://api.openverse.org/v1/images/"
HEADERS = {"User-Agent": "RadarMapper-visual-search-demo/1.0 (portfolio demo)"}
BASE = Path(__file__).resolve().parent

# (product_id, search term, result index, candidate file from pick_images)
REPLACEMENTS = [
    ("bottle", "water bottle product", 0, "bottle-water-0.jpg"),
    ("phone", "smartphone isolated", 1, "phone-smartphone-1.jpg"),
    ("book", "open book", 0, "book-open-0.jpg"),
    ("chair", "armchair", 1, "chair-armchair-1.jpg"),
    ("tie", "necktie isolated", 1, "tie-necktie-1.jpg"),
]

QUERY_TRIES = {
    "handbag": ["handbag closeup", "tote bag", "purse"],
    "laptop": ["laptop isolated", "laptop top view"],
}


def search(query):
    params = urllib.parse.urlencode(
        {"q": query, "page_size": 5, "license_type": "commercial"}
    )
    req = urllib.request.Request(API + "?" + params, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp).get("results", [])


def fetch(item):
    req = urllib.request.Request(item["url"], headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def save_jpeg(raw, dest):
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    if max(img.size) > 1024:
        img.thumbnail((1024, 1024))
    img.save(dest, "JPEG", quality=88)
    return img.size


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    from ultralytics import YOLO

    from matcher import detect

    sources = json.load(open(BASE / "demo-sources.json"))
    for product_id, term, idx, candidate in REPLACEMENTS:
        results = [r for r in search(term) if r.get("license") not in ("by-nd", "by-nc-nd")]
        item = results[idx]
        raw = fetch(item)
        tmp = Path(f"/tmp/swap-{product_id}.jpg")
        save_jpeg(raw, tmp)
        cand = Path("/tmp/candidates") / candidate
        assert sha(tmp) == sha(cand), f"hash mismatch for {product_id}"
        dest = BASE / "demo-catalog" / f"{product_id}.jpg"
        shutil.copy(tmp, dest)
        for s in sources:
            if s["product_id"] == product_id and s["file"].startswith("demo-catalog"):
                s.update(
                    {
                        "title": item.get("title"),
                        "creator": item.get("creator"),
                        "license": item.get("license"),
                        "source_page": item.get("foreign_landing_url"),
                    }
                )
        print(f"replaced {product_id} <- {candidate} [{item.get('license')}]")

    model = YOLO("yolov8m.pt")
    for product_id, terms in QUERY_TRIES.items():
        for term in terms:
            for i, item in enumerate(search(term)):
                if item.get("license") in ("by-nd", "by-nc-nd"):
                    continue
                dest = Path(f"/tmp/query-{product_id}-{i}.jpg")
                try:
                    save_jpeg(fetch(item), dest)
                except Exception as exc:
                    print(f"{product_id} [{term} #{i}] download failed: {exc}")
                    continue
                found = ", ".join(
                    f"{d['label']} ({d['confidence']:.2f})"
                    for d in detect(model, Image.open(dest))[:4]
                )
                print(
                    f"query {product_id} [{term} #{i}] {dest.name}: "
                    f"{found or 'no detections'}"
                )
    json.dump(sources, open(BASE / "demo-sources.json", "w"), indent=2)
    print("demo-sources.json updated")


if __name__ == "__main__":
    main()
