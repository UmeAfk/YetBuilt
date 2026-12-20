# Security and deployment

This is a public static viewer. It has no account database, passwords, application API endpoints, or data-entry forms. Its HTML forms only close dialogs. Authentication and password hashing are therefore not part of this application. Do not add a JavaScript password gate: public images would remain accessible. If private access is needed later, enforce it at the host or backend for every page and asset.

## Protections included

- Vercel deploys only the generated `dist/` public directory. The build uses an extension allowlist and rejects symlinks. It excludes repository metadata, tools, tests, environment files, keys, and `source/` documents.
- `.env` variants and private key files are ignored by Git and deployment uploads. Ignore rules do not remove previously committed secrets. If a real secret is ever committed, revoke/rotate it and remove it from history as appropriate.
- No credentials should be placed in HTML, JavaScript, CSS, URLs, or images. Moving a secret into a frontend environment variable does not hide it; any future service credential belongs on a server or in the hosting secret store.
- URL inputs are reduced to known floors, residence modes, areas, lighting modes, and measurement units. UI text uses `textContent`; HTML injection APIs and inline script handlers are not used.
- The response policy permits only local scripts/styles/media/fonts, blocks plugins and unwanted framing, and allows the immersive frame only from `https://tour.panoee.net`. Sensor access is limited to the viewer and that tour origin; camera, microphone, geolocation, payment, and USB access are disabled.
- The immersive iframe is unloaded on close. Its provider is an external service and controls its own application and network requests.
- No permissive CORS headers are set. There is no cross-origin application API to expose. CORS does not make public static assets private.
- HTTPS deployments receive HSTS. The HTTP loopback preview deliberately omits HSTS.

## Production rate limiting

The local preview enforces 240 requests per minute and accepts only read requests. **This local limit does not configure production rate limiting.** Vercel static traffic is served by its CDN, so production abuse controls must run at the edge.

In the deployed project's Vercel dashboard, open Firewall and create an IP-based rate-limit rule for the viewer. Start in logging mode and choose the threshold from real traffic: each page needs multiple image, font, CSS, and JS requests, and visitors may share a public IP. Then enable enforcement after checking legitimate floor browsing and the immersive tour. Availability and pricing depend on the project's plan. No live hosting configuration is changed by this repository update.

Reference: [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting).

## Verification

Run `npm ci`, `npm run build`, and `npm test`. The regression suite covers page initialization, unit numbering, URL normalization, measurement state, duplex switching, iframe cleanup, public build boundaries, preview headers, blocked private paths, unsupported methods, and local rate limiting. Tests use simulated browser APIs; manually verify rendering and the external immersive tour in a real browser before deployment.
