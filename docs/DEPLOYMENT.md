# Khel deployment

[Open Khel](https://khel-mauve.vercel.app/) or [inspect a live request](https://khel-mauve.vercel.app/#pipeline).

Vercel serves React and forwards same-origin API requests to Express on Render. Render connects to MongoDB Atlas. The PostgreSQL installation on the original PC stays independent.

## 1. Set up Atlas

1. Create an Atlas project and a cluster. Create a dedicated database user with `readWrite` only on the `khel` database. Use a randomly generated password distinct from the website admin password.
2. In Render, open the `khel` service and select Connect → Outbound. In Atlas, allow the listed regional IP ranges. These ranges are shared with other Render customers, so the database login is still required. Keep the access list restricted. Visitors and administrators use the website from any network. Only direct database connections need an allowed IP. For a local import, temporarily allow the importing computer's public IP.
3. Choose **Connect → Drivers → Node.js**. Use the supplied URI with the database name `khel` before the question mark. URL-encode special characters in the credentials. Keep the URI private.
4. In `website/.env.local`, add one line with `MONGODB_URI=` followed by that URI. Leave the existing PostgreSQL settings on the configured PC intact. The seed command reads only MONGODB_URI. The normal local site continues to prefer DATABASE_URL.

See [Atlas connections](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) and [Render outbound IP ranges](https://render.com/docs/outbound-ip-addresses).

## 2. Load the catalog once

From the website directory with Node.js 24 and packages installed, run the preview first.

```sh
npm run seed:mongo -- --dry-run
npm run seed:mongo
```

Check that the target is the intended database before the second command. The import adds missing game IDs from `server/catalogSeed.json`, including 12 rulesets and 38 source links across 12 games. It leaves existing documents untouched. Avoid `--refresh` on an edited database. Check the games collection in Atlas. You can then remove the temporary PC IP entry and the local Atlas credential if no longer needed.

Only public catalog data is included. Hosted users start with new accounts. No local credentials, sessions, personal histories or private stories are uploaded. The website creates member, session, activity, contribution and counter collections as needed. Guest bookmarks, attendance and local analytics remain in the browser. SQL report views and approved review counts remain specific to the local coursework version.

## 3. Run Express on Render

The production service is [khel](https://dashboard.render.com/web/srv-dcpbtel9fdbs73bbfk80) in Singapore. Use the free Node web service with the GitHub repository, branch `main`, root `website`, build command `npm ci --omit=dev`, start command `node server/index.js` and health path `/api/health`.

| Render setting | Purpose |
| --- | --- |
| NODE_VERSION | 24 |
| NODE_ENV | production |
| MONGODB_URI | Private Atlas connection with database name khel |
| ADMIN_PASSWORD | Website administrator password |
| SESSION_SECRET | Random admin cookie signing secret |
| KHEL_PROXY_SECRET | Separate random secret shared with the Vercel function |

Generate independent secrets with a password manager. Keep all credentials out of Git, frontend variables and browser storage. Leave DATABASE_URL unset on Render. Rotate SESSION_SECRET when changing admin access to invalidate existing cookies.

The free service can sleep after 15 minutes without traffic. Read requests retry while the service starts. Writes are never automatically retried. If a write times out, check the saved record before sending it again.

## 4. Connect Vercel to GitHub

Use `pranabgoyal/khel`, branch `main`, root `website`, Vite, Node 24, build command `npm run build` and output directory `dist`. Set only these two sensitive production variables on Vercel.

| Variable | Value |
| --- | --- |
| KHEL_API_ORIGIN | The HTTPS URL shown on the Render `khel` service, without a trailing slash |
| KHEL_PROXY_SECRET | The same private proxy secret as on Render |

Render keeps the assigned hostname when a service is renamed. Copy the URL from the dashboard instead of deriving it from the service name. The public link remains [khel-mauve.vercel.app](https://khel-mauve.vercel.app/).

The function in `api/index.js` forwards API calls to the configured backend. Cookies remain on the website domain. Direct Render API calls require the proxy secret, except for the health check. Public catalog reads are available to every visitor. Admin edits and moderation require a separate authenticated admin session.

Vercel builds automatically on pushes to main. Render uses manual deployment. For backend changes, use **Manual Deploy → Deploy latest commit** on the `khel` service in the Render dashboard, then verify both services. After updating secrets, redeploy each affected service.

## 5. Verify the deployment

- Confirm `/api/games` on Vercel returns the catalog with the response header `X-Catalog-Source: MongoDB`. The homepage can also display an offline catalog.
- Open Pipeline and run a live request. Check for HTTP 200 and MongoDB. The 18-table schema describes the PostgreSQL coursework model.
- Direct requests to the Render games endpoint should return 403. Unauthenticated admin requests through Vercel should return 401.
- From `website`, run `npm run lint`, `npm test` and `npm run test:integration`. The suite exercises registration, bookmarks, quiz history, moderation, catalog edits and deletion on isolated databases.

For use beyond the college demonstration, plan for email verification, account recovery, a shared rate limiter and a user data retention policy.
