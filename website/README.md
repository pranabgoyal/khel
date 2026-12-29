# Khel website

## Daily use on the configured Windows PC

Double-click Start Khel.cmd in the project folder, or run `npm start` from website. Open http://127.0.0.1:5174/. The startup check starts the local PostgreSQL 17 cluster if necessary and verifies it before launching Express. It never creates, reseeds or drops a database. Ctrl+C stops the website. To also stop PostgreSQL, close any other connections first and run `npm run db:stop`. Restart with `npm start`. After editing React source, run `npm run build` and refresh the page.

On the configured PC the launcher uses an existing local PostgreSQL cluster. Keep the local environment file, owner credentials and backups private. Use pgAdmin Backup or pg_dump for bharat_games and preserve roles and configuration separately. Never copy a running data directory as a backup.

This configuration is machine-specific. Never run initdb, the coursework rebuild, or scripts 00–12 against the live database. The optional demo runs separately on port 5175 and discards its records when stopped. For code development, npm run dev also starts the local cluster if configured. Do not point a hosted deployment at this loopback-only address.


## Use an existing PostgreSQL database

1. Start the existing PostgreSQL server. Use a login with access to the Bharat Games database. For the supplied schema, a dedicated login inheriting bharat_editor supports the website. The coursework's bharat_readonly role only has access to selected reports and cannot read all catalog tables.
2. From website, run `npm ci` on Node 24 if dependencies are missing. Use .env.local (copy .env.example only if missing). Enter DATABASE_URL in the form `postgresql://USER:PASSWORD@HOST:5432/bharat_games`. URL-encode special characters. Set ADMIN_PASSWORD and a separate random SESSION_SECRET for administration. Keep these values private.
3. Run `npm run db:check`. This reads the catalog and checks schema and grants without changing records. The standard dataset has 12 games, 12 rulesets and 38 source links. Existing edits can change these totals.
4. Run `npm run dev`. Vite proxies /api to Express on port 3001. Restart after changing environment variables. Look for PostgreSQL collection or PostgreSQL · read only on the page.
5. For editing, back up the database and run [13_website.sql](../postgresql/13_website.sql) once in the target database as its owner. It adds five nullable presentation columns to game in a transaction. Repeat the connection check and reload the page. Do not run run_all.sql, bharat_games_full.sql or 01_schema.sql against existing data. Those rebuild the tables.

## Behavior

- PostgreSQL takes priority when DATABASE_URL is set. Otherwise the API uses MONGODB_URI. A database outage shows a labeled read-only bundle. Retry reloads the active database. A live empty database stays empty. There is no automatic synchronization or write failover.
- The editor assigns stable IDs on the server. The original 1001–1012 IDs remain intact. Guest bookmarks use local storage. Signed-in members save bookmarks in PostgreSQL public.favorite or the MongoDB member document. Switching between unrelated catalogs can produce ID collisions.
- Use a middle dot between regions and commas between aliases, equipment and additional categories. Existing linked metadata survives ordinary edits. New region names default to Cultural Region with association Website entry. Review classifications in PostgreSQL when adding new states or union territories.
- PostgreSQL stores the players display label separately from numerical player limits. Rules, sources, duration, origin and numerical limits remain managed in SQL. Seed artwork and native names are used when the ID and name match and no custom values exist.
- DELETE follows the schema's cascades, including rules, source links, reviews and favorites. Admin sessions last up to 12 hours. Changing SESSION_SECRET invalidates existing admin sessions.
- MongoDB seeding is separate. Preview with `npm run seed:mongo -- --dry-run`. Run `npm run seed:mongo` to add missing IDs. Only use `npm run seed:mongo -- --refresh` to overwrite matching seed fields intentionally.

## Verification

Run from website.

    npm test
    npm run lint
    npm run build
    npm run test:integration

The integration command builds the production client and launches temporary databases and a headless Chrome browser. It sets its own targets and credentials. Windows x64 installs PostgreSQL 17 binaries as an optional package. Elsewhere set PG_BIN to a PostgreSQL binary directory with initdb, pg_ctl and pgcrypto installed. Run as a non-root user. Install Chrome or set CHROME_CHANNEL to a supported installed browser channel. The MongoDB test downloads and caches a server binary on its first run.

The suite runs scripts 00–14 and the one-file SQL build in disposable databases. It checks both build paths, transaction demos, test account isolation, the unmigrated schema, migration repeatability, the editor role and browser workflows. It never needs the live password. For production follow the [Vercel, Render and Atlas guide](../docs/DEPLOYMENT.md). The hosted Express API runs on the `khel` service in Render. Only the backend needs the Atlas credentials. Localhost URLs only work locally.

## Frontend and media

The gallery, featured game and admin preview share 12 original illustrated WebP files in public/games. Choose artwork from the editor or leave it blank for the coloured title fallback. Images are decorative interpretations of the games. Use the linked rules for exact layouts.

The Players field filters by total participants. Use an integer, a range such as 2–4, or a minimum such as 6+ in the editor. A blank filter includes games with unspecified counts. The equipment checklist resets when you close a game.

Video links and quiz clues are curated in src/discovery.js. Direct links are matched to the original game ID and name, independently of the artwork selection. Custom games get a labeled YouTube search instead. YouTube opens in a separate tab and needs internet access. No video files or third-party player scripts are bundled. To extend the quiz, register the new ID, name and artwork in the seed catalog and add a clue and YouTube ID to guides. Keep the seed and coverage tests aligned.

Fonts are served locally with licenses in public/fonts. The browser integration test blocks external HTTPS to check local rendering and does not attempt to play videos.

## Planning and stories

Select a game, then Plan a game. The planner uses that record’s group size, equipment and video. Unknown player counts allow 2–24. Session lengths are user choices. Shuffle assigns teams or a turn order without storing names. Copy invite writes to the clipboard on supported browsers. Calendar file exports a single event as an .ics file. The start uses the local device time and exports to UTC. Nothing is automatically sent or saved to PostgreSQL.

The atlas shows linked places only. Unlinked areas form a noninteractive silhouette. The source map uses historical boundaries. Player profiles and game history are sourced editorial content in src/Stories.jsx linked by original game ID and name.

## Analytics and pipeline

Open /#analytics to rank game detail opens, recorded sessions or attendances. Group totals count repeat participants each time. Session logs and detail opens are local to this browser (khel.activity.v1) and exclude missing game IDs. Regional counts derive from the active catalog. With PostgreSQL, GET /api/games can also expose aggregate favorites and approved review counts from vw_game_popularity. MongoDB aggregates member favorites. Approved review counts come from PostgreSQL only. They are distinct from browser bookmarks.

Open /#pipeline for a classroom walkthrough. Select the active database stage for a simplified query, choose a game and run the live read. The request uses the existing read-only GET endpoint. Response timing includes network and JSON parsing. Show the junction table diagram and the admin transaction path, then open Deployment to compare local PostgreSQL with the hosted route through Vercel, Render (`khel`) and MongoDB Atlas. No secrets, arbitrary SQL input, deployment or schema migration are required for this demo.

## Operational checks

- Run `npm ci` after dependency changes. Restart Express after changing server code or secrets. Rebuilding dist alone updates only the client.
- The login endpoint limits unsuccessful requests to 10 per 15 minutes per client IP within one Express process. For public multi-instance deployments, configure shared throttling or a platform-level limit and verify the hosting proxy configuration. A process restart resets in-memory counters.
- Admin logout revokes that session on the server and clears the cookie. Render stores keyed token hashes in the Atlas sessions collection. The local PostgreSQL website keeps admin sessions in memory until logout, expiry or restart. Member sessions use the active database and survive restarts.
- The development API and the offline launcher listen only on this computer. Vercel requires both proxy settings. See the [access and release checks](../docs/DEPLOYMENT.md#6-access-and-release-checks).
- The SQL demo scripts use three fixed test identities and known demo passwords. Use a disposable database for demonstrations. The setup and cleanup scripts check each exact identity before removal. A conflicting real account should be investigated, not deleted.
- The editor overwrites the submitted fields. Avoid simultaneous editing of the same record until conflict detection is added. Before using the editor with new import formats, check for literal commas in aliases, categories and equipment, which the form treats as list separators.

## Player and heritage extension

Run `npm ci` in website. For a separate local demonstration, `npm run demo` builds the site and sets up a new temporary PostgreSQL cluster on loopback using the same tooling as the integration suite. Open http://127.0.0.1:5175 and use the one-time demo environment's admin password printed in the terminal. Use fictitious data. Stopping this demo with Ctrl+C removes that cluster, including its player accounts and contributions. The normal development command continues to read .env.local.

For an existing persistent PostgreSQL catalog, back up first. Apply [13_website.sql](../postgresql/13_website.sql) then [14_community.sql](../postgresql/14_community.sql) as the owner. The second script adds a separate community schema and grants the server's bharat_editor role access to player functions, favorites and the new schema. Run `npm run db:check` and restart the API. Never use a rebuild script on a populated database. MongoDB provides the corresponding member features through server/mongoCommunity.js. Offline browsing has no account service.

- Use the player icon to register, set preferences and view the last 20 play logs and practice scores. PostgreSQL uses pgcrypto and MongoDB uses salted scrypt hashes. Login sets an HTTP-only cookie for seven days, with a hashed session identifier stored in the active database. Logout removes that session. Guest favorites remain local. Account favorites sync to the active database. Session attendance on Analytics remains a separate local feature.
- Open a game and choose I played this to record an activity. Quiz results are client-reported practice history, not verified competition scores.
- In a game, use Community heritage to submit a local name, memory, rule or equipment tip, optionally with a public HTTPS reference or photo link. This is a moderated text and link workflow, not a file upload service. Administrators use Review heritage contributions to approve, reject or unpublish entries. Only approved content is public. Names and emails are excluded from the public response. Refresh to fetch updates from other sessions.
- Open /#guide for the game finder, sourced historical milestones and A4 kits. Use your browser print dialog to save PDFs. The three printable boards are practice layouts.
- Before public launch, configure HTTPS, persistent storage, a shared rate limiter, email verification, account recovery, and a retention policy. These demo accounts do not verify ownership of an email address.

