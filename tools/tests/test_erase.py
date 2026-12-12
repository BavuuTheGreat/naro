import hashlib
import hmac
import json

import psycopg
import pytest

from naro_data import fieldcrypto
from naro_tools import erase, verify_audit
from conftest import KEY

import base64


@pytest.fixture(autouse=True)
def field_key(monkeypatch):
    monkeypatch.setenv("NARO_FIELD_KEY", base64.b64encode(KEY).decode())


def put(conn, t, pk, props):
    conn.execute("insert into objects (object_type, pk, properties) values (%s,%s,%s::jsonb) "
                 "on conflict (object_type, pk) do update set properties = excluded.properties", (t, pk, json.dumps(props)))


def pseud(key):
    return hmac.new(key, b"subject", hashlib.sha256).hexdigest()


@pytest.fixture
def world(conn, spark, ns, rns):
    for t in ("objects", "subject_keys", "erasure_requests", "users"):
        conn.execute(f"delete from {t}")
    enc = lambda t, p, v: fieldcrypto.encrypt(KEY, t, p, v)
    put(conn, "Worker", "W1", {"workerId": "W1", "fullName": enc("Worker", "fullName", "Bat")})
    put(conn, "Worker", "W2", {"workerId": "W2", "fullName": enc("Worker", "fullName", "Dorj")})
    put(conn, "ConsentRecord", "C1", {"consentId": "C1", "workerId": "W1"})
    put(conn, "ConsentRecord", "C2", {"consentId": "C2", "workerId": "W2"})
    put(conn, "ShiftAssignment", "A1", {"assignmentId": "A1", "workerId": "W1", "hoursWorked": enc("ShiftAssignment", "hoursWorked", "8.0")})
    put(conn, "ShiftAssignment", "A2", {"assignmentId": "A2", "workerId": "W2", "hoursWorked": enc("ShiftAssignment", "hoursWorked", "7.0")})
    put(conn, "NearMiss", "N1", {"reportId": "N1", "reporterWorkerId": enc("NearMiss", "reporterWorkerId", "W1")})
    put(conn, "NearMiss", "N2", {"reportId": "N2", "reporterWorkerId": enc("NearMiss", "reporterWorkerId", "W2")})
    put(conn, "Incident", "I1", {"incidentId": "I1", "workers": enc("Incident", "workers", json.dumps(["W1", "W2"]))})
    put(conn, "Incident", "I2", {"incidentId": "I2", "workers": enc("Incident", "workers", json.dumps(["W2"]))})
    conn.execute("insert into users values ('boss','Boss',%s,NULL), ('peon','Peon',%s,NULL), ('req','Req',%s,NULL)",
                 (["case_approver"], ["viewer"], ["viewer"]))
    key1 = b"\x01" * 32
    conn.execute("insert into subject_keys values ('W1', %s), ('W2', %s)", (key1, b"\x02" * 32))
    conn.execute("select naro_audit_append('u','lookup','incident_investigation',NULL,'Worker',1,NULL,false,NULL,%s)", ([pseud(key1)],))
    conn.execute("delete from lookup_events")
    conn.execute("insert into lookup_events (user_id, worker_id) values ('boss','W1'), ('boss','W2')")
    conn.execute("update users set worker_id = 'W1' where user_id = 'peon'")
    sp = lambda q: spark.sql(q.replace("$", f"naro.{ns}.").replace("#", f"naro.{rns}."))
    sp("CREATE OR REPLACE TABLE $workers (worker_id string, full_name string) USING iceberg")
    sp("INSERT INTO $workers VALUES ('W1','Bat'),('W2','Dorj')")
    sp("CREATE OR REPLACE TABLE $consent_records (consent_id string, worker_id string) USING iceberg")
    sp("INSERT INTO $consent_records VALUES ('C1','W1'),('C2','W2')")
    sp("CREATE OR REPLACE TABLE $shift_assignments (assignment_id string, worker_id string) USING iceberg")
    sp("INSERT INTO $shift_assignments VALUES ('A1','W1'),('A2','W2')")
    sp("CREATE OR REPLACE TABLE $near_misses (report_id string, reporter_worker_id string) USING iceberg")
    sp("INSERT INTO $near_misses VALUES ('N1','W1'),('N2','W2')")
    sp("CREATE OR REPLACE TABLE $incidents (incident_id string, workers array<string>) USING iceberg")
    sp("INSERT INTO $incidents VALUES ('I1', array('W1','W2')), ('I2', array('W2'))")
    sp("CREATE OR REPLACE TABLE #workers (worker_id string, full_name string) USING iceberg")
    sp("INSERT INTO #workers VALUES ('W1','Bat'),('W2','Dorj')")
    sp("CREATE OR REPLACE TABLE #consent_records (consent_id string, worker_id string) USING iceberg")
    sp("INSERT INTO #consent_records VALUES ('C1','W1'),('C2','W2')")
    sp("CREATE OR REPLACE TABLE #shift_assignments (assignment_id string, worker_id string) USING iceberg")
    sp("INSERT INTO #shift_assignments VALUES ('A1','W1'),('A2','W2')")
    sp("CREATE OR REPLACE TABLE #near_misses (report_id string, reporter_worker_id string) USING iceberg")
    sp("INSERT INTO #near_misses VALUES ('N1','W1'),('N2','W2')")
    sp("CREATE OR REPLACE TABLE #incidents (incident_id string, workers string) USING iceberg")
    sp("INSERT INTO #incidents VALUES ('I1', '[\"W1\", \"W2\"]'), ('I2', '[\"W2\"]')")
    return sp


def request(conn, status="APPROVED", requested_by="req", approved_by="boss", hold=False):
    conn.execute("delete from erasure_requests")
    conn.execute("insert into erasure_requests values ('R1','W1',%s,%s,%s,%s)", (requested_by, approved_by, status, hold))


def run(dsn, warehouse, ns, rns, *extra):
    return erase.main(["worker", "--request-id", "R1", "--pg", dsn, "--warehouse", warehouse, "--mode", "local",
                       "--namespace", ns, "--raw-namespace", rns, *extra])


def snapshot(conn):
    return (conn.execute("select count(*) from objects").fetchone()[0],
            conn.execute("select count(*) from subject_keys").fetchone()[0],
            conn.execute("select count(*) from audit_log").fetchone()[0])


@pytest.mark.parametrize("kw", [
    dict(status="PENDING"), dict(approved_by=None), dict(approved_by="req"), dict(approved_by="peon"),
    dict(approved_by="nobody"),
])
def test_erase_requires_approval(dsn, conn, warehouse, ns, rns, world, capsys, kw):
    request(conn, **kw)
    before = snapshot(conn)
    assert run(dsn, warehouse, ns, rns) == 2
    assert capsys.readouterr().err.strip()
    assert snapshot(conn) == before
    assert conn.execute("select status from erasure_requests").fetchone()[0] == kw.get("status", "APPROVED")


def test_erase_unknown_request(dsn, conn, warehouse, ns, rns, world):
    conn.execute("delete from erasure_requests")
    assert run(dsn, warehouse, ns, rns) == 2


def test_erase_blocked_by_legal_hold(dsn, conn, warehouse, ns, rns, world, capsys):
    request(conn, hold=True)
    before = snapshot(conn)
    assert run(dsn, warehouse, ns, rns) == 2
    assert "legal hold" in capsys.readouterr().err
    assert snapshot(conn) == before


def test_erase_removes_records_chain_still_verifies(dsn, conn, spark, warehouse, ns, rns, world, capsys):
    request(conn)
    assert run(dsn, warehouse, ns, rns) == 0
    for t, pk in (("Worker", "W1"), ("ConsentRecord", "C1"), ("ShiftAssignment", "A1")):
        assert conn.execute("select 1 from objects where object_type=%s and pk=%s", (t, pk)).fetchone() is None
    for t, pk in (("Worker", "W2"), ("ConsentRecord", "C2"), ("ShiftAssignment", "A2"), ("NearMiss", "N2")):
        assert conn.execute("select 1 from objects where object_type=%s and pk=%s", (t, pk)).fetchone()
    nm = conn.execute("select properties->>'reporterWorkerId' from objects where pk='N1'").fetchone()[0]
    assert nm is None  # JSON null, not an encrypted "null"
    assert conn.execute("select properties->'reporterWorkerId' from objects where pk='N1'").fetchone()[0] is None
    assert conn.execute("select properties ? 'reporterWorkerId' from objects where pk='N1'").fetchone()[0]
    assert conn.execute("select count(*) from lookup_events where worker_id='W1'").fetchone()[0] == 0
    assert conn.execute("select count(*) from lookup_events where worker_id='W2'").fetchone()[0] == 1
    assert conn.execute("select worker_id from users where user_id='peon'").fetchone()[0] is None
    assert conn.execute("select worker_id from erasure_requests").fetchone()[0] == "[erased]"
    inc = lambda pk: json.loads(fieldcrypto.decrypt(KEY, "Incident", "workers", conn.execute(
        "select properties->>'workers' from objects where pk=%s", (pk,)).fetchone()[0]))
    assert inc("I1") == ["W2"] and inc("I2") == ["W2"]
    assert conn.execute("select count(*) from subject_keys where worker_id='W1'").fetchone()[0] == 0
    assert conn.execute("select count(*) from subject_keys where worker_id='W2'").fetchone()[0] == 1
    assert conn.execute("select status from erasure_requests").fetchone()[0] == "DONE"
    q = lambda t, w: spark.sql(f"SELECT count(*) FROM naro.{ns}.{t} WHERE {w}").first()[0]
    assert q("workers", "worker_id='W1'") == 0 and q("workers", "worker_id='W2'") == 1
    assert q("consent_records", "worker_id='W1'") == 0 and q("shift_assignments", "worker_id='W1'") == 0
    assert q("near_misses", "reporter_worker_id='W1'") == 0 and q("near_misses", "reporter_worker_id IS NULL") == 1
    assert q("incidents", "array_contains(workers,'W1')") == 0 and q("incidents", "array_contains(workers,'W2')") == 2
    # raw layer too
    r = lambda t, w: spark.sql(f"SELECT count(*) FROM naro.{rns}.{t} WHERE {w}").first()[0]
    assert r("workers", "worker_id='W1'") == 0 and r("workers", "worker_id='W2'") == 1
    assert r("consent_records", "worker_id='W1'") == 0 and r("shift_assignments", "worker_id='W1'") == 0
    assert r("near_misses", "reporter_worker_id='W1'") == 0 and r("near_misses", "reporter_worker_id IS NULL") == 1
    assert r("incidents", "workers LIKE '%W1%'") == 0 and r("incidents", "workers LIKE '%W2%'") == 2
    # no time travel back to the erased data: one snapshot left per table
    for ns_ in (ns, rns):
        for t in erase.TABLES:
            assert spark.sql(f"SELECT count(*) FROM naro.{ns_}.{t}.snapshots").first()[0] == 1
    assert verify_audit.main(["--pg", dsn]) == 0


def test_erased_pseudonym_unlinkable(dsn, conn, warehouse, ns, rns, world):
    request(conn)
    old = conn.execute("select count(*) from audit_subjects").fetchone()[0]
    assert run(dsn, warehouse, ns, rns) == 0
    assert conn.execute("select count(*) from audit_subjects").fetchone()[0] == old  # history kept
    # a portal lookup for W1 now mints a fresh key -> a pseudonym that matches nothing
    fresh = pseud(b"\x09" * 32)
    assert conn.execute("select count(*) from audit_subjects where subject=%s", (fresh,)).fetchone()[0] == 0
    assert conn.execute("select count(*) from subject_keys where worker_id='W1'").fetchone()[0] == 0


def test_export_and_erase_audited(dsn, conn, warehouse, ns, rns, world):
    request(conn)
    assert run(dsn, warehouse, ns, rns, "--actor", "dpo") == 0
    seq, user, flagged, detail, cnt = conn.execute(
        "select seq, user_id, flagged, detail::text, (select count(*) from audit_subjects s where s.seq=a.seq) "
        "from audit_log a where action='erasure' order by seq desc limit 1").fetchone()
    assert (user, flagged, cnt) == ("dpo", True, 0)
    assert json.loads(detail) == {"requestId": "R1"}
    assert "W1" not in detail and "Bat" not in detail


def test_rerun_after_done_is_noop(dsn, conn, warehouse, ns, rns, world, capsys):
    request(conn)
    assert run(dsn, warehouse, ns, rns) == 0
    before = snapshot(conn)
    assert run(dsn, warehouse, ns, rns) == 0
    assert "already DONE" in capsys.readouterr().out
    assert snapshot(conn) == before


def test_bad_key_and_namespace(dsn, conn, warehouse, ns, rns, world, monkeypatch, capsys):
    request(conn)
    before = snapshot(conn)
    monkeypatch.setenv("NARO_FIELD_KEY", "not base64!!")
    with pytest.raises(SystemExit) as e:
        run(dsn, warehouse, ns, rns)
    assert e.value.code == 2
    monkeypatch.setenv("NARO_FIELD_KEY", base64.b64encode(b"short").decode())
    with pytest.raises(SystemExit) as e:
        run(dsn, warehouse, ns, rns)
    assert e.value.code == 2
    assert "NARO_FIELD_KEY" in capsys.readouterr().err
    assert snapshot(conn) == before
    monkeypatch.setenv("NARO_FIELD_KEY", base64.b64encode(KEY).decode())
    with pytest.raises(SystemExit):
        run(dsn, warehouse, "x; drop", rns)


def test_iceberg_failure_leaves_postgres_untouched(dsn, conn, spark, warehouse, ns, rns, world, capsys):
    request(conn)
    spark.sql(f"DROP TABLE naro.{ns}.near_misses")
    spark.sql(f"CREATE TABLE naro.{ns}.near_misses (report_id string, bad int) USING iceberg")  # wrong schema -> UPDATE fails
    before = snapshot(conn)
    assert run(dsn, warehouse, ns, rns) == 1
    assert "near_misses" in capsys.readouterr().err
    assert snapshot(conn) == before
    assert conn.execute("select status from erasure_requests").fetchone()[0] == "APPROVED"
