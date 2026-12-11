import re
from dataclasses import dataclass

PURPOSES = "naro.allowed-purposes"
PERSONAL = "naro.personal-columns"


@dataclass(frozen=True)
class Tags:
    allowed_purposes: list[str]
    personal_columns: list[str]


_SAFE = re.compile(r"^[A-Za-z0-9_.-]+$")


def tag_props(allowed_purposes: list[str], personal_columns: list[str]) -> dict[str, str]:
    for v in [*allowed_purposes, *personal_columns]:
        if not _SAFE.fullmatch(v):
            raise ValueError(f"invalid tag value: {v!r}")
    return {PURPOSES: ",".join(allowed_purposes), PERSONAL: ",".join(personal_columns)}


def write_tags(spark, table: str, allowed_purposes: list[str], personal_columns: list[str]) -> None:
    props = ", ".join(f"'{k}'='{v}'" for k, v in tag_props(allowed_purposes, personal_columns).items())
    spark.sql(f"ALTER TABLE {table} SET TBLPROPERTIES ({props})")


def read_tags(spark, table: str) -> Tags:
    props = {r["key"]: r["value"] for r in spark.sql(f"SHOW TBLPROPERTIES {table}").collect()}
    split = lambda s: [x for x in s.split(",") if x]  # noqa: E731
    return Tags(split(props.get(PURPOSES, "")), split(props.get(PERSONAL, "")))
