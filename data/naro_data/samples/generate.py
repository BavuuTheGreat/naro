"""Deterministic synthetic coal-custody data. EXPECTED_MISMATCHES is the ground truth for pipeline tests.

Subject ids: lot_id for lot-level WEIGHT_DRIFT and PAYMENT_* rules, shipment_id for everything else.
"""
import csv
import random
from datetime import date, datetime, timedelta
from pathlib import Path

AS_OF = date(2026, 12, 1)

# lot index / shipment index of each injection (all distinct, one rule each)
_LOT_DRIFT, _PAY_MISSING, _PAY_LATE, _PAY_UNDER = 9, 3, 5, 7
_FUTURE_UNPAID = {18, 19}  # due after AS_OF, not yet paid: not a mismatch
_TRIP_DRIFT, _WRONG_GOODS, _NO_LOT, _AGV_SKIPPED, _NULL_TONNES = 4, (13, 25), 59, 31, 40

EXPECTED_MISMATCHES: frozenset[tuple[str, str]] = frozenset({
    ("WEIGHT_DRIFT", f"SHP-{_TRIP_DRIFT:03d}"),
    ("WEIGHT_DRIFT", f"LOT-{_LOT_DRIFT:03d}"),
    *(("WRONG_GOODS", f"SHP-{i:03d}") for i in _WRONG_GOODS),
    ("NO_EXCHANGE_LOT", f"SHP-{_NO_LOT:03d}"),
    ("AGV_SKIPPED", f"SHP-{_AGV_SKIPPED:03d}"),
    ("PAYMENT_MISSING", f"LOT-{_PAY_MISSING:03d}"),
    ("PAYMENT_LATE", f"LOT-{_PAY_LATE:03d}"),
    ("PAYMENT_UNDERPAID", f"LOT-{_PAY_UNDER:03d}"),
})

_MINES = [  # (company, name_en, name_mn)
    ("Gobi Coal LLC", "Gobi Coal Mine", "Говь Нүүрс ХХК уурхай"),
    ("Khan Uul Mining LLC", "Khan Uul Mine", "Хан Уул Майнинг ХХК уурхай"),
    ("Altan Gobi Resources LLC", "Altan Gobi Mine", "Алтан Говь Ресурс ХХК уурхай"),
]
_CARRIERS = [("Steppe Haulage", "Тал нутаг тээвэр"), ("Nomad Logistics", "Нүүдэлчин логистик"),
             ("Blue Sky Transport", "Хөх тэнгэр тээвэр")]
_DRIVERS = ["Бат-Эрдэнэ", "Ганбаатар", "Төмөрбаатар", "Энхбат", "Содном", "Баярсайхан", "Мөнхбат", "Дорж"]
_BUYERS = ["Tianjin Steel Co", "Hebei Coke Works", "Inner Mongolia Energy", "Baotou Power"]
_POSTS = ["Gashuunsukhait", "Shiveekhuren"]
_PLATE_LETTERS = ["УБА", "УБЕ", "ДУА", "ӨМА"]


def _write(path: Path, header: list[str], rows: list[list]) -> Path:
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(["" if v is None else v for v in r] for r in rows)
    return path


def generate(out_dir: Path, seed: int = 7) -> dict[str, Path]:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    t0 = datetime(2026, 9, 1, 6, 0)

    mines = [[f"MINE-{i}", en, mn, co] for i, (co, en, mn) in enumerate(_MINES, 1)]
    stockpiles = [[f"SP-{m}{k}", f"MINE-{m}", f"Stockpile {m}{k}", f"Овоолго {m}{k}"]
                  for m in (1, 2, 3) for k in (1, 2)]
    carriers = [[f"CAR-{i}", en, mn] for i, (en, mn) in enumerate(_CARRIERS, 1)]
    trucks = [[f"TRK-{i:02d}", f"{rng.randint(1000, 9999)} {rng.choice(_PLATE_LETTERS)}", f"CAR-{i % 3 + 1}"]
              for i in range(1, 9)]

    tickets, shipments, crossings, decls = [], [], [], []
    lot_trips: dict[int, list[float]] = {}
    for i in range(60):
        lot = i // 3 if i < 57 else (19 if i < 59 else None)
        net = round(rng.uniform(28.0, 34.0), 2)
        if lot is not None:
            lot_trips.setdefault(lot, []).append(net)
        when = t0 + timedelta(hours=i * 30)
        tickets.append([f"TKT-{i:03d}", rng.choice(stockpiles)[0], net, when.isoformat()])
        declared = round(net * 1.06, 2) if i == _TRIP_DRIFT else net
        bad = i in _WRONG_GOODS
        decls.append([f"DEC-{i:03d}", "8703" if bad else "2701",
                      "Passenger vehicle" if bad else "Coking coal",
                      None if i == _NULL_TONNES else declared])
        crossings.append([f"CRS-{i:03d}", _POSTS[i % 2], "false" if i == _AGV_SKIPPED else "true",
                          (when + timedelta(hours=14)).isoformat(), f"DEC-{i:03d}"])
        shipments.append([f"SHP-{i:03d}", None if lot is None else f"LOT-{lot:03d}", rng.choice(trucks)[0],
                          f"TKT-{i:03d}", f"CRS-{i:03d}", rng.choice(_DRIVERS),
                          f"9{rng.randint(1000000, 9999999)}", when.isoformat()])

    lots, payments = [], []
    for n in range(20):
        total = sum(lot_trips[n])
        tonnes = round(total / 1.05, 2) if n == _LOT_DRIFT else round(total * (1 + rng.uniform(-0.005, 0.005)), 2)
        price = round(rng.uniform(80, 120), 2)
        due = AS_OF + timedelta(days=20 + n) if n in _FUTURE_UNPAID else date(2026, 10, 1) + timedelta(days=n * 2)
        lots.append([f"LOT-{n:03d}", f"MSE-2026-{1000 + n}", rng.choice(_BUYERS), tonnes, price, due.isoformat()])
        if n in _FUTURE_UNPAID or n == _PAY_MISSING:
            continue
        amount = round(tonnes * price, 2)
        paid = datetime.combine(due, datetime.min.time()) + timedelta(hours=10)
        if n == _PAY_LATE:
            paid += timedelta(days=3)
        if n == _PAY_UNDER:
            amount = round(amount * 0.8, 2)
        payments.append([f"PAY-{n:03d}", f"LOT-{n:03d}", amount, paid.isoformat()])

    spec = {
        "mines": (["mine_id", "name_en", "name_mn", "company"], mines),
        "stockpiles": (["stockpile_id", "mine_id", "name_en", "name_mn"], stockpiles),
        "carriers": (["carrier_id", "name_en", "name_mn"], carriers),
        "trucks": (["truck_id", "plate", "carrier_id"], trucks),
        "weighbridge_tickets": (["ticket_id", "stockpile_id", "net_tonnes", "weighed_at"], tickets),
        "exchange_lots": (["lot_id", "mse_lot_code", "buyer", "tonnes", "price_usd_per_t", "payment_due_date"], lots),
        "shipments": (["shipment_id", "lot_id", "truck_id", "ticket_id", "crossing_id", "driver_name",
                       "driver_phone", "departed_at"], shipments),
        "border_crossings": (["crossing_id", "border_post", "agv_passed", "crossed_at", "declaration_id"], crossings),
        "customs_declarations": (["declaration_id", "hs_code", "declared_goods", "declared_tonnes"], decls),
        "payments": (["payment_id", "lot_id", "amount_usd", "paid_at"], payments),
    }
    return {k: _write(out_dir / f"{k}.csv", h, r) for k, (h, r) in spec.items()}
