"""Per-worker erasure: Postgres in one transaction, then Iceberg. Destroying the subject key unlinks audit history."""
import argparse
import base64
import json
import os
import sys

import psycopg

from naro_data import fieldcrypto
from naro_data.catalog import spark_session

# clean-layer tables touched; the raw layer is not erased (see report)
TABLES = ("workers", "consent_records", "shift_assignments", "near_misses", "incidents")


class Refused(Exception):
    pass


def _check_approval(conn, request_id):
    r = conn.execute("SELECT worker_id, requested_by, approved_by, status, legal_hold FROM erasure_requests "
                     "WHERE request_id = %s FOR UPDATE", (request_id,)).fetchone()
    if r is None:
        raise Refused(f"erasure request {request_id} not found")
    worker, req_by, app_by, status, hold = r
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


def _erase_pg(conn, worker, key, actor, request_id) -> int:
    n = 0
    for t, p in (("Worker", None), ("ConsentRecord", "workerId"), ("ShiftAssignment", "workerId")):
        cur = (conn.execute("DELETE FROM objects WHERE object_type = %s AND pk = %s", (t, worker)) if p is None else
               conn.execute("DELETE FROM objects WHERE object_type = %s AND properties->>%s = %s", (t, p, worker)))
        n += cur.rowcount
    # encrypted fields: decrypt, edit, re-encrypt with the same AAD
    for pk, tok in conn.execute("SELECT pk, properties->>'reporterWorkerId' FROM objects "
                                "WHERE object_type = 'NearMiss' AND properties->>'reporterWorkerId' LIKE 'enc:v1:%'").fetchall():
        if fieldcrypto.decrypt(key, "NearMiss", "reporterWorkerId", tok) == worker:
            conn.execute("UPDATE objects SET properties = jsonb_set(properties, '{reporterWorkerId}', to_jsonb(%s::text)) "
                         "WHERE object_type = 'NearMiss' AND pk = %s", (fieldcrypto.encrypt(key, "NearMiss", "reporterWorkerId", "null"), pk))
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
    # flagged, no subjects (key destroyed), detail carries the request id only: never the worker id or name
    conn.execute("SELECT naro_audit_append(%s, 'erasure', NULL, NULL, NULL, %s, NULL, true, %s::jsonb, '{}')",
                 (actor, n, json.dumps({"requestId": request_id})))
    return n


def _erase_iceberg(spark, ns, worker, done):
    t = lambda name: f"naro.{ns}.{name}"
    steps = [
        ("workers", f"DELETE FROM {t('workers')} WHERE worker_id = :w"),
        ("consent_records", f"DELETE FROM {t('consent_records')} WHERE worker_id = :w"),
        ("shift_assignments", f"DELETE FROM {t('shift_assignments')} WHERE worker_id = :w"),
        ("near_misses", f"UPDATE {t('near_misses')} SET reporter_worker_id = NULL WHERE reporter_worker_id = :w"),
        ("incidents", f"UPDATE {t('incidents')} SET workers = filter(workers, x -> x <> :w) WHERE array_contains(workers, :w)"),
    ]
    for name, sql in steps:
        spark.sql(sql, args={"w": worker})
        done.append(name)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="naro-erase")
    ap.add_argument("what", choices=["worker"])
    ap.add_argument("--request-id", required=True)
    ap.add_argument("--pg", required=True)
    ap.add_argument("--warehouse", required=True)
    ap.add_argument("--mode", choices=["local", "rest"], default="rest")
    ap.add_argument("--namespace", default="clean")
    ap.add_argument("--actor", default="naro-tools")
    a = ap.parse_args(argv)
    try:
        key = base64.b64decode(os.environ["NARO_FIELD_KEY"])
    except KeyError:
        print("NARO_FIELD_KEY is not set", file=sys.stderr)
        return 2
    spark = spark_session(a.mode, a.warehouse)
    missing = [x for x in TABLES if not spark.catalog.tableExists(f"naro.{a.namespace}.{x}")]
    if missing:
        print(f"refusing: Iceberg tables missing in naro.{a.namespace}: {', '.join(missing)}", file=sys.stderr)
        return 2
    with psycopg.connect(a.pg) as conn:
        try:
            worker = _check_approval(conn, a.request_id)
        except Refused as e:
            print(f"refused: {e}", file=sys.stderr)
            return 2
        n = _erase_pg(conn, worker, key, a.actor, a.request_id)
        conn.commit()
    done: list[str] = []
    try:
        _erase_iceberg(spark, a.namespace, worker, done)
    except Exception as e:  # noqa: BLE001 - report what is left, whatever failed
        left = [x for x in TABLES if x not in done]
        print(f"Postgres erased ({n} objects, key destroyed). Iceberg FAILED ({e}); still to erase in naro.{a.namespace}: "
              f"{', '.join(left)}. Request stays APPROVED; re-run the same command.", file=sys.stderr)
        return 1
    with psycopg.connect(a.pg) as conn:
        conn.execute("UPDATE erasure_requests SET status = 'DONE' WHERE request_id = %s", (a.request_id,))
    print(f"erased worker for request {a.request_id}: {n} Postgres objects, {len(done)} Iceberg tables")
    return 0


if __name__ == "__main__":
    sys.exit(main())
