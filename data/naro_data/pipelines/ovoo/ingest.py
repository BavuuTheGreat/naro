"""Raw ingest: one CSV -> naro.raw.<dataset>, all columns as strings, tagged from the ontology."""
from pathlib import Path

from naro_data.ontology import Ontology
from naro_data.tags import tag_props


def ingest_all(spark, samples_dir: Path, ontology: Ontology) -> None:
    for ns in ("raw", "clean"):
        spark.sql(f"CREATE NAMESPACE IF NOT EXISTS naro.{ns}")
    for t in ontology.object_types.values():
        path = Path(samples_dir) / f"{t.backing_dataset}.csv"
        if not path.exists():  # derived types (safety_risks, recommendations) have no CSV
            continue
        df = spark.read.csv(str(path), header=True, escape='"', encoding="UTF-8")
        personal = [p.column for p in t.properties.values() if p.personal]
        w = df.writeTo(f"naro.raw.{t.backing_dataset}")
        for k, v in tag_props(t.allowed_purposes, personal).items():
            w = w.tableProperty(k, v)
        w.createOrReplace()  # tags committed with the data
