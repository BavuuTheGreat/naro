import os

import pytest

os.environ.setdefault("JAVA_HOME", "/opt/homebrew/opt/openjdk@21")

from naro_data.catalog import spark_session  # noqa: E402


@pytest.fixture(scope="session")
def spark(tmp_path_factory):
    s = spark_session("local", str(tmp_path_factory.mktemp("wh")))
    yield s
    s.stop()
