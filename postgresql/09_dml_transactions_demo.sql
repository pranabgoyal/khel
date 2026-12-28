-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 09_dml_transactions_demo.sql : DDL, DML and transaction demonstrations
-- ---------------------------------------------------------------------
-- Every demo ends in ROLLBACK (or catches its own error), so this file
-- leaves the data exactly as it found it. Safe to run any number of times.
-- Rows named 'Demo ...' are placeholders used only to show the mechanics;
-- they are never committed.
--
-- In pgAdmin: select one numbered block (BEGIN ... ROLLBACK) and press F5,
-- then read the Data Output / Messages tabs.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. DDL - ALTER, CREATE and DROP inside a transaction
--    PostgreSQL DDL is transactional: ROLLBACK undoes table changes too.
-- ---------------------------------------------------------------------
BEGIN;

ALTER TABLE game ADD COLUMN max_players SMALLINT;
ALTER TABLE game ADD CONSTRAINT ck_demo_max_players
    CHECK (max_players IS NULL OR max_players >= min_players);
ALTER TABLE game RENAME COLUMN max_players TO max_players_demo;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'game' AND column_name LIKE 'max_players%';   -- 1 row: the column exists

CREATE TABLE demo_scratch (id INTEGER PRIMARY KEY, note TEXT);
DROP TABLE demo_scratch;

ROLLBACK;

SELECT COUNT(*) AS demo_columns_left
FROM information_schema.columns
WHERE table_name = 'game' AND column_name LIKE 'max_players%';   -- 0: the ALTER was undone


-- ---------------------------------------------------------------------
-- 2. INSERT - the example from the project brief
--    Gilli Danda already exists, so a plain INSERT would violate uq_game_name.
--    ON CONFLICT DO NOTHING turns that into a safe "insert if new".
-- ---------------------------------------------------------------------
BEGIN;
INSERT INTO game (game_name, description, environment)
VALUES ('Gilli Danda', 'A traditional outdoor game played using two sticks.', 'Outdoor')
ON CONFLICT DO NOTHING;                                           -- INSERT 0 0
ROLLBACK; -- Do not restore a game that was intentionally removed.


-- ---------------------------------------------------------------------
-- 3. TRANSACTION - add a game and its links as one unit, then undo it
-- ---------------------------------------------------------------------
BEGIN;

INSERT INTO game (game_name, description, environment, min_players)
VALUES ('Demo Game (transaction test)',
        'Placeholder row used only to demonstrate a transaction.', 'Outdoor', 2)
RETURNING game_id, game_name, created_at;                         -- new ID comes from the identity sequence

INSERT INTO game_category (game_id, category_id)
SELECT g.game_id, c.category_id
FROM game g, category c
WHERE g.game_name = 'Demo Game (transaction test)'
  AND c.category_name IN ('Outdoor Game', 'Group Game');

INSERT INTO game_region (game_id, region_id, association_type)
SELECT g.game_id, r.region_id, 'Demo association'
FROM game g, region r
WHERE g.game_name = 'Demo Game (transaction test)' AND r.region_name = 'Punjab';

SELECT game_name, categories, regions
FROM vw_game_overview
WHERE game_name = 'Demo Game (transaction test)';                 -- visible inside the transaction

ROLLBACK;

SELECT COUNT(*) AS demo_games_after_rollback
FROM game WHERE game_name LIKE 'Demo Game%';                      -- 0

-- Viva point: the game_id handed out above is NOT given back on ROLLBACK.
-- Sequences are non-transactional (so concurrent sessions never wait on each
-- other), which is why gaps in ID numbers are normal and harmless.


-- ---------------------------------------------------------------------
-- 4. UPDATE - and the trigger that protects created_at
-- ---------------------------------------------------------------------
BEGIN;

SELECT game_name, created_at FROM game WHERE game_name = 'Kabaddi';

UPDATE game
SET created_at  = TIMESTAMP '2000-01-01 00:00',                    -- trigger silently restores the old value
    description = description || ' [edited in demo]'
WHERE game_name = 'Kabaddi'
RETURNING game_name, created_at, right(description, 20) AS description_end;

ROLLBACK;


-- ---------------------------------------------------------------------
-- 5. DELETE with ON DELETE CASCADE
--    Deleting a game removes its aliases, rulesets and link rows automatically.
-- ---------------------------------------------------------------------
BEGIN;

SELECT 'before delete' AS moment,
       (SELECT COUNT(*) FROM game_alias     WHERE game_id = 1008) AS aliases,
       (SELECT COUNT(*) FROM ruleset        WHERE game_id = 1008) AS rulesets,
       (SELECT COUNT(*) FROM game_region    WHERE game_id = 1008) AS region_links,
       (SELECT COUNT(*) FROM game_equipment WHERE game_id = 1008) AS equipment_links;

DELETE FROM game WHERE game_name = 'Kokla Chappaki';               -- game_id 1008

SELECT 'after delete' AS moment,
       (SELECT COUNT(*) FROM game_alias     WHERE game_id = 1008) AS aliases,
       (SELECT COUNT(*) FROM ruleset        WHERE game_id = 1008) AS rulesets,
       (SELECT COUNT(*) FROM game_region    WHERE game_id = 1008) AS region_links,
       (SELECT COUNT(*) FROM game_equipment WHERE game_id = 1008) AS equipment_links;

ROLLBACK;


-- ---------------------------------------------------------------------
-- 6. DELETE blocked by ON DELETE RESTRICT
--    A region still linked to games cannot be deleted. The error is caught
--    here so the script keeps running; see the Messages tab.
-- ---------------------------------------------------------------------
DO $$
BEGIN
    DELETE FROM region WHERE region_name = 'Punjab';
    RAISE NOTICE 'Unexpected: Punjab was deleted';
EXCEPTION
    WHEN foreign_key_violation THEN
        RAISE NOTICE 'Blocked as expected: %', SQLERRM;
END;
$$;


-- ---------------------------------------------------------------------
-- 7. SAVEPOINT - undo part of a transaction, keep the rest
-- ---------------------------------------------------------------------
BEGIN;

INSERT INTO game_alias (game_id, alias_name, language) VALUES (1004, 'Demo alias one', 'Demo');
SAVEPOINT after_first_alias;

INSERT INTO game_alias (game_id, alias_name, language) VALUES (1004, 'Demo alias two', 'Demo');
SELECT COUNT(*) AS demo_aliases FROM game_alias WHERE language = 'Demo';   -- 2

ROLLBACK TO SAVEPOINT after_first_alias;
SELECT COUNT(*) AS demo_aliases FROM game_alias WHERE language = 'Demo';   -- 1

ROLLBACK;
SELECT COUNT(*) AS demo_aliases FROM game_alias WHERE language = 'Demo';   -- 0


-- ---------------------------------------------------------------------
-- 8. Atomic stored procedure
--    sp_add_game inserts the game first, then fails on the unknown region
--    'Atlantis'. The failure undoes the whole CALL - no half-added game.
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_new_id INTEGER;
BEGIN
    CALL sp_add_game('Demo Game (procedure test)', 'Placeholder row.', 'Outdoor', 2,
                     ARRAY['Outdoor Game'], ARRAY['Punjab', 'Atlantis'], v_new_id);
    RAISE NOTICE 'Unexpected: the game was added with id %', v_new_id;
EXCEPTION
    WHEN foreign_key_violation THEN
        RAISE NOTICE 'Procedure failed as expected: %', SQLERRM;
END;
$$;

SELECT COUNT(*) AS half_added_games
FROM game WHERE game_name = 'Demo Game (procedure test)';          -- 0

-- A successful call, inside a transaction that is then rolled back
BEGIN;
CALL sp_add_game('Demo Game (procedure test)', 'Placeholder row.', 'Indoor', 2,
                 ARRAY['Board Game', 'Strategy Game'], ARRAY['Kerala'], NULL);
SELECT game_name, categories, regions
FROM vw_game_overview WHERE game_name = 'Demo Game (procedure test)';
ROLLBACK;


-- ---------------------------------------------------------------------
-- 9. Isolation level - a consistent snapshot for a multi-query report
--    REPEATABLE READ: all reads in this transaction see the same data,
--    even if another session commits changes in between.
-- ---------------------------------------------------------------------
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT COUNT(*) AS total_games  FROM game;
SELECT COUNT(*) AS total_links  FROM game_region;
COMMIT;
