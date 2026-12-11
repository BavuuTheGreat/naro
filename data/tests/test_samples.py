import csv
import filecmp

from naro_data.samples.generate import EXPECTED_MISMATCHES, generate


def test_generate_counts_and_injections(tmp_path):
    files = generate(tmp_path)
    rows = {k: list(csv.DictReader(open(p, encoding="utf-8"))) for k, p in files.items()}
    assert len(rows["mines"]) == 3 and len(rows["shipments"]) == 60 and len(rows["exchange_lots"]) == 20
    assert {r for r, _ in EXPECTED_MISMATCHES} == {"WEIGHT_DRIFT", "WRONG_GOODS", "NO_EXCHANGE_LOT",
        "AGV_SKIPPED", "PAYMENT_MISSING", "PAYMENT_LATE", "PAYMENT_UNDERPAID"}
    assert len(EXPECTED_MISMATCHES) == 9
    assert any("Говь" in r["name_mn"] for r in rows["mines"])          # Cyrillic present
    generate(tmp_path / "b")
    assert filecmp.cmp(files["shipments"], tmp_path / "b" / "shipments.csv", shallow=False)  # deterministic


def test_null_declared_tonnes_present(tmp_path):
    rows = list(csv.DictReader(open(generate(tmp_path)["customs_declarations"], encoding="utf-8")))
    assert any(r["declared_tonnes"] == "" for r in rows)               # Review Focus 5
