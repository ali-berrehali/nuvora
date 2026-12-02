"""Visual search API for the store.

A shopper uploads a photo; the service runs YOLOv8 object detection
on it and ranks the catalog products by label overlap plus color
similarity. The catalog index is built by index.py.

Run:
    uvicorn app:app --host 0.0.0.0 --port 8000

Endpoints:
    GET  /health          Service status and catalog size.
    GET  /products        The indexed catalog (id, name, price in USD).
    POST /search-by-photo Multipart image upload, ranked matches.
"""

import io
import json
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile

from matcher import color_hist, detect, load_image, score

BASE = Path(__file__).resolve().parent
MODEL_NAME = "yolov8m.pt"
INDEX_PATH = BASE / "index.json"
TOP_K = 5

app = FastAPI(title="Visual Search", version="1.0.0")

_model = None
_index = None


def get_model():
    global _model
    if _model is None:
        from ultralytics import YOLO

        _model = YOLO(MODEL_NAME)
    return _model


def get_index():
    global _index
    if _index is None:
        if not INDEX_PATH.exists():
            raise RuntimeError(
                "index.json not found - run `python index.py` first"
            )
        with open(INDEX_PATH) as fh:
            _index = json.load(fh)
    return _index


@app.get("/health")
def health():
    index = get_index()
    return {
        "status": "ok",
        "model": MODEL_NAME,
        "products": len(index["products"]),
    }


@app.get("/products")
def products():
    index = get_index()
    return [
        {
            "product_id": p["id"],
            "name": p["name"],
            "price_usd": p["price_usd"],
            "labels": [d["label"] for d in p["labels"]],
        }
        for p in index["products"]
    ]


@app.post("/search-by-photo")
async def search_by_photo(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="empty upload")
    try:
        image = load_image(data)
    except Exception:
        raise HTTPException(status_code=400, detail="not a valid image")
    model = get_model()
    index = get_index()
    query_labels = detect(model, image)
    query_hist = color_hist(image)
    ranked = []
    for product in index["products"]:
        result = score(query_labels, query_hist, product)
        ranked.append(
            {
                "product_id": product["id"],
                "name": product["name"],
                "price_usd": product["price_usd"],
                "score": result["score"],
                "label_score": result["label_score"],
                "color_score": result["color_score"],
                "matched_labels": result["matched_labels"],
            }
        )
    ranked.sort(key=lambda r: r["score"], reverse=True)
    return {
        "query_labels": [
            {"label": d["label"], "confidence": d["confidence"]}
            for d in query_labels
        ],
        "results": ranked[:TOP_K],
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
