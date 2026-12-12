import csv
import filecmp
import json
import re
from datetime import datetime, timedelta
from pathlib import Path

import pytest

from naro_data.ontology import load_ontology
from naro_data.samples.ovoo import AS_OF, EXPECTED_RISKS, demo_snapshot, generate

ONTOLOGY = Path(__file__).resolve().parents[2] / "ontology" / "ovoo.yaml"
NIGHT_B13 = "SH-S1-D13-B"


@pytest.fixture(scope="module")
def data(tmp_path_factory):
    files = generate(tmp_path_factory.mktemp("ovoo"))
    rows = {k: list(csv.DictReader(open(p, encoding="utf-8"))) for k, p in files.items()}
    return files, rows


def _t(s):
    return datetime.fromisoformat(s)


def test_headers_match_ontology(data):
    files, _ = data
    onto = load_ontology(ONTOLOGY)
    by_ds = {t.backing_dataset: [p.column for p in t.properties.values()] for t in onto.object_types.values()}
    assert set(files) == {"sites", "zones", "equipment", "sensor_readings", "shifts", "contractors", "workers",
        "shift_assignments", "incidents", "ground_events", "near_misses", "consent_records"}
    for ds, path in files.items():
        assert open(path, encoding="utf-8").readline().strip().split(",") == by_ds[ds], ds


def test_counts(data):
    _, r = data
    assert len(r["sites"]) == 2 and len(r["equipment"]) == 60 and len(r["workers"]) == 240
    assert len(r["shifts"]) == 2 * 2 * 14
    ops = [w for w in r["workers"] if w["role"].endswith("operator")]
    assert len(ops) == 180
    consented = {c["worker_id"] for c in r["consent_records"]}
    assert len(consented) == 42 and consented <= {w["worker_id"] for w in ops}
    assert sum(x["metric"] == "engine_temp" for x in r["sensor_readings"]) == 60 * 14 * 96
    assert 35 <= len(r["incidents"]) + len(r["near_misses"]) <= 45
    assert sum(not n["reporter_worker_id"] for n in r["near_misses"]) >= 6
    assert any("Хар Тал" in s["name"] for s in r["sites"])
    assert all(re.fullmatch(r"ЖИ\d{8}", w["register_number"]) and re.fullmatch(r"\d{8}", w["phone"])
               for w in r["workers"])
    assert re.search("[А-Яа-яӨөҮү]", r["workers"][0]["full_name"])


def test_deterministic(data, tmp_path):
    files, _ = data
    again = generate(tmp_path)
    for k, p in files.items():
        assert filecmp.cmp(p, again[k], shallow=False), k


def test_injected_risks(data):
    _, r = data
    assert len(EXPECTED_RISKS) == 5
    assert ("Shift", NIGHT_B13, "LONG_DUTY") in EXPECTED_RISKS
    since = AS_OF - timedelta(days=7)
    sp = [x for x in r["sensor_readings"] if x["metric"] == "speed" and x["zone_id"] == "Z-H3"
          and float(x["value"]) > 40 and _t(x["at"]) >= since]
    assert len(sp) >= 4
    assert sum(n["zone_id"] == "Z-H3" and _t(n["at"]) >= since for n in r["near_misses"]) == 2
    others = {x["zone_id"] for x in r["sensor_readings"] if x["metric"] == "speed" and float(x["value"]) > 40
              and _t(x["at"]) >= since}
    assert others == {"Z-H3"}
    trucks = {e["equipment_id"] for e in r["equipment"] if e["kind"] == "haul_truck"}
    long = [a for a in r["shift_assignments"] if float(a["hours_worked"]) >= 11]
    assert {a["shift_id"] for a in long} == {NIGHT_B13} and len(long) == 4
    assert all(a["equipment_id"] in trucks for a in long)
    pm = sorted((_t(x["at"]), float(x["value"])) for x in r["sensor_readings"]
                if x["metric"] == "pm10" and x["zone_id"] == "Z-CRUSH")
    runs, cur = [], 0
    for _, v in pm:
        cur = cur + 1 if v > 150 else 0
        runs.append(cur)
    assert max(runs) == 12
    ge = [g for g in r["ground_events"] if g["zone_id"] == "Z-EWALL"]
    assert len(ge) == 1
    shift = next(s for s in r["shifts"] if _t(s["start_at"]) <= _t(ge[0]["at"]) < _t(s["end_at"])
                 and s["site_id"] == next(z["site_id"] for z in r["zones"] if z["zone_id"] == "Z-EWALL"))
    ewall_eq = {e["equipment_id"] for e in r["equipment"] if e["zone_id"] == "Z-EWALL"}
    assert any(a["shift_id"] == shift["shift_id"] and a["equipment_id"] in ewall_eq for a in r["shift_assignments"])
    hot = {_t(x["at"]).date() for x in r["sensor_readings"]
           if x["equipment_id"] == "HT-12" and x["metric"] == "engine_temp" and float(x["value"]) > 105}
    assert len(hot) == 3
    assert not any(float(x["value"]) > 105 for x in r["sensor_readings"]
                   if x["metric"] == "engine_temp" and x["equipment_id"] != "HT-12")


def test_demo_snapshot_masked(data, tmp_path):
    _, r = data
    out = tmp_path / "ovoo-demo.json"
    demo_snapshot(out)
    text = out.read_text(encoding="utf-8")
    assert not re.search(r"[А-ЯӨҮ]{2}\d{8}", text) and not re.search(r"(?<!\d)\d{8}(?!\d)", text)
    assert not any(w["full_name"] in text for w in r["workers"])
    assert "Worker #" in text and "•••• ••" in text
    doc = json.loads(text)
    assert len(doc["sites"]) == 2 and len(doc["equipment"]) == 60 and len(doc["risks"]) == 5
    assert len(doc["incidents"]) == 40 and out.stat().st_size < 200_000


def test_contractor_and_confidential_invariants(data):
    _, r = data
    known = {c["contractor_id"] for c in r["contractors"]}
    zone_site = {z["zone_id"]: z["site_id"] for z in r["zones"]}
    site_of = {c["contractor_id"]: c["site_id"] for c in r["contractors"]}
    inc = r["incidents"]
    nm = r["near_misses"]
    for row in inc + nm:
        cid = row["contractor_id"]
        assert cid == "" or cid in known
        if cid:  # a contractor works at the site of the zone
            assert site_of[cid] == zone_site[row["zone_id"]]
    assert 0.3 <= sum(bool(x["contractor_id"]) for x in inc) / len(inc) <= 0.7
    assert any(x["contractor_id"] for x in nm)
    assert all(n["confidential"] in ("true", "false") for n in nm)
    assert any(n["confidential"] == "true" for n in nm)
    for n in nm:  # confidential <=> no reporter
        assert (n["confidential"] == "true") == (n["reporter_worker_id"] == "")


def test_demo_snapshot_contractor_and_confidential(tmp_path):
    out = tmp_path / "d.json"
    demo_snapshot(out)
    feed = json.loads(out.read_text(encoding="utf-8"))["incidents"]
    assert any(f.get("contractor") for f in feed)
    nms = [f for f in feed if f["type"] == "near_miss"]
    assert nms and all(isinstance(f["confidential"], bool) for f in nms)
    assert all("reporter" not in f and "workers" not in f for f in nms)
    assert not any("confidential" in f for f in feed if f["type"] == "incident")
