CREATE TABLE objects (
    object_type     text        NOT NULL,
    pk              text        NOT NULL,
    properties      jsonb       NOT NULL,
    source_snapshot bigint,
    synced_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (object_type, pk)
);

CREATE INDEX objects_properties_gin ON objects USING GIN (properties);

CREATE TABLE lineage_runs (
    run_rid   text PRIMARY KEY,
    transform text,
    inputs    jsonb,
    outputs   jsonb,
    at        timestamptz NOT NULL DEFAULT now()
);
