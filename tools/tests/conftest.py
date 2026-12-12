import os
import uuid
from pathlib import Path

import psycopg
import pytest
from psycopg.conninfo import conninfo_to_dict, make_conninfo

os.environ.setdefault("JAVA_HOME", "/opt/homebrew/opt/openjdk@21")

from naro_data.catalog import spark_session  # noqa: E402

MIGRATIONS = Path(__file__).resolve().parents[2] / "backend" / "src" / "main" / "resources" / "db" / "migration"
BASE_DSN = os.environ.get("NARO_PG_DSN")
KEY = b"k" * 32


@pytest.fixture(scope="session")
def dsn():
    """Fresh throwaway database with every migration applied; the main DB is never touched."""
    if not BASE_DSN:
        pytest.skip("NARO_PG_DSN unset (run `make up`)")
    name = "naro_tools_test_" + uuid.uuid4().hex[:8]
    with psycopg.connect(BASE_DSN, autocommit=True) as c:
        c.execute(f'CREATE DATABASE "{name}"')
    test_dsn = make_conninfo(**{**conninfo_to_dict(BASE_DSN), "dbname": name})
    with psycopg.connect(test_dsn, autocommit=True) as c:
        for f in sorted(MIGRATIONS.glob("V*__*.sql"), key=lambda p: int(p.name[1:].split("__")[0])):
            c.execute(f.read_text())
    yield test_dsn
    with psycopg.connect(BASE_DSN, autocommit=True) as c:
        c.execute(f'DROP DATABASE "{name}" WITH (FORCE)')


@pytest.fixture(scope="session")
def spark(tmp_path_factory):
    s = spark_session("local", str(tmp_path_factory.mktemp("wh")))
    yield s
    s.stop()


@pytest.fixture(scope="session")
def warehouse(spark):
    return spark.conf.get("spark.sql.catalog.naro.warehouse")


def _namespace(spark, prefix):
    n = prefix + uuid.uuid4().hex[:8]  # unique per session; dropped at the end
    spark.sql(f"CREATE NAMESPACE naro.{n}")
    yield n
    for t in spark.sql(f"SHOW TABLES IN naro.{n}").collect():
        spark.sql(f"DROP TABLE naro.{n}.{t.tableName} PURGE")
    spark.sql(f"DROP NAMESPACE naro.{n}")


@pytest.fixture(scope="session")
def ns(spark):
    yield from _namespace(spark, "t_")


@pytest.fixture(scope="session")
def rns(spark):
    yield from _namespace(spark, "r_")


@pytest.fixture
def conn(dsn):
    with psycopg.connect(dsn, autocommit=True) as c:
        yield c
