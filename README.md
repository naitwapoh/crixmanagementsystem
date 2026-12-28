# Directorcrix Management System

One owner account manages Camera & Production, Mining and Lab & Pharmacy. Select a business at the top or choose All businesses. Workers only see their own assigned jobs and report history. The owner can see all reports and filter by business, date and review status.

![Sample owner dashboard](preview.png)

## Run the account system locally

Use Node 24 and run these commands from the project folder.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:5180. First run creates a private one-time code in the current user's home folder under .directorcrix/owner-setup.txt. Choose Activate account, set an owner username and password, and paste the code. The code expires after 24 hours. Restart the server to regenerate an expired unused owner code. The file is removed after activation. Keep this file private.

## Daily work

1. Select the business and open Team → New worker. Save a name and role. In Worker logins, enter a unique username and select Create login. Share the username and activation code privately with that person. Each code works once and expires in 24 hours.
2. Workers open the same sign-in page, choose Activate account, and set their own password of at least 12 characters. Subsequent sign-ins use the username and password. Reset login invalidates previous access. Revoking access or marking a worker inactive removes their login and keeps their reports.
3. Create a job and assign a worker in its business. The worker can submit one report per Tanzania calendar day, with an optional job, hours, results and an urgent flag. They cannot select a different business. Keep patient details and clinical information out of this operational tracker.
4. The owner dashboard refreshes about every ten seconds. Open Daily reports to review, mark for follow-up or check missing submissions. Active workers are expected to report unless marked absent or on leave. On phones, use Reports for daily submissions and More → Business reports for printable summaries.
5. Business setup exports all business records as JSON. Store exports privately. To back up accounts as well, stop the server and back up the entire data directory securely.

## Local preview and tests

The development preview at http://localhost:5176 uses browser-only storage for demo and local records. It is separate from the account database. Never expose the preview or the legacy link portal to the internet. The previous Wi-Fi portal and Supabase SQL are not used by the account server. The manager inbox is manual. No calls, WhatsApp messages or emails are sent.

Run npm test with npm run dev running, and npm run test:accounts after building. Tests require Chrome. The account test starts an isolated server and database with synthetic accounts. It checks mobile navigation, worker activation, authorization, daily submission, owner visibility and revocation.

## Vercel with Supabase Postgres

Use the Vite preset, the repository root, and the default dist output. The api directory deploys the account endpoints separately from the static dashboard. Set SUPABASE_DB_URL as a sensitive Production variable containing the transaction pooler URI for the dedicated app role. Use the private directorcrix schema. The role needs usage and create on that schema. Keep development and preview deployments separate from production data. The application manages its own sessions. The legacy supabase.sql file and API keys are not used.

Set OWNER_SETUP_CODE as a sensitive Production environment variable with a random value of at least 24 characters. Do not prefix these server variables with VITE_. Redeploy after configuring them. The first API request creates the directorcrix schema and a 24-hour owner activation. On the live site select Activate account, enter the private setup code and choose a username and password. Remove the setup variable after successful activation. A new code cannot override an activated owner.

The cloud database starts empty. The local SQLite database and setup file stay on the original computer. To check the cloud deployment, a signed-out request to /api/me should return JSON with status 401. Run npm run test:postgres after building to exercise the PostgreSQL adapter with an isolated PGlite database.

## Alternative single-server deployment

The account server uses Express and SQLite. It runs locally by default. Use a single Node service with persistent private storage, HTTPS via one trusted reverse proxy that overwrites forwarding headers, and no direct public access to the upstream port. Set NODE_ENV=production, PORT, DATA_DIR outside the web root, and a strong random SESSION_SECRET through the host's secret manager. Back up the persistent data directory. A new database has its own owner activation code. Do not publish credentials or setup files. A static upload of dist alone cannot serve the login API.
