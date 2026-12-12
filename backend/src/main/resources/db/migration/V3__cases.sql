-- Case close time and broad-query request metadata.
ALTER TABLE cases ADD COLUMN closed_at timestamptz;
ALTER TABLE broad_query_requests ADD COLUMN reason text;
ALTER TABLE broad_query_requests ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
