import re
from pathlib import Path

import pytest
from pyspark.sql import functions as F

from naro_data.lineage import InMemoryLineageStore
from naro_data.ontology import load_ontology
from naro_data.pipelines.ovoo.clean import CLEAN_TRANSFORMS
from naro_data.pipelines.ovoo.ingest import ingest_all
from naro_data.pipelines.ovoo import AS_OF
from naro_data.pipelines.ovoo.risks import _score, risks, score_risks, select_safe
from naro_data.samples import ovoo
from naro_data.tags import read_tags
from naro_data.transforms.runner import run

ONTO_PATH = Path(__file__).resolve().parents[2] / "ontology" / "ovoo.yaml"
ONTO = load_ontology(ONTO_PATH)


@pytest.fixture(scope="module")
def built(spark, tmp_path_factory):
    d = tmp_path_factory.mktemp("samples")
    ovoo.generate(d)
    ingest_all(spark, d, ONTO)
    store = InMemoryLineageStore()
    for spec in CLEAN_TRANSFORMS:
        run(spec, spark, store)
    run(risks, spark, store)
    return spark


def _found(spark):
    return {(r.scope_type, r.scope_id, r.rule) for r in score_risks(spark, ovoo.AS_OF).collect()}


def test_raw_tags_from_ontology(built):
    t = read_tags(built, "naro.raw.workers")
    assert t.allowed_purposes == ["incident_investigation"]
    assert set(t.personal_columns) == {"full_name", "register_number", "phone"}


def test_clean_typed(built):
    df = built.table("naro.clean.sensor_readings")
    assert dict(df.dtypes)["value"] == "double" and dict(df.dtypes)["at"] == "timestamp"
    assert dict(built.table("naro.clean.incidents").dtypes)["workers"] == "array<string>"


def test_detects_exactly_expected(built):
    assert _found(built) == ovoo.EXPECTED_RISKS


def test_no_worker_scope(built):
    assert all(t != "Worker" for t, _, _ in _found(built))


def test_every_risk_has_sources(built):
    pks = {t.api_name: t.primary_key for t in ONTO.object_types.values()}
    for r in built.table("naro.clean.safety_risks").collect():
        assert len(r.source_records) >= 1 and 0 <= r.score <= 100
        for rec in r.source_records:
            typ, pk = rec.split(":", 1)
            ot = ONTO.object_types[typ]
            col = ot.properties[pks[typ]].column
            assert built.table(f"naro.clean.{ot.backing_dataset}").filter(f"{col} = '{pk}'").count() == 1, rec


def test_risks_dataset_has_no_personal_columns(built):
    t = read_tags(built, "naro.clean.safety_risks")
    assert t.personal_columns == []
    assert t.allowed_purposes == ["mine_safety", "operations"]
    # and no worker ids leak into values
    flat = " ".join(str(list(r)) for r in built.table("naro.clean.safety_risks").collect())
    assert not re.search(r"W-\d{4}", flat)


def test_select_safe_refuses_worker_personal(built):
    df = built.table("naro.clean.workers")
    with pytest.raises(ValueError):
        select_safe(ONTO, "Worker", df, "worker_id", "full_name")
    with pytest.raises(ValueError):
        select_safe(ONTO, "NearMiss", built.table("naro.clean.near_misses"), "reporter_worker_id")
    select_safe(ONTO, "ShiftAssignment", built.table("naro.clean.shift_assignments"), "hours_worked")  # mine_safety ok


def test_ids_stable_across_runs(built):
    a = sorted((r.risk_id, r.score, r.computed_at) for r in score_risks(built, ovoo.AS_OF).collect())
    b = sorted((r.risk_id, r.score, r.computed_at) for r in score_risks(built, ovoo.AS_OF).collect())
    assert a == b and len(a) == 5
    assert all(i.count(":") == 2 for i, _, _ in a)


def test_as_of_defined_in_pipeline_not_mock():
    assert AS_OF == ovoo.AS_OF
    import naro_data.pipelines.ovoo.risks as r
    assert "samples" not in open(r.__file__).read()


def test_overheat_days_bucketed_in_ulaanbaatar_time(built):
    assert built.conf.get("spark.sql.session.timeZone") == "Asia/Ulaanbaatar"
    # UB days 20, 21, 22 (fires); in UTC these are only days 20, 21
    rows = [("R1", "HT-X", "Z-X", "engine_temp", 110.0, "2026-11-20T23:30:00+08:00"),
            ("R2", "HT-X", "Z-X", "engine_temp", 110.0, "2026-11-21T00:30:00+08:00"),
            ("R3", "HT-X", "Z-X", "engine_temp", 110.0, "2026-11-22T00:10:00+08:00")]
    base = built.table("naro.clean.sensor_readings")
    rd = built.createDataFrame(rows, base.columns).select(*[F.col(c).cast(t) for c, t in base.dtypes])
    tables = {k: built.table(f"naro.clean.{k}").limit(0) for k in
              ("equipment", "shifts", "shift_assignments", "ground_events", "near_misses")}
    got = _score({**tables, "sensor_readings": rd}, AS_OF, ONTO).collect()
    assert [(r.scope_id, r.rule) for r in got] == [("HT-X", "OVERHEAT_REPEAT")]


def test_every_table_tagged_from_ontology(built):
    tables = [t for t in ONTO.object_types.values() if t.backing_dataset not in ("safety_risks", "recommendations")]
    assert len(tables) == 12
    for t in tables:
        personal = {p.column for p in t.properties.values() if p.personal}
        raw = read_tags(built, f"naro.raw.{t.backing_dataset}")
        assert raw.allowed_purposes == t.allowed_purposes and set(raw.personal_columns) == personal
        clean = read_tags(built, f"naro.clean.{t.backing_dataset}")
        assert clean.allowed_purposes == t.allowed_purposes  # single input: intersection == input
        assert set(clean.personal_columns) == personal
