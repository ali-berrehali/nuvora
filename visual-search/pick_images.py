"""Try candidate product photos and report YOLO detections for each.

Usage: python pick_images.py
Downloads candidates to /tmp/candidates/ and prints detections, so a
human can pick the photo where YOLO actually sees the product.
"""

import io
import json
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

API = "https://api.openverse.org/v1/images/"
HEADERS = {"User-Agent": "RadarMapper-visual-search-demo/1.0 (portfolio demo)"}
OUT = Path("/tmp/candidates")
OUT.mkdir(exist_ok=True)

CANDIDATES = {
    "backpack": ["backpack isolated", "backpack product"],
    "handbag": ["handbag product", "handbag isolated"],
    "bottle": ["bottle isolated", "water bottle product"],
    "phone": ["smartphone isolated", "phone product"],
    "book": ["book cover", "open book"],
    "chair": ["chair isolated", "armchair"],
    "tie": ["necktie isolated", "tie product"],
}


def search(query):
    params = urllib.parse.urlencode(
        {"q": query, "page_size": 2, "license_type": "commercial"}
    )
    req = urllib.request.Request(API + "?" + params, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp).get("results", [])


def main():
    from ultralytics import YOLO

    from matcher import detect

    model = YOLO("yolov8n.pt")
    for product, terms in CANDIDATES.items():
        for term in terms:
            for i, item in enumerate(search(term)):
                if item.get("license") in ("by-nd", "by-nc-nd"):
                    continue
                dest = OUT / f"{product}-{term.split()[0]}-{i}.jpg"
                try:
                    req = urllib.request.Request(
                        item["url"], headers=HEADERS
                    )
                    with urllib.request.urlopen(req, timeout=60) as resp:
                        raw = resp.read()
                    img = Image.open(io.BytesIO(raw)).convert("RGB")
                    if max(img.size) > 1024:
                        img.thumbnail((1024, 1024))
                    img.save(dest, "JPEG", quality=88)
                except Exception as exc:
                    print(f"{product} [{term} #{i}] download failed: {exc}")
                    continue
                found = ", ".join(
                    f"{d['label']} ({d['confidence']:.2f})"
                    for d in detect(model, Image.open(dest))
                )
                print(f"{product} [{term} #{i}] {dest.name}: {found or 'no detections'}")


if __name__ == "__main__":
    main()
