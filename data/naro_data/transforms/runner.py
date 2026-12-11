from dataclasses import dataclass

from naro_data.lineage import LineageStore
from naro_data.rid import new_rid
from naro_data.tags import read_tags, write_tags
from naro_data.transforms.api import TransformSpec


@dataclass(frozen=True)
class RunResult:
    run_rid: str
    output_table: str
    snapshot_id: int


def run(spec: TransformSpec, spark, lineage: LineageStore) -> RunResult:
    in_tables = {k: f"naro.{i.path}" for k, i in spec.inputs.items()}
    tags = [read_tags(spark, t) for t in in_tables.values()]
    purposes = [p for p in tags[0].allowed_purposes if all(p in t.allowed_purposes for t in tags)] if tags else []
    personal_in = {c for t in tags for c in t.personal_columns}

    df = spec.fn(**{k: spark.table(t) for k, t in in_tables.items()})
    out = f"naro.{spec.output.path}"
    df.writeTo(out).createOrReplace()
    write_tags(spark, out, purposes, [c for c in df.columns if c in personal_in])

    snap = spark.sql(f"SELECT snapshot_id FROM {out}.snapshots ORDER BY committed_at DESC LIMIT 1").first()[0]
    rid = new_rid("transforms", "run")
    lineage.record(rid, spec.name, list(in_tables.values()), [out])
    return RunResult(rid, out, snap)
