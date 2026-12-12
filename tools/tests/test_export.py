import json

import psycopg
import pytest

from naro_tools import export, verify_audit
from conftest import KEY  # noqa: F401


def seed(conn):
    conn.execute("delete from objects")
    for t, n in (("Worker", 3), ("Incident", 2), ("Site", 1)):
        for i in range(n):
            conn.execute("insert into objects (object_type, pk, properties) values (%s, %s, %s::jsonb)",
                         (t, f"{t}{i}", json.dumps({"x": i, "fullName": "enc:v1:AAAA" if t == "Worker" else None})))


def test_export_reimport_counts(dsn, conn, spark, warehouse, ns, rns, tmp_path):
    seed(conn)
    spark.sql(f"CREATE OR REPLACE TABLE naro.{ns}.sites (site_id string) USING iceberg")
    spark.sql(f"INSERT INTO naro.{ns}.sites VALUES ('s1'), ('s2')")
    spark.sql(f"CREATE OR REPLACE TABLE naro.{rns}.workers (worker_id string, full_name string) USING iceberg")
    spark.sql(f"INSERT INTO naro.{rns}.workers VALUES ('W1', 'Bat')")
    out = tmp_path / "out"
    assert export.main(["--pg", dsn, "--warehouse", warehouse, "--mode", "local", "--namespace", ns, "--raw-namespace", rns, "--out", str(out)]) == 0
    counts = {p.stem: sum(1 for _ in p.open()) for p in (out / "objects").glob("*.jsonl")}
    db = dict(conn.execute("select object_type, count(*) from objects group by 1").fetchall())
    assert counts == db
    assert "enc:v1:AAAA" in (out / "objects" / "Worker.jsonl").read_text()  # as stored, not decrypted
    notice = (out / "KEY_NOTICE.md").read_text()
    assert "NARO_FIELD_KEY" in notice and "CLEAR TEXT" in notice and "CSV" in notice
    assert spark.read.parquet(str(out / "datasets" / ns / "sites")).count() == 2
    assert spark.read.parquet(str(out / "datasets" / rns / "workers")).count() == 1  # raw layer included
    head = json.loads((out / "audit" / "head.json").read_text())
    assert set(head) == {"seq", "hash", "at"}
    rows = [json.loads(l) for l in (out / "audit" / "audit_log.jsonl").open()]
    assert rows[-1]["seq"] == head["seq"] and rows[-1]["hash"] == head["hash"]


def test_export_audited(dsn, conn, spark, warehouse, ns, rns, tmp_path):
    seed(conn)
    total = conn.execute("select count(*) from objects").fetchone()[0]
    assert export.main(["--pg", dsn, "--warehouse", warehouse, "--mode", "local", "--namespace", ns, "--raw-namespace", rns,
                        "--out", str(tmp_path / "o2")]) == 0
    r = conn.execute("select user_id, result_count from audit_log where action='export' order by seq desc limit 1").fetchone()
    assert r == ("naro-tools", total)
    assert verify_audit.main(["--pg", dsn]) == 0


def test_bad_namespace_rejected(dsn, warehouse, tmp_path):
    with pytest.raises(SystemExit):
        export.main(["--pg", dsn, "--warehouse", warehouse, "--mode", "local", "--namespace", "a; DROP", "--out", str(tmp_path)])
