-- =====================================================================
-- Bharat Games - Indian Traditional Games DBMS
-- 00_create_database.sql : Create the empty database
-- ---------------------------------------------------------------------
-- Run this ONCE while connected to the default "postgres" database.
--   psql   : psql -U postgres -f 00_create_database.sql
--   pgAdmin: open a Query Tool on the "postgres" database and run it
--            (or right-click Databases > Create > Database..., name: bharat_games)
--
-- Then connect to bharat_games and run the remaining scripts:
--   psql   : psql -U postgres -d bharat_games -f run_all.sql
--   pgAdmin: refresh Databases, click bharat_games, open a NEW Query Tool,
--            open bharat_games_full.sql and press F5.
-- =====================================================================

-- To start again from nothing, uncomment the next line (deletes everything):
-- DROP DATABASE IF EXISTS bharat_games;

CREATE DATABASE bharat_games
    WITH ENCODING = 'UTF8'
         TEMPLATE = template0;

COMMENT ON DATABASE bharat_games IS 'Bharat Games - Indian Traditional Games Database Management System';
