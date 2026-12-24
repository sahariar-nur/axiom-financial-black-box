SET ROLE axiom_owner;

-- Shared, database-backed fixed-window counters. The table is reachable only
-- through the SECURITY DEFINER function below, so all application instances
-- share the same atomic counter without exposing it through workspace RLS.
CREATE TABLE axiom.rate_limit_buckets (
  bucket_key text PRIMARY KEY CHECK (length(bucket_key) BETWEEN 1 AND 128),
  window_started_at timestamptz NOT NULL,
  hit_count integer NOT NULL CHECK (hit_count >= 0),
  expires_at timestamptz NOT NULL
);

CREATE OR REPLACE FUNCTION axiom.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
) RETURNS TABLE(allowed boolean, retry_after_seconds integer, remaining integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = axiom, pg_catalog
AS $$
DECLARE
  now_at timestamptz := clock_timestamp();
  bucket axiom.rate_limit_buckets%ROWTYPE;
  retry_seconds integer;
BEGIN
  IF length(p_bucket_key) NOT BETWEEN 1 AND 128 OR p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid rate limit arguments' USING ERRCODE = '22023';
  END IF;

  INSERT INTO axiom.rate_limit_buckets(bucket_key, window_started_at, hit_count, expires_at)
  VALUES (p_bucket_key, now_at, 0, now_at + make_interval(secs => p_window_seconds))
  ON CONFLICT (bucket_key) DO NOTHING;

  SELECT * INTO bucket
  FROM axiom.rate_limit_buckets
  WHERE bucket_key = p_bucket_key
  FOR UPDATE;

  IF bucket.expires_at <= now_at THEN
    UPDATE axiom.rate_limit_buckets
    SET window_started_at = now_at,
        hit_count = 1,
        expires_at = now_at + make_interval(secs => p_window_seconds)
    WHERE bucket_key = p_bucket_key;
    RETURN QUERY SELECT true, 0, p_limit - 1;
    RETURN;
  END IF;

  IF bucket.hit_count >= p_limit THEN
    retry_seconds := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (bucket.expires_at - now_at)))::integer);
    RETURN QUERY SELECT false, retry_seconds, 0;
    RETURN;
  END IF;

  UPDATE axiom.rate_limit_buckets
  SET hit_count = hit_count + 1
  WHERE bucket_key = p_bucket_key;
  RETURN QUERY SELECT true, 0, p_limit - bucket.hit_count - 1;
END;
$$;

REVOKE ALL ON axiom.rate_limit_buckets FROM PUBLIC, axiom_app;
REVOKE ALL ON FUNCTION axiom.consume_rate_limit(text, integer, integer) FROM PUBLIC, axiom_app;
GRANT EXECUTE ON FUNCTION axiom.consume_rate_limit(text, integer, integer) TO axiom_app;
RESET ROLE;
