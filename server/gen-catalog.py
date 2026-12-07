#!/usr/bin/env python3
"""Build seed-catalog.json from products.ts + shop prices + ops inventory."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
text = (ROOT / "src/data/products.ts").read_text(encoding="utf-8")
ops = json.loads((Path(__file__).with_name("seed-ops.json")).read_text(encoding="utf-8"))
stock_map = {i["slug"]: i["stock"] for i in ops.get("inventory", [])}

PRICE = {
    "gul-yagi": 549,
    "lavanta-yagi": 429,
    "argan-yagi": 469,
    "jojoba-yagi": 389,
    "cay-agaci-yagi": 349,
    "vanilya-yagi": 399,
    "masaj-yagi": 329,
    "sac-bakim-yagi": 359,
}

CATS = [
    {"id": "ucucu", "title": "Uçucu yağlar", "image": "/images/lavanta-yagi.jpeg", "description": "Aromaterapi", "parentId": "", "menu": True, "sort": 1, "seoUrl": "ucucu-yaglar", "seoDesc": "Saf uçucu yağlar"},
    {"id": "sabit", "title": "Sabit yağlar", "image": "/images/argan-yagi.jpeg", "description": "Soğuk sıkım", "parentId": "", "menu": True, "sort": 2, "seoUrl": "sabit-yaglar", "seoDesc": "Soğuk sıkım sabit yağlar"},
    {"id": "cilt", "title": "Cilt bakımı", "image": "/images/gul-yagi.jpeg", "description": "Yüz ve vücut", "parentId": "", "menu": True, "sort": 3, "seoUrl": "cilt-bakimi", "seoDesc": "Cilt bakımı yağları"},
    {"id": "sac", "title": "Saç bakımı", "image": "/images/sac-bakim-yagi.jpeg", "description": "Besleyici", "parentId": "", "menu": True, "sort": 4, "seoUrl": "sac-bakimi", "seoDesc": "Saç bakımı yağları"},
    {"id": "masaj", "title": "Masaj", "image": "/images/masaj-yagi.jpeg", "description": "Rahatlama", "parentId": "", "menu": True, "sort": 5, "seoUrl": "masaj", "seoDesc": "Masaj yağları"},
    {"id": "karisim", "title": "Karışımlar", "image": "/images/selulit-karsiti-yagi.jpeg", "description": "Hazır bakım", "parentId": "", "menu": True, "sort": 6, "seoUrl": "karisimlar", "seoDesc": "Bakım karışımları"},
]


def grab_str(block, key):
    m = re.search(rf'{key}:\s*"((?:\\.|[^"\\])*)"', block)
    return m.group(1) if m else ""


def grab_bool(block, key):
    return bool(re.search(rf"{key}:\s*true", block))


def grab_list(block, key):
    m = re.search(rf"{key}:\s*\[(.*?)\]", block, re.S)
    if not m:
        return []
    return re.findall(r'"((?:\\.|[^"\\])*)"', m.group(1))


parts = re.split(r"\n  \{\n", text)[1:]
products = []
for i, raw in enumerate(parts):
    block = raw.split("\n  },")[0]
    slug = grab_str(block, "slug")
    if not slug:
        continue
    kind = grab_str(block, "kind") or "ucucu"
    price = PRICE.get(slug, 379 if kind == "ucucu" else 329 if kind == "karisim" else 359)
    volume = "10 ml" if kind == "ucucu" else "100 ml" if kind == "karisim" else "50 ml"
    image = grab_str(block, "image")
    blurb = grab_str(block, "blurb")
    name = grab_str(block, "name")
    products.append(
        {
            "slug": slug,
            "name": name,
            "latin": grab_str(block, "latin"),
            "description": blurb,
            "content": grab_str(block, "content"),
            "images": [image] if image else [],
            "video": "",
            "categoryId": kind,
            "subcategoryId": "",
            "price": price,
            "salePrice": 0,
            "sku": "BIO-" + slug.replace("-", "").upper()[:12],
            "barcode": "",
            "stock": stock_map.get(slug, 18),
            "low": 8,
            "volume": volume,
            "variants": [
                {
                    "name": "Hacim",
                    "options": [{"id": "def", "label": volume, "price": price, "sku": "", "stock": stock_map.get(slug, 18)}],
                }
            ],
            "attrs": [
                {"k": "Tür", "v": {"ucucu": "Uçucu yağ", "sabit": "Sabit yağ", "karisim": "Karışım"}.get(kind, kind)},
                {"k": "Hacim", "v": volume},
            ],
            "benefits": grab_list(block, "benefits"),
            "method": grab_str(block, "method"),
            "use": grab_list(block, "use"),
            "warnings": [],
            "seoTitle": name,
            "seoDesc": blurb[:160],
            "status": "published",
            "featured": grab_bool(block, "featured"),
            "sort": i + 1,
            "kind": kind,
        }
    )

out = {"categories": CATS, "products": products}
Path(__file__).with_name("seed-catalog.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print("cats", len(CATS), "products", len(products))
