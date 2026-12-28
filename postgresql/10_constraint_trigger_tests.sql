-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 10_constraint_trigger_tests.sql : Automated tests for integrity rules
-- ---------------------------------------------------------------------
-- Tries 40 good and bad operations and reports PASS / FAIL for each in ONE
-- result table. Every test is undone automatically, so the data is
-- unchanged afterwards. Run as the database owner (e.g. postgres), after
-- 01-06 have been run.
--
-- How it works: pg_temp.run_test() runs the statement inside a
-- sub-transaction and then deliberately rolls it back.
--   expect = 'ERROR'      -> PASS if the database rejects the statement
--   expect = 'OK'         -> PASS if the statement is accepted
--   expect = other text   -> PASS if the statement returns exactly that value
--   run_as                -> optional role to run the statement as
-- =====================================================================

CREATE OR REPLACE FUNCTION pg_temp.run_test(
    p_setup  TEXT[],      -- statements run first (as the current user)
    p_sql    TEXT,        -- the statement under test
    p_expect TEXT,
    p_run_as TEXT DEFAULT NULL
)
RETURNS TABLE (actual TEXT, result TEXT)
LANGUAGE plpgsql AS
$fn$
DECLARE
    v_stmt   TEXT;
    v_value  TEXT;
BEGIN
    BEGIN
        FOREACH v_stmt IN ARRAY COALESCE(p_setup, ARRAY[]::TEXT[]) LOOP
            EXECUTE v_stmt;
        END LOOP;

        IF p_run_as IS NOT NULL THEN
            EXECUTE format('SET LOCAL ROLE %I', p_run_as);
        END IF;

        IF p_expect IN ('OK', 'ERROR') THEN
            EXECUTE p_sql;
            v_value := 'accepted';
        ELSE
            EXECUTE p_sql INTO v_value;
        END IF;

        -- Undo everything this test did
        RAISE EXCEPTION USING ERRCODE = 'TT000', MESSAGE = COALESCE(v_value, 'NULL');
    EXCEPTION
        WHEN SQLSTATE 'TT000' THEN
            actual := SQLERRM;
            result := CASE
                          WHEN p_expect = 'ERROR'  THEN 'FAIL'
                          WHEN p_expect = 'OK'     THEN 'PASS'
                          WHEN SQLERRM = p_expect  THEN 'PASS'
                          ELSE 'FAIL'
                      END;
        WHEN OTHERS THEN
            actual := 'rejected: ' || SQLERRM;
            result := CASE WHEN p_expect = 'ERROR' THEN 'PASS' ELSE 'FAIL' END;
    END;
    RETURN NEXT;
END;
$fn$;

-- Reusable setup: a throw-away user, and a review by that user
CREATE TEMP TABLE IF NOT EXISTS fixtures (name TEXT PRIMARY KEY, stmt TEXT);
TRUNCATE fixtures;
INSERT INTO fixtures VALUES
    ('user',   $s$SELECT fn_register_user('zz_test_user', 'zz_test_user@example.com', 'Correct#Horse9')$s$),
    ('review', $s$INSERT INTO review (user_id, game_id, rating, review_text)
                  SELECT user_id, 1003, 4, 'Test review' FROM app_user WHERE username = 'zz_test_user'$s$),
    ('approve', $s$UPDATE review SET status = 'approved'
                   WHERE user_id = (SELECT user_id FROM app_user WHERE username = 'zz_test_user')$s$);

WITH tests (test_no, area, test_name, setup, sql, expect, run_as) AS (VALUES
-- ---------------- PRIMARY KEY / UNIQUE / NOT NULL / CHECK ----------------
( 1, 'Constraint', 'PK: duplicate game_id rejected', NULL::TEXT[],
  $$INSERT INTO game (game_id, game_name, description, environment) VALUES (1001, 'X', 'x', 'Outdoor')$$, 'ERROR', NULL::TEXT),
( 2, 'Constraint', 'UNIQUE: duplicate game name rejected', NULL,
  $$INSERT INTO game (game_name, description, environment) VALUES ('Kabaddi', 'x', 'Outdoor')$$, 'ERROR', NULL),
( 3, 'Constraint', 'UNIQUE index: same name in other case rejected', NULL,
  $$INSERT INTO game (game_name, description, environment) VALUES ('kabaddi', 'x', 'Outdoor')$$, 'ERROR', NULL),
( 4, 'Constraint', 'CHECK: environment must be Indoor/Outdoor/Both', NULL,
  $$INSERT INTO game (game_name, description, environment) VALUES ('Test game', 'x', 'Underwater')$$, 'ERROR', NULL),
( 5, 'Constraint', 'NOT NULL: description required', NULL,
  $$INSERT INTO game (game_name, environment) VALUES ('Test game', 'Outdoor')$$, 'ERROR', NULL),
( 6, 'Constraint', 'CHECK: min_players must be >= 1', NULL,
  $$INSERT INTO game (game_name, description, environment, min_players) VALUES ('Test game', 'x', 'Outdoor', 0)$$, 'ERROR', NULL),
( 7, 'Constraint', 'Valid new game accepted', NULL,
  $$INSERT INTO game (game_name, description, environment, min_players) VALUES ('Test game', 'x', 'Outdoor', 2)$$, 'OK', NULL),
( 8, 'Constraint', 'Composite PK: duplicate game-category link rejected', NULL,
  $$INSERT INTO game_category VALUES (1003, 4)$$, 'ERROR', NULL),
( 9, 'Constraint', 'CHECK: ruleset max_players >= min_players', NULL,
  $$INSERT INTO ruleset (game_id, ruleset_name, setup_instructions, winning_condition, min_players, max_players)
    VALUES (1003, 'Bad range', 'x', 'x', 10, 4)$$, 'ERROR', NULL),
(10, 'Constraint', 'CHECK: equipment quantity must be > 0', NULL,
  $$INSERT INTO game_equipment (game_id, equipment_id, quantity) VALUES (1003, 9001, 0)$$, 'ERROR', NULL),
(11, 'Constraint', 'CHECK: region_type must be State/UT/Cultural Region', NULL,
  $$INSERT INTO region (region_name, region_type) VALUES ('Test region', 'Planet')$$, 'ERROR', NULL),
(12, 'Constraint', 'CHECK: e-mail must look like an e-mail', NULL,
  $$INSERT INTO app_user (username, email, password_hash) VALUES ('test_u', 'not-an-email', repeat('x', 60))$$, 'ERROR', NULL),
(13, 'Constraint', 'CHECK: plain-text password cannot be stored', NULL,
  $$INSERT INTO app_user (username, email, password_hash) VALUES ('test_u', 'test_u@example.com', 'secret123')$$, 'ERROR', NULL),
(14, 'Constraint', 'CHECK: rating must be 1-5', ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user')],
  $$INSERT INTO review (user_id, game_id, rating) SELECT user_id, 1003, 6 FROM app_user WHERE username = 'zz_test_user'$$, 'ERROR', NULL),
(15, 'Constraint', 'UNIQUE: one review per user per game',
  ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user'), (SELECT stmt FROM fixtures WHERE name = 'review')],
  $$INSERT INTO review (user_id, game_id, rating) SELECT user_id, 1003, 3 FROM app_user WHERE username = 'zz_test_user'$$, 'ERROR', NULL),
-- ---------------- FOREIGN KEYS ----------------
(16, 'Foreign key', 'FK: link to a non-existent region rejected', NULL,
  $$INSERT INTO game_region (game_id, region_id, association_type) VALUES (1003, 999, 'x')$$, 'ERROR', NULL),
(17, 'Foreign key', 'FK: alias for a non-existent game rejected', NULL,
  $$INSERT INTO game_alias (game_id, alias_name) VALUES (9999, 'Nothing')$$, 'ERROR', NULL),
(18, 'Foreign key', 'RESTRICT: region in use cannot be deleted', NULL,
  $$DELETE FROM region WHERE region_name = 'Punjab'$$, 'ERROR', NULL),
(19, 'Foreign key', 'RESTRICT: source in use cannot be deleted', NULL,
  $$DELETE FROM source WHERE source_id = 1$$, 'ERROR', NULL),
(20, 'Foreign key', 'CASCADE: deleting a game removes its aliases',
  ARRAY[$$DELETE FROM game WHERE game_id = 1008$$],
  $$SELECT COUNT(*)::TEXT FROM game_alias WHERE game_id = 1008$$, '0', NULL),
-- ---------------- TRIGGERS ----------------
(21, 'Trigger', 'Alias equal to a main game name rejected', NULL,
  $$INSERT INTO game_alias (game_id, alias_name, language) VALUES (1004, 'Kabaddi', 'Test')$$, 'ERROR', NULL),
(22, 'Trigger', 'New game named like an existing alias rejected (Pithoo)', NULL,
  $$INSERT INTO game (game_name, description, environment) VALUES ('Pithoo', 'x', 'Outdoor')$$, 'ERROR', NULL),
(23, 'Trigger', 'created_at cannot be changed by UPDATE', NULL,
  $$UPDATE game SET created_at = '2000-01-01' WHERE game_id = 1003 RETURNING created_at::TEXT$$, '2026-11-18 12:00:00', NULL),
(24, 'Trigger', 'New review is forced to pending', ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user')],
  $$INSERT INTO review (user_id, game_id, rating, status)
    SELECT user_id, 1003, 5, 'approved' FROM app_user WHERE username = 'zz_test_user' RETURNING status$$, 'pending', NULL),
(25, 'Trigger', 'Edited approved review goes back to pending',
  ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user'), (SELECT stmt FROM fixtures WHERE name = 'review'),
        (SELECT stmt FROM fixtures WHERE name = 'approve')],
  $$UPDATE review SET rating = 2
    WHERE user_id = (SELECT user_id FROM app_user WHERE username = 'zz_test_user') RETURNING status$$, 'pending', NULL),
(26, 'Trigger', 'Username trimmed and e-mail lower-cased', NULL,
  $$INSERT INTO app_user (username, email, password_hash)
    VALUES ('  test_trim ', '  MiXeD@Example.COM ', repeat('x', 60))
    RETURNING username || ' | ' || email$$, 'test_trim | mixed@example.com', NULL),
(27, 'Trigger', 'Verified ruleset needs a supporting source',
  ARRAY[$$INSERT INTO game (game_id, game_name, description, environment) VALUES (8888, 'Test unsourced game', 'x', 'Outdoor')$$],
  $$INSERT INTO ruleset (game_id, ruleset_name, setup_instructions, winning_condition, is_verified)
    VALUES (8888, 'Test rules', 'x', 'x', TRUE)$$, 'ERROR', NULL),
(28, 'Trigger', 'Unverified ruleset without a source is allowed',
  ARRAY[$$INSERT INTO game (game_id, game_name, description, environment) VALUES (8888, 'Test unsourced game', 'x', 'Outdoor')$$],
  $$INSERT INTO ruleset (game_id, ruleset_name, setup_instructions, winning_condition, is_verified)
    VALUES (8888, 'Test rules', 'x', 'x', FALSE)$$, 'OK', NULL),
-- ---------------- FUNCTIONS / PROCEDURES ----------------
(29, 'Function', 'Password is stored as a bcrypt hash, not plain text',
  ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user')],
  $$SELECT (password_hash <> 'Correct#Horse9' AND password_hash LIKE '$2a$%')::TEXT
    FROM app_user WHERE username = 'zz_test_user'$$, 'true', NULL),
(30, 'Function', 'Login succeeds with the right password',
  ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user')],
  $$SELECT (fn_verify_login('zz_test_user', 'Correct#Horse9') IS NOT NULL)::TEXT$$, 'true', NULL),
(31, 'Function', 'Login fails with a wrong password',
  ARRAY[(SELECT stmt FROM fixtures WHERE name = 'user')],
  $$SELECT (fn_verify_login('zz_test_user', 'wrong-password') IS NOT NULL)::TEXT$$, 'false', NULL),
(32, 'Function', 'Passwords shorter than 8 characters rejected', NULL,
  $$SELECT fn_register_user('test_short', 'short@example.com', 'abc')$$, 'ERROR', NULL),
(33, 'Procedure', 'sp_add_game is all-or-nothing on a bad region',
  ARRAY[$q$DO $d$ DECLARE v INTEGER; BEGIN
            CALL sp_add_game('Test atomic', 'x', 'Outdoor', 2, ARRAY['Outdoor Game'], ARRAY['Atlantis'], v);
          EXCEPTION WHEN OTHERS THEN NULL; END $d$$q$],
  $$SELECT COUNT(*)::TEXT FROM game WHERE game_name = 'Test atomic'$$, '0', NULL),
-- ---------------- SECURITY (roles and permissions) ----------------
(34, 'Security', 'readonly CAN read games', NULL,
  $$SELECT COUNT(*) FROM game$$, 'OK', 'bharat_readonly'),
(35, 'Security', 'readonly CAN read the popularity report view', NULL,
  $$SELECT COUNT(*) FROM vw_game_popularity$$, 'OK', 'bharat_readonly'),
(36, 'Security', 'readonly CANNOT read user accounts', NULL,
  $$SELECT COUNT(*) FROM app_user$$, 'ERROR', 'bharat_readonly'),
(37, 'Security', 'readonly CANNOT modify games', NULL,
  $$UPDATE game SET description = 'x' WHERE game_id = 1001$$, 'ERROR', 'bharat_readonly'),
(38, 'Security', 'app CANNOT read password hashes', NULL,
  $$SELECT password_hash FROM app_user$$, 'ERROR', 'bharat_app'),
(39, 'Security', 'app CANNOT approve reviews (no UPDATE on status)', NULL,
  $$UPDATE review SET status = 'approved'$$, 'ERROR', 'bharat_app'),
(40, 'Security', 'app CAN register users through the function', NULL,
  $$SELECT fn_register_user('zz_app_user', 'zz_app_user@example.com', 'Another#Pass1')$$, 'OK', 'bharat_app')
)
SELECT t.test_no, t.area, t.test_name, t.expect AS expected, r.actual, r.result
FROM tests t
CROSS JOIN LATERAL pg_temp.run_test(t.setup, t.sql, t.expect, t.run_as) r
ORDER BY t.test_no;
