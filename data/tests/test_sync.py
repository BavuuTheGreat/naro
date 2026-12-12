import dataclasses
import json
import os
import uuid
from pathlib import Path

import psycopg
import pytest

from naro_data.fieldcrypto import decrypt
from naro_data.lineage import PostgresLineageStore
from naro_data.ontology import Ontology, load_ontology
from naro_data.pipelines.ovoo import run_all
from naro_data.pipelines.ovoo.clean import CLEAN_TRANSFORMS
from naro_data.pipelines.ovoo.ingest import ingest_all
from naro_data.pipelines.ovoo.risks import risks
from naro_data.pipelines.ovoo.sync import sync_objects
from naro_data.lineage import InMemoryLineageStore
from naro_data.samples import ovoo
from naro_data.transforms.runner import run

ROOT = Path(__file__).resolve().parents[2]
ONTO = load_ontology(ROOT / "ontology" / "ovoo.yaml")
V1 = ROOT / "backend" / "src" / "main" / "resources" / "db" / "migration" / "V1__objects.sql"
KEY = b"k" * 32

BASE_DSN = os.environ.get("NARO_PG_DSN")


@pytest.fixture(scope="module")
def dsn():
    if not BASE_DSN:
        pytest.skip("NARO_PG_DSN unset (run `make up` in deploy/)")
    schema = "naro_test_" + uuid.uuid4().hex[:8]
    with psycopg.connect(BASE_DSN, autocommit=True) as c:
        c.execute(f"CREATE SCHEMA {schema}")
        c.execute(f"SET search_path TO {schema}")
        c.execute(V1.read_text())
    sep = "&" if "?" in BASE_DSN else "?"
    yield f"{BASE_DSN}{sep}options=-csearch_path%3D{schema}"
    with psycopg.connect(BASE_DSN, autocommit=True) as c:
        c.execute(f"DROP SCHEMA {schema} CASCADE")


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


def _q(dsn, sql, *a):
    with psycopg.connect(dsn) as c:
        return c.execute(sql, a).fetchall()


def test_sync_idempotent(built, dsn):
    s1 = sync_objects(built, ONTO, dsn, KEY)
    names = lambda: {pk: decrypt(KEY, "Worker", "fullName", v) for pk, v in _q(dsn, "SELECT pk, properties->>'fullName' FROM objects WHERE object_type='Worker'")}  # noqa: E731
    n1 = names()
    n = _q(dsn, "SELECT count(*) FROM objects")[0][0]
    s2 = sync_objects(built, ONTO, dsn, KEY)
    assert names() == n1 and n1
    assert s1.upserted == s2.upserted == n > 0
    assert s1.deleted == s2.deleted == 0
    assert _q(dsn, "SELECT count(*) FROM objects")[0][0] == n
    assert _q(dsn, "SELECT count(*) FROM objects WHERE object_type = 'Recommendation'")[0][0] == 0
    assert _q(dsn, "SELECT count(*) FROM objects WHERE source_snapshot IS NULL")[0][0] == 0


def test_personal_encrypted_at_rest(built, dsn):
    sync_objects(built, ONTO, dsn, KEY)
    pk, name, role = _q(dsn, "SELECT pk, properties->>'fullName', properties->>'role' FROM objects WHERE object_type='Worker' LIMIT 1")[0]
    assert name.startswith("enc:v1:") and not role.startswith("enc:v1:")
    assert decrypt(KEY, "Worker", "fullName", name)
    site = _q(dsn, "SELECT properties->>'name' FROM objects WHERE object_type='Site' LIMIT 1")[0][0]
    assert not site.startswith("enc:v1:")
    hw = _q(dsn, "SELECT properties->>'hoursWorked' FROM objects WHERE object_type='ShiftAssignment' LIMIT 1")[0][0]
    assert isinstance(json.loads(decrypt(KEY, "ShiftAssignment", "hoursWorked", hw)), float)
    # personal string[] is one encrypted value; plain arrays stay JSON arrays
    crew = _q(dsn, "SELECT properties->'workers' FROM objects WHERE object_type='Incident' AND properties->'workers' IS NOT NULL AND jsonb_typeof(properties->'workers')='string' LIMIT 1")
    assert isinstance(json.loads(decrypt(KEY, "Incident", "workers", crew[0][0])), list)
    assert _q(dsn, "SELECT jsonb_typeof(properties->'factors') FROM objects WHERE object_type='SafetyRisk' LIMIT 1")[0][0] == "array"
    assert _q(dsn, "SELECT properties->>'computedAt' FROM objects WHERE object_type='SafetyRisk' LIMIT 1")[0][0].endswith("+08:00")
    assert _q(dsn, "SELECT properties->>'at' FROM objects WHERE object_type='SensorReading' LIMIT 1")[0][0].endswith("+08:00")


def test_sync_deletes_vanished(built, dsn):
    sync_objects(built, ONTO, dsn, KEY)
    with psycopg.connect(dsn) as c:
        c.execute("INSERT INTO objects VALUES ('Site','ghost','{}',1,now()), ('Recommendation','rec-1','{}',NULL,now())")
    s = sync_objects(built, ONTO, dsn, KEY)
    assert s.deleted == 1
    assert _q(dsn, "SELECT count(*) FROM objects WHERE pk='ghost'")[0][0] == 0
    assert _q(dsn, "SELECT count(*) FROM objects WHERE pk='rec-1'")[0][0] == 1


def test_postgres_lineage_store(dsn):
    PostgresLineageStore(dsn).record("ri.t.main.run.1", "x", ["a"], ["b"])
    r = _q(dsn, "SELECT transform, inputs, outputs FROM lineage_runs WHERE run_rid='ri.t.main.run.1'")[0]
    assert r == ("x", ["a"], ["b"])


def test_run_all_refuses_without_key(monkeypatch):
    monkeypatch.delenv("NARO_FIELD_KEY", raising=False)
    with pytest.raises(SystemExit) as e:
        run_all.main(["--samples", "x", "--pg", "postgresql://unused"])
    assert "NARO_FIELD_KEY" in str(e.value.code)
    monkeypatch.setenv("NARO_FIELD_KEY", "c2hvcnQ=")  # 5 bytes
    with pytest.raises(SystemExit) as e:
        run_all.main(["--samples", "x", "--pg", "postgresql://unused"])
    assert "32 bytes" in str(e.value.code)


def _site_onto(dataset):
    site = dataclasses.replace(ONTO.object_types["Site"], backing_dataset=dataset)
    return Ontology({"Site": site}, [], [])


def test_missing_clean_table_raises(built, dsn):
    with pytest.raises(ValueError, match="no_such_table"):
        sync_objects(built, _site_onto("no_such_table"), dsn, KEY)


def test_table_without_snapshot_raises(built, dsn):
    built.sql("CREATE TABLE IF NOT EXISTS naro.clean.nosnap (site_id string) USING iceberg")
    with pytest.raises(ValueError, match="nosnap"):
        sync_objects(built, _site_onto("nosnap"), dsn, KEY)


def test_empty_table_needs_allow_empty(built, dsn):
    sync_objects(built, ONTO, dsn, KEY)
    built.sql("CREATE OR REPLACE TABLE naro.clean.empty_sites USING iceberg AS SELECT * FROM naro.clean.sites WHERE 1 = 0")
    n = _q(dsn, "SELECT count(*) FROM objects WHERE object_type='Site'")[0][0]
    assert n > 0
    with pytest.raises(ValueError, match="empty"):
        sync_objects(built, _site_onto("empty_sites"), dsn, KEY)
    assert _q(dsn, "SELECT count(*) FROM objects WHERE object_type='Site'")[0][0] == n
    s = sync_objects(built, _site_onto("empty_sites"), dsn, KEY, allow_empty=True)
    assert s.deleted == n
    assert _q(dsn, "SELECT count(*) FROM objects WHERE object_type='Site'")[0][0] == 0


def test_non_json_values_rejected():
    from decimal import Decimal
    from naro_data.pipelines.ovoo.sync import _dump
    for bad in (float("nan"), float("inf"), Decimal("1.5")):
        with pytest.raises(ValueError, match="Site.x"):
            _dump(bad, "Site.x")
