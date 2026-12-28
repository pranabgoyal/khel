-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 05_views.sql : Predefined report views
-- ---------------------------------------------------------------------
-- A view is a saved SELECT. Use it like a table:
--     SELECT * FROM vw_game_overview ORDER BY game_name;
-- Views also support security: 06_security.sql lets the read-only role see
-- some views without giving it access to the private user tables beneath.
-- Re-runnable: each view is dropped and recreated.
-- =====================================================================

SET client_min_messages = warning;

DROP VIEW IF EXISTS
    vw_game_overview, vw_game_region_details, vw_game_equipment_details,
    vw_game_rules, vw_game_references, vw_region_game_count,
    vw_category_game_count, vw_game_popularity, vw_data_gaps,
    vw_pending_reviews, vw_user_activity
CASCADE;

-- 1. One row per game with its categories, regions and record counts
CREATE VIEW vw_game_overview AS
SELECT
    g.game_id,
    g.game_name,
    g.environment,
    g.min_players,
    (SELECT string_agg(c.category_name, ', ' ORDER BY c.category_name)
       FROM game_category gc JOIN category c ON c.category_id = gc.category_id
      WHERE gc.game_id = g.game_id)                                   AS categories,
    (SELECT string_agg(r.region_name, ', ' ORDER BY r.region_name)
       FROM game_region gr JOIN region r ON r.region_id = gr.region_id
      WHERE gr.game_id = g.game_id)                                   AS regions,
    (SELECT COUNT(*) FROM game_alias  a  WHERE a.game_id  = g.game_id) AS alias_count,
    (SELECT COUNT(*) FROM ruleset     rs WHERE rs.game_id = g.game_id) AS ruleset_count,
    (SELECT COUNT(*) FROM game_source gs WHERE gs.game_id = g.game_id) AS source_count,
    -- written inline (not via fn_game_avg_rating) so roles that may read this
    -- view but not the REVIEW table still get the rating
    (SELECT ROUND(AVG(rv.rating), 2) FROM review rv
      WHERE rv.game_id = g.game_id AND rv.status = 'approved')        AS avg_approved_rating
FROM game g;

-- 2. Every documented game-region link, with the reason it exists
CREATE VIEW vw_game_region_details AS
SELECT g.game_id, g.game_name, r.region_name, r.region_type,
       gr.association_type, gr.cultural_notes
FROM game_region gr
JOIN game g   ON g.game_id   = gr.game_id
JOIN region r ON r.region_id = gr.region_id;

-- 3. Equipment list per game
CREATE VIEW vw_game_equipment_details AS
SELECT g.game_id, g.game_name, e.equipment_id, e.equipment_name, e.material,
       ge.quantity, ge.is_mandatory, ge.notes
FROM game_equipment ge
JOIN game g      ON g.game_id      = ge.game_id
JOIN equipment e ON e.equipment_id = ge.equipment_id;

-- 4. Rulesets with a readable player range
CREATE VIEW vw_game_rules AS
SELECT g.game_id, g.game_name, rs.ruleset_id, rs.ruleset_name,
       CASE
           WHEN rs.min_players IS NULL AND rs.max_players IS NULL THEN 'Not specified'
           WHEN rs.max_players IS NULL         THEN rs.min_players || '+'
           WHEN rs.min_players = rs.max_players THEN rs.min_players::TEXT
           ELSE rs.min_players || '-' || rs.max_players
       END AS players,
       rs.is_verified, rs.setup_instructions, rs.winning_condition
FROM ruleset rs
JOIN game g ON g.game_id = rs.game_id;

-- 5. Which source supports which game (traceability report)
CREATE VIEW vw_game_references AS
SELECT g.game_id, g.game_name, s.source_id, s.title, s.publisher,
       s.source_url, s.accessed_on, gs.supporting_information
FROM game_source gs
JOIN game g   ON g.game_id   = gs.game_id
JOIN source s ON s.source_id = gs.source_id;

-- 6. Number of games per region (regions with none still appear, with 0)
CREATE VIEW vw_region_game_count AS
SELECT r.region_id, r.region_name, r.region_type,
       COUNT(gr.game_id) AS game_count,
       string_agg(g.game_name, ', ' ORDER BY g.game_name) AS games
FROM region r
LEFT JOIN game_region gr ON gr.region_id = r.region_id
LEFT JOIN game g         ON g.game_id    = gr.game_id
GROUP BY r.region_id, r.region_name, r.region_type;

-- 7. Number of games per category
CREATE VIEW vw_category_game_count AS
SELECT c.category_id, c.category_name,
       COUNT(gc.game_id) AS game_count,
       string_agg(g.game_name, ', ' ORDER BY g.game_name) AS games
FROM category c
LEFT JOIN game_category gc ON gc.category_id = c.category_id
LEFT JOIN game g           ON g.game_id      = gc.game_id
GROUP BY c.category_id, c.category_name;

-- 8. Popularity from APPROVED reviews and favourites (every game appears)
CREATE VIEW vw_game_popularity AS
SELECT g.game_id, g.game_name,
       COUNT(r.review_id)                                     AS approved_reviews,
       ROUND(AVG(r.rating), 2)                                AS avg_rating,
       (SELECT COUNT(*) FROM favorite f WHERE f.game_id = g.game_id) AS favorite_count
FROM game g
LEFT JOIN review r ON r.game_id = g.game_id AND r.status = 'approved'
GROUP BY g.game_id, g.game_name;

-- 9. Data-completeness report: what is still missing for each game
CREATE VIEW vw_data_gaps AS
SELECT g.game_id, g.game_name,
       NOT EXISTS (SELECT 1 FROM game_region    x WHERE x.game_id = g.game_id) AS no_region,
       NOT EXISTS (SELECT 1 FROM game_alias     x WHERE x.game_id = g.game_id) AS no_alias,
       NOT EXISTS (SELECT 1 FROM game_equipment x WHERE x.game_id = g.game_id) AS no_equipment,
       NOT EXISTS (SELECT 1 FROM game_source    x WHERE x.game_id = g.game_id) AS no_source,
       g.origin_period    IS NULL AS no_origin_period,
       g.duration_minutes IS NULL AS no_duration,
       g.min_players      IS NULL AS no_min_players
FROM game g;

-- 10. Moderation queue (staff only - see 06_security.sql)
CREATE VIEW vw_pending_reviews AS
SELECT r.review_id, u.username, g.game_name, r.rating, r.review_text, r.created_at
FROM review r
JOIN app_user u ON u.user_id = r.user_id
JOIN game g     ON g.game_id = r.game_id
WHERE r.status = 'pending';

-- 11. Per-user activity WITHOUT e-mail or password hash (staff only)
CREATE VIEW vw_user_activity AS
SELECT u.user_id, u.username,
       (SELECT COUNT(*) FROM favorite f WHERE f.user_id = u.user_id) AS favorites,
       (SELECT COUNT(*) FROM review   r WHERE r.user_id = u.user_id) AS reviews_written,
       (SELECT COUNT(*) FROM review   r WHERE r.user_id = u.user_id
                                         AND r.status = 'approved')  AS reviews_approved
FROM app_user u;
