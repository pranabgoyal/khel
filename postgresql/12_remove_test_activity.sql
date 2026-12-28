-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 12_remove_test_activity.sql : Remove the optional test users and reviews
-- ---------------------------------------------------------------------
-- Deletes only the accounts created by 11_test_activity.sql. Their
-- favourites and reviews disappear automatically through ON DELETE CASCADE.
-- =====================================================================

BEGIN;

DELETE FROM app_user AS u
USING (VALUES ('test_user_1','TestOnly#2026a'),
              ('test_user_2','TestOnly#2026b'),
              ('test_user_3','TestOnly#2026c')) AS demo(name, password)
WHERE u.username = demo.name
  AND u.email = demo.name || '@example.com'
  AND u.user_id = fn_verify_login(demo.name, demo.password)
RETURNING u.user_id, u.username;

COMMIT;

SELECT (SELECT COUNT(*) FROM app_user) AS users_left,
       (SELECT COUNT(*) FROM favorite) AS favorites_left,
       (SELECT COUNT(*) FROM review)   AS reviews_left;
