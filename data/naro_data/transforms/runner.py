from dataclasses import dataclass

from naro_data.lineage import LineageStore
from naro_data.rid import new_rid
from naro_data.tags import read_tags, tag_props
from naro_data.transforms.api import TransformSpec


@dataclass(frozen=True)
class RunResult:
    run_rid: str
    output_table: str
    snapshot_id: int


def run(spec: TransformSpec, spark, lineage: LineageStore) -> RunResult:
    in_tables = {k: f"naro.{i.path}" for k, i in spec.inputs.items()}
    o = spec.output
    if in_tables:
        tags = [read_tags(spark, t) for t in in_tables.values()]
        purposes = [p for p in tags[0].allowed_purposes if all(p in t.allowed_purposes for t in tags)]
        personal_in = {c.lower() for t in tags for c in t.personal_columns}  # Spark column names are case-insensitive
    elif o.purposes is not None and o.personal_columns is not None:
        purposes, personal_in = o.purposes, {c.lower() for c in o.personal_columns}
    else:
        raise ValueError(f"{spec.name}: no inputs, so Output must declare purposes and personal_columns")

    df = spec.fn(**{k: spark.table(t) for k, t in in_tables.items()})
    out = f"naro.{o.path}"
    props = tag_props(purposes, [c for c in df.columns if c.lower() in personal_in])
    w = df.writeTo(out)
    for k, v in props.items():
        w = w.tableProperty(k, v)
    w.createOrReplace()  # tags set in the same commit as the data

    snap = spark.sql(f"SELECT snapshot_id FROM {out}.snapshots ORDER BY committed_at DESC LIMIT 1").first()[0]
    rid = new_rid("transforms", "run")
    lineage.record(rid, spec.name, list(in_tables.values()), [out])
    return RunResult(rid, out, snap)
