import json
from typing import Protocol


class LineageStore(Protocol):
    def record(self, run_rid: str, transform: str, inputs: list[str], outputs: list[str]) -> None: ...


class InMemoryLineageStore:
    def __init__(self):
        self.runs: dict[str, dict] = {}

    def record(self, run_rid, transform, inputs, outputs):
        self.runs[run_rid] = {"transform": transform, "inputs": inputs, "outputs": outputs}


class PostgresLineageStore:
    """Writes lineage_runs (created by Task 6 V1); tested there."""

    def __init__(self, dsn: str):
        self.dsn = dsn

    def record(self, run_rid, transform, inputs, outputs):
        import psycopg

        with psycopg.connect(self.dsn) as c:
            c.execute(
                "INSERT INTO lineage_runs (run_rid, transform, inputs, outputs, at) VALUES (%s, %s, %s::jsonb, %s::jsonb, now())",
                (run_rid, transform, json.dumps(inputs), json.dumps(outputs)),
            )
