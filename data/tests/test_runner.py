from naro_data.lineage import InMemoryLineageStore
from naro_data.tags import read_tags, write_tags
from naro_data.transforms.api import Input, Output, transform_df
from naro_data.transforms.runner import run


def _mk(spark, ns, name, rows, cols, purposes, personal):
    spark.sql(f"CREATE NAMESPACE IF NOT EXISTS naro.{ns}")
    spark.createDataFrame(rows, cols).writeTo(f"naro.{ns}.{name}").createOrReplace()
    write_tags(spark, f"naro.{ns}.{name}", purposes, personal)


def test_run_snapshot_and_lineage(spark):
    _mk(spark, "clean", "workers", [(1, "Бат", "mine")], ["id", "fullName", "site"], ["a", "b"], ["fullName"])

    @transform_df(Output("curated.w1"), w=Input("clean.workers"))
    def t(w):
        return w.select("id", "fullName")

    store = InMemoryLineageStore()
    spark.sql("CREATE NAMESPACE IF NOT EXISTS naro.curated")
    r = run(t, spark, store)
    assert r.run_rid.startswith("ri.transforms.main.run.") and r.output_table == "naro.curated.w1"
    assert r.snapshot_id == spark.sql("SELECT snapshot_id FROM naro.curated.w1.snapshots ORDER BY committed_at DESC LIMIT 1").first()[0]
    assert spark.table("naro.curated.w1").count() == 1
    rec = store.runs[r.run_rid]
    assert rec["inputs"] == ["naro.clean.workers"] and rec["outputs"] == ["naro.curated.w1"]
    assert rec["transform"] == t.name


def test_purpose_intersection(spark):
    _mk(spark, "clean", "ia", [(1,)], ["id"], ["a", "b"], [])
    _mk(spark, "clean", "ib", [(1,)], ["id"], ["b", "c"], [])

    @transform_df(Output("curated.pi"), x=Input("clean.ia"), y=Input("clean.ib"))
    def t(x, y):
        return x

    spark.sql("CREATE NAMESPACE IF NOT EXISTS naro.curated")
    run(t, spark, InMemoryLineageStore())
    assert read_tags(spark, "naro.curated.pi").allowed_purposes == ["b"]


def test_personal_column_dropped_drops_tag(spark):
    _mk(spark, "clean", "pw", [(1, "Бат", 5)], ["id", "fullName", "n"], ["a"], ["fullName"])
    spark.sql("CREATE NAMESPACE IF NOT EXISTS naro.curated")
    keep = transform_df(Output("curated.keep"), w=Input("clean.pw"))(lambda w: w)
    drop = transform_df(Output("curated.drop"), w=Input("clean.pw"))(lambda w: w.select("id", "n"))
    run(keep, spark, InMemoryLineageStore())
    run(drop, spark, InMemoryLineageStore())
    assert read_tags(spark, "naro.curated.keep").personal_columns == ["fullName"]
    assert read_tags(spark, "naro.curated.drop").personal_columns == []
