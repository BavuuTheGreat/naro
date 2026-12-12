"""Full customer export: objects (as stored, encrypted), Iceberg datasets as Parquet, audit chain + head."""
import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

import psycopg

from naro_data.catalog import spark_session
from naro_tools.common import namespace
from naro_tools.verify_audit import GENESIS, chain, iso

NOTICE = """# Key notice

Personal fields in objects/*.jsonl are exported exactly as stored: AES-256-GCM tokens (`enc:v1:...`).
Naro does not hold the key. You, the customer, hold `NARO_FIELD_KEY` (base64, 32 bytes); without it these
fields cannot be read, by anyone. AAD for each token is `<ObjectType>:<property>`.

datasets/<namespace>/<table>/*.parquet (the raw and clean layers) are CLEAR TEXT: they hold personal data
unencrypted. Protect them accordingly.

Source systems outside this platform (for example the original CSV files) are yours to erase; per-worker
erasure here covers the platform only.

audit/audit_log.jsonl is the full audit chain; `detail` is Postgres' jsonb text rendering, kept verbatim so the
chain can be re-verified independently. audit/head.json is the chain head at export time.
"""


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="naro-export")
    ap.add_argument("--pg", required=True)
    ap.add_argument("--warehouse", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--mode", choices=["local", "rest"], default="rest")
    ap.add_argument("--namespace", default="clean", type=namespace)
    ap.add_argument("--raw-namespace", default="raw", type=namespace)
    ap.add_argument("--actor", default="naro-tools")
    a = ap.parse_args(argv)
    out = Path(a.out)
    (out / "objects").mkdir(parents=True, exist_ok=True)
    (out / "audit").mkdir(exist_ok=True)
    (out / "KEY_NOTICE.md").write_text(NOTICE)

    spark = spark_session(a.mode, a.warehouse)
    for ns in (a.raw_namespace, a.namespace):
        for t in spark.sql(f"SHOW TABLES IN naro.{ns}").collect():
            spark.table(f"naro.{ns}.{t.tableName}").write.mode("overwrite").parquet(str(out / "datasets" / ns / t.tableName))

    with psycopg.connect(a.pg) as conn:
        files, total = {}, 0
        try:
            for ot, pk, props, snap, synced in conn.execute(
                    "SELECT object_type, pk, properties, source_snapshot, synced_at FROM objects ORDER BY object_type, pk"):
                if ot not in files:
                    files[ot] = (out / "objects" / f"{ot}.jsonl").open("w")
                files[ot].write(json.dumps({"pk": pk, "properties": props, "sourceSnapshot": snap, "syncedAt": iso(synced)}) + "\n")
                total += 1
        finally:
            for f in files.values():
                f.close()
        head = None
        with (out / "audit" / "audit_log.jsonl").open("w") as f:
            for r, _ in chain(conn):
                head = r
                f.write(json.dumps({
                    "seq": r[0], "at": iso(r[1]), "userId": r[2], "action": r[3], "purpose": r[4], "caseId": r[5],
                    "objectType": r[6], "resultCount": r[7], "queryHash": r[8], "flagged": r[9], "detail": r[10],
                    "subjects": sorted(r[13]), "prevHash": bytes(r[11]).hex(), "hash": bytes(r[12]).hex()}) + "\n")
        (out / "audit" / "head.json").write_text(json.dumps(
            {"seq": head[0], "hash": bytes(head[12]).hex(), "at": iso(head[1])} if head
            else {"seq": 0, "hash": GENESIS.hex(), "at": None}))
        conn.execute("SELECT naro_audit_append(%s, 'export', NULL, NULL, NULL, %s, NULL, false, NULL, '{}')", (a.actor, total))
        conn.commit()
    print(f"exported {total} objects to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
