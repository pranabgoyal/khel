-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 08_queries.sql : Analytical and demonstration queries (DQL - SELECT)
-- ---------------------------------------------------------------------
-- Read-only: nothing here changes data.
-- In pgAdmin, select ONE query and press F5 (Execute) to see its result;
-- running the whole file shows only the last result.
--
--   A. Required analytical queries (project brief, section 6)
--   B. Joins            C. Aggregates          D. Subqueries
--   E. Set operations   F. Search & filtering  G. Window functions
--   H. Views & stored functions               I. Indexes (EXPLAIN)
-- =====================================================================


-- =====================================================================
-- A. REQUIRED ANALYTICAL QUERIES
-- =====================================================================

-- A1. All traditional games associated with a particular state (Karnataka)
SELECT g.game_name, gr.association_type, gr.cultural_notes
FROM game g
JOIN game_region gr ON gr.game_id  = g.game_id
JOIN region r       ON r.region_id = gr.region_id
WHERE r.region_name = 'Karnataka'
ORDER BY g.game_name;

-- A2. Games belonging to a particular category (Board Game)
SELECT g.game_name, g.environment, g.min_players
FROM game g
JOIN game_category gc ON gc.game_id    = g.game_id
JOIN category c       ON c.category_id = gc.category_id
WHERE c.category_name = 'Board Game'
ORDER BY g.game_name;

-- A3. All equipment required for a particular game (Lagori)
SELECT e.equipment_name, ge.quantity, ge.is_mandatory, e.material, ge.notes
FROM game g
JOIN game_equipment ge ON ge.game_id     = g.game_id
JOIN equipment e       ON e.equipment_id = ge.equipment_id
WHERE g.game_name = 'Lagori';

-- A4. Games having multiple documented rulesets
--     (Returns no rows with the current seed data: every game has exactly one
--      verified ruleset. Add a second variant to see it appear.)
SELECT g.game_name, COUNT(r.ruleset_id) AS ruleset_count
FROM game g
JOIN ruleset r ON r.game_id = g.game_id
GROUP BY g.game_id, g.game_name
HAVING COUNT(r.ruleset_id) > 1
ORDER BY ruleset_count DESC;

-- A4b. Ruleset count for every game (shows the 0/1/many distribution)
SELECT g.game_name, COUNT(r.ruleset_id) AS ruleset_count,
       COUNT(r.ruleset_id) FILTER (WHERE r.is_verified) AS verified_rulesets
FROM game g
LEFT JOIN ruleset r ON r.game_id = g.game_id
GROUP BY g.game_id, g.game_name
ORDER BY ruleset_count DESC, g.game_name;

-- A5. Number of traditional games associated with each region
SELECT r.region_name, r.region_type, COUNT(gr.game_id) AS game_count
FROM region r
LEFT JOIN game_region gr ON gr.region_id = r.region_id
GROUP BY r.region_id, r.region_name, r.region_type
ORDER BY game_count DESC, r.region_name;

-- A6. Most popular games based on APPROVED user ratings
--     (Empty until reviews exist and are approved - run 11_test_activity.sql
--      to load clearly-labelled test reviews.)
SELECT g.game_name,
       ROUND(AVG(rv.rating), 2) AS avg_rating,
       COUNT(*)                 AS approved_reviews
FROM review rv
JOIN game g ON g.game_id = rv.game_id
WHERE rv.status = 'approved'
GROUP BY g.game_id, g.game_name
ORDER BY avg_rating DESC, approved_reviews DESC, g.game_name;

-- A6b. Same ranking, but only games with at least 2 approved reviews
--      (stops a single 5-star review from outranking many 4- and 5-star ones)
SELECT g.game_name,
       ROUND(AVG(rv.rating), 2) AS avg_rating,
       COUNT(*)                 AS approved_reviews
FROM review rv
JOIN game g ON g.game_id = rv.game_id
WHERE rv.status = 'approved'
GROUP BY g.game_id, g.game_name
HAVING COUNT(*) >= 2
ORDER BY avg_rating DESC, approved_reviews DESC;

-- A7a. Games that share the SAME equipment item (self-join on GAME_EQUIPMENT)
--      (No rows with the current seed: every equipment item is game-specific.)
SELECT g1.game_name AS game_1, g2.game_name AS game_2, e.equipment_name
FROM game_equipment ge1
JOIN game_equipment ge2 ON ge2.equipment_id = ge1.equipment_id
                       AND ge2.game_id      > ge1.game_id      -- each pair once
JOIN game g1     ON g1.game_id     = ge1.game_id
JOIN game g2     ON g2.game_id     = ge2.game_id
JOIN equipment e ON e.equipment_id = ge1.equipment_id;

-- A7b. Games with SIMILAR equipment requirements (same material)
--      e.g. both use cloth, both use stones, both use cowrie shells
SELECT g1.game_name AS game_1, e1.equipment_name AS equipment_1,
       g2.game_name AS game_2, e2.equipment_name AS equipment_2,
       e1.material  AS shared_material
FROM game_equipment ge1
JOIN equipment e1      ON e1.equipment_id = ge1.equipment_id
JOIN game_equipment ge2 ON ge2.game_id <> ge1.game_id
JOIN equipment e2      ON e2.equipment_id = ge2.equipment_id
JOIN game g1 ON g1.game_id = ge1.game_id
JOIN game g2 ON g2.game_id = ge2.game_id
WHERE e1.material NOT ILIKE '%not specified%'
  AND e2.material ILIKE '%' || e1.material || '%'     -- 'Cowrie shell' matches 'Cowrie shells / seeds / pebbles'
  AND (e1.material <> e2.material OR ge1.game_id < ge2.game_id)
ORDER BY shared_material, game_1;


-- =====================================================================
-- B. JOINS
-- =====================================================================

-- B1. INNER JOIN across four tables: outdoor team sports and where they are documented
SELECT g.game_name, r.region_name, gr.association_type
FROM game g
JOIN game_category gc ON gc.game_id    = g.game_id
JOIN category c       ON c.category_id = gc.category_id
JOIN game_region gr   ON gr.game_id    = g.game_id
JOIN region r         ON r.region_id   = gr.region_id
WHERE c.category_name = 'Team Sport'
ORDER BY g.game_name, r.region_name;

-- B2. LEFT JOIN (anti-join): games with no documented region yet
SELECT g.game_name
FROM game g
LEFT JOIN game_region gr ON gr.game_id = g.game_id
WHERE gr.game_id IS NULL;

-- B3. SELF-JOIN: pairs of games documented in the same state
SELECT r.region_name, g1.game_name AS game_1, g2.game_name AS game_2
FROM game_region a
JOIN game_region b ON b.region_id = a.region_id AND b.game_id > a.game_id
JOIN region r      ON r.region_id = a.region_id
JOIN game g1       ON g1.game_id  = a.game_id
JOIN game g2       ON g2.game_id  = b.game_id
WHERE r.region_type = 'State'
ORDER BY r.region_name, game_1, game_2;

-- B4. Complete "game card": rules + equipment + sources for one game
SELECT g.game_name, rs.ruleset_name, rs.min_players, rs.max_players,
       string_agg(DISTINCT e.equipment_name, ', ') AS equipment,
       string_agg(DISTINCT s.title, ' | ')         AS sources
FROM game g
JOIN ruleset rs             ON rs.game_id      = g.game_id
LEFT JOIN game_equipment ge ON ge.game_id      = g.game_id
LEFT JOIN equipment e       ON e.equipment_id  = ge.equipment_id
LEFT JOIN game_source gs    ON gs.game_id      = g.game_id
LEFT JOIN source s          ON s.source_id     = gs.source_id
WHERE g.game_name = 'Adu Puli Attam'
GROUP BY g.game_name, rs.ruleset_name, rs.min_players, rs.max_players;


-- =====================================================================
-- C. AGGREGATE FUNCTIONS
-- =====================================================================

-- C1. Games per category, only categories with at least 3 games (GROUP BY + HAVING)
SELECT c.category_name, COUNT(*) AS game_count
FROM category c
JOIN game_category gc ON gc.category_id = c.category_id
GROUP BY c.category_name
HAVING COUNT(*) >= 3
ORDER BY game_count DESC;

-- C2. Games by playing environment
SELECT environment, COUNT(*) AS game_count,
       MIN(min_players) AS smallest_min_players,
       MAX(min_players) AS largest_min_players
FROM game
GROUP BY environment
ORDER BY game_count DESC;

-- C3. Regional names recorded per language
SELECT language, COUNT(*) AS alias_count,
       string_agg(alias_name, ', ' ORDER BY alias_name) AS names
FROM game_alias
GROUP BY language
ORDER BY alias_count DESC, language;

-- C4. Total equipment pieces and distinct items per game (SUM / COUNT)
SELECT g.game_name, COUNT(*) AS distinct_items, SUM(ge.quantity) AS total_pieces
FROM game g
JOIN game_equipment ge ON ge.game_id = g.game_id
GROUP BY g.game_name
ORDER BY total_pieces DESC;

-- C5. Most-cited sources
SELECT s.title, s.publisher, COUNT(gs.game_id) AS games_supported
FROM source s
JOIN game_source gs ON gs.source_id = s.source_id
GROUP BY s.source_id, s.title, s.publisher
ORDER BY games_supported DESC, s.title;

-- C6. Cross-tab: categories vs environment (conditional aggregation with FILTER)
SELECT c.category_name,
       COUNT(*) FILTER (WHERE g.environment = 'Outdoor') AS outdoor,
       COUNT(*) FILTER (WHERE g.environment = 'Indoor')  AS indoor,
       COUNT(*) FILTER (WHERE g.environment = 'Both')    AS both_settings,
       COUNT(*)                                          AS total
FROM category c
JOIN game_category gc ON gc.category_id = c.category_id
JOIN game g           ON g.game_id      = gc.game_id
GROUP BY c.category_name
ORDER BY total DESC;


-- =====================================================================
-- D. SUBQUERIES
-- =====================================================================

-- D1. IN subquery: games documented in any South Indian state
SELECT game_name
FROM game
WHERE game_id IN (
    SELECT gr.game_id
    FROM game_region gr
    JOIN region r ON r.region_id = gr.region_id
    WHERE r.region_name IN ('Andhra Pradesh', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana')
)
ORDER BY game_name;

-- D2. Subquery in HAVING: games linked to more regions than the average game
SELECT g.game_name, COUNT(gr.region_id) AS region_count
FROM game g
JOIN game_region gr ON gr.game_id = g.game_id
GROUP BY g.game_id, g.game_name
HAVING COUNT(gr.region_id) > (
    SELECT AVG(cnt) FROM (SELECT COUNT(*) AS cnt FROM game_region GROUP BY game_id) AS per_game
)
ORDER BY region_count DESC;

-- D3. Correlated EXISTS: games with a verified ruleset AND a CBSE listing as evidence
SELECT g.game_name
FROM game g
WHERE EXISTS (SELECT 1 FROM ruleset r WHERE r.game_id = g.game_id AND r.is_verified)
  AND EXISTS (SELECT 1 FROM game_source gs
              JOIN source s ON s.source_id = gs.source_id
              WHERE gs.game_id = g.game_id
                AND s.publisher = 'Central Board of Secondary Education')
ORDER BY g.game_name;

-- D4. Subquery with MAX: the game(s) with the most regional names
SELECT g.game_name, COUNT(*) AS alias_count
FROM game g
JOIN game_alias a ON a.game_id = g.game_id
GROUP BY g.game_id, g.game_name
HAVING COUNT(*) = (SELECT MAX(c) FROM (SELECT COUNT(*) AS c FROM game_alias GROUP BY game_id) t);

-- D5. Scalar subqueries in SELECT: quick profile of each game
SELECT g.game_name,
       (SELECT COUNT(*) FROM game_alias  a  WHERE a.game_id  = g.game_id) AS aliases,
       (SELECT COUNT(*) FROM game_region gr WHERE gr.game_id = g.game_id) AS regions,
       (SELECT COUNT(*) FROM game_source gs WHERE gs.game_id = g.game_id) AS sources
FROM game g
ORDER BY g.game_name;

-- D6. NOT EXISTS: categories that contain no indoor game
SELECT c.category_name
FROM category c
WHERE NOT EXISTS (
    SELECT 1 FROM game_category gc
    JOIN game g ON g.game_id = gc.game_id
    WHERE gc.category_id = c.category_id AND g.environment = 'Indoor'
);


-- =====================================================================
-- E. SET OPERATIONS
-- =====================================================================

-- E1. UNION: every searchable name (main names and regional names)
SELECT game_name AS name, 'main name' AS name_type FROM game
UNION
SELECT alias_name, 'regional name' FROM game_alias
ORDER BY name;

-- E2. INTERSECT: games that are BOTH outdoor games AND team sports
SELECT g.game_name FROM game g JOIN game_category gc ON gc.game_id = g.game_id
JOIN category c ON c.category_id = gc.category_id WHERE c.category_name = 'Outdoor Game'
INTERSECT
SELECT g.game_name FROM game g JOIN game_category gc ON gc.game_id = g.game_id
JOIN category c ON c.category_id = gc.category_id WHERE c.category_name = 'Team Sport';

-- E3. EXCEPT: children's games that are NOT team sports
SELECT g.game_name FROM game g JOIN game_category gc ON gc.game_id = g.game_id
JOIN category c ON c.category_id = gc.category_id WHERE c.category_name = 'Children''s Game'
EXCEPT
SELECT g.game_name FROM game g JOIN game_category gc ON gc.game_id = g.game_id
JOIN category c ON c.category_id = gc.category_id WHERE c.category_name = 'Team Sport';


-- =====================================================================
-- F. SEARCHING AND FILTERING
-- =====================================================================

-- F1. Find a game by one of its regional names (Pithoo -> Lagori)
SELECT g.game_name, a.alias_name, a.language
FROM game_alias a
JOIN game g ON g.game_id = a.game_id
WHERE lower(a.alias_name) = lower('Pithoo');

-- F2. Pattern search in descriptions (case-insensitive)
SELECT game_name, description
FROM game
WHERE description ILIKE '%board%'
ORDER BY game_name;

-- F3. Full-text search (uses the GIN index idx_game_fulltext)
SELECT game_name,
       ts_rank(to_tsvector('english', game_name || ' ' || description),
               plainto_tsquery('english', 'tiger goat')) AS relevance
FROM game
WHERE to_tsvector('english', game_name || ' ' || description)
      @@ plainto_tsquery('english', 'tiger goat')
ORDER BY relevance DESC;

-- F4. Games that can be played by exactly 2 people (filter on the ruleset player range)
SELECT g.game_name, r.min_players, r.max_players
FROM game g
JOIN ruleset r ON r.game_id = g.game_id
WHERE 2 >= COALESCE(r.min_players, 1)
  AND 2 <= COALESCE(r.max_players, 2)
ORDER BY g.game_name;

-- F5. Outdoor games needing at least 6 players
SELECT game_name, min_players
FROM game
WHERE environment = 'Outdoor' AND min_players >= 6
ORDER BY min_players DESC;

-- F6. Pagination: page 2 of the game list, 5 games per page
SELECT game_id, game_name
FROM game
ORDER BY game_name
LIMIT 5 OFFSET 5;


-- =====================================================================
-- G. WINDOW FUNCTIONS
-- =====================================================================

-- G1. Rank games by how many regions they are documented in
SELECT g.game_name, COUNT(gr.region_id) AS region_count,
       RANK() OVER (ORDER BY COUNT(gr.region_id) DESC) AS region_rank
FROM game g
LEFT JOIN game_region gr ON gr.game_id = g.game_id
GROUP BY g.game_id, g.game_name
ORDER BY region_rank, g.game_name;

-- G2. Within each category, list games alphabetically with a position number
SELECT c.category_name, g.game_name,
       ROW_NUMBER() OVER (PARTITION BY c.category_name ORDER BY g.game_name) AS position,
       COUNT(*)     OVER (PARTITION BY c.category_name)                      AS games_in_category
FROM category c
JOIN game_category gc ON gc.category_id = c.category_id
JOIN game g           ON g.game_id      = gc.game_id
ORDER BY c.category_name, position;


-- =====================================================================
-- H. VIEWS AND STORED FUNCTIONS
-- =====================================================================

-- H1. Overview report of all games
SELECT * FROM vw_game_overview ORDER BY game_name;

-- H2. Region report
SELECT region_name, region_type, game_count, games
FROM vw_region_game_count
ORDER BY game_count DESC, region_name;

-- H3. Rules report for board games
SELECT game_name, ruleset_name, players, is_verified
FROM vw_game_rules
WHERE game_id IN (SELECT game_id FROM fn_games_by_category('Board Game'))
ORDER BY game_name;

-- H4. Data-completeness report: what to research next
SELECT game_name, no_region, no_alias, no_origin_period, no_duration, no_min_players
FROM vw_data_gaps
ORDER BY game_name;

-- H5. Stored functions
SELECT * FROM fn_games_by_region('Tamil Nadu');
SELECT * FROM fn_games_by_category('Strategy Game');
SELECT * FROM fn_game_equipment('Ashta Chamma');      -- regional name of Chauka Bara
SELECT * FROM fn_search_games('kanche');
SELECT fn_region_game_count('Maharashtra') AS games_in_maharashtra;


-- =====================================================================
-- I. INDEXES - see the planner use them
-- =====================================================================
-- With only 12 games a sequential scan is cheaper, so the planner ignores
-- indexes. Turning seq scans off for this session shows which index WOULD
-- be used on a large table.

SET enable_seqscan = off;

EXPLAIN SELECT * FROM game WHERE lower(game_name) = lower('Kabaddi');           -- uidx_game_name_lower

EXPLAIN SELECT game_id FROM game_region WHERE region_id = 5;                     -- idx_game_region_region

EXPLAIN SELECT game_name FROM game
WHERE to_tsvector('english', game_name || ' ' || description)
      @@ plainto_tsquery('english', 'tiger');                                    -- idx_game_fulltext (GIN)

RESET enable_seqscan;
