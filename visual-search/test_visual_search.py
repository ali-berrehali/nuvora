"""End-to-end test for visual search.

Builds the catalog index, starts the API in-process, and checks that
a held-out photo of a demo product returns that product as the top
match. Also checks /health, /products, a self-photo query, and that
a non-image upload is rejected with 400.

Run from this directory:
    python test_visual_search.py
"""

import json
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent

# Expected top match for each held-out query photo.
QUERY_CASES = {
    "backpack-query.jpg": "backpack",
    "handbag-query.jpg": "handbag",
    "bottle-query.jpg": "bottle",
    "laptop-query.jpg": "laptop",
}


def check(condition, message):
    status = "PASS" if condition else "FAIL"
    print(f"[{status}] {message}")
    if not condition:
        sys.exit(1)


def main():
    print("== indexing demo catalog ==")
    proc = subprocess.run(
        [sys.executable, "index.py"],
        cwd=BASE,
        capture_output=True,
        text=True,
    )
    print(proc.stdout)
    if proc.returncode != 0:
        print(proc.stderr)
        sys.exit(1)
    index = json.load(open(BASE / "index.json"))
    check(
        len(index["products"]) == 10,
        f"index has 10 products (got {len(index['products'])})",
    )
    empty = [p["id"] for p in index["products"] if not p["labels"]]
    print(f"products without detections: {empty or 'none'}")

    from fastapi.testclient import TestClient

    from app import app

    client = TestClient(app)

    print("== /health ==")
    resp = client.get("/health")
    check(resp.status_code == 200, f"GET /health -> {resp.status_code}")
    check(resp.json()["status"] == "ok", "health status is ok")
    check(resp.json()["products"] == 10, "health reports 10 products")

    print("== /products ==")
    resp = client.get("/products")
    check(resp.status_code == 200, f"GET /products -> {resp.status_code}")
    check(len(resp.json()) == 10, "products lists 10 products")

    print("== held-out photo queries ==")
    for filename, expected in QUERY_CASES.items():
        path = BASE / "test-queries" / filename
        with open(path, "rb") as fh:
            resp = client.post(
                "/search-by-photo",
                files={"file": (filename, fh, "image/jpeg")},
            )
        check(resp.status_code == 200, f"POST {filename} -> 200")
        body = resp.json()
        top = body["results"][0]
        print(
            f"  {filename}: top={top['product_id']} "
            f"score={top['score']} labels={top['matched_labels']} "
            f"query_labels={[d['label'] for d in body['query_labels']]}"
        )
        check(
            top["product_id"] == expected,
            f"{filename} top match is {expected} (got {top['product_id']})",
        )

    print("== self-photo query (catalog image as query) ==")
    with open(BASE / "demo-catalog" / "cup.jpg", "rb") as fh:
        resp = client.post(
            "/search-by-photo", files={"file": ("cup.jpg", fh, "image/jpeg")}
        )
    top = resp.json()["results"][0]
    print(f"  cup.jpg: top={top['product_id']} score={top['score']}")
    check(top["product_id"] == "cup", "self-photo returns itself on top")
    check(top["score"] > 0.9, f"self-photo score above 0.9 ({top['score']})")

    print("== invalid upload ==")
    resp = client.post(
        "/search-by-photo",
        files={"file": ("note.txt", b"this is not an image", "text/plain")},
    )
    check(resp.status_code == 400, f"non-image upload -> 400 (got {resp.status_code})")

    print("ALL TESTS PASSED")


if __name__ == "__main__":
    main()
