import json

import psycopg
import pytest

from naro_tools import verify_audit

SUBJ = "a" * 64


def _append(c, action="lookup", subjects=(), detail=None):
    return c.execute(
        "select naro_audit_append('u1', %s, 'mine_safety', NULL, 'Worker', 2, 'qh', false, %s::jsonb, %s)",
        (action, json.dumps(detail) if detail else None, list(subjects)),
    ).fetchone()[0]


def _disabled(c, f):
    c.execute("ALTER TABLE audit_log DISABLE TRIGGER audit_immutable")
    try:
        f()
    finally:
        c.execute("ALTER TABLE audit_log ENABLE TRIGGER audit_immutable")


def test_verify_ok_and_broken(dsn, conn, tmp_path, capsys):
    for i in range(4):
        _append(conn, subjects=[SUBJ, "b" * 64] if i % 2 else [], detail={"zz": i, "a": [1, "x"]})
    assert verify_audit.main(["--pg", dsn]) == 0
    out = capsys.readouterr().out.strip()
    assert out.startswith("OK ") and " head=" in out
    n = int(out.split()[1])
    anchor = tmp_path / "anchor.json"
    assert verify_audit.main(["--pg", dsn, "--anchor", str(anchor)]) == 0
    a = json.loads(anchor.read_text())
    assert set(a) == {"seq", "hash", "at"} and a["hash"] == out.split("head=")[1] and a["seq"] >= n
    capsys.readouterr()
    assert verify_audit.main(["--pg", dsn, "--check-anchor", str(anchor)]) == 0
    capsys.readouterr()

    # tamper: change a stored field of row 2 (hash no longer matches)
    seq, orig = conn.execute("select seq, result_count from audit_log order by seq offset 1 limit 1").fetchone()
    _disabled(conn, lambda: conn.execute("update audit_log set result_count = 99 where seq = %s", (seq,)))
    assert verify_audit.main(["--pg", dsn]) == 1
    assert capsys.readouterr().out.strip() == f"BROKEN at seq {seq}"
    _disabled(conn, lambda: conn.execute("update audit_log set result_count = %s where seq = %s", (orig, seq)))
    assert verify_audit.main(["--pg", dsn]) == 0
    capsys.readouterr()

    # tamper: subject set changed
    sseq = conn.execute("select seq from audit_subjects where subject = %s limit 1", (SUBJ,)).fetchone()[0]
    conn.execute("ALTER TABLE audit_subjects DISABLE TRIGGER audit_immutable")
    conn.execute("delete from audit_subjects where seq = %s and subject = %s", (sseq, SUBJ))
    assert verify_audit.main(["--pg", dsn]) == 1
    assert capsys.readouterr().out.strip() == f"BROKEN at seq {sseq}"
    conn.execute("insert into audit_subjects values (%s, %s)", (sseq, SUBJ))
    conn.execute("ALTER TABLE audit_subjects ENABLE TRIGGER audit_immutable")
    assert verify_audit.main(["--pg", dsn]) == 0
    capsys.readouterr()

    # deleted tail: chain alone still OK, anchor catches it
    last = _append(conn)
    verify_audit.main(["--pg", dsn, "--anchor", str(anchor)])
    capsys.readouterr()
    _disabled(conn, lambda: (conn.execute("alter table audit_subjects disable trigger audit_immutable"),
                             conn.execute("delete from audit_subjects where seq = %s", (last,)),
                             conn.execute("delete from audit_log where seq = %s", (last,)),
                             conn.execute("alter table audit_subjects enable trigger audit_immutable")))
    assert verify_audit.main(["--pg", dsn]) == 0
    capsys.readouterr()
    assert verify_audit.main(["--pg", dsn, "--check-anchor", str(anchor)]) == 1
    assert capsys.readouterr().out.strip() == f"BROKEN at seq {last}"


def test_python_chain_matches_sql_verify(dsn, conn):
    assert conn.execute("select naro_audit_verify()").fetchone()[0] is None


def test_rolled_back_append_leaves_gap_but_verifies(dsn, conn, capsys):
    _append(conn)
    conn.execute("begin")
    _append(conn, action="rolled_back")
    conn.execute("rollback")
    _append(conn)
    gaps = conn.execute("select count(*) from (select seq - lag(seq) over (order by seq) d from audit_log) x where d > 1").fetchone()[0]
    assert gaps >= 1
    assert verify_audit.main(["--pg", dsn]) == 0
    assert capsys.readouterr().out.startswith("OK ")
