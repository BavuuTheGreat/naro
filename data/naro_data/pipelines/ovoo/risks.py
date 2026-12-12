"""Place-based risk scoring (scopes: Zone, Shift, Equipment; never Worker).

Rules (Task 3):
  OVERSPEED_CLUSTER       zone: >= 4 speed readings > 40 km/h and >= 2 near-misses in the 7 days before as_of
  LONG_DUTY               shift: >= 4 haul-truck assignments with hoursWorked >= 11
  DUST_EXCEEDANCE         zone: >= 12 consecutive pm10 readings > 150
  GROUND_EVENT_WITH_CREW  zone: ground event during a shift with an assignment whose equipment sits in the zone
  OVERHEAT_REPEAT         equipment: engine_temp > 105 on >= 3 separate local (Asia/Ulaanbaatar) days

Score = min(100, 60 + 10 * (n - threshold)) where n is the rule's count (readings, trucks, streak length,
crew assignments, days) and threshold its minimum; so a rule that just fires scores 60.
Inputs: only non-personal columns, plus personal ones revealable under mine_safety (hours_worked).
Worker personal fields, near-miss reporter and incident workers are never selected.
"""
from datetime import datetime, timedelta
from pathlib import Path

from pyspark.sql import DataFrame, Window
from pyspark.sql import functions as F

from naro_data.ontology import Ontology, load_ontology
from naro_data.pipelines.ovoo import AS_OF
from naro_data.transforms.api import Input, Output, transform_df

_ONTOLOGY = Path(__file__).resolve().parents[4] / "ontology" / "ovoo.yaml"
_TABLES = {"sensor_readings": "SensorReading", "equipment": "Equipment", "shifts": "Shift",
           "shift_assignments": "ShiftAssignment", "ground_events": "GroundEvent", "near_misses": "NearMiss"}
_SPEED_LIMIT, _DUST_LIMIT, _TEMP_LIMIT, _LONG_HOURS = 40.0, 150.0, 105.0, 11.0


def select_safe(onto: Ontology, type_name: str, df: DataFrame, *cols: str) -> DataFrame:
    """Select columns, refusing any personal column not revealable under mine_safety."""
    props = {p.column: p for p in onto.object_types[type_name].properties.values()}
    for c in cols:
        p = props[c]
        if p.personal and "mine_safety" not in p.reveal_purposes:
            raise ValueError(f"{type_name}.{c} is personal")
    return df.select(*cols)


def _out(df: DataFrame, rule: str, scope_type: str, scope_col: str, n_col: str, threshold: int,
         factor: str, rec_type: str) -> DataFrame:
    """df has scope_col, n_col, ids (array of source pks). Emit the common risk shape."""
    return df.select(
        F.lit(scope_type).alias("scope_type"), F.col(scope_col).alias("scope_id"), F.lit(rule).alias("rule"),
        F.least(F.lit(100.0), 60.0 + 10.0 * (F.col(n_col) - threshold)).alias("score"),
        F.array(F.concat(F.col(n_col).cast("string"), F.lit(" " + factor))).alias("factors"),
        F.transform("ids", lambda i: F.concat(F.lit(rec_type + ":"), i)).alias("source_records"))


def _score(t: dict[str, DataFrame], as_of: datetime, onto: Ontology) -> DataFrame:
    s = {k: select_safe(onto, typ, t[k], *cols) for k, typ, cols in [
        ("sensor_readings", "SensorReading", ["reading_id", "equipment_id", "zone_id", "metric", "value", "at"]),
        ("equipment", "Equipment", ["equipment_id", "zone_id", "kind"]),
        ("shifts", "Shift", ["shift_id", "start_at", "end_at"]),
        ("shift_assignments", "ShiftAssignment", ["assignment_id", "shift_id", "equipment_id", "hours_worked"]),
        ("ground_events", "GroundEvent", ["event_id", "zone_id", "at"]),
        ("near_misses", "NearMiss", ["report_id", "zone_id", "at"])]}
    rd = s["sensor_readings"]
    since, now = F.lit(as_of - timedelta(days=7)), F.lit(as_of)

    # OVERSPEED_CLUSTER (window: [as_of - 7d, as_of))
    sp = (rd.filter((F.col("metric") == "speed") & (F.col("value") > _SPEED_LIMIT) & (F.col("at") >= since) & (F.col("at") < now))
          .groupBy("zone_id").agg(F.count("*").alias("n"), F.collect_list("reading_id").alias("rids")).filter("n >= 4"))
    nm = (s["near_misses"].filter((F.col("at") >= since) & (F.col("at") < now))
          .groupBy("zone_id").agg(F.count("*").alias("m"), F.collect_list("report_id").alias("nids")).filter("m >= 2"))
    over = sp.join(nm, "zone_id").select(
        "zone_id", "n", F.array_union(F.transform("rids", lambda i: F.concat(F.lit("SensorReading:"), i)),
                                      F.transform("nids", lambda i: F.concat(F.lit("NearMiss:"), i))).alias("src"))
    over = over.select(F.lit("Zone").alias("scope_type"), F.col("zone_id").alias("scope_id"), F.lit("OVERSPEED_CLUSTER").alias("rule"),
                       F.least(F.lit(100.0), 60.0 + 10.0 * (F.col("n") - 4)).alias("score"),
                       F.array(F.concat(F.col("n").cast("string"), F.lit(" speed readings over 40 km/h in 7 days, 2+ near-misses"))).alias("factors"),
                       F.col("src").alias("source_records"))

    # LONG_DUTY
    ld = (s["shift_assignments"].join(s["equipment"].filter("kind = 'haul_truck'").select("equipment_id"), "equipment_id")
          .filter(F.col("hours_worked") >= _LONG_HOURS).groupBy("shift_id")
          .agg(F.count("*").alias("n"), F.collect_list("assignment_id").alias("ids")).filter("n >= 4"))
    long_duty = _out(ld, "LONG_DUTY", "Shift", "shift_id", "n", 4, "haul trucks with 11+ hours on one shift", "ShiftAssignment")

    # DUST_EXCEEDANCE: gaps-and-islands over the zone's pm10 series
    pm = rd.filter("metric = 'pm10'").withColumn("rn", F.row_number().over(Window.partitionBy("zone_id").orderBy("at")))
    ex = pm.filter(F.col("value") > _DUST_LIMIT).withColumn(
        "grp", F.col("rn") - F.row_number().over(Window.partitionBy("zone_id").orderBy("at")))
    dust = (ex.groupBy("zone_id", "grp").agg(F.count("*").alias("n"), F.collect_list("reading_id").alias("ids"))
            .filter("n >= 12").groupBy("zone_id").agg(F.max("n").alias("n"), F.flatten(F.collect_list("ids")).alias("ids")))
    dust = _out(dust, "DUST_EXCEEDANCE", "Zone", "zone_id", "n", 12, "consecutive PM10 readings above 150", "SensorReading")

    # GROUND_EVENT_WITH_CREW: crew zone = assignment.equipment -> equipment.zone (static), during the shift
    crew = (s["shift_assignments"].join(s["equipment"].select("equipment_id", "zone_id"), "equipment_id")
            .join(s["shifts"], "shift_id").filter(F.col("zone_id").isNotNull()).select("assignment_id", "zone_id", "start_at", "end_at"))
    ge = (s["ground_events"].join(crew, "zone_id").filter((F.col("at") >= F.col("start_at")) & (F.col("at") < F.col("end_at")))
          .groupBy("zone_id").agg(F.countDistinct("assignment_id").alias("n"), F.collect_set("assignment_id").alias("aids"),
                                  F.collect_set("event_id").alias("eids")))
    ge = ge.select("zone_id", "n", F.concat(F.transform("eids", lambda i: F.concat(F.lit("GroundEvent:"), i)),
                                            F.transform("aids", lambda i: F.concat(F.lit("ShiftAssignment:"), i))).alias("src"))
    ground = ge.select(F.lit("Zone").alias("scope_type"), F.col("zone_id").alias("scope_id"), F.lit("GROUND_EVENT_WITH_CREW").alias("rule"),
                       F.least(F.lit(100.0), 60.0 + 10.0 * (F.col("n") - 1)).alias("score"),
                       F.array(F.concat(F.col("n").cast("string"), F.lit(" crew assignments in the zone during a ground event"))).alias("factors"),
                       F.col("src").alias("source_records"))

    # OVERHEAT_REPEAT
    hot = (rd.filter((F.col("metric") == "engine_temp") & (F.col("value") > _TEMP_LIMIT))
           .withColumn("day", F.to_date("at"))  # day in session tz (Asia/Ulaanbaatar)
           .groupBy("equipment_id").agg(F.countDistinct("day").alias("n"), F.collect_list("reading_id").alias("ids")).filter("n >= 3"))
    heat = _out(hot, "OVERHEAT_REPEAT", "Equipment", "equipment_id", "n", 3, "separate days with engine temperature above 105 C", "SensorReading")

    allr = over.unionByName(long_duty).unionByName(dust).unionByName(ground).unionByName(heat)
    return allr.select(
        F.concat_ws(":", "rule", "scope_type", "scope_id").alias("risk_id"), "scope_type", "scope_id", "rule", "score",
        "factors", F.array_sort("source_records").alias("source_records"), F.lit(as_of).cast("timestamp").alias("computed_at"))


def score_risks(spark, as_of: datetime) -> DataFrame:
    return _score({k: spark.table(f"naro.clean.{k}") for k in _TABLES}, as_of, load_ontology(_ONTOLOGY))


@transform_df(Output("clean.safety_risks"), **{k: Input(f"clean.{k}") for k in _TABLES})
def risks(**tables):
    return _score(tables, AS_OF,  # computed_at = AS_OF keeps rows stable across runs
                  load_ontology(_ONTOLOGY))
