"""Sync clean tables -> Postgres `objects` (upsert by pk, delete vanished, personal fields encrypted)."""
import json
from dataclasses import dataclass

import psycopg
from pyspark.sql import functions as F

from naro_data import fieldcrypto
from naro_data.ontology import Ontology

BATCH = 1000
_UPSERT = (
    "INSERT INTO objects (object_type, pk, properties, source_snapshot, synced_at) VALUES (%s, %s, %s::jsonb, %s, now()) "
    "ON CONFLICT (object_type, pk) DO UPDATE SET properties = EXCLUDED.properties, "
    "source_snapshot = EXCLUDED.source_snapshot, synced_at = EXCLUDED.synced_at"
)


@dataclass(frozen=True)
class SyncStats:
    upserted: int
    deleted: int


BACKEND_OWNED = {"Recommendation"}  # created/edited by the backend; sync never writes or deletes them


def _dump(v, what: str) -> str:
    try:
        return json.dumps(v, allow_nan=False)
    except (TypeError, ValueError) as e:
        raise ValueError(f"{what}: value {v!r} is not plain JSON ({e})") from e


def sync_objects(spark, ontology: Ontology, dsn: str, field_key: bytes, allow_empty: bool = False) -> SyncStats:
    upserted = deleted = 0
    with psycopg.connect(dsn) as conn:
        for t in ontology.object_types.values():
            if t.api_name in BACKEND_OWNED:
                continue
            table = f"naro.clean.{t.backing_dataset}"
            if not spark.catalog.tableExists(table):
                raise ValueError(f"{t.api_name}: clean table {table} does not exist")
            latest = spark.sql(f"SELECT snapshot_id FROM {table}.snapshots ORDER BY committed_at DESC LIMIT 1").first()
            if latest is None:
                raise ValueError(f"{t.api_name}: clean table {table} has no snapshots")
            snap = latest[0]
            props = list(t.properties.values())
            df = spark.read.option("snapshot-id", snap).table(table).select(*[
                (F.date_format(p.column, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX") if p.type == "timestamp" else F.col(p.column)).alias(p.column)
                for p in props
            ])
            pk_col = t.properties[t.primary_key].column
            pks, batch = [], []
            with conn.cursor() as cur:
                for row in df.toLocalIterator():
                    d = {}
                    for p in props:
                        v = row[p.column]
                        if p.type == "string[]" and v is not None:
                            v = list(v)
                        if p.personal and v is not None:
                            v = fieldcrypto.encrypt(field_key, t.api_name, p.api_name, v if p.type in ("string", "timestamp") else _dump(v, f"{t.api_name}.{p.api_name}"))
                        d[p.api_name] = v
                    pks.append(row[pk_col])
                    batch.append((t.api_name, row[pk_col], _dump(d, f"{t.api_name} {row[pk_col]}"), snap))
                    if len(batch) == BATCH:
                        cur.executemany(_UPSERT, batch)
                        batch = []
                if batch:
                    cur.executemany(_UPSERT, batch)
                if not pks and not allow_empty:
                    raise ValueError(f"{t.api_name}: clean table {table} is empty; refusing to delete all objects (allow_empty=True to override)")
                cur.execute("DELETE FROM objects WHERE object_type = %s AND pk <> ALL(%s)", (t.api_name, pks))
                deleted += cur.rowcount
            upserted += len(pks)
        conn.commit()
    return SyncStats(upserted, deleted)
