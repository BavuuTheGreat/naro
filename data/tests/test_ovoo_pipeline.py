import re
from pathlib import Path

import pytest

from naro_data.lineage import InMemoryLineageStore
from naro_data.ontology import load_ontology
from naro_data.pipelines.ovoo.clean import CLEAN_TRANSFORMS
from naro_data.pipelines.ovoo.ingest import ingest_all
from naro_data.pipelines.ovoo.risks import risks, score_risks, select_safe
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
    with pytest.raises(AssertionError):
        select_safe(ONTO, "Worker", df, "worker_id", "full_name")
    with pytest.raises(AssertionError):
        select_safe(ONTO, "NearMiss", built.table("naro.clean.near_misses"), "reporter_worker_id")
    select_safe(ONTO, "ShiftAssignment", built.table("naro.clean.shift_assignments"), "hours_worked")  # mine_safety ok


def test_ids_stable_across_runs(built):
    a = sorted((r.risk_id, r.score, r.computed_at) for r in score_risks(built, ovoo.AS_OF).collect())
    b = sorted((r.risk_id, r.score, r.computed_at) for r in score_risks(built, ovoo.AS_OF).collect())
    assert a == b and len(a) == 5
    assert all(i.count(":") == 2 for i, _, _ in a)
