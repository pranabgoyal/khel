-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 07_validate_data.sql : Check that the build and data load are correct
-- ---------------------------------------------------------------------
-- Returns ONE result table. Every row should say PASS.
-- Row counts are the counts in the seed workbook.
-- =====================================================================

WITH checks (check_no, check_name, expected, actual) AS (
    -- Row counts against the workbook
    SELECT  1, 'GAME rows',            12, (SELECT COUNT(*) FROM game)           UNION ALL
    SELECT  2, 'CATEGORY rows',         7, (SELECT COUNT(*) FROM category)       UNION ALL
    SELECT  3, 'GAME_CATEGORY rows',   35, (SELECT COUNT(*) FROM game_category)  UNION ALL
    SELECT  4, 'REGION rows',          20, (SELECT COUNT(*) FROM region)         UNION ALL
    SELECT  5, 'GAME_REGION rows',     37, (SELECT COUNT(*) FROM game_region)    UNION ALL
    SELECT  6, 'GAME_ALIAS rows',      40, (SELECT COUNT(*) FROM game_alias)     UNION ALL
    SELECT  7, 'RULESET rows',         12, (SELECT COUNT(*) FROM ruleset)        UNION ALL
    SELECT  8, 'EQUIPMENT rows',       23, (SELECT COUNT(*) FROM equipment)      UNION ALL
    SELECT  9, 'GAME_EQUIPMENT rows',  23, (SELECT COUNT(*) FROM game_equipment) UNION ALL
    SELECT 10, 'SOURCE rows',          16, (SELECT COUNT(*) FROM source)         UNION ALL
    SELECT 11, 'GAME_SOURCE rows',     38, (SELECT COUNT(*) FROM game_source)    UNION ALL

    -- Completeness rules for every game
    SELECT 12, 'Games without a category', 0,
           (SELECT COUNT(*) FROM game g
             WHERE NOT EXISTS (SELECT 1 FROM game_category x WHERE x.game_id = g.game_id)) UNION ALL
    SELECT 13, 'Games without a ruleset', 0,
           (SELECT COUNT(*) FROM game g
             WHERE NOT EXISTS (SELECT 1 FROM ruleset x WHERE x.game_id = g.game_id))       UNION ALL
    SELECT 14, 'Games without a supporting source', 0,
           (SELECT COUNT(*) FROM game g
             WHERE NOT EXISTS (SELECT 1 FROM game_source x WHERE x.game_id = g.game_id))   UNION ALL
    SELECT 15, 'Games without equipment', 0,
           (SELECT COUNT(*) FROM game g
             WHERE NOT EXISTS (SELECT 1 FROM game_equipment x WHERE x.game_id = g.game_id)) UNION ALL
    SELECT 16, 'Verified rulesets whose game has no source', 0,
           (SELECT COUNT(*) FROM ruleset r WHERE r.is_verified
              AND NOT EXISTS (SELECT 1 FROM game_source x WHERE x.game_id = r.game_id))   UNION ALL
    SELECT 17, 'Equipment items not used by any game', 0,
           (SELECT COUNT(*) FROM equipment e
             WHERE NOT EXISTS (SELECT 1 FROM game_equipment x WHERE x.equipment_id = e.equipment_id)) UNION ALL
    SELECT 18, 'Sources not cited by any game', 0,
           (SELECT COUNT(*) FROM source s
             WHERE NOT EXISTS (SELECT 1 FROM game_source x WHERE x.source_id = s.source_id)) UNION ALL
    SELECT 19, 'Aliases that equal a main game name', 0,
           (SELECT COUNT(*) FROM game_alias a JOIN game g ON lower(g.game_name) = lower(a.alias_name)) UNION ALL

    -- Database objects created by the scripts
    SELECT 20, 'Tables in schema', 14,
           (SELECT COUNT(*) FROM information_schema.tables
             WHERE table_schema = 'public' AND table_type = 'BASE TABLE')                 UNION ALL
    SELECT 21, 'Report views', 11,
           (SELECT COUNT(*) FROM information_schema.views
             WHERE table_schema = 'public' AND table_name LIKE 'vw\_%')                    UNION ALL
    SELECT 22, 'Triggers', 6,
           (SELECT COUNT(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND NOT t.tgisinternal)                            UNION ALL
    SELECT 23, 'Application roles', 4,
           (SELECT COUNT(*) FROM pg_roles
             WHERE rolname IN ('bharat_admin', 'bharat_editor', 'bharat_app', 'bharat_readonly'))
)
SELECT check_no, check_name, expected, actual,
       CASE WHEN expected = actual THEN 'PASS' ELSE 'FAIL' END AS result
FROM checks
ORDER BY check_no;
