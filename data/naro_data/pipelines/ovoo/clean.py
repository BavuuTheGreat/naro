"""Clean: one transform per raw table -> naro.clean.<dataset>, columns typed from the ontology."""
from pathlib import Path

from pyspark.sql import functions as F

from naro_data.ontology import load_ontology
from naro_data.transforms.api import Input, Output, TransformSpec, transform_df

_ONTOLOGY = Path(__file__).resolve().parents[4] / "ontology" / "ovoo.yaml"
_CAST = {"string": "string", "double": "double", "boolean": "boolean", "timestamp": "timestamp"}


def _typed(props):
    def fn(raw):
        return raw.select(*[
            (F.from_json(F.col(p.column), "array<string>") if p.type == "string[]"
             else F.col(p.column).cast(_CAST[p.type])).alias(p.column)
            for p in props
        ])
    return fn


def _make(t) -> TransformSpec:
    return transform_df(Output(f"clean.{t.backing_dataset}"), raw=Input(f"raw.{t.backing_dataset}"))(
        _typed(list(t.properties.values())))


CLEAN_TRANSFORMS: list[TransformSpec] = [
    _make(t) for t in load_ontology(_ONTOLOGY).object_types.values()
    if t.backing_dataset not in ("safety_risks", "recommendations")  # derived, no raw table
]
