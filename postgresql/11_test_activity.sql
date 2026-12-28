-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 11_test_activity.sql : OPTIONAL controlled test data for users/reviews
-- ---------------------------------------------------------------------
-- The researched dataset deliberately has no users, favourites or reviews
-- (no invented ratings). For a demo of the popularity reports, this script
-- adds clearly-labelled TEST accounts and TEST reviews:
--   * usernames start with  test_user_
--   * e-mails use the reserved domain example.com
--   * every review text starts with  [TEST]
-- Remove them at any time with 12_remove_test_activity.sql.
-- Re-runnable: earlier test accounts are removed first.
-- =====================================================================

BEGIN;

-- Start clean (CASCADE on the foreign keys removes their favourites/reviews)
DELETE FROM app_user AS u
USING (VALUES ('test_user_1','TestOnly#2026a'),
              ('test_user_2','TestOnly#2026b'),
              ('test_user_3','TestOnly#2026c')) AS demo(name, password)
WHERE u.username = demo.name
  AND u.email = demo.name || '@example.com'
  AND u.user_id = fn_verify_login(demo.name, demo.password);

-- 1. Register test users through the secure function (passwords are hashed)
SELECT fn_register_user('test_user_1', 'test_user_1@example.com', 'TestOnly#2026a') AS new_user_id
UNION ALL
SELECT fn_register_user('test_user_2', 'test_user_2@example.com', 'TestOnly#2026b')
UNION ALL
SELECT fn_register_user('test_user_3', 'test_user_3@example.com', 'TestOnly#2026c');

-- 2. Favourites
INSERT INTO favorite (user_id, game_id)
SELECT u.user_id, g.game_id
FROM (VALUES
        ('test_user_1', 'Kabaddi'), ('test_user_1', 'Kho Kho'), ('test_user_1', 'Chauka Bara'),
        ('test_user_2', 'Kabaddi'), ('test_user_2', 'Pallankuzhi'),
        ('test_user_3', 'Gilli Danda'), ('test_user_3', 'Kabaddi'), ('test_user_3', 'Adu Puli Attam')
     ) AS f(username, game_name)
JOIN app_user u ON u.username  = f.username
JOIN game g     ON g.game_name = f.game_name;

-- 3. Reviews - the trigger stores every one of them as 'pending'
INSERT INTO review (user_id, game_id, rating, review_text)
SELECT u.user_id, g.game_id, v.rating, v.review_text
FROM (VALUES
        ('test_user_1', 'Kabaddi',        5, '[TEST] Sample review for demonstration.'),
        ('test_user_2', 'Kabaddi',        4, '[TEST] Sample review for demonstration.'),
        ('test_user_3', 'Kabaddi',        5, '[TEST] Sample review for demonstration.'),
        ('test_user_1', 'Chauka Bara',    4, '[TEST] Sample review for demonstration.'),
        ('test_user_3', 'Chauka Bara',    3, '[TEST] Sample review for demonstration.'),
        ('test_user_2', 'Pallankuzhi',    5, '[TEST] Sample review for demonstration.'),
        ('test_user_3', 'Gilli Danda',    4, '[TEST] Sample review for demonstration.'),
        ('test_user_1', 'Kho Kho',        2, '[TEST] Sample review for demonstration.'),
        ('test_user_3', 'Adu Puli Attam', 1, '[TEST] Sample review - will be rejected in moderation.')
     ) AS v(username, game_name, rating, review_text)
JOIN app_user u ON u.username  = v.username
JOIN game g     ON g.game_name = v.game_name;

-- 4. Moderation: approve all test reviews except the one marked for rejection
UPDATE review AS r
SET status = CASE WHEN r.review_text LIKE '%rejected%' THEN 'rejected' ELSE 'approved' END
FROM app_user AS u
WHERE r.user_id = u.user_id
  AND u.username IN ('test_user_1','test_user_2','test_user_3')
  AND u.email = u.username || '@example.com'
  AND r.review_text LIKE '[TEST]%';

COMMIT;

-- 5. Result: popularity from APPROVED reviews only
--    (Adu Puli Attam's rejected 1-star review is not counted)
SELECT game_name, approved_reviews, avg_rating, favorite_count
FROM vw_game_popularity
WHERE approved_reviews > 0 OR favorite_count > 0
ORDER BY avg_rating DESC NULLS LAST, approved_reviews DESC, game_name;
