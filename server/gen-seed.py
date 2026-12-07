#!/usr/bin/env python3
"""One-shot seed for tenant ops.json — Bio Intense demo orders."""
import json
from pathlib import Path

P = [
    ("jojoba-yagi", "Jojoba Yağı", 389, "sabit", "/images/jojoba-yagi.jpg"),
    ("vanilya-yagi", "Vanilya Yağı", 399, "ucucu", "/images/vanilya-yagi.jpeg"),
    ("gul-yagi", "Gül Yağı", 549, "ucucu", "/images/gul-yagi.jpeg"),
    ("cay-agaci-yagi", "Çay Ağacı Yağı", 349, "ucucu", "/images/cay-agaci-yagi.jpeg"),
    ("argan-yagi", "Argan Yağı", 469, "sabit", "/images/argan-yagi.jpeg"),
    ("lavanta-yagi", "Lavanta Yağı", 429, "ucucu", "/images/lavanta-yagi.jpeg"),
    ("masaj-yagi", "Masaj Yağı", 329, "karisim", "/images/masaj-yagi.jpeg"),
    ("sac-bakim-yagi", "Saç Bakım Yağı", 359, "karisim", "/images/sac-bakim-yagi.jpeg"),
    ("biberiye-yagi", "Biberiye Yağı", 379, "ucucu", "/images/biberiye-yagi.jpeg"),
    ("nane-yagi", "Nane Yağı", 379, "ucucu", "/images/nane-yagi.jpeg"),
    ("hint-yagi", "Hint Yağı", 359, "sabit", "/images/hint-yagi.jpeg"),
    ("selulit-karsiti-yagi", "Selülit Karşıtı Yağ", 329, "karisim", "/images/selulit-karsiti-yagi.jpeg"),
    ("limon-yagi", "Limon Yağı", 379, "ucucu", "/images/limon-yagi.jpeg"),
    ("tatli-badem-yagi", "Tatlı Badem Yağı", 359, "sabit", "/images/tatli-badem-yagi.jpeg"),
    ("corek-otu-yagi", "Çörek Otu Yağı", 359, "sabit", "/images/corek-otu-yagi.jpeg"),
]

CUST = [
    ("Ayşe Kaya", "5321112233", "ayse@example.com"),
    ("Mehmet Demir", "5332223344", "mehmet@example.com"),
    ("Elif Yıldız", "5354445566", "elif@example.com"),
    ("Can Öz", "5365556677", "can@example.com"),
    ("Zeynep Arslan", "5426667788", "zeynep@example.com"),
    ("Burak Şahin", "5437778899", "burak@example.com"),
    ("Deniz Aksoy", "5448889900", "deniz@example.com"),
    ("Selin Koç", "5459990011", "selin@example.com"),
    ("Emre Çelik", "5460001122", "emre@example.com"),
    ("İrem Aydın", "5511112233", "irem@example.com"),
    ("Hakan Uçar", "5522223344", "hakan@example.com"),
    ("Merve Güneş", "5533334455", "merve@example.com"),
]

PAY = ["Kart", "Havale", "Kapıda", "PayTR"]
CARGO = ["Yurtiçi Kargo", "Aras Kargo", "MNG Kargo", "PTT Kargo", "Sürat Kargo"]
ADDR = [
    ("Atatürk Cd. No:12 D:5", "Nilüfer / Bursa", "16110"),
    ("İzmir Yolu 48/3", "Osmangazi / Bursa", "16050"),
    ("Çekirge Cad. No:7", "Osmangazi / Bursa", "16080"),
    ("FSM Bulvarı 120", "Nilüfer / Bursa", "16140"),
    ("Yıldırım Mah. 14. Sk. 9", "Yıldırım / Bursa", "16320"),
    ("Mudanya Yolu 22", "Mudanya / Bursa", "16940"),
    ("Görükle Kampüs Cad. 3", "Nilüfer / Bursa", "16285"),
    ("Setbaşı Köprü Sk. 4", "Osmangazi / Bursa", "16020"),
    ("Beşevler Mah. 18", "Nilüfer / Bursa", "16110"),
    ("Alaaddinbey Mah. 55", "Nilüfer / Bursa", "16120"),
    ("Demirtaş Paşa 31", "Osmangazi / Bursa", "16200"),
    ("Esenevler 8. Cad. 16", "Yıldırım / Bursa", "16360"),
]


def item(i, qty):
    slug, name, price, kind, image = P[i]
    return {"slug": slug, "name": name, "qty": qty, "price": price, "image": image, "kind": kind}


def paid_of(status, pay):
    if status in ("cancel",):
        return False
    if pay == "Kapıda":
        return status == "complete"
    if pay == "Havale":
        return status not in ("pending",)
    return True


def order(oid, iso, ci, items, status, pay):
    cname, phone, email = CUST[ci]
    total = sum(x["qty"] * x["price"] for x in items)
    line, city, zipc = ADDR[ci % len(ADDR)]
    cargo = {"company": "", "tracking": ""}
    if status in ("packing", "shipping", "complete", "return"):
        cargo["company"] = CARGO[ci % len(CARGO)]
    if status in ("shipping", "complete"):
        cargo["tracking"] = f"YK{oid}TR"
    hist = [{"at": iso, "action": "created", "by": "sistem", "to": status}]
    if status != "pending":
        hist.append({"at": iso, "action": "status", "from": "pending", "to": status, "by": "sistem"})
    notes = []
    if status == "return":
        notes.append({"at": iso, "text": "Müşteri iade talebi iletti.", "by": "sistem"})
    if ci == 0:
        notes.append({"at": iso, "text": "Kapıya bırakılsın.", "by": cname})
    return {
        "id": oid,
        "createdAt": iso,
        "customer": {"name": cname, "phone": phone, "email": email},
        "address": {"line": line, "city": city, "zip": zipc},
        "invoice": {
            "name": cname,
            "type": "bireysel" if ci % 5 else "kurumsal",
            "taxNo": "" if ci % 5 else f"123456789{ci}",
            "address": f"{line}, {city}",
        },
        "items": items,
        "payment": pay,
        "paid": paid_of(status, pay),
        "cargo": cargo,
        "notes": notes,
        "history": hist,
        "status": status,
        "total": total,
    }


orders = [
    order("202634", "2026-12-06T09:20:00+03:00", 0, [item(2, 1), item(0, 1)], "pending", "Kart"),
    order("202633", "2026-12-05T18:40:00+03:00", 1, [item(5, 2)], "packing", "Havale"),
    order("202632", "2026-12-05T11:10:00+03:00", 2, [item(6, 1), item(7, 1)], "pending", "Kapıda"),
    order("202631", "2026-12-04T16:05:00+03:00", 3, [item(1, 1)], "shipping", "Kart"),
    order("202630", "2026-12-04T10:22:00+03:00", 4, [item(3, 2), item(8, 1)], "complete", "PayTR"),
    order("202629", "2026-12-03T14:50:00+03:00", 5, [item(4, 1)], "return", "Kart"),
    order("202628", "2026-12-02T19:00:00+03:00", 6, [item(0, 3)], "complete", "Havale"),
    order("202627", "2026-12-01T08:15:00+03:00", 7, [item(11, 1), item(9, 1)], "cancel", "Kart"),
    order("202626", "2026-11-28T13:40:00+03:00", 8, [item(2, 1), item(5, 1)], "complete", "Kart"),
    order("202625", "2026-11-22T17:05:00+03:00", 9, [item(10, 2)], "complete", "PayTR"),
    order("202624", "2026-11-18T09:55:00+03:00", 10, [item(1, 1), item(12, 2)], "complete", "Kart"),
    order("202623", "2026-11-11T20:30:00+03:00", 11, [item(6, 2)], "complete", "Kapıda"),
    order("202622", "2026-11-04T12:00:00+03:00", 0, [item(4, 1), item(13, 1)], "complete", "Havale"),
    order("202621", "2026-10-29T15:18:00+03:00", 1, [item(8, 1), item(9, 1), item(3, 1)], "complete", "Kart"),
    order("202620", "2026-10-21T11:42:00+03:00", 2, [item(2, 2)], "complete", "PayTR"),
    order("202619", "2026-10-14T18:08:00+03:00", 3, [item(7, 1), item(14, 1)], "return", "Kart"),
    order("202618", "2026-10-07T09:33:00+03:00", 4, [item(0, 1), item(5, 1)], "complete", "Havale"),
    order("202617", "2026-09-26T16:20:00+03:00", 5, [item(1, 2)], "complete", "Kart"),
    order("202616", "2026-09-19T10:05:00+03:00", 6, [item(6, 1), item(11, 1)], "complete", "Kapıda"),
    order("202615", "2026-09-10T13:55:00+03:00", 7, [item(4, 1)], "cancel", "Kart"),
    order("202614", "2026-09-02T19:40:00+03:00", 8, [item(2, 1), item(8, 2)], "complete", "PayTR"),
    order("202613", "2026-08-24T11:12:00+03:00", 9, [item(13, 2), item(0, 1)], "complete", "Kart"),
    order("202612", "2026-08-16T15:45:00+03:00", 10, [item(5, 1), item(9, 1)], "complete", "Havale"),
    order("202611", "2026-08-08T09:00:00+03:00", 11, [item(3, 1), item(12, 1)], "complete", "Kart"),
    order("202610", "2026-08-01T18:22:00+03:00", 0, [item(7, 2)], "complete", "PayTR"),
    order("202609", "2026-07-23T12:30:00+03:00", 1, [item(1, 1), item(6, 1)], "complete", "Kart"),
    order("202608", "2026-07-14T17:18:00+03:00", 2, [item(4, 2)], "complete", "Havale"),
    order("202607", "2026-07-06T10:40:00+03:00", 3, [item(2, 1), item(0, 2)], "complete", "Kart"),
]

inventory = [
    {"slug": s, "name": n, "stock": st, "low": 8, "image": img, "price": pr}
    for (s, n, pr, k, img), st in zip(
        P,
        [4, 22, 11, 18, 9, 5, 31, 14, 3, 7, 19, 16, 2, 21, 12],
    )
]

out = {"orders": orders, "inventory": inventory, "lowStock": 8}
Path(__file__).with_name("seed-ops.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print("orders", len(orders), "inv", len(inventory))
