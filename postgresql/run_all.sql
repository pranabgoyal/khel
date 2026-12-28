-- =====================================================================
-- Bharat Games - build everything with psql
-- ---------------------------------------------------------------------
--   cd path/to/bharat_games_db/postgresql
--   psql -U postgres -d bharat_games -f run_all.sql
--
-- Stops at the first error. Ends with the validation table (all PASS).
-- (pgAdmin cannot run \ir commands - use bharat_games_full.sql there.)
-- =====================================================================

\set ON_ERROR_STOP on
\pset footer off

\echo '01  Creating 14 tables and constraints...'
\ir 01_schema.sql
\echo '02  Loading researched seed data...'
\ir 02_seed_data.sql
\echo '03  Creating indexes...'
\ir 03_indexes.sql
\echo '04  Creating functions, procedures and triggers...'
\ir 04_functions_triggers.sql
\echo '05  Creating report views...'
\ir 05_views.sql
\echo '06  Setting up roles, permissions and password hashing...'
\ir 06_security.sql
\echo '07  Validating the build...'
\ir 07_validate_data.sql
\echo 'Done. Next: run 10_constraint_trigger_tests.sql, then explore 08_queries.sql.'
