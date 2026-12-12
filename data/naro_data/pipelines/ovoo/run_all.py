"""CLI: generate samples (if none), ingest, clean, risks, sync to Postgres."""
import argparse
import base64
import binascii
import os
import sys
from datetime import datetime
from pathlib import Path

from naro_data.catalog import spark_session
from naro_data.lineage import PostgresLineageStore
from naro_data.ontology import load_ontology
from naro_data.pipelines.ovoo import AS_OF
from naro_data.pipelines.ovoo.clean import CLEAN_TRANSFORMS
from naro_data.pipelines.ovoo.ingest import ingest_all
from naro_data.pipelines.ovoo.risks import _TABLES, _score, risks
from naro_data.pipelines.ovoo.sync import sync_objects
from naro_data.samples import ovoo
from naro_data.transforms.api import Input, Output, transform_df
from naro_data.transforms.runner import run

_ONTOLOGY = Path(__file__).resolve().parents[4] / "ontology" / "ovoo.yaml"


def _field_key() -> bytes:
    raw = os.environ.get("NARO_FIELD_KEY")
    if not raw:
        sys.exit("NARO_FIELD_KEY is not set (base64 of 32 bytes)")
    try:
        key = base64.b64decode(raw, validate=True)
    except binascii.Error:
        key = b""
    if len(key) != 32:
        sys.exit("NARO_FIELD_KEY must be base64 of exactly 32 bytes")
    return key


def main(argv=None) -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--samples", required=True)
    ap.add_argument("--catalog", choices=["rest", "local"], default="rest")
    ap.add_argument("--warehouse", default="s3://warehouse/")
    ap.add_argument("--pg", default=os.environ.get("NARO_PG_DSN"), help="default: env NARO_PG_DSN (keeps the password off argv)")
    ap.add_argument("--allow-empty", action="store_true", help="let an empty clean table delete all objects of its type")
    ap.add_argument("--as-of", help="ISO-8601 with offset; default pipeline AS_OF")
    a = ap.parse_args(argv)
    key = _field_key()
    if not a.pg:
        sys.exit("--pg or env NARO_PG_DSN is required")
    as_of = datetime.fromisoformat(a.as_of) if a.as_of else AS_OF
    if as_of.tzinfo is None:
        sys.exit("--as-of needs a UTC offset, e.g. 2026-12-01T00:00:00+08:00")

    samples = Path(a.samples)
    if not samples.is_dir() or not any(samples.iterdir()):
        ovoo.generate(samples)
    onto = load_ontology(_ONTOLOGY)
    spark = spark_session(a.catalog, a.warehouse)
    try:
        _run(a, spark, samples, onto, as_of, key)
    finally:
        spark.stop()


def _run(a, spark, samples, onto, as_of, key) -> None:
    lineage = PostgresLineageStore(a.pg)
    ingest_all(spark, samples, onto)
    for spec in CLEAN_TRANSFORMS:
        run(spec, spark, lineage)
    run(risks if a.as_of is None else transform_df(
        Output("clean.safety_risks"), **{k: Input(f"clean.{k}") for k in _TABLES})(
        lambda **t: _score(t, as_of, onto)), spark, lineage)
    print(sync_objects(spark, onto, a.pg, key, allow_empty=a.allow_empty))


if __name__ == "__main__":
    main()
