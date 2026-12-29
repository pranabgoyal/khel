# Khel — Indian traditional games

[Open the live website](https://khel-mauve.vercel.app/) · [Try a live database request](https://khel-mauve.vercel.app/#pipeline)

Khel is a React and Express catalog of Indian traditional games. The local coursework version uses PostgreSQL with **18 tables**. Vercel serves the public website, the `khel` service on Render runs the Express API and MongoDB Atlas stores the hosted data. See the [deployment guide](docs/DEPLOYMENT.md) and [access and release checks](docs/DEPLOYMENT.md#6-access-and-release-checks).

On a fresh clone, install Node.js 24, open `website`, run `npm ci`, then `npm run build`. Configure one database as described in the [website guide](website/README.md). Use `npm run dev` for local development. A clone does not contain credentials or the original local database.

Double-click **Start Khel.cmd** on the configured PC and open [Khel](http://127.0.0.1:5174/). The launcher starts PostgreSQL if necessary and serves the compiled React website through Express.

**Keep the live database safe.** The local site uses `bharat_games` on port 5432. Its data and backups live outside this project. Keep `website/.env.local` private. Never run a coursework rebuild on this server. See the [website guide](website/README.md) for setup, credentials, backups, deployment and testing.

## Classroom materials

| File | What to show |
| --- | --- |
| [Excel workbook](docs/Indian_Traditional_Games_DBMS_Data.xlsx) | The 12-game seed dataset, table counts and a dictionary of all 90 fields |
| [ER diagram](docs/ER_Diagram.svg) or [PNG](docs/ER_Diagram.png) | Entities, relationships and cardinalities |
| [Relational schema](docs/Relational_Schema.svg) or [PNG](docs/Relational_Schema.png) | PostgreSQL types, primary keys, 20 foreign keys and nullable fields |
| [PostgreSQL guide](docs/POSTGRESQL_BEGINNER_GUIDE.txt) | Concepts, practice queries and viva examples |

Open [Pipeline](https://khel-mauve.vercel.app/#pipeline) to trace a game request. Vercel forwards the request to `khel` on Render. Express reads the game document from MongoDB Atlas and returns JSON. The local version joins PostgreSQL tables and uses transactions for catalog edits. Signed-in members can save games and contribute local traditions. [Analytics](https://khel-mauve.vercel.app/#analytics) combines browser activity with catalog geography and database aggregates.

The workbook is a shareable seed dataset. Its seven account and activity sheets contain only the table structures. Local edits persist in PostgreSQL and hosted edits persist in Atlas. Neither database automatically updates Excel. The seed leaves five optional display fields empty. The site supplies defaults from the catalog and local media. The map, videos, stories and mini-games use website files and existing records.

## Project layout

- `docs/` contains the presentation materials above.
- `website/` contains the React source, static assets, Express API, deployment entry, tests and compiled site. Run `npm run build` here after changing the frontend. The local launcher needs `dist/`.
- `postgresql/` contains the public schema, research data, classroom examples, validation scripts and website migrations.
- `tools/generate_seed_from_workbook.py` reads the 11 populated catalog sheets. It uses the first eight GAME fields for the base schema. It excludes private member data and website display overrides. With Python and openpyxl installed, generate a separate preview from the project root using `python tools/generate_seed_from_workbook.py docs/Indian_Traditional_Games_DBMS_Data.xlsx seed-preview.sql`. Targeting `postgresql/02_seed_data.sql` also regenerates the pgAdmin bundle.

## Database setup and testing

For daily use, run `npm run db:check` from `website/` to verify the connection and permissions. Run `npm run lint`, `npm test` and `npm run test:integration` for regression tests. Integration tests use disposable databases and build the frontend.

On a **separate, disposable PostgreSQL server** with pgcrypto available, use an owner with role creation privileges.

1. Run `postgresql/00_create_database.sql` against the maintenance database, then connect to the new `bharat_games` database.
2. Run `bharat_games_full.sql` in pgAdmin or `run_all.sql` in psql. Both run steps 01 through 07 for the 14 public tables. The 23 checks refer to a fresh seed.
3. Use 08 through 12 for the analytical queries, transactions, constraint tests and optional sample activity. Step 12 removes the sample activity from step 11.
4. Apply [13_website.sql](postgresql/13_website.sql) then [14_community.sql](postgresql/14_community.sql) to reach the full website schema. Configure a dedicated application login as described in the website guide.

## PostgreSQL design

The website uses 18 tables in two schemas and 11 report views. A game can have several rulesets, aliases, sources, regions and categories. The four catalog junction tables and favorite each use two foreign keys as a composite primary key. Review has a separate ID and a unique member/game pair.

### Tables and keys

| Table | Primary key | Foreign keys (on delete) | Key rules |
|---|---|---|---|
| `game` | `game_id` | – | name unique (case-insensitive); environment ∈ Indoor/Outdoor/Both |
| `app_user` | `user_id` | – | username and e-mail unique; e-mail format; hash only |
| `category` | `category_id` | – | name unique |
| `region` | `region_id` | – | name unique; type ∈ State/UT/Cultural Region |
| `equipment` | `equipment_id` | – | name unique |
| `source` | `source_id` | – | optional URL, unique when present |
| `game_category` | (`game_id`, `category_id`) | game CASCADE, category RESTRICT | – |
| `game_region` | (`game_id`, `region_id`) | game CASCADE, region RESTRICT | association_type required |
| `game_alias` | `alias_id` | game CASCADE | (game, alias) unique |
| `ruleset` | `ruleset_id` | game CASCADE | max ≥ min players |
| `game_equipment` | (`game_id`, `equipment_id`) | game CASCADE, equipment RESTRICT | quantity > 0 |
| `favorite` | (`user_id`, `game_id`) | both CASCADE | – |
| `review` | `review_id` | both CASCADE | rating 1–5; one review per user per game; status ∈ pending/approved/rejected |
| `game_source` | (`game_id`, `source_id`) | game CASCADE, source RESTRICT | supporting_information required |
| `community.profile` | user_id | user CASCADE | one optional profile per member |
| `community.session` | token_hash | user CASCADE | seven-day default expiry |
| `community.activity` | id | user and optional game CASCADE | game visit or quiz score |
| `community.contribution` | id | user and game CASCADE | moderated submissions |

**Why CASCADE and RESTRICT are mixed:** deleting a game should remove everything that
only exists because of that game. Deleting a region, category, equipment item or
source that games still point to is blocked, because that is reference data other
records depend on.

### Normalisation (3NF)

- **1NF:** no repeating groups or lists in a column. Regional names, rulesets,
  categories and regions are separate rows, not comma-separated text.
- **2NF:** in every composite-key table (e.g. `game_region`), each extra column
  (`association_type`, `cultural_notes`) depends on the *whole* pair, not just the game
  or just the region.
- **3NF:** no column depends on another non-key column. For example, `region_type`
  lives in `region`, not repeated in `game_region`. Equipment material lives in
  `equipment`, not in `game_equipment`.

### Triggers (business rules enforced by the database)

| Trigger | Rule |
|---|---|
| `trg_game_keep_created_at` | `created_at` can never be changed by an UPDATE |
| `trg_review_moderation` | New reviews always start as `pending`. Editing rating/text sends an approved review back to `pending`. |
| `trg_app_user_normalize` | Trims the username and lower-cases the e-mail, so `A@X.com` and `a@x.com` count as the same |
| `trg_game_alias_check` | An alias cannot be the main name of a game |
| `trg_game_name_check` | A new game cannot use a name already recorded as another game's regional name. Example: adding "Pithoo" is blocked because it is Lagori. |
| `trg_ruleset_verification` | A ruleset can be marked verified only if the game has a supporting source |

### Reporting and data quality

| Brief requirement | Query in `08_queries.sql` | Also available as |
|---|---|---|
| Games for a particular state | A1 | `fn_games_by_region('Karnataka')` |
| Games in a particular category | A2 | `fn_games_by_category('Board Game')` |
| Equipment for a particular game | A3 | `fn_game_equipment('Lagori')` (regional names work too) |
| Games with multiple rulesets | A4, A4b | `vw_game_rules` |
| Count of games per region | A5 | `vw_region_game_count` |
| Most popular by approved ratings | A6, A6b | `vw_game_popularity` |
| Games sharing similar equipment | A7a (same item), A7b (same material) | – |

On a fresh seed, each game has one ruleset and there are no reviews. Empty results for multiple rulesets and approved ratings are expected.

- **Kabaddi – Telangana (`game_region` 1003/13):** the note cites "a 2017 PIB
  release", but the only PIB entry in `source` (ID 15) is dated 26 July 2022 and does
  not mention Telangana. This association currently has no matching source record.
  Either add the 2017 release to `source` or remove the row. (It appears to be the
  July 2017 Lok Sabha reply "Promotion of Indigenous Sports" about SAI's IGMA centres.
  Confirm the original PIB link before adding it.)
- **Pallankuzhi** has environment `Both` and carries the *Indoor Game* tag alongside Board Game and Strategy Game.
  Verify the outdoor variant before changing either field.
- Every equipment item is specific to one game, so A7a (same equipment item) returns
  nothing. A7b matches on material instead and finds three pairs: cloth, stone and
  cowrie shells.
- `vw_data_gaps` lists what is still missing for each game. Aankh Micholi and
  Moksha Patam have no regions or regional names yet, and no game has a duration.


