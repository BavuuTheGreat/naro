"""After erasure, re-running clean + sync from the (erased) raw layer must not bring the worker back."""
import base64
import json
from pathlib import Path

import pytest

from naro_data import fieldcrypto
from naro_data.lineage import InMemoryLineageStore
from naro_data.ontology import load_ontology
from naro_data.pipelines.ovoo.clean import CLEAN_TRANSFORMS
from naro_data.pipelines.ovoo.ingest import ingest_all
from naro_data.pipelines.ovoo.risks import risks
from naro_data.pipelines.ovoo.sync import sync_objects
from naro_data.samples import ovoo
from naro_data.transforms.runner import run
from naro_tools import erase
from conftest import KEY

ONTO = load_ontology(Path(__file__).resolve().parents[2] / "ontology" / "ovoo.yaml")


def test_worker_stays_gone_after_pipeline_rerun(dsn, conn, spark, warehouse, tmp_path, monkeypatch):
    monkeypatch.setenv("NARO_FIELD_KEY", base64.b64encode(KEY).decode())
    ovoo.generate(tmp_path)
    ingest_all(spark, tmp_path, ONTO)

    def pipeline():
        store = InMemoryLineageStore()
        for spec in CLEAN_TRANSFORMS:
            run(spec, spark, store)
        run(risks, spark, store)
        sync_objects(spark, ONTO, dsn, KEY)

    pipeline()
    w = spark.sql("SELECT reporter_worker_id FROM naro.raw.near_misses WHERE reporter_worker_id IS NOT NULL LIMIT 1").first()[0]
    old_snap = spark.sql("SELECT snapshot_id FROM naro.raw.workers.snapshots ORDER BY committed_at LIMIT 1").first()[0]
    for t in ("erasure_requests", "users"):
        conn.execute(f"delete from {t}")
    conn.execute("insert into users values ('boss','Boss',%s,NULL)", (["case_approver"],))
    conn.execute("insert into erasure_requests values ('RP', %s, 'req', 'boss', 'APPROVED', false)", (w,))
    assert erase.main(["worker", "--request-id", "RP", "--pg", dsn, "--warehouse", warehouse, "--mode", "local"]) == 0

    with pytest.raises(Exception):  # old snapshot (with the worker) is expired
        spark.read.option("snapshot-id", old_snap).table("naro.raw.workers").count()
    pipeline()

    def gone():
        assert conn.execute("select count(*) from objects where object_type='Worker' and pk=%s", (w,)).fetchone()[0] == 0
        assert conn.execute("select count(*) from objects where properties->>'workerId' = %s", (w,)).fetchone()[0] == 0
        for pk, tok in conn.execute("select pk, properties->>'workers' from objects where object_type='Incident' and properties->>'workers' is not null"):
            assert w not in json.loads(fieldcrypto.decrypt(KEY, "Incident", "workers", tok))
        for pk, tok in conn.execute("select pk, properties->>'reporterWorkerId' from objects where object_type='NearMiss' and properties->>'reporterWorkerId' is not null"):
            assert fieldcrypto.decrypt(KEY, "NearMiss", "reporterWorkerId", tok) != w
        for ns in ("raw", "clean"):
            for t, c in (("workers", "worker_id"), ("consent_records", "worker_id"), ("shift_assignments", "worker_id"),
                         ("near_misses", "reporter_worker_id")):
                assert spark.sql(f"SELECT count(*) FROM naro.{ns}.{t} WHERE {c} = '{w}'").first()[0] == 0
            assert spark.sql(f"SELECT count(*) FROM naro.{ns}.incidents WHERE "
                             + ("workers LIKE '%" + w + "%'" if ns == "raw" else f"array_contains(workers, '{w}')")).first()[0] == 0
    gone()
