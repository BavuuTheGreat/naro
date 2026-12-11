from dataclasses import dataclass

PURPOSES = "naro.allowed-purposes"
PERSONAL = "naro.personal-columns"


@dataclass(frozen=True)
class Tags:
    allowed_purposes: list[str]
    personal_columns: list[str]


def write_tags(spark, table: str, allowed_purposes: list[str], personal_columns: list[str]) -> None:
    spark.sql(
        f"ALTER TABLE {table} SET TBLPROPERTIES ('{PURPOSES}'='{','.join(allowed_purposes)}', "
        f"'{PERSONAL}'='{','.join(personal_columns)}')"
    )


def read_tags(spark, table: str) -> Tags:
    props = {r["key"]: r["value"] for r in spark.sql(f"SHOW TBLPROPERTIES {table}").collect()}
    split = lambda s: [x for x in s.split(",") if x]  # noqa: E731
    return Tags(split(props.get(PURPOSES, "")), split(props.get(PERSONAL, "")))
