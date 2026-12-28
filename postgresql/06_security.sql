-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 06_security.sql : Password hashing, roles and permissions
-- ---------------------------------------------------------------------
-- Run as the database owner / superuser (e.g. the 'postgres' user).
-- Re-runnable.
--
-- 1. Passwords are never stored in plain text. They are hashed with bcrypt
--    (pgcrypto's crypt + gen_salt('bf')). Even the admin cannot read them.
-- 2. Users are created and checked ONLY through SECURITY DEFINER functions,
--    so the application role never needs to read the password_hash column.
-- 3. Four group roles separate duties (least privilege):
--
--    Role             Who                    Can do
--    ---------------  ---------------------  ----------------------------------------
--    bharat_admin     DBA / project owner    everything
--    bharat_editor    content curator        add/edit games and reference data,
--                                            moderate reviews; no access to e-mails
--                                            or password hashes
--    bharat_app       Flask backend          read content, register/login users,
--                                            manage favourites and reviews
--    bharat_readonly  viewer / report user   read content and public report views
--                                            only; no user, review or favourite rows
--
--    These are NOLOGIN group roles. To log in, create a login user and add it
--    to a group (example at the end of this file).
-- =====================================================================

SET client_min_messages = warning;

-- ---------------------------------------------------------------------
-- 1. Password hashing extension (ships with PostgreSQL; "trusted" since v13)
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 2. Credential functions
-- ---------------------------------------------------------------------

-- Register a user; the password is hashed inside the database.
--   SELECT fn_register_user('asha_k', 'asha@example.com', 'a-long-password');
CREATE OR REPLACE FUNCTION fn_register_user(p_username TEXT, p_email TEXT, p_password TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS
$$
DECLARE
    v_user_id INTEGER;
BEGIN
    IF p_password IS NULL OR char_length(p_password) < 8 THEN
        RAISE EXCEPTION 'Password must be at least 8 characters long'
            USING ERRCODE = 'check_violation';
    END IF;

    INSERT INTO app_user (username, email, password_hash)
    VALUES (p_username, p_email, crypt(p_password, gen_salt('bf', 10)))
    RETURNING user_id INTO v_user_id;

    RETURN v_user_id;
END;
$$;

-- Check a login (by username or e-mail). Returns the user_id, or NULL if wrong.
--   SELECT fn_verify_login('asha_k', 'a-long-password');
CREATE OR REPLACE FUNCTION fn_verify_login(p_login TEXT, p_password TEXT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS
$$
    SELECT user_id
    FROM app_user
    WHERE (username = btrim(p_login) OR email = lower(btrim(p_login)))
      AND password_hash = crypt(p_password, password_hash);
$$;

-- Change a password after re-checking the old one. Returns TRUE on success.
CREATE OR REPLACE FUNCTION fn_change_password(p_user_id INTEGER, p_old_password TEXT, p_new_password TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS
$$
BEGIN
    IF p_new_password IS NULL OR char_length(p_new_password) < 8 THEN
        RAISE EXCEPTION 'New password must be at least 8 characters long'
            USING ERRCODE = 'check_violation';
    END IF;

    UPDATE app_user
    SET password_hash = crypt(p_new_password, gen_salt('bf', 10))
    WHERE user_id = p_user_id
      AND password_hash = crypt(p_old_password, password_hash);

    RETURN FOUND;
END;
$$;

-- ---------------------------------------------------------------------
-- 3. Group roles (created only if they do not exist; roles are server-wide)
-- ---------------------------------------------------------------------
DO $$
DECLARE
    r TEXT;
BEGIN
    FOREACH r IN ARRAY ARRAY['bharat_admin', 'bharat_editor', 'bharat_app', 'bharat_readonly'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
            EXECUTE format('CREATE ROLE %I NOLOGIN', r);
        END IF;
    END LOOP;
END;
$$;

-- Start from a clean slate so re-running gives exactly the grants below
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM bharat_admin, bharat_editor, bharat_app, bharat_readonly;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM bharat_admin, bharat_editor, bharat_app, bharat_readonly;

GRANT USAGE ON SCHEMA public TO bharat_admin, bharat_editor, bharat_app, bharat_readonly;

-- Sensitive routines: nobody may call them unless granted below
REVOKE EXECUTE ON FUNCTION  fn_register_user(TEXT, TEXT, TEXT)          FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION  fn_verify_login(TEXT, TEXT)                 FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION  fn_change_password(INTEGER, TEXT, TEXT)     FROM PUBLIC;
REVOKE EXECUTE ON PROCEDURE sp_add_game(VARCHAR, TEXT, VARCHAR, INTEGER, TEXT[], TEXT[], INTEGER, VARCHAR) FROM PUBLIC;
REVOKE EXECUTE ON PROCEDURE sp_moderate_review(INTEGER, VARCHAR)        FROM PUBLIC;

-- ---------------------------------------------------------------------
-- 4. bharat_admin : full control
-- ---------------------------------------------------------------------
GRANT ALL PRIVILEGES ON ALL TABLES    IN SCHEMA public TO bharat_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO bharat_admin;
GRANT EXECUTE        ON ALL ROUTINES  IN SCHEMA public TO bharat_admin;

-- ---------------------------------------------------------------------
-- 5. bharat_editor : curates game content, moderates reviews
-- ---------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON
    game, category, region, equipment, source,
    game_category, game_region, game_alias, ruleset, game_equipment, game_source
TO bharat_editor;

GRANT SELECT ON review TO bharat_editor;
GRANT UPDATE (status) ON review TO bharat_editor;          -- moderate only; cannot rewrite reviews
GRANT SELECT (user_id, username) ON app_user TO bharat_editor;   -- no e-mail, no password hash

GRANT SELECT ON
    vw_game_overview, vw_game_region_details, vw_game_equipment_details, vw_game_rules,
    vw_game_references, vw_region_game_count, vw_category_game_count, vw_game_popularity,
    vw_data_gaps, vw_pending_reviews, vw_user_activity
TO bharat_editor;

GRANT EXECUTE ON PROCEDURE sp_add_game(VARCHAR, TEXT, VARCHAR, INTEGER, TEXT[], TEXT[], INTEGER, VARCHAR) TO bharat_editor;
GRANT EXECUTE ON PROCEDURE sp_moderate_review(INTEGER, VARCHAR) TO bharat_editor;

-- ---------------------------------------------------------------------
-- 6. bharat_app : what the optional Flask backend connects as
-- ---------------------------------------------------------------------
GRANT SELECT ON
    game, category, region, equipment, source,
    game_category, game_region, game_alias, ruleset, game_equipment, game_source
TO bharat_app;

GRANT SELECT (user_id, username, email) ON app_user TO bharat_app;   -- never password_hash
GRANT SELECT, INSERT, DELETE ON favorite TO bharat_app;
GRANT SELECT, INSERT, DELETE ON review   TO bharat_app;
GRANT UPDATE (rating, review_text) ON review TO bharat_app;          -- cannot self-approve

GRANT SELECT ON
    vw_game_overview, vw_game_region_details, vw_game_equipment_details, vw_game_rules,
    vw_game_references, vw_region_game_count, vw_category_game_count, vw_game_popularity
TO bharat_app;

GRANT EXECUTE ON FUNCTION fn_register_user(TEXT, TEXT, TEXT)      TO bharat_app;
GRANT EXECUTE ON FUNCTION fn_verify_login(TEXT, TEXT)             TO bharat_app;
GRANT EXECUTE ON FUNCTION fn_change_password(INTEGER, TEXT, TEXT) TO bharat_app;

-- ---------------------------------------------------------------------
-- 7. bharat_readonly : content and public reports only
-- ---------------------------------------------------------------------
GRANT SELECT ON
    game, category, region, equipment, source,
    game_category, game_region, game_alias, ruleset, game_equipment, game_source
TO bharat_readonly;

GRANT SELECT ON
    vw_game_overview, vw_game_region_details, vw_game_equipment_details, vw_game_rules,
    vw_game_references, vw_region_game_count, vw_category_game_count, vw_game_popularity,
    vw_data_gaps
TO bharat_readonly;
-- Deliberately NOT granted: app_user, favorite, review, vw_pending_reviews, vw_user_activity

-- ---------------------------------------------------------------------
-- 8. Tables created later by the owner are automatically admin-accessible
-- ---------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES    TO bharat_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO bharat_admin;

-- ---------------------------------------------------------------------
-- 9. Creating real login users (run manually; choose your own passwords)
-- ---------------------------------------------------------------------
-- CREATE ROLE flask_app   LOGIN PASSWORD 'choose-a-strong-password' IN ROLE bharat_app;
-- CREATE ROLE viva_viewer LOGIN PASSWORD 'choose-a-strong-password' IN ROLE bharat_readonly;
--
-- Quick test without creating logins (as superuser):
--   SET ROLE bharat_readonly;
--   SELECT * FROM app_user;      -- ERROR: permission denied
--   RESET ROLE;
