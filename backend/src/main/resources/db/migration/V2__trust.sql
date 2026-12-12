-- Trust tables: users, cases, audit chain, pseudonymised subjects, AI decisions.
-- NO passwords in migrations. Set the naro_app password out of band: ALTER ROLE naro_app PASSWORD '...'.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'naro_app') THEN
    CREATE ROLE naro_app LOGIN;
  END IF;
END $$;

CREATE TABLE users (
    user_id      text PRIMARY KEY,
    display_name text NOT NULL,
    roles        text[] NOT NULL,
    worker_id    text
);

CREATE TABLE cases (
    case_id      text PRIMARY KEY,
    purpose      text NOT NULL,
    title        text NOT NULL,
    requested_by text NOT NULL,
    approved_by  text,
    status       text NOT NULL CHECK (status IN ('OPEN','APPROVED','CLOSED')),
    expires_at   timestamptz NOT NULL
);

CREATE TABLE broad_query_requests (
    request_id   text PRIMARY KEY,
    query_hash   text NOT NULL,
    object_set   jsonb NOT NULL,
    requested_by text NOT NULL,
    approved_by  text,
    status       text NOT NULL DEFAULT 'PENDING'
);

CREATE TABLE erasure_requests (
    request_id   text PRIMARY KEY,
    worker_id    text NOT NULL,
    requested_by text NOT NULL,
    approved_by  text,
    status       text NOT NULL DEFAULT 'PENDING',
    legal_hold   boolean NOT NULL DEFAULT false
);

CREATE TABLE recommendations (
    rec_id          text PRIMARY KEY,
    risk_id         text NOT NULL,
    text            text NOT NULL,
    cited           jsonb NOT NULL,
    confidence      double precision NOT NULL,
    status          text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    decided_by      text,
    decision_reason text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    decided_at      timestamptz
);

CREATE TABLE lookup_events (
    user_id   text NOT NULL,
    case_id   text,
    worker_id text NOT NULL,
    at        timestamptz NOT NULL DEFAULT now()
);

-- Per-worker pseudonym key: deleting the key makes audit_subjects rows for that worker unlinkable.
CREATE TABLE subject_keys (
    worker_id text PRIMARY KEY,
    key       bytea NOT NULL
);

CREATE TABLE audit_log (
    seq          bigserial PRIMARY KEY,
    at           timestamptz NOT NULL,
    user_id      text NOT NULL,
    action       text NOT NULL,
    purpose      text,
    case_id      text,
    object_type  text,
    result_count int NOT NULL DEFAULT 0,
    query_hash   text,
    flagged      boolean NOT NULL DEFAULT false,
    detail       jsonb,
    prev_hash    bytea NOT NULL,
    hash         bytea NOT NULL
);

CREATE TABLE audit_subjects (
    seq     bigint NOT NULL REFERENCES audit_log(seq),
    subject text NOT NULL
);
CREATE INDEX audit_subjects_subject ON audit_subjects (subject);

-- Append-only for everyone, owner and superuser included (a superuser can still DISABLE the
-- trigger; that is exactly what naro_audit_verify() and the daily anchor detect).
CREATE FUNCTION naro_audit_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION naro_audit_immutable();
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_subjects
  FOR EACH ROW EXECUTE FUNCTION naro_audit_immutable();
CREATE TRIGGER audit_immutable_truncate BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION naro_audit_immutable();
CREATE TRIGGER audit_immutable_truncate BEFORE TRUNCATE ON audit_subjects
  FOR EACH STATEMENT EXECUTE FUNCTION naro_audit_immutable();

-- CANONICAL ENTRY (must be reproduced bit-for-bit by Python verify, Task 12), 12 fields joined by '|':
--   canonical = concat_ws('|', seq::text,
--                         to_char(at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
--                         user_id, action, coalesce(purpose,''), coalesce(case_id,''),
--                         coalesce(object_type,''), result_count::text, coalesce(query_hash,''),
--                         flagged::text, coalesce(detail::text,''),
--                         subjects)
--   subjects = the entry's audit_subjects.subject values sorted ascending (byte order, COLLATE "C"),
--              joined by ',' ; empty string when none. So subject rows are inside the chain.
--   (detail is jsonb, so detail::text is Postgres' normalised form: keys sorted by length then
--    bytes, '": "' and '", "' separators)
--   hash = sha256(prev_hash || convert_to(canonical,'UTF8'));  genesis prev_hash = 32 zero bytes.
CREATE FUNCTION naro_audit_canonical(r audit_log, p_subjects text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws('|', r.seq::text,
                   to_char(r.at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
                   r.user_id, r.action, coalesce(r.purpose,''), coalesce(r.case_id,''),
                   coalesce(r.object_type,''), r.result_count::text, coalesce(r.query_hash,''),
                   r.flagged::text, coalesce(r.detail::text,''), coalesce(p_subjects,''))
$$;

-- SECURITY DEFINER, owned by the migration owner: naro_app has no INSERT on the audit tables, so the
-- only way to write is this function, which sets seq/at/prev_hash/hash itself (no forged chain rows).
-- search_path is pinned (pg_temp last, so temp tables cannot shadow) and every relation is schema-qualified.
CREATE FUNCTION naro_audit_append(
    p_user text, p_action text, p_purpose text, p_case text, p_object_type text,
    p_result_count int, p_query_hash text, p_flagged boolean, p_detail jsonb, p_subjects text[]
) RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE r public.audit_log;
BEGIN
  -- Under REPEATABLE READ the snapshot predates the lock, so we could read a stale chain head and fork.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'naro_audit_append requires read committed isolation';
  END IF;
  -- subjects are joined by ',' in the canonical entry, so they must be pseudonyms (hex), never free text
  IF EXISTS (SELECT 1 FROM unnest(coalesce(p_subjects, '{}')) s WHERE s !~ '^[0-9a-f]{64}$') THEN
    RAISE EXCEPTION 'audit subject must match ^[0-9a-f]{64}$';
  END IF;
  PERFORM pg_advisory_xact_lock(4242);   -- one writer at a time: the chain cannot fork
  r.seq := nextval('public.audit_log_seq_seq');
  r.at := clock_timestamp();
  r.user_id := p_user;  r.action := p_action;  r.purpose := p_purpose;  r.case_id := p_case;
  r.object_type := p_object_type;  r.result_count := coalesce(p_result_count, 0);
  r.query_hash := p_query_hash;  r.flagged := coalesce(p_flagged, false);  r.detail := p_detail;
  SELECT a.hash INTO r.prev_hash FROM public.audit_log a ORDER BY a.seq DESC LIMIT 1;
  r.prev_hash := coalesce(r.prev_hash, decode(repeat('00', 32), 'hex'));
  r.hash := sha256(r.prev_hash || convert_to(public.naro_audit_canonical(r,
              (SELECT string_agg(s, ',' ORDER BY s COLLATE "C") FROM unnest(coalesce(p_subjects, '{}')) s)), 'UTF8'));
  INSERT INTO public.audit_log VALUES (r.*);
  INSERT INTO public.audit_subjects (seq, subject) SELECT r.seq, s FROM unnest(coalesce(p_subjects, '{}')) s;
  RETURN r.seq;
END $$;
REVOKE EXECUTE ON FUNCTION naro_audit_append(text,text,text,text,text,int,text,boolean,jsonb,text[]) FROM PUBLIC;

-- First seq whose stored hash, link or subject set is wrong; NULL when the chain is intact.
-- Cannot see deleted trailing rows: the daily anchor covers that.
CREATE FUNCTION naro_audit_verify() RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE r audit_log; prev bytea := decode(repeat('00', 32), 'hex'); subj text;
BEGIN
  FOR r IN SELECT * FROM audit_log ORDER BY seq LOOP
    SELECT string_agg(s.subject, ',' ORDER BY s.subject COLLATE "C") INTO subj FROM audit_subjects s WHERE s.seq = r.seq;
    IF r.prev_hash IS DISTINCT FROM prev
       OR r.hash IS DISTINCT FROM sha256(r.prev_hash || convert_to(naro_audit_canonical(r, subj), 'UTF8')) THEN
      RETURN r.seq;
    END IF;
    prev := r.hash;
  END LOOP;
  RETURN NULL;
END $$;

-- Grants.
-- Audit tables: SELECT only; writes go through naro_audit_append (SECURITY DEFINER).
GRANT SELECT ON audit_log, audit_subjects TO naro_app;
GRANT EXECUTE ON FUNCTION naro_audit_append(text,text,text,text,text,int,text,boolean,jsonb,text[]) TO naro_app;
GRANT SELECT, INSERT, DELETE ON subject_keys TO naro_app;      -- DELETE = erasure by key destruction
GRANT SELECT ON users, objects, lineage_runs TO naro_app;
GRANT SELECT, INSERT, UPDATE ON cases, broad_query_requests, erasure_requests, recommendations TO naro_app;
GRANT SELECT, INSERT ON lookup_events TO naro_app;
