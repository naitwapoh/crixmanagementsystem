# Directorcrix Management System

Track jobs, inventory, income and expenses across camera production, mining and lab or pharmacy operations. Values use whole Tanzanian shillings. Profit is recorded income minus expenses in the selected period.

![Demo dashboard](preview.png)

## Run locally

With Node 24 installed, run `npm ci`, then start `npm run dev` and `npm run portal` in separate terminals. Open http://localhost:5176. Run `npm test` with Chrome installed and both services running with Wi-Fi sharing off. Run `npm run build` for the static dashboard. The portal requires its own running Node process.

Use Business setup to switch from sample data to Local business records. Local and demo data are stored separately in this browser at this address. Clearing site data deletes both. Export JSON backups from Business setup. No automatic migration between workspaces. Keep patient and clinical data out of this operational tracker.

## Daily operations

1. Select a business at the top. The selection applies to all views. All businesses combines the owner's records and still requires a business on each new entry.
2. Add workers in Team. Record attendance and assign jobs. Active workers are expected to report daily unless recorded as absent or on leave.
3. In Local business records, use Team → Copy link for individual reporting links. For other devices on trusted private Wi-Fi, first select Enable Wi-Fi sharing, then copy the link. Keep the computer awake. Use the customer portal for read-only links to each customer's published bookings, invoices and quotes.
4. Review submissions under Daily reports. Choose Awaiting review for all dates, or History for all entries. Owner feedback stays internal. Reports summarizes hours, attendance and recorded financial activity per business.
5. Revoke links individually when no longer needed. Stop Wi-Fi sharing closes network access for all links. Restarting the portal resets sharing to off.

The owner dashboard is for a single trusted local browser profile. Use one owner tab. The portal stores published snapshots, access links and queued submissions in .directorcrix-portal.json in the computer user's home directory. Anyone with a link can use it. Local HTTP traffic is unencrypted. Do not expose these ports to the internet. The portal queues submissions until the local dashboard collects them. After a network address change, recopy the links. No external services are required for this mode.

Inbox and Calls are manually maintained. Automations evaluate recorded events while the workspace is open and create drafts. Ask supports local search and preset questions. It does not use a hosted AI model. No messages are transmitted to WhatsApp, email or phone providers. Invoice payments enter the ledger through Receive payment. Direct status edits only change the status.

## Supabase

1. Create a dedicated project and run supabase.sql in SQL Editor. It defines per-user database access and reserves a private storage bucket for future attachments.
2. Create a confirmed user under Authentication. Each user has their own records.
3. Put VITE_SUPABASE_URL and VITE_SUPABASE_KEY in .env.local as separate KEY=value lines. Use the project URL and client publishable key only. Never include secret or service role keys.
4. Restart Vite and choose Settings → Supabase cloud. Sign in with the confirmed email and password. Reload to see changes from another device.
5. Verify saving and reloading a test record and check that a second user cannot see it before using cloud records.
