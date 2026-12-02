"""Index the demo product catalog for visual search.

Runs YOLOv8 object detection on every product photo in
demo-products.json, computes a color histogram for each, and writes
the results to index.json (the file the API loads at startup).

Usage:
    python index.py [--products demo-products.json] [--out index.json]
                    [--model yolov8n.pt]
"""

import argparse
import json
from pathlib import Path

from PIL import Image

from matcher import color_hist, detect

BASE = Path(__file__).resolve().parent


def build_index(products_path: Path, model_name: str) -> dict:
    from ultralytics import YOLO

    model = YOLO(model_name)
    with open(products_path) as fh:
        products = json.load(fh)
    indexed = []
    for product in products:
        image_path = BASE / product["image"]
        image = Image.open(image_path).convert("RGB")
        labels = detect(model, image)
        indexed.append(
            {
                "id": product["id"],
                "name": product["name"],
                "price_usd": product["price_usd"],
                "image": product["image"],
                "labels": labels,
                "hist": color_hist(image),
            }
        )
        found = ", ".join(
            f"{d['label']} ({d['confidence']:.2f})" for d in labels
        )
        print(f"{product['id']}: {found or 'no detections'}")
    return {"model": model_name, "products": indexed}


def main():
    parser = argparse.ArgumentParser(description="Index product photos.")
    parser.add_argument("--products", default="demo-products.json")
    parser.add_argument("--out", default="index.json")
    parser.add_argument("--model", default="yolov8m.pt")
    args = parser.parse_args()
    index = build_index(BASE / args.products, args.model)
    with open(BASE / args.out, "w") as fh:
        json.dump(index, fh)
    print(f"indexed {len(index['products'])} products -> {args.out}")


if __name__ == "__main__":
    main()
