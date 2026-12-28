-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 04_functions_triggers.sql : Stored functions, procedures and triggers
-- ---------------------------------------------------------------------
-- Part A  Stored functions  - reusable lookups and reports
-- Part B  Stored procedures - multi-step operations that run atomically
-- Part C  Triggers          - rules the database enforces on every write
-- Re-runnable: everything uses CREATE OR REPLACE / DROP TRIGGER IF EXISTS.
-- =====================================================================

SET client_min_messages = warning;

-- =====================================================================
-- PART A : STORED FUNCTIONS
-- =====================================================================

-- A1. Find a game's ID from its main name OR any regional name/alias.
--     SELECT fn_resolve_game_id('Pithoo');   -- returns Lagori's ID (1005)
CREATE OR REPLACE FUNCTION fn_resolve_game_id(p_name TEXT)
RETURNS INTEGER
LANGUAGE sql STABLE AS
$$
    SELECT m.game_id
    FROM (
        SELECT game_id, 1 AS priority FROM game
        WHERE lower(game_name) = lower(btrim(p_name))
        UNION ALL
        SELECT game_id, 2 AS priority FROM game_alias
        WHERE lower(alias_name) = lower(btrim(p_name))
    ) AS m
    ORDER BY m.priority, m.game_id
    LIMIT 1;
$$;

-- A2. All games associated with a state / region.
--     SELECT * FROM fn_games_by_region('Karnataka');
CREATE OR REPLACE FUNCTION fn_games_by_region(p_region TEXT)
RETURNS TABLE (game_id INTEGER, game_name VARCHAR, association_type VARCHAR, cultural_notes TEXT)
LANGUAGE sql STABLE AS
$$
    SELECT g.game_id, g.game_name, gr.association_type, gr.cultural_notes
    FROM game g
    JOIN game_region gr ON gr.game_id   = g.game_id
    JOIN region r       ON r.region_id  = gr.region_id
    WHERE lower(r.region_name) = lower(btrim(p_region))
    ORDER BY g.game_name;
$$;

-- A3. All games in a category.
--     SELECT * FROM fn_games_by_category('Board Game');
CREATE OR REPLACE FUNCTION fn_games_by_category(p_category TEXT)
RETURNS TABLE (game_id INTEGER, game_name VARCHAR, environment VARCHAR, min_players SMALLINT)
LANGUAGE sql STABLE AS
$$
    SELECT g.game_id, g.game_name, g.environment, g.min_players
    FROM game g
    JOIN game_category gc ON gc.game_id     = g.game_id
    JOIN category c       ON c.category_id  = gc.category_id
    WHERE lower(c.category_name) = lower(btrim(p_category))
    ORDER BY g.game_name;
$$;

-- A4. Equipment needed for a game (accepts the main name or a regional name).
--     SELECT * FROM fn_game_equipment('Ashta Chamma');   -- Chauka Bara's equipment
CREATE OR REPLACE FUNCTION fn_game_equipment(p_game TEXT)
RETURNS TABLE (equipment_name VARCHAR, quantity SMALLINT, is_mandatory BOOLEAN,
               material VARCHAR, notes TEXT)
LANGUAGE sql STABLE AS
$$
    SELECT e.equipment_name, ge.quantity, ge.is_mandatory, e.material, ge.notes
    FROM game_equipment ge
    JOIN equipment e ON e.equipment_id = ge.equipment_id
    WHERE ge.game_id = fn_resolve_game_id(p_game)
    ORDER BY ge.is_mandatory DESC, e.equipment_name;
$$;

-- A5. Keyword search across game names, regional names, regions and descriptions.
--     SELECT * FROM fn_search_games('danda');
CREATE OR REPLACE FUNCTION fn_search_games(p_keyword TEXT)
RETURNS TABLE (game_id INTEGER, game_name VARCHAR, matched_on TEXT, matched_text TEXT)
LANGUAGE sql STABLE AS
$$
    WITH k AS (SELECT '%' || btrim(p_keyword) || '%' AS pattern)
    SELECT g.game_id, g.game_name, 'game name', g.game_name::TEXT
    FROM game g, k WHERE g.game_name ILIKE k.pattern
    UNION
    SELECT g.game_id, g.game_name, 'regional name', a.alias_name || COALESCE(' [' || a.language || ']', '')
    FROM game_alias a JOIN game g ON g.game_id = a.game_id, k
    WHERE a.alias_name ILIKE k.pattern
    UNION
    SELECT g.game_id, g.game_name, 'region', r.region_name::TEXT
    FROM game g
    JOIN game_region gr ON gr.game_id  = g.game_id
    JOIN region r       ON r.region_id = gr.region_id, k
    WHERE r.region_name ILIKE k.pattern
    UNION
    SELECT g.game_id, g.game_name, 'description', left(g.description, 90) || '...'
    FROM game g, k WHERE g.description ILIKE k.pattern
    ORDER BY 2, 3;
$$;

-- A6. Average APPROVED rating of a game (NULL when it has no approved reviews).
--     SELECT game_name, fn_game_avg_rating(game_id) FROM game;
CREATE OR REPLACE FUNCTION fn_game_avg_rating(p_game_id INTEGER)
RETURNS NUMERIC
LANGUAGE sql STABLE AS
$$
    SELECT ROUND(AVG(rating), 2)
    FROM review
    WHERE game_id = p_game_id AND status = 'approved';
$$;

-- A7. Number of games linked to a region (scalar function example).
--     SELECT fn_region_game_count('Andhra Pradesh');
CREATE OR REPLACE FUNCTION fn_region_game_count(p_region TEXT)
RETURNS INTEGER
LANGUAGE sql STABLE AS
$$
    SELECT COUNT(*)::INTEGER
    FROM game_region gr
    JOIN region r ON r.region_id = gr.region_id
    WHERE lower(r.region_name) = lower(btrim(p_region));
$$;


-- =====================================================================
-- PART B : STORED PROCEDURES
-- =====================================================================

-- B1. Add a game together with its categories and regions in ONE atomic step.
--     If any category or region name is unknown, an exception is raised and
--     the CALL is undone completely - the GAME row is not left behind.
--
--     CALL sp_add_game('Game name', 'Description', 'Outdoor', 2,
--                      ARRAY['Outdoor Game'], ARRAY['Punjab'], NULL);
CREATE OR REPLACE PROCEDURE sp_add_game(
    IN    p_game_name         VARCHAR,
    IN    p_description       TEXT,
    IN    p_environment       VARCHAR,
    IN    p_min_players       INTEGER,
    IN    p_categories        TEXT[],
    IN    p_regions           TEXT[],
    INOUT p_new_game_id       INTEGER,
    IN    p_association_type  VARCHAR DEFAULT 'Recorded by administrator'
)
LANGUAGE plpgsql AS
$$
DECLARE
    v_name TEXT;
    v_id   INTEGER;
BEGIN
    INSERT INTO game (game_name, description, environment, min_players)
    VALUES (p_game_name, p_description, p_environment, p_min_players)
    RETURNING game_id INTO p_new_game_id;

    FOREACH v_name IN ARRAY COALESCE(p_categories, ARRAY[]::TEXT[]) LOOP
        SELECT category_id INTO v_id
        FROM category WHERE lower(category_name) = lower(btrim(v_name));
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Unknown category "%" - game "%" was not added', v_name, p_game_name
                USING ERRCODE = 'foreign_key_violation',
                      HINT    = 'Insert the category into CATEGORY first, or fix the spelling.';
        END IF;
        INSERT INTO game_category (game_id, category_id) VALUES (p_new_game_id, v_id);
    END LOOP;

    FOREACH v_name IN ARRAY COALESCE(p_regions, ARRAY[]::TEXT[]) LOOP
        SELECT region_id INTO v_id
        FROM region WHERE lower(region_name) = lower(btrim(v_name));
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Unknown region "%" - game "%" was not added', v_name, p_game_name
                USING ERRCODE = 'foreign_key_violation',
                      HINT    = 'Insert the region into REGION first, or fix the spelling.';
        END IF;
        INSERT INTO game_region (game_id, region_id, association_type)
        VALUES (p_new_game_id, v_id, p_association_type);
    END LOOP;
END;
$$;

-- B2. Moderate a review (approve or reject).
--     CALL sp_moderate_review(1, 'approved');
CREATE OR REPLACE PROCEDURE sp_moderate_review(p_review_id INTEGER, p_status VARCHAR)
LANGUAGE plpgsql AS
$$
BEGIN
    IF p_status NOT IN ('approved', 'rejected', 'pending') THEN
        RAISE EXCEPTION 'Status must be approved, rejected or pending (got "%")', p_status
            USING ERRCODE = 'check_violation';
    END IF;

    UPDATE review SET status = p_status WHERE review_id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist', p_review_id
            USING ERRCODE = 'no_data_found';
    END IF;
END;
$$;


-- =====================================================================
-- PART C : TRIGGERS
-- =====================================================================

-- C1. created_at is set once and can never be changed by an UPDATE.
CREATE OR REPLACE FUNCTION trg_fn_keep_created_at()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
BEGIN
    NEW.created_at := OLD.created_at;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_game_keep_created_at ON game;
CREATE TRIGGER trg_game_keep_created_at
    BEFORE UPDATE ON game
    FOR EACH ROW EXECUTE FUNCTION trg_fn_keep_created_at();


-- C2. Review moderation workflow:
--     * every new review starts as 'pending' with the current timestamp;
--     * editing the rating or text sends it back to 'pending';
--     * created_at is preserved; a review cannot be moved to another user/game.
CREATE OR REPLACE FUNCTION trg_fn_review_moderation()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.status     := 'pending';
        NEW.created_at := CURRENT_TIMESTAMP;
    ELSE  -- UPDATE
        IF NEW.user_id <> OLD.user_id OR NEW.game_id <> OLD.game_id THEN
            RAISE EXCEPTION 'A review cannot be moved to another user or game'
                USING ERRCODE = 'integrity_constraint_violation';
        END IF;
        NEW.created_at := OLD.created_at;
        IF NEW.rating IS DISTINCT FROM OLD.rating
           OR NEW.review_text IS DISTINCT FROM OLD.review_text THEN
            NEW.status := 'pending';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_review_moderation ON review;
CREATE TRIGGER trg_review_moderation
    BEFORE INSERT OR UPDATE ON review
    FOR EACH ROW EXECUTE FUNCTION trg_fn_review_moderation();


-- C3. Normalise user details before they are stored
--     (trim spaces; store e-mail in lower case so uniqueness is case-insensitive).
CREATE OR REPLACE FUNCTION trg_fn_normalize_app_user()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
BEGIN
    NEW.username := btrim(NEW.username);
    NEW.email    := lower(btrim(NEW.email));
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_app_user_normalize ON app_user;
CREATE TRIGGER trg_app_user_normalize
    BEFORE INSERT OR UPDATE ON app_user
    FOR EACH ROW EXECUTE FUNCTION trg_fn_normalize_app_user();


-- C4. A regional name must not be the main name of any game
--     (e.g. you cannot add 'Kabaddi' as an alias of another game).
CREATE OR REPLACE FUNCTION trg_fn_alias_not_a_game_name()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
DECLARE
    v_game VARCHAR;
BEGIN
    NEW.alias_name := btrim(NEW.alias_name);

    SELECT game_name INTO v_game
    FROM game WHERE lower(game_name) = lower(NEW.alias_name);

    IF FOUND THEN
        RAISE EXCEPTION 'Alias "%" is already the main name of the game "%"', NEW.alias_name, v_game
            USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_game_alias_check ON game_alias;
CREATE TRIGGER trg_game_alias_check
    BEFORE INSERT OR UPDATE OF alias_name ON game_alias
    FOR EACH ROW EXECUTE FUNCTION trg_fn_alias_not_a_game_name();


-- C5. Prevent duplicate games entered under a regional name
--     (e.g. inserting a new game 'Pithoo' is blocked because it is
--      already recorded as a regional name of Lagori).
CREATE OR REPLACE FUNCTION trg_fn_game_not_an_alias()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
DECLARE
    v_existing VARCHAR;
BEGIN
    NEW.game_name := btrim(NEW.game_name);

    SELECT g.game_name INTO v_existing
    FROM game_alias a
    JOIN game g ON g.game_id = a.game_id
    WHERE lower(a.alias_name) = lower(NEW.game_name)
      AND a.game_id <> NEW.game_id
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION '"%" is already recorded as a regional name of "%"', NEW.game_name, v_existing
            USING ERRCODE = 'unique_violation',
                  HINT    = 'This is probably the same game. Add details to the existing game instead.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_game_name_check ON game;
CREATE TRIGGER trg_game_name_check
    BEFORE INSERT OR UPDATE OF game_name ON game
    FOR EACH ROW EXECUTE FUNCTION trg_fn_game_not_an_alias();


-- C6. A ruleset may be marked verified only if the game has at least one
--     supporting source in GAME_SOURCE (traceability rule).
CREATE OR REPLACE FUNCTION trg_fn_ruleset_needs_source()
RETURNS TRIGGER LANGUAGE plpgsql AS
$$
BEGIN
    IF NEW.is_verified
       AND NOT EXISTS (SELECT 1 FROM game_source WHERE game_id = NEW.game_id) THEN
        RAISE EXCEPTION 'Ruleset "%" cannot be verified: game % has no source in GAME_SOURCE',
                        NEW.ruleset_name, NEW.game_id
            USING ERRCODE = 'check_violation',
                  HINT    = 'Link a supporting source first, or insert the ruleset with is_verified = FALSE.';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ruleset_verification ON ruleset;
CREATE TRIGGER trg_ruleset_verification
    BEFORE INSERT OR UPDATE OF is_verified, game_id ON ruleset
    FOR EACH ROW EXECUTE FUNCTION trg_fn_ruleset_needs_source();
