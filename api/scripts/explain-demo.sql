-- Evidence for the README: how the (type, lat, lng) index changes a bounding-box query.
-- Run against a scratch database:  psql "$DATABASE_URL" -f scripts/explain-demo.sql
-- Uses its own table so it never touches real data.

DROP TABLE IF EXISTS places_demo;
CREATE TABLE places_demo (LIKE places INCLUDING DEFAULTS);

-- 300k synthetic places scattered over ~1 degree x 1 degree, across the 3 types
INSERT INTO places_demo (id, type, name, lat, lng)
SELECT 'p' || g,
       (ARRAY['restaurants','hotels','attractions'])[1 + (g % 3)],
       'place ' || g,
       18.5 + random(),
       72.5 + random()
FROM generate_series(1, 300000) g;
ANALYZE places_demo;

\echo '--- BEFORE: no index (sequential scan) ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM places_demo
WHERE type = 'restaurants' AND lat BETWEEN 18.90 AND 18.95 AND lng BETWEEN 72.80 AND 72.85
ORDER BY name LIMIT 100;

CREATE INDEX places_demo_type_lat_lng_idx ON places_demo (type, lat, lng);
ANALYZE places_demo;

\echo '--- AFTER: index on (type, lat, lng) ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM places_demo
WHERE type = 'restaurants' AND lat BETWEEN 18.90 AND 18.95 AND lng BETWEEN 72.80 AND 72.85
ORDER BY name LIMIT 100;

DROP TABLE places_demo;
