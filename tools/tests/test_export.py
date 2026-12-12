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


def test_export_reimport_counts(dsn, conn, spark, warehouse, ns, tmp_path):
    seed(conn)
    spark.sql(f"CREATE TABLE naro.{ns}.sites (site_id string) USING iceberg")
    spark.sql(f"INSERT INTO naro.{ns}.sites VALUES ('s1'), ('s2')")
    out = tmp_path / "out"
    assert export.main(["--pg", dsn, "--warehouse", warehouse, "--mode", "local", "--namespace", ns, "--out", str(out)]) == 0
    counts = {p.stem: sum(1 for _ in p.open()) for p in (out / "objects").glob("*.jsonl")}
    db = dict(conn.execute("select object_type, count(*) from objects group by 1").fetchall())
    assert counts == db
    assert "enc:v1:AAAA" in (out / "objects" / "Worker.jsonl").read_text()  # as stored, not decrypted
    assert "NARO_FIELD_KEY" in (out / "KEY_NOTICE.md").read_text()
    assert spark.read.parquet(str(out / "datasets" / "sites")).count() == 2
    head = json.loads((out / "audit" / "head.json").read_text())
    assert set(head) == {"seq", "hash", "at"}
    rows = [json.loads(l) for l in (out / "audit" / "audit_log.jsonl").open()]
    assert rows[-1]["seq"] == head["seq"] and rows[-1]["hash"] == head["hash"]


def test_export_audited(dsn, conn, spark, warehouse, ns, tmp_path):
    seed(conn)
    total = conn.execute("select count(*) from objects").fetchone()[0]
    assert export.main(["--pg", dsn, "--warehouse", warehouse, "--mode", "local", "--namespace", ns,
                        "--out", str(tmp_path / "o2")]) == 0
    r = conn.execute("select user_id, result_count from audit_log where action='export' order by seq desc limit 1").fetchone()
    assert r == ("naro-tools", total)
    assert verify_audit.main(["--pg", dsn]) == 0
