# Deploy Khel with MongoDB Atlas and Vercel

GitHub stores the project files. Vercel builds the React site and serves the Express API. Atlas holds the hosted data. The PostgreSQL installation on the original PC stays independent.

## 1. Set up Atlas

1. Create an Atlas project and a cluster. Create a dedicated database user with `readWrite` only on the `khel` database. Use a randomly generated password distinct from the website admin password.
2. Add your current public IP to the Atlas IP access list for the initial import. For hosting, allow the outbound IP addresses of the Vercel functions. Vercel uses dynamic outbound addresses by default. Fixed egress is a paid option. If it is unavailable, use a backend with controlled egress or a supported private connection. Do not assume the GitHub or PC address covers Vercel.
3. Choose **Connect → Drivers → Node.js**. Use the supplied URI with the database name `khel` before the question mark. URL-encode special characters in the credentials. Keep the URI private.
4. In `website/.env.local`, add one line with `MONGODB_URI=` followed by that URI. Leave the existing PostgreSQL settings on the configured PC intact. The seed command reads only MONGODB_URI. The normal local site continues to prefer DATABASE_URL.

See [Atlas connections](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/) and [Vercel static outbound addresses](https://vercel.com/docs/networking/static-ips).

## 2. Load the catalog once

From the website directory with Node.js 24 and packages installed, run the preview first.

```sh
npm run seed:mongo -- --dry-run
npm run seed:mongo
```

Check that the target is the intended database before the second command. The import adds missing game IDs from `server/catalogSeed.json`, including 12 rulesets and 38 source links across 12 games. It leaves existing documents untouched. Avoid `--refresh` on an edited database. Check the games collection in Atlas. You can then remove the temporary PC IP entry and the local Atlas credential if no longer needed.

Only public catalog data is included. Hosted users start with new accounts. No local credentials, sessions, personal histories or private stories are uploaded. The website creates member, session, activity, contribution and counter collections as needed. Guest bookmarks, attendance and local analytics remain in the browser. SQL report views and approved review counts remain specific to the local coursework version.

## 3. Import from GitHub

In [Vercel](https://vercel.com/new), import `pranabgoyal/khel`. Use the production branch `main`, root directory `website`, Vite preset, Node.js 24, build command `npm run build` and output directory `dist`. The function entry is `api/index.js` and the project includes `vercel.json`. Do not run the Windows launcher on Vercel.

Set the following [server environment variables](https://vercel.com/docs/environment-variables) as sensitive values for Production. Keep preview deployments isolated from production data.

| Name | Value |
| --- | --- |
| MONGODB_URI | The private Atlas connection URI including /khel |
| ADMIN_PASSWORD | The chosen website administrator password |
| SESSION_SECRET | A separate random value used to sign admin cookies |

Do not set `DATABASE_URL` or `KHEL_LOCAL_POSTGRES` on Vercel. Never use a `VITE_` prefix for these secrets. Generate a session secret privately with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Rotate the secret when changing admin access to invalidate existing admin cookies. Redeploy after environment changes.

## 4. Verify the deployment

- Check that `/api/games` returns the catalog with the response header `X-Catalog-Source: MongoDB`. A working homepage alone can be the read-only fallback.
- Open `/#pipeline` and run a live request. Check for HTTP 200 and MongoDB. The 18-table diagram describes the PostgreSQL coursework model.
- Check a game’s rules, sources and video. Create a test member, save a favorite, sign out and sign back in. Submit a contribution, then sign in as administrator and review the queue.
- Confirm records remain after a redeploy. If the API is unavailable, check network access, the database name and credentials before reseeding.

For a public launch beyond classroom use, plan email verification, recovery, shared rate limits across serverless instances and a user data retention policy.