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
- Domain cutover completed after explicit DNS authorization. Vercel reports valid configurations for homotors.cl and www.homotors.cl, with HTTPS verified.
- Netlify DNS remains authoritative. Apex A is 216.198.79.1 (TTL 300), www CNAME is ba1346707c5407fc.vercel-dns-017.com (TTL 300); the previous managed NETLIFY records were replaced. Google site verification TXT and nameservers are preserved.
- www redirects permanently (308) to https://homotors.cl. Canonical, robots and sitemap remain on the existing domain.
- Production availability returns 200; the browser loads 20 days of available hours. Existing business schedule still carries the pre-existing unconfirmed/test-rules notice.
- Admin remains behind the email-link login gate. No customer booking, quote, upload or login email was submitted during migration validation.
- Both unauthenticated GET and POST cleanup return 401. Vercel Cron is enabled for /api/cron/cleanup at 00:00 UTC; no destructive cleanup was run manually.
- Old Netlify project was disabled reversibly after cutover to stop its scheduled function and resource use. Deployment/configuration retained; DNS zone remains active. Re-enable the project and restore its domain records for rollback.
- Public HTTPS responses identify Vercel. Cloudflare and Google DNS resolvers return the new apex target.
