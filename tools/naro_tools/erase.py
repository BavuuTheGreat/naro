"""Per-worker erasure. Order: Iceberg raw+clean (idempotent, then snapshots expired so time travel cannot
recover) -> one Postgres transaction (objects, subject key, lookups, request DONE, audit). An Iceberg failure
exits 1 before Postgres is touched, so a re-run is safe. Destroying the subject key unlinks audit history."""
import argparse
import json
import sys

import psycopg

from naro_data import fieldcrypto
from naro_data.catalog import spark_session
from naro_tools.common import field_key, namespace

TABLES = ("workers", "consent_records", "shift_assignments", "near_misses", "incidents")
TOMBSTONE = "[erased]"  # erasure_requests.worker_id is NOT NULL


class Refused(Exception):
    pass


def _check_approval(conn, request_id):
    """Return worker id, or None when the request is already DONE (nothing left to do)."""
    r = conn.execute("SELECT worker_id, requested_by, approved_by, status, legal_hold FROM erasure_requests "
                     "WHERE request_id = %s FOR UPDATE", (request_id,)).fetchone()
    if r is None:
        raise Refused(f"erasure request {request_id} not found")
    worker, req_by, app_by, status, hold = r
    if status == "DONE":
        return None
    if status != "APPROVED":
        raise Refused(f"request {request_id} is {status}, not APPROVED")
    if app_by is None or app_by == req_by:
        raise Refused("two-person rule: approver must be set and differ from requester")
    roles = conn.execute("SELECT roles FROM users WHERE user_id = %s", (app_by,)).fetchone()
    if roles is None or "case_approver" not in roles[0]:
        raise Refused("approver does not hold role case_approver")
    if hold:
        raise Refused(f"request {request_id} is under legal hold")
    return worker


def _erase_iceberg(spark, raw_ns, clean_ns, worker, done):
    def tbl(ns, n):
        return f"naro.{ns}.{n}"
    for ns, workers_expr in ((raw_ns, "to_json(filter(from_json(workers, 'array<string>'), x -> x <> :w))"),
                             (clean_ns, "filter(workers, x -> x <> :w)")):
        in_incident = ("array_contains(from_json(workers, 'array<string>'), :w)" if ns == raw_ns
                       else "array_contains(workers, :w)")
        steps = [
            ("workers", f"DELETE FROM {tbl(ns, 'workers')} WHERE worker_id = :w"),
            ("consent_records", f"DELETE FROM {tbl(ns, 'consent_records')} WHERE worker_id = :w"),
            ("shift_assignments", f"DELETE FROM {tbl(ns, 'shift_assignments')} WHERE worker_id = :w"),
            ("near_misses", f"UPDATE {tbl(ns, 'near_misses')} SET reporter_worker_id = NULL WHERE reporter_worker_id = :w"),
            ("incidents", f"UPDATE {tbl(ns, 'incidents')} SET workers = {workers_expr} WHERE {in_incident}"),
        ]
        for name, sql in steps:
            spark.sql(sql, args={"w": worker})
            done.append(f"{ns}.{name}")
    now = spark.sql("SELECT cast(current_timestamp() AS string)").first()[0]  # session time zone, same as the literal below
    for ns in (raw_ns, clean_ns):
        for n in TABLES:
            spark.sql(f"CALL naro.system.expire_snapshots(table => '{ns}.{n}', older_than => TIMESTAMP '{now}', retain_last => 1)")


def _erase_pg(conn, worker, key, actor, request_id) -> int:
    n = 0
    n += conn.execute("DELETE FROM objects WHERE object_type = 'Worker' AND pk = %s", (worker,)).rowcount
    for t in ("ConsentRecord", "ShiftAssignment"):
        n += conn.execute("DELETE FROM objects WHERE object_type = %s AND properties->>'workerId' = %s", (t, worker)).rowcount
    # encrypted fields: decrypt, compare, edit (Incident.workers is re-encrypted with the same AAD)
    for pk, tok in conn.execute("SELECT pk, properties->>'reporterWorkerId' FROM objects "
                                "WHERE object_type = 'NearMiss' AND properties->>'reporterWorkerId' LIKE 'enc:v1:%'").fetchall():
        if fieldcrypto.decrypt(key, "NearMiss", "reporterWorkerId", tok) == worker:
            conn.execute("UPDATE objects SET properties = jsonb_set(properties, '{reporterWorkerId}', 'null'::jsonb) "
                         "WHERE object_type = 'NearMiss' AND pk = %s", (pk,))
            n += 1
    for pk, tok in conn.execute("SELECT pk, properties->>'workers' FROM objects "
                                "WHERE object_type = 'Incident' AND properties->>'workers' LIKE 'enc:v1:%'").fetchall():
        ws = json.loads(fieldcrypto.decrypt(key, "Incident", "workers", tok))
        if worker in ws:
            new = fieldcrypto.encrypt(key, "Incident", "workers", json.dumps([w for w in ws if w != worker]))
            conn.execute("UPDATE objects SET properties = jsonb_set(properties, '{workers}', to_jsonb(%s::text)) "
                         "WHERE object_type = 'Incident' AND pk = %s", (new, pk))
            n += 1
    conn.execute("DELETE FROM subject_keys WHERE worker_id = %s", (worker,))
    conn.execute("DELETE FROM lookup_events WHERE worker_id = %s", (worker,))
    conn.execute("UPDATE users SET worker_id = NULL WHERE worker_id = %s", (worker,))
    conn.execute("UPDATE erasure_requests SET status = 'DONE', worker_id = %s WHERE request_id = %s", (TOMBSTONE, request_id))
    # flagged, no subjects (key destroyed), detail carries the request id only: never the worker id or name
    conn.execute("SELECT naro_audit_append(%s, 'erasure', NULL, NULL, NULL, %s, NULL, true, %s::jsonb, '{}')",
                 (actor, n, json.dumps({"requestId": request_id})))
    return n


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="naro-erase")
    ap.add_argument("what", choices=["worker"])
    ap.add_argument("--request-id", required=True)
    ap.add_argument("--pg", required=True)
    ap.add_argument("--warehouse", required=True)
    ap.add_argument("--mode", choices=["local", "rest"], default="rest")
    ap.add_argument("--namespace", default="clean", type=namespace)
    ap.add_argument("--raw-namespace", default="raw", type=namespace)
    ap.add_argument("--actor", default="naro-tools")
    a = ap.parse_args(argv)
    key = field_key()
    with psycopg.connect(a.pg) as conn:
        try:
            worker = _check_approval(conn, a.request_id)
        except Refused as e:
            print(f"refused: {e}", file=sys.stderr)
            return 2
    if worker is None:
        print(f"request {a.request_id} already DONE; nothing to do")
        return 0
    spark = spark_session(a.mode, a.warehouse)
    missing = [f"{ns}.{x}" for ns in (a.raw_namespace, a.namespace) for x in TABLES
               if not spark.catalog.tableExists(f"naro.{ns}.{x}")]
    if missing:
        print(f"refusing: Iceberg tables missing: {', '.join(missing)}", file=sys.stderr)
        return 2
    done: list[str] = []
    try:
        _erase_iceberg(spark, a.raw_namespace, a.namespace, worker, done)
    except Exception as e:  # noqa: BLE001 - report progress whatever failed
        print(f"Iceberg erasure FAILED ({e}); done: {', '.join(done) or 'none'}. Postgres untouched, request stays "
              f"APPROVED; re-run the same command.", file=sys.stderr)
        return 1
    with psycopg.connect(a.pg) as conn:
        try:
            if _check_approval(conn, a.request_id) is None:
                return 0
        except Refused as e:  # changed since the first check (e.g. legal hold set meanwhile)
            print(f"refused: {e}", file=sys.stderr)
            return 2
        n = _erase_pg(conn, worker, key, a.actor, a.request_id)
        conn.commit()
    print(f"erased worker for request {a.request_id}: {n} Postgres objects, {len(done)} Iceberg steps")
    return 0


if __name__ == "__main__":
    sys.exit(main())
