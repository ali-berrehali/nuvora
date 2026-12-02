# Nuvora Visual Search (Search by Photo)

A standalone add-on service for the Nuvora store: a shopper uploads a photo
of a product and the service returns the matching products from the
catalog, ranked by similarity. It runs next to the Nuvora core and does not
modify any Nuvora core package.

## How it works

1. **Indexing** (`index.py`): YOLOv8 object detection (YOLOv8m) runs
   over every product photo in `demo-products.json`. Each product
   stores its detected labels with confidence scores, plus a color
   histogram. The result is `index.json`.
2. **Search** (`app.py`): the uploaded photo goes through the same
   detection. Products are ranked by a combined score:
   - label overlap, weighted by confidence (70%)
   - color histogram similarity (30%)
3. **Demo catalog**: 10 products (`demo-catalog/`) with prices in USD,
   and 4 held-out query photos (`test-queries/`) - a different photo
   of the same product type, used by the end-to-end test.

## Setup

Python 3.12. No Nuvora core dependencies are needed; the service runs
standalone.

```bash
cd visual-search
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

Note: `requirements.txt` pulls `ultralytics`, which pulls the CPU
build of PyTorch (about 200 MB). On a flaky connection the large
torch wheel can fail to download through pip; if that happens,
download it with a resumable client and install the local file:

```bash
wget -c "https://download-r2.pytorch.org/whl/cpu/torch-2.15.0%2Bcpu-cp312-cp312-manylinux_2_28_x86_64.whl" -O torch-cpu.whl
.venv/bin/pip install torch-cpu.whl
.venv/bin/pip install -r requirements.txt
```

Also install the CPU build of torchvision (the default wheel is
built against a different torch and fails at import):

```bash
.venv/bin/pip install --force-reinstall --no-deps "torchvision==0.29.2+cpu" \
  --extra-index-url https://download.pytorch.org/whl/cpu
```

The YOLOv8m weights (`yolov8m.pt`, about 50 MB) download
automatically from GitHub on first run.

## Run

```bash
cd visual-search
.venv/bin/python index.py        # build index.json from demo-products.json
.venv/bin/python -m uvicorn app:app --host 0.0.0.0 --port 8000
```

## API

### GET /health

```json
{"status": "ok", "model": "yolov8m.pt", "products": 10}
```

### GET /products

The indexed catalog: product id, name, price in USD, detected labels.

### POST /search-by-photo

Multipart form upload with one image file (`file` field). Returns the
query's detected labels and the top 5 matches:

```json
{
  "query_labels": [{"label": "laptop", "confidence": 0.95}],
  "results": [
    {
      "product_id": "laptop",
      "name": "Laptop",
      "price_usd": 899.0,
      "score": 0.5239,
      "label_score": 0.7062,
      "color_score": 0.0985,
      "matched_labels": ["laptop"]
    }
  ]
}
```

Example:

```bash
curl -X POST http://127.0.0.1:8000/search-by-photo \
  -F "file=@test-queries/laptop-query.jpg"
```

A non-image upload is rejected with HTTP 400.

## Demo results (measured)

End-to-end test: `python test_visual_search.py`. It rebuilds the
index, checks `/health` and `/products`, then searches with 4
held-out photos (a different photo of the same product type). All 4
return the right product on top:

| Query photo | Top match | Score | 2nd place |
|---|---|---|---|
| backpack-query.jpg | backpack | 0.3379 | handbag 0.2983 |
| handbag-query.jpg | handbag | 0.6477 | cup 0.0830 |
| bottle-query.jpg | bottle | 0.3285 | chair 0.1486 |
| laptop-query.jpg | laptop | 0.5239 | book 0.0643 |

The backpack margin is thin (0.3379 vs 0.2983): both are bags, and
YOLO sees the same `backpack` label on both. Color is the only
separator there.

A catalog photo used as its own query returns itself with score 1.0.
All 12 checks pass.

Known limits, stated plainly:

- YOLOv8 only knows the 80 COCO classes, so products are matched by
  coarse labels (`backpack`, `handbag`, `bottle`, `laptop`, `cell
  phone`, `book`, `chair`, `clock`, `cup`, `tie`). Two products with
  the same label are separated only by color.
- Lifestyle photos (a person wearing the product) add noise labels
  such as `person`. Clean product photos give better matches.
- The demo index is a JSON file, not a database. For a real catalog,
  replace `index.json` with a proper store and call the service from
  a Nuvora API route or workflow.

## Files

| File | What it is |
|---|---|
| `app.py` | FastAPI service: `/health`, `/products`, `/search-by-photo` |
| `matcher.py` | YOLO detection, color histograms, ranking score |
| `index.py` | CLI that builds `index.json` from the catalog |
| `test_visual_search.py` | End-to-end test (index + API + held-out queries) |
| `demo-products.json` | Demo catalog: id, name, price in USD, photo |
| `demo-catalog/` | 10 demo product photos |
| `test-queries/` | 4 held-out query photos |
| `demo-sources.json` | Source, creator, and license of every demo photo |
| `fetch_demo_images.py` | Script that fetched the demo photos |
| `pick_images.py`, `swap_images.py` | Helper scripts used to pick the best photos |
| `requirements.txt` | Python dependencies |
| `index.json` | Generated catalog index (rebuild with `index.py`) |

## Demo photo sources

All demo photos are openly licensed (CC0, CC BY, or CC BY-SA) and
free for commercial use, fetched through the Openverse API. Full
attribution (title, creator, license, source page) is in
`demo-sources.json`. No ND-licensed images are used.

## Licenses

- YOLOv8 (Ultralytics) is **AGPL-3.0**. The service uses the
  `yolov8m.pt` weights and the `ultralytics` package; this project
  stays open, so the AGPL terms are satisfied.
- The demo photos are CC0 / CC BY / CC BY-SA (see above).
- The service code in this folder is MIT, like the rest of this repo.
