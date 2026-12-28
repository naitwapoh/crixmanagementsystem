# Directorcrix Management System

Track jobs, inventory, income and expenses across camera production, mining and lab or pharmacy operations. Values use whole Tanzanian shillings. Profit is recorded income minus expenses in the selected period.

![Demo dashboard](preview.png)

## Run locally

With Node 24 installed, run npm ci and npm run dev. Open http://localhost:5176. Run npm test with Chrome installed and the server running. Run npm run build for the static dist directory.

Use Settings to switch from sample data to Local business records. Local and demo data are stored separately in this browser at this address. Clearing site data deletes both. Export JSON backups from Settings. No automatic migration between workspaces. Keep patient and clinical data out of this operational tracker.

## Supabase

1. Create a dedicated project and run supabase.sql in SQL Editor. It defines per-user database access and reserves a private storage bucket for future attachments.
2. Create a confirmed user under Authentication. Each user has their own records.
3. Put VITE_SUPABASE_URL and VITE_SUPABASE_KEY in .env.local as separate KEY=value lines. Use the project URL and client publishable key only. Never include secret or service role keys.
4. Restart Vite and choose Settings → Supabase cloud. Sign in with the confirmed email and password. Reload to see changes from another device.
5. Verify saving and reloading a test record and check that a second user cannot see it before using cloud records.