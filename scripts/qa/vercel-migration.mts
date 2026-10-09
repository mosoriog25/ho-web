import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_HO_MODE = "live";
const { clientIp } = await import("../../src/lib/server/rate-limit.ts");
const { GET } = await import("../../src/app/api/cron/cleanup/route.ts");
const request = (headers: Record<string, string> = {}) => new Request("https://example.test/api/cron/cleanup", { headers });

process.env.VERCEL = "1";
assert.equal(clientIp(request({ "x-vercel-forwarded-for": "203.0.113.1", "x-nf-client-connection-ip": "spoofed", "x-real-ip": "spoofed" })), "203.0.113.1");
assert.equal(clientIp(request({ "x-forwarded-for": "203.0.113.2", "x-nf-client-connection-ip": "spoofed" })), "203.0.113.2");
assert.equal(clientIp(request({ "x-nf-client-connection-ip": "spoofed" })), null);
process.env.CRON_SECRET = "test-secret-only";
assert.equal((await GET(request())).status, 401);
assert.equal((await GET(request({ authorization: "Bearer wrong" }))).status, 403);
assert.equal((await GET(request({ authorization: "Basic wrong" }))).status, 403);
delete process.env.VERCEL;
assert.equal(clientIp(request({ "x-nf-client-connection-ip": "203.0.113.3" })), "203.0.113.3");
assert.equal((await GET(request())).status, 405);
console.log("PASS: trusted platform IP selection and cron authentication; no database writes.");
