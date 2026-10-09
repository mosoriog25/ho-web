# H&O migration to Vercel

Source: af9466e on v1-operativa, the currently published Netlify version.
Target team: proyectos-martin-osorio. Project: ho-web.

## Runtime configuration

- Use Node.js 22 or 24, Next.js preset, root directory `./`.
- Production must deploy the migration branch based on v1-operativa, not the older main branch.
- Preserve the production values of NEXT_PUBLIC_HO_MODE, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
- SUPABASE_SERVICE_ROLE_KEY stays server-only. Configure RATE_LIMIT_SALT and CRON_SECRET as protected server variables.
- Do not copy local/demo settings without checking Netlify's current production configuration.
- Keep the existing Supabase database, Storage and staff authorization.
- Add the exact Vercel auth callback URL to Supabase only if admin testing needs it; keep homotors.cl URLs.

## Platform changes

- Vercel uses its platform-supplied forwarded IP headers. Netlify headers are ignored on Vercel.
- Daily cleanup uses authenticated GET from Vercel Cron. Existing authenticated POST remains compatible with Netlify.
- The cleanup schedule is 00:00 UTC daily, as the existing Netlify @daily schedule.
- Temporary rate-limit diagnostic logs are removed.
- Uploads already use signed direct Supabase Storage uploads, avoiding the Vercel function body limit.

## Verification and cutover

1. Build, TypeScript, lint and scripts/qa/vercel-migration.mts.
2. Deploy and verify public pages, photos, security headers, availability, admin gate and unauthorized cleanup requests.
3. Test bookings/quotes only with an isolated approved test workflow; never create customer-looking entries.
4. Add homotors.cl and www.homotors.cl in Vercel and use its exact DNS recommendations. Preserve MX/TXT and other unrelated records.
5. Verify HTTPS, canonical URLs, robots.txt and sitemap.xml after DNS change.
6. Stop the old Netlify cleanup schedule after cutover to avoid duplicate work. Keep its deployment for rollback.
7. Do not cancel Netlify before the migration is verified.

## Vercel project created (2026-10-09)

- Team: proyectos-martin-osorio; project ID: prj_bVk313IKsW3X44djih60ugVQUAxN.
- Temporary production domain: ho-web-navy.vercel.app.
- Production branch: codex/vercel-migration.
- Six production variables configured in the dashboard. Private values are not stored in this repository.
- Local validation: TypeScript, targeted ESLint, migration authentication tests and Next.js webpack production build passed. Turbopack could not bind its internal port in the local sandbox.
- Custom domain cutover pending validation of the Vercel deployment.
