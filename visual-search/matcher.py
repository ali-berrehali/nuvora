"""Shared detection and matching logic for visual search.

Matching combines two signals:
- YOLOv8 label overlap (weight 0.7): how much of the query's detected
  objects also appear in the catalog product, weighted by confidence.
- Color histogram intersection (weight 0.3): overall color similarity,
  which separates same-label products (e.g. a red backpack from a
  black backpack).

If neither the query nor a product has any detection, the label score
is 0 and the ranking falls back to color alone.
"""

import io

import numpy as np
from PIL import Image

LABEL_WEIGHT = 0.7
COLOR_WEIGHT = 0.3
HIST_BINS = (8, 8, 8)


def load_image(data: bytes) -> Image.Image:
    """Decode uploaded bytes into an RGB image (raises on bad input)."""
    img = Image.open(io.BytesIO(data))
    img.verify()
    img = Image.open(io.BytesIO(data)).convert("RGB")
    return img


def detect(model, image: Image.Image) -> list:
    """Run YOLOv8 on a PIL image, return detections sorted by confidence.

    Each detection: {"label": str, "confidence": float, "bbox": [x1, y1, x2, y2]}.
    Boxes are in pixel coordinates of the input image.
    """
    results = model.predict(image, verbose=False)
    detections = []
    for result in results:
        for box in result.boxes:
            label = result.names[int(box.cls[0])]
            detections.append(
                {
                    "label": label,
                    "confidence": round(float(box.conf[0]), 4),
                    "bbox": [round(float(v), 1) for v in box.xyxy[0].tolist()],
                }
            )
    detections.sort(key=lambda d: d["confidence"], reverse=True)
    return detections


def color_hist(image: Image.Image) -> list:
    """Normalized 3D HSV color histogram (8 bins per channel, 512 values)."""
    hsv = np.asarray(image.convert("HSV"))
    hist, _ = np.histogramdd(
        hsv.reshape(-1, 3),
        bins=HIST_BINS,
        range=((0, 256), (0, 256), (0, 256)),
    )
    hist = hist / hist.sum()
    return hist.flatten().tolist()


def hist_intersection(hist_a: list, hist_b: list) -> float:
    """Histogram intersection in [0, 1]; 1 means identical color mix."""
    return float(np.minimum(np.asarray(hist_a), np.asarray(hist_b)).sum())


def label_score(query_detections: list, product_detections: list) -> float:
    """Label overlap in [0, 1] weighted by confidence.

    Each distinct label counts once, at its best confidence, so repeated
    detections of the same object (a crowd of people, a row of bottles)
    cannot dominate the score. For every label in the query, take the
    best confidence in the product for that label (capped by the query
    confidence) and divide by the total query confidence. 0 when the
    query has no detections.
    """
    query_best = {}
    for d in query_detections:
        query_best[d["label"]] = max(
            query_best.get(d["label"], 0.0), d["confidence"]
        )
    product_best = {}
    for d in product_detections:
        product_best[d["label"]] = max(
            product_best.get(d["label"], 0.0), d["confidence"]
        )
    total = sum(query_best.values())
    if total <= 0:
        return 0.0
    matched = sum(
        min(conf, product_best.get(label, 0.0))
        for label, conf in query_best.items()
    )
    return matched / total


def score(query_detections: list, query_hist: list, product: dict) -> dict:
    """Score one catalog product against a query. Returns score details."""
    labels = label_score(query_detections, product.get("labels", []))
    color = hist_intersection(query_hist, product["hist"])
    matched = sorted(
        {d["label"] for d in query_detections}
        & {d["label"] for d in product.get("labels", [])}
    )
    return {
        "score": round(LABEL_WEIGHT * labels + COLOR_WEIGHT * color, 4),
        "label_score": round(labels, 4),
        "color_score": round(color, 4),
        "matched_labels": matched,
    }
