import os
from typing import Literal

from pyspark.sql import SparkSession

ICEBERG = "org.apache.iceberg:iceberg-spark-runtime-4.0_2.13:1.10.1"
AWS_BUNDLE = "org.apache.iceberg:iceberg-aws-bundle:1.10.1"


def spark_session(mode: Literal["local", "rest"], warehouse: str) -> SparkSession:
    """Catalog `naro`. local: Hadoop catalog at `warehouse` dir (tests). rest: Iceberg REST + MinIO."""
    if mode == "rest":
        for var in ("MINIO_ROOT_USER", "MINIO_ROOT_PASSWORD"):
            if not os.environ.get(var):
                raise RuntimeError(f"rest mode needs env {var}")
    os.environ.setdefault("JAVA_HOME", "/opt/homebrew/opt/openjdk@21")
    b = (
        SparkSession.builder.appName("naro")
        .config("spark.jars.packages", ICEBERG + ("," + AWS_BUNDLE if mode == "rest" else ""))
        .config("spark.sql.extensions", "org.apache.iceberg.spark.extensions.IcebergSparkSessionExtensions")
        .config("spark.sql.catalog.naro", "org.apache.iceberg.spark.SparkCatalog")
        .config("spark.ui.enabled", "false")
        .config("spark.sql.shuffle.partitions", "2")
        .config("spark.sql.session.timeZone", "Asia/Ulaanbaatar")  # day bucketing must not depend on the JVM default
    )
    if mode == "local":
        b = b.master("local[2]").config("spark.driver.host", "127.0.0.1").config("spark.driver.bindAddress", "127.0.0.1")
        b = b.config("spark.sql.catalog.naro.type", "hadoop").config("spark.sql.catalog.naro.warehouse", warehouse)
    else:
        b = (
            b.config("spark.sql.catalog.naro.type", "rest")
            .config("spark.sql.catalog.naro.uri", os.environ.get("ICEBERG_REST_URI", "http://127.0.0.1:8181"))
            .config("spark.sql.catalog.naro.warehouse", warehouse)
            .config("spark.sql.catalog.naro.io-impl", "org.apache.iceberg.aws.s3.S3FileIO")
            .config("spark.sql.catalog.naro.s3.endpoint", os.environ.get("S3_ENDPOINT", "http://127.0.0.1:9000"))
            .config("spark.sql.catalog.naro.s3.path-style-access", "true")
            .config("spark.sql.catalog.naro.s3.access-key-id", os.environ["MINIO_ROOT_USER"])
            .config("spark.sql.catalog.naro.s3.secret-access-key", os.environ["MINIO_ROOT_PASSWORD"])
            .config("spark.sql.catalog.naro.client.region", "us-east-1")
        )
    return b.getOrCreate()
