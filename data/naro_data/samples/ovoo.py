"""Deterministic synthetic open-pit mine data for Ovoo (fictional sites, people and companies).

EXPECTED_RISKS is the ground truth injected into the data, for rule tests (Task 5).
Window: 14 days 2026-11-17 .. 2026-11-30 (Asia/Ulaanbaatar, +08:00); day index is 0-based, so day 13 = 2026-11-30.
Array columns (incident equipment/workers) are written as JSON; null is the empty string.
"""
import csv
import hmac
import hashlib
import json
import os
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from naro_data.ontology import load_ontology

TZ = timezone(timedelta(hours=8))
START = datetime(2026, 11, 17, tzinfo=TZ)
AS_OF = datetime(2026, 12, 1, tzinfo=TZ)
DAYS, STEPS = 14, 96  # 96 fifteen-minute readings a day
NIGHT_B13 = "SH-S1-D13-B"
_ONTOLOGY = Path(__file__).resolve().parents[3] / "ontology" / "ovoo.yaml"

EXPECTED_RISKS: frozenset[tuple[str, str, str]] = frozenset({
    ("Zone", "Z-H3", "OVERSPEED_CLUSTER"),
    ("Shift", NIGHT_B13, "LONG_DUTY"),
    ("Zone", "Z-CRUSH", "DUST_EXCEEDANCE"),
    ("Zone", "Z-EWALL", "GROUND_EVENT_WITH_CREW"),
    ("Equipment", "HT-12", "OVERHEAT_REPEAT"),
})

_SITES = [  # id, name, name_mn, aimag, commodity
    ("S1", "Хар Тал open pit (coal)", "Хар Тал ил уурхай (нүүрс)", "Өмнөговь", "coal"),
    ("S2", "Улаан Даваа open pit (copper)", "Улаан Даваа ил уурхай (зэс)", "Дундговь", "copper"),
]
_ZONES = {  # site -> [(zone, kind)]
    "S1": [("Z-H1", "haul_road"), ("Z-H2", "haul_road"), ("Z-H3", "haul_road"), ("Z-CRUSH", "crusher"),
           ("Z-EWALL", "pit_wall"), ("Z-NWALL", "pit_wall"), ("Z-PIT1", "pit"), ("Z-DUMP1", "dump")],
    "S2": [("Z-H4", "haul_road"), ("Z-H5", "haul_road"), ("Z-PIT2", "pit"), ("Z-DUMP2", "dump"),
           ("Z-WWALL", "pit_wall")],
}
_DUST_ZONES = ("Z-CRUSH", "Z-H1", "Z-H4")
_MODELS = {"haul_truck": "Altai T-220", "excavator": "Altai X-650", "drill": "Altai D-45",
           "dozer": "Altai Z-30", "loader": "Altai L-18", "light_vehicle": "Steppe LV-4"}
_PREFIX = {"haul_truck": "HT", "excavator": "EX", "drill": "DR", "dozer": "DZ", "loader": "LD", "light_vehicle": "LV"}
_PER_SITE = {"haul_truck": 14, "excavator": 4, "drill": 4, "dozer": 3, "loader": 3, "light_vehicle": 2}
_CONTRACTORS = [("Сүмбэр Тээвэр ХХК", "haulage"), ("Алтан Булаг Өрөмдлөг ХХК", "drilling_blasting"),
                ("Номин Засвар ХХК", "maintenance")]
_GIVEN = ["Бат-Эрдэнэ", "Ганбаатар", "Цэцэгмаа", "Мөнхбат", "Оюунаа", "Энхбаяр", "Саруул", "Тэмүүлэн",
          "Алтанцэцэг", "Нарантуяа", "Болормаа", "Хулан", "Лхагва", "Ундрах", "Батсайхан", "Дөлгөөн"]
_FATHER = ["Дорж", "Болд", "Сүх", "Баяр", "Нямаа", "Ганзориг", "Пүрэв", "Идэр", "Чулуун", "Тогтох"]
_STAFF_ROLES = ["supervisor", "surveyor", "blaster", "mechanic"]
_NARR = {"collision": "Хоёр тээврийн хэрэгсэл мөргөлдсөн.", "rollover": "Өөрөө явагч тэрэг хазайсан.",
         "fire": "Хөдөлгүүрийн хэсэгт гал гарсан.", "injury": "Ажилтан бага зэргийн гэмтэл авсан.",
         "spill": "Тосны асгаралт бүртгэгдсэн.", "ground_fall": "Налуугаас чулуу унасан."}
_NM_NARR = {"vehicle_proximity": "Тэрэг явган хүнтэй аюултай ойртсон.", "rockfall": "Налуугаас жижиг чулуу унасан.",
            "dust_visibility": "Тоос ихээс харагдац муудсан.", "dump_edge": "Овоолгын захад тэрэг хэт ойртсон.",
            "equipment_failure": "Тоног төхөөрөмжийн саатал, осол болоогүй."}


def _ts(dt: datetime) -> str:
    return dt.isoformat()


def _at(day: int, step: int) -> datetime:
    return START + timedelta(days=day, minutes=15 * step)


def _build(seed: int) -> dict[str, list[dict]]:
    rng = random.Random(seed)
    t: dict[str, list[dict]] = {}
    t["sites"] = [dict(site_id=s, name=n, name_mn=m, aimag=a, commodity=c) for s, n, m, a, c in _SITES]

    t["zones"] = []
    for si, (site, zs) in enumerate(_ZONES.items()):
        for i, (z, kind) in enumerate(zs):
            x, y = 105.0 + 2 * si + 0.004 * (i % 4), 43.5 + 0.004 * (i // 4)
            ring = [[x, y], [x + .003, y], [x + .003, y + .003], [x, y + .003], [x, y]]
            t["zones"].append(dict(zone_id=z, site_id=site, kind=kind,
                                   geometry=json.dumps({"type": "Polygon", "coordinates": [ring]})))

    t["contractors"] = [dict(contractor_id=f"C-{si * 3 + i + 1}", name=n, site_id=site, kind=k)
                        for si, site in enumerate(_ZONES) for i, (n, k) in enumerate(_CONTRACTORS)]

    # equipment: ids run across both sites; zone by kind
    t["equipment"] = []
    counters = dict.fromkeys(_PREFIX, 0)
    haul = {"S1": ["Z-H1", "Z-H2", "Z-H3"], "S2": ["Z-H4", "Z-H5"]}
    for site in _ZONES:
        pit, dump = ("Z-PIT1", "Z-DUMP1") if site == "S1" else ("Z-PIT2", "Z-DUMP2")
        for kind, n in _PER_SITE.items():
            for k in range(n):
                counters[kind] += 1
                eid = f"{_PREFIX[kind]}-{counters[kind]:02d}"
                zone = {"haul_truck": haul[site][k % len(haul[site])], "drill": pit, "dozer": dump,
                        "excavator": "Z-EWALL" if eid == "EX-01" else pit,
                        "loader": "Z-CRUSH" if eid == "LD-01" else dump, "light_vehicle": ""}[kind]
                status = "active" if eid == "HT-12" else rng.choices(["active", "idle", "maintenance"], [8, 3, 1])[0]
                t["equipment"].append(dict(equipment_id=eid, site_id=site, zone_id=zone, kind=kind,
                                           model=_MODELS[kind], status=status))
    eq_site = {e["equipment_id"]: e["site_id"] for e in t["equipment"]}

    # workers: per site 90 operators (42 haul, 48 other) + 30 staff
    t["workers"] = []
    n = 0
    for si, site in enumerate(_ZONES):
        roles = ["haul_truck_operator"] * 42 + ["equipment_operator"] * 48 + [_STAFF_ROLES[i % 4] for i in range(30)]
        for role in roles:
            n += 1
            contractor = f"C-{si * 3 + rng.randrange(3) + 1}" if rng.random() < .4 else ""
            t["workers"].append(dict(
                worker_id=f"W-{n:04d}", full_name=f"{rng.choice(_FATHER)}ийн {rng.choice(_GIVEN)}",
                register_number=f"ЖИ{rng.randrange(10**8):08d}", phone=f"{rng.choice('89')}{rng.randrange(10**7):07d}",
                role=role, site_id=site, contractor_id=contractor))

    # shifts: per site/day, A day 08-20 and B night 20-08
    t["shifts"] = []
    for site in _ZONES:
        for d in range(DAYS):
            for crew, hour in (("A", 8), ("B", 20)):
                s = START + timedelta(days=d, hours=hour)
                t["shifts"].append(dict(shift_id=f"SH-{site}-D{d:02d}-{crew}", site_id=site, start_at=_ts(s),
                                        end_at=_ts(s + timedelta(hours=12)), crew=crew))

    # assignments: every equipment unit gets an operator each shift, plus 3 staff without equipment
    pools: dict[tuple[str, str, str], list[str]] = {}
    for w in t["workers"]:
        kind = "haul" if w["role"] == "haul_truck_operator" else "equip" if w["role"].endswith("operator") else "staff"
        pools.setdefault((w["site_id"], kind, ""), []).append(w["worker_id"])
    t["shift_assignments"] = []
    for sh in t["shifts"]:
        site, crew = sh["site_id"], sh["crew"]
        half = lambda kind: (lambda p: p[:len(p) // 2] if crew == "A" else p[len(p) // 2:])(pools[(site, kind, "")])
        picked = {"haul": iter(rng.sample(half("haul"), 14)), "equip": iter(rng.sample(half("equip"), 16)),
                  "staff": iter(rng.sample(half("staff"), 3))}
        trucks_seen = 0
        for e in (e for e in t["equipment"] if e["site_id"] == site):
            hours = round(rng.uniform(7.5, 10.5), 1)
            if sh["shift_id"] == NIGHT_B13 and e["kind"] == "haul_truck":
                trucks_seen += 1
                if trucks_seen <= 4:
                    hours = 11.5 + 0.5 * (trucks_seen % 2)
            w = next(picked["haul" if e["kind"] == "haul_truck" else "equip"])
            t["shift_assignments"].append(dict(assignment_id=f"SA-{len(t['shift_assignments']) + 1:05d}", worker_id=w,
                                               shift_id=sh["shift_id"], equipment_id=e["equipment_id"], hours_worked=hours))
        for _ in range(3):
            t["shift_assignments"].append(dict(assignment_id=f"SA-{len(t['shift_assignments']) + 1:05d}",
                                               worker_id=next(picked["staff"]), shift_id=sh["shift_id"],
                                               equipment_id="", hours_worked=round(rng.uniform(7.5, 10.5), 1)))

    # sensor readings
    rd = t["sensor_readings"] = []
    def add(metric, value, at, eq="", zone=""):
        rd.append(dict(reading_id=f"R{len(rd) + 1:07d}", equipment_id=eq, zone_id=zone, metric=metric,
                       value=round(value, 1), at=_ts(at)))
    overspeed = {("HT-03", d, 40): rng.uniform(41, 47) for d in (8, 9, 10, 12)}
    overspeed[("HT-06", 13, 44)] = rng.uniform(41, 47)
    overspeed.update({("HT-01", 2, s): rng.uniform(42, 45) for s in range(30, 34)})  # old: outside the 7-day window
    hot = {("HT-12", d, s) for d in (9, 11, 13) for s in range(48, 52)}
    for d in range(DAYS):
        for s in range(STEPS):
            at = _at(d, s)
            for e in t["equipment"]:
                eid = e["equipment_id"]
                add("engine_temp", rng.uniform(76, 90) if (eid, d, s) not in hot else rng.uniform(106, 112), at, eid)
                if e["kind"] == "haul_truck":
                    add("speed", overspeed.get((eid, d, s)) or rng.uniform(14, 36), at, eid, e["zone_id"])
            for z in _DUST_ZONES:
                crush = z == "Z-CRUSH" and d == 12 and 40 <= s < 52
                add("pm10", rng.uniform(165, 210) if crush else rng.uniform(40, 120), at, zone=z)

    # ground events: one over a crewed wall, a few in zones with no equipment
    t["ground_events"] = [dict(event_id="GE-001", zone_id="Z-EWALL", kind="rockfall", magnitude=2.4,
                               at=_ts(_at(12, 42)))]
    for i, z in enumerate(rng.choices(["Z-NWALL", "Z-WWALL"], k=6)):
        t["ground_events"].append(dict(event_id=f"GE-{i + 2:03d}", zone_id=z, kind="microseismic",
                                       magnitude=round(rng.uniform(.3, 1.1), 1), at=_ts(_at(rng.randrange(DAYS), rng.randrange(STEPS)))))

    # incidents (26) and near-misses (14)
    zone_site = {z["zone_id"]: z["site_id"] for z in t["zones"]}
    zones = sorted(zone_site)
    by_site = {s: [w["worker_id"] for w in t["workers"] if w["site_id"] == s] for s in _ZONES}
    crng = random.Random(f"{seed}:contractor")  # own stream: keeps every other generated row unchanged
    site_contractors = {c["site_id"]: [x["contractor_id"] for x in t["contractors"] if x["site_id"] == c["site_id"]]
                        for c in t["contractors"]}
    contractor_for = lambda site: crng.choice(site_contractors[site]) if crng.random() < .5 else ""
    incs = sorted((_at(rng.randrange(DAYS), rng.randrange(STEPS)), rng.choice(zones), rng.choice(list(_NARR))) for _ in range(26))
    t["incidents"] = []
    for i, (at, z, kind) in enumerate(incs):
        site = zone_site[z]
        t["incidents"].append(dict(
            incident_id=f"INC-{i + 1:03d}", site_id=site, zone_id=z, kind=kind,
            severity=rng.choices(["minor", "moderate", "serious"], [6, 3, 1])[0], at=_ts(at), narrative=_NARR[kind],
            equipment=json.dumps([rng.choice([e for e in eq_site if eq_site[e] == site])]),
            workers=json.dumps(rng.sample(by_site[site], rng.randint(1, 2))), contractor_id=contractor_for(site)))
    nms = [(_at(9, 84), "Z-H3", "vehicle_proximity"), (_at(12, 41), "Z-H3", "vehicle_proximity")]
    nms += [(_at(rng.randrange(DAYS), rng.randrange(STEPS)), z, rng.choice(list(_NM_NARR)))
            for z in rng.sample([z for z in zones if z != "Z-H3"], 12)]
    t["near_misses"] = []
    for i, (at, z, kind) in enumerate(sorted(nms)):
        reporter = "" if i % 2 == 0 else rng.choice(by_site[zone_site[z]])  # even: confidential
        t["near_misses"].append(dict(
            report_id=f"NM-{i + 1:03d}", zone_id=z, kind=kind, at=_ts(at), narrative=_NM_NARR[kind],
            reporter_worker_id=reporter, contractor_id=contractor_for(zone_site[z]),
            confidential="true" if reporter == "" else "false"))

    # consent: 42 of the 180 operators, 3 later withdrawn
    ops = [w["worker_id"] for w in t["workers"] if w["role"].endswith("operator")]
    t["consent_records"] = []
    for i, w in enumerate(sorted(rng.sample(ops, 42))):
        given = START - timedelta(days=rng.randint(5, 120))
        t["consent_records"].append(dict(consent_id=f"CR-{i + 1:03d}", worker_id=w, scope="operator_telemetry",
                                         given_at=_ts(given), withdrawn_at=_ts(START + timedelta(days=rng.randrange(DAYS))) if i % 14 == 0 else ""))
    return t


def generate(out_dir: Path, seed: int = 11) -> dict[str, Path]:
    """Write one CSV per backing dataset (columns from the ontology); returns {dataset: path}."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    cols = {t.backing_dataset: [p.column for p in t.properties.values()]
            for t in load_ontology(_ONTOLOGY).object_types.values()}
    files = {}
    for ds, rows in _build(seed).items():
        path = files[ds] = out_dir / f"{ds}.csv"
        with open(path, "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=cols[ds], lineterminator="\n")
            w.writeheader()
            w.writerows(rows)
    return files


def mask_name(worker_id: str, key: str) -> str:
    return "Worker #" + hmac.new(key.encode(), worker_id.encode(), hashlib.sha256).hexdigest()[:4].upper()


def mask_phone(phone: str) -> str:
    return "•••• ••" + phone[-2:]


def mask_register(reg: str) -> str:
    return "••••••••" + reg[-2:]


def demo_snapshot(out: Path, seed: int = 11) -> None:
    """Write the API-less website snapshot; personal fields masked. Risks are hand-built from EXPECTED_RISKS."""
    key = os.environ.get("NARO_ALIAS_KEY", "demo-alias-key")  # demo-only default
    t = _build(seed)
    workers = {w["worker_id"]: w for w in t["workers"]}
    since = _ts(AS_OF - timedelta(days=7))
    sr = t["sensor_readings"]
    src = {
        "OVERSPEED_CLUSTER": ("4+ speed readings over 40 km/h in 7 days, 2 near-misses",
            [r["reading_id"] for r in sr if r["metric"] == "speed" and r["zone_id"] == "Z-H3" and r["value"] > 40 and r["at"] >= since]
            + [n["report_id"] for n in t["near_misses"] if n["zone_id"] == "Z-H3"], .82),
        "LONG_DUTY": ("4 haul trucks with 11+ hours on the night shift",
            [a["assignment_id"] for a in t["shift_assignments"] if a["hours_worked"] >= 11], .74),
        "DUST_EXCEEDANCE": ("PM10 above 150 ug/m3 for 3 hours",
            [r["reading_id"] for r in sr if r["metric"] == "pm10" and r["zone_id"] == "Z-CRUSH" and r["value"] > 150], .66),
        "GROUND_EVENT_WITH_CREW": ("Rockfall while a crew worked in the zone",
            ["GE-001"] + [a["assignment_id"] for a in t["shift_assignments"]
                          if a["shift_id"] == "SH-S1-D12-A" and a["equipment_id"] == "EX-01"], .91),
        "OVERHEAT_REPEAT": ("Engine temperature above 105 C on 3 separate days",
            [r["reading_id"] for r in sr if r["equipment_id"] == "HT-12" and r["metric"] == "engine_temp" and r["value"] > 105], .58),
    }
    risks = []
    for i, (stype, sid, rule) in enumerate(sorted(EXPECTED_RISKS, key=lambda r: r[2])):
        factor, ids, score = src[rule]
        risks.append(dict(riskId=f"RSK-{i + 1:03d}", scopeType=stype, scopeId=sid, rule=rule, score=score,
                          factors=[factor], sourceRecords=ids))

    def person(wid):
        w = workers[wid]
        return dict(alias=mask_name(wid, key), role=w["role"], phone=mask_phone(w["phone"]),
                    register=mask_register(w["register_number"]))
    cname = {c["contractor_id"]: c["name"] for c in t["contractors"]}
    feed = [dict(id=i["incident_id"], type="incident", siteId=i["site_id"], zoneId=i["zone_id"], kind=i["kind"],
                 severity=i["severity"], at=i["at"], narrative=i["narrative"], equipment=json.loads(i["equipment"]),
                 contractor=cname.get(i["contractor_id"]),
                 workers=[person(w) for w in json.loads(i["workers"])]) for i in t["incidents"]]
    feed += [dict(id=n["report_id"], type="near_miss", zoneId=n["zone_id"], kind=n["kind"], at=n["at"],
                  narrative=n["narrative"], contractor=cname.get(n["contractor_id"]),
                  confidential=n["confidential"] == "true") for n in t["near_misses"]]  # reporter omitted
    doc = dict(
        sites=[dict(siteId=s["site_id"], name=s["name"], nameMn=s["name_mn"], aimag=s["aimag"], commodity=s["commodity"])
               for s in t["sites"]],
        zones=[dict(zoneId=z["zone_id"], siteId=z["site_id"], kind=z["kind"], geometry=json.loads(z["geometry"]))
               for z in t["zones"]],
        equipment=[dict(equipmentId=e["equipment_id"], siteId=e["site_id"], zoneId=e["zone_id"] or None,
                        kind=e["kind"], model=e["model"], status=e["status"]) for e in t["equipment"]],
        incidents=sorted(feed, key=lambda f: f["at"], reverse=True)[:50],
        risks=risks)
    Path(out).write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
