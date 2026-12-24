# Security and deployment

This viewer has public static images and a server-side collection API. The name/mobile popup creates a browser shortlist; it does not verify phone ownership or make images private. Its HttpOnly, SameSite cookie is an opaque random session token; only a SHA-256 token hash is stored in the database. Sessions expire after 90 days. Never expose submitted phone numbers or all visitor records through a public API.

## Protections included

- Vercel deploys the generated `dist/` public directory plus the `api/curation.js` function and its server dependencies. The static build uses an extension allowlist and rejects symlinks. It excludes repository metadata, tools, environment files, keys, local database files, and `source/` documents.
- `.env` variants and private key files are ignored by Git and deployment uploads. Ignore rules do not remove previously committed secrets. If a real secret is ever committed, revoke/rotate it and remove it from history as appropriate.
- No credentials should be placed in HTML, JavaScript, CSS, URLs, or images. Moving a secret into a frontend environment variable does not hide it; any future service credential belongs on a server or in the hosting secret store.
- URL inputs are reduced to known floors, residence modes, areas, lighting modes, and measurement units. UI text uses `textContent`; HTML injection APIs and inline script handlers are not used.
- The response policy permits only local scripts/styles/media/fonts, blocks plugins and unwanted framing, and allows the immersive frame only from `https://tour.panoee.net`. Sensor access is limited to the viewer and that tour origin; camera, microphone, geolocation, payment, and USB access are disabled.
- The immersive iframe is unloaded on close. Its provider is an external service and controls its own application and network requests.
- No permissive CORS headers are set. Collection mutations require a matching Origin, JSON requests, a size limit, and a valid session for favourite changes. Database queries use bound parameters. No phone or connection secret is included in the client profile. CORS does not make public static assets private.
- HTTPS deployments receive HSTS. The HTTP loopback preview deliberately omits HSTS.

## Production rate limiting

The Node local preview supports the same collection API as production. The API has a basic registration throttle per server instance; this is not a distributed rate limiter. Vercel static traffic is served by its CDN, so production abuse controls must run at the edge. The older standalone Python static preview does not support collections; use `npm run dev`.

In the deployed project's Vercel dashboard, open Firewall and create an IP-based rate-limit rule for the viewer. Start in logging mode and choose the threshold from real traffic: each page needs multiple image, font, CSS, and JS requests, and visitors may share a public IP. Then enable enforcement after checking legitimate floor browsing and the immersive tour. Availability and pricing depend on the project's plan. No live hosting configuration is changed by this repository update.

Reference: [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).

## Verification

Run `npm run build`, then `npm run preview`. Verify floor selection, residence labels and areas, duplex switching, fullscreen controls, image viewing and the external immersive tour in a browser before deployment.

## Admin access

`/admin` is backed by `/api/admin`. The password hash is stored only in server configuration (`ADMIN_PASSWORD_HASH`), using salted scrypt; constant-time comparison is used for the derived key. Admin sessions are stored as token hashes in `mayfair_admin_sessions` and expire after eight hours. The current password hash fingerprint is checked on every request, so rotating the password invalidates old sessions. Login attempt counters in `mayfair_admin_limits` are persistent across function instances. Mutation requests require a matching Origin and JSON login requests have a size limit. No visitor data or exports are returned before authentication. Excel exports use text values rather than formulas for submitted data.
