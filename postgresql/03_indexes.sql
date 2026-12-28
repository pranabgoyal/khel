-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 03_indexes.sql : Indexing for search and join performance
-- ---------------------------------------------------------------------
-- PostgreSQL already creates an index for every PRIMARY KEY and UNIQUE
-- constraint. It does NOT index foreign-key columns automatically, so the
-- second column of each composite PK (and every plain FK) gets one here.
--
-- Note for the viva: with only a few dozen rows the planner will usually
-- choose a sequential scan, because reading one small page is cheaper than
-- using an index. 08_queries.sql shows how to see the index being used.
-- =====================================================================

-- 1. Foreign-key indexes (speed up joins and ON DELETE CASCADE/RESTRICT checks)
--    The composite PK (game_id, x_id) already covers lookups by game_id,
--    so only the second column needs its own index.
CREATE INDEX IF NOT EXISTS idx_game_category_category   ON game_category  (category_id);
CREATE INDEX IF NOT EXISTS idx_game_region_region       ON game_region    (region_id);
CREATE INDEX IF NOT EXISTS idx_game_equipment_equipment ON game_equipment (equipment_id);
CREATE INDEX IF NOT EXISTS idx_game_source_source       ON game_source    (source_id);
CREATE INDEX IF NOT EXISTS idx_favorite_game            ON favorite       (game_id);
CREATE INDEX IF NOT EXISTS idx_game_alias_game          ON game_alias     (game_id);
CREATE INDEX IF NOT EXISTS idx_ruleset_game             ON ruleset        (game_id);
CREATE INDEX IF NOT EXISTS idx_review_game              ON review         (game_id);

-- 2. Case-insensitive name search.
--    Also UNIQUE, so 'kabaddi' cannot be added next to 'Kabaddi'.
CREATE UNIQUE INDEX IF NOT EXISTS uidx_game_name_lower  ON game       (lower(game_name));
CREATE INDEX        IF NOT EXISTS idx_alias_name_lower  ON game_alias (lower(alias_name));
CREATE UNIQUE INDEX IF NOT EXISTS uidx_region_name_lower ON region    (lower(region_name));

-- 3. Partial index: only approved reviews are used for ratings and popularity
CREATE INDEX IF NOT EXISTS idx_review_approved_game
    ON review (game_id, rating)
    WHERE status = 'approved';

-- 4. Moderation queue: find pending reviews quickly, oldest first
CREATE INDEX IF NOT EXISTS idx_review_status_created ON review (status, created_at);

-- 5. Filtering games by playing environment (Indoor / Outdoor / Both)
CREATE INDEX IF NOT EXISTS idx_game_environment ON game (environment);

-- 6. Full-text search over game name + description (GIN index).
--    Used by: WHERE to_tsvector('english', game_name || ' ' || description)
--                   @@ plainto_tsquery('english', 'board pits');
CREATE INDEX IF NOT EXISTS idx_game_fulltext
    ON game USING GIN (to_tsvector('english', game_name || ' ' || description));

-- Refresh planner statistics after loading data
ANALYZE;
