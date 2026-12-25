# YetBuilt · Mayfair

An interactive architectural presentation for Mayfair. Visitors can select a floor, inspect the plan, browse cutsections and interiors, and open immersive views.

## Pages

- `/` — building and floor selection
- `/floor-plan` — floor layout and area details
- `/gallery` — cutsections, interiors, and the immersive interior tour

Vercel serves the extensionless page URLs and redirects the `.html` versions.

## Project layout

```text
index.html, floor-plan.html, gallery.html   Static page entry points
src/css/                                    Styles
src/js/                                     Page behavior and plan data
assets/brand/                               Site icon
assets/fonts/                               Local fonts and licenses
assets/hero/                                Building render
assets/plans/                               Floor plan images
assets/gallery/                             Full-size and thumbnail images
source/                                     Original hero reference, excluded from deployment
```

## Local preview

With Node.js 24 installed, run:

```sh
npm install
npm run dev
```

Open http://127.0.0.1:4173. The local server supports production page links, applies deployment security headers, and runs the collection API. Refresh after editing HTML, JavaScript or CSS. Rebuild with `npm run build` after changing media. `npm run preview` starts the same local server. Local collections use the private, Git-ignored `.local-data/mayfair.sqlite` file. The server listens only on this computer. Python is not required.

Vercel runs `node tools/build.mjs` for the static `dist/` site and deploys `api/curation.js` as a server function. The build copies the three pages plus allowed scripts, styles, fonts, and media. Private database files and environment files are excluded. See [SECURITY.md](SECURITY.md) for deployment security settings.

## Favourites and visitor details

Before opening a floor plan, visitors see a compact name/mobile form with a fixed +91 prefix and 4–3–3 number spacing. Shared browser/API rules require a 10-digit Indian mobile starting with 6–9 and reject repeated digits/blocks and obvious dummy sequences. Names accept Unicode letters and ordinary name punctuation. These checks cannot verify phone ownership; OTP verification is not enabled. The popup shows only name, mobile number and Explore; creating favourites does not request a callback. Matching SVG heart buttons add or remove available homes from Favourites. The Favourites entry sits immediately left of the collapse control on each panel. A private HttpOnly cookie remembers the browser for 90 days. This is a browser shortlist, not cross-device account access. “Favourites” lets visitors review saved homes or delete their contact details, favourites and visit records. Opening and closing animations honour reduced-motion preferences.

Live storage uses the free Neon PostgreSQL resource `mayfair-collections`, connected to the Vercel project. `DATABASE_URL` is a server-side Vercel environment variable; never put it in frontend code or commit it. Tables initialise on first API use. Local development uses SQLite unless a `DATABASE_URL` is explicitly supplied through the environment or an ignored `.env.local` file.

The database tables are `mayfair_visitors` (name, phone, callback choice, consent version/time and initial context), `mayfair_favourites` (saved units), and `mayfair_visits` (plan visits and context). Context includes browser user agent, language, timezone, screen size, visit time, selected floor/unit and approximate city/region/country from Vercel. Exact location is not requested. Raw IP addresses are not stored in these tables. Visitors receive their own name and favourite unit numbers, never a list of contacts. Review/export records in the Neon SQL editor through Vercel → Storage → mayfair-collections; database credentials stay private.

Registration has a basic per-instance throttle. Configure an edge rate-limit rule for `/api/curation` in Vercel Firewall for stronger protection against distributed submissions. Current submissions record the versioned data-use notice accepted through the submit action and set `callback_requested` to 0; older records preserve any earlier callback choice. Do not treat a collection submission as callback permission.

## Changing the immersive tour

Edit `mayfairInteriorTour` at the top of `src/js/plan-data.js`. If the replacement uses a different provider/origin, update `frame-src` and the sensor/fullscreen origins in `vercel.json` too. Rebuild and deploy after changing it.

## Duplex plan

Duplex opens from the tower on floor 22, its lower level. In duplex mode, the floor arrows and picker stay within floors 22 and 23, with smooth transitions between levels. Both levels keep the complete floor outline visible. Only the East unit is interactive; other areas have no hover or highlight. Double-click the East unit on desktop, double-tap it on touch screens, or activate its detail row to switch levels without reloading the page. Combined mode stays on floor 22, with both floor arrows disabled. Standard mode allows floors 9–23. The tower defaults to day view; an explicit time-of-day selection is preserved when following page links.

The project uses local images and fonts. Immersive 360 views are embedded from Panoee and require a network connection.

## Floor plan assets

Floors 9–23 use their own supplied outline and furnished image pairs:

- `assets/plans/19_Floorplan.webp` — Floor 19 white outline with its original transparency.
- `assets/plans/19_2D.webp` — Floor 19 furnished plan.
- `assets/plans/19_Thumbnail.webp` — smaller tower preview.

All active plan images live directly in `assets/plans`. Full-size outlines and furnished plans use lossless WebP at their supplied resolution; thumbnails are smaller previews. Keep future original PNG exports in a separate source folder. Run `./tools/prepare-plans.ps1 -Floors 19,20 -SourceDirectory "C:/path/to/source-plans"` with FFmpeg installed to regenerate a pair of floors. The tool reads the originals in place and writes WebP files directly into the plan folder. Geometry and available units are defined in `src/js/plan-data.js` and `src/js/floor-plan.js`. Unit measurements and galleries appear only where confirmed data has been supplied.

Cutsections in `assets/cutsection` and dimension sheets in `assets/dimensions` use lossless WebP at their original resolution. Their decoded RGBA pixels and embedded color profiles were verified against the PNG exports before those PNGs were removed.

Plan previews, outlines, furnished reveals and image preloads share `planImageSource()` in `src/js/plan-data.js`. Update `planMediaRevision` when replacing plan exports so browsers request the new files immediately. Gallery navigation pairs each cutsection with its matching dimensions sheet: base first, followed by each numbered variant.

The latest annotated schedules are stored in `unitMeasurements` by primary unit number, including the supplied carpet, balcony, dry balcony and total areas in both measurement units. The plan list shows total carpet area, and the residence gallery or furnished plan shows all four values. Residences awaiting an updated schedule display a dash in the list.

Plan directions share the same colors in the outline and unit list: west/left brown, north/top gold, east/right orange, and south/bottom tan. Fills use 20% opacity and disappear on reveal so furnished images retain their original colors.

Dimensions sheets show each residence's north direction from `unitDrawings.north`, including every variation and enlarged mobile dimensions image. Cutsections and interior images hide the marker. The floor-plan compass remains visible.

Unit numbers follow the supplied annotated architectural drawings via `planUnitNumbers` and `planOwnerUnits`. Joined residences use slash notation, such as `1001/02` and `2006/07`. The duplex is labeled `2203/04/2303` on Floor 22 and `2303` on its upper level. Owner residences have individual `(Owner)` labels on the drawing without interactive hotspots. Unit labels appear outside the drawing with desktop leader lines. The details panel and galleries use the same names for available residences.

The compact fullscreen button focuses the tower, plan, or gallery image. It uses standard fullscreen where available, WebKit fullscreen on compatible Safari versions, and an expanded viewport fallback when the browser does not allow fullscreen. The fallback cannot hide browser chrome. Escape or the same button restores the controls. On phones, the tower uses a portrait crop centered on the current front/rear render; the artwork and floor hit regions always share the same SVG crop.

Mobile plans put the drawing first and a compact unit panel below it. Side unit numbers are vertical, without pills or leader lines, so the drawing can use a tighter crop. The larger compass sits at the top left, aligned with the fullscreen control above the drawing. The details panel hides duplex level subtitles. Mobile taps on a residence or unit row open it directly, without an Explore button or reserved action space. Mobile hover previews are disabled, keeping the drawing still. Gallery controls sit at the bottom, leaving more room for images. Tap a cutsection, dimensions sheet, interior image, or interior thumbnail to open the full image with only a close button; native pinch zoom remains available. Desktop selections retain the Explore action. The 4 BHK West residences (2207/08 and 2307) have both cutsection and dimensions images in the gallery. Units without gallery media open their furnished unit drawing. Mobile panels use normal page scrolling without backdrop blur, and the developer credit is centered. Desktop layouts retain their existing arrangement and callouts.

Responsive browser checks cover 320×568, 390×844, 412×915, 768×1024, 1024×768, 844×390, 1440×900, and 1920×1080. The tower, plan, and gallery were checked for horizontal overflow; plan callouts were also checked for clipping and overlap with the drawing. Fullscreen entry/exit and the fallback were exercised in the in-app browser. These checks do not replace testing on physical iOS/Safari and Android devices; no device-independent 100% compatibility guarantee is made.

Floors 9–23 are unlocked. `unlockedPlanFloors` in `src/js/plan-data.js` controls tower selection, floor pickers, residence modes, and direct plan/gallery navigation. This is a viewer navigation setting; the site still serves static assets.

All plan outlines and thumbnails use white linework on a transparent background. The plan has no frame and the white compass sits at the bottom left. `planEntranceBounds` locates the original entrance triangles on each floor so a red SVG overlay recolors only those shapes. Edit `.plan-entrances feFlood` in `src/css/mayfair.css` to change the marker color, or the shared `.plan-page .plan-paper, .mayfair .floor-preview` background rule to change both backgrounds. Furnished images retain their original colors.

## Plan image loading

The intro warms the floor outlines, furnished plans and thumbnails in the browser cache, starting with the selected floor and using two background requests at a time. Selecting a floor promotes its images to high priority. Plans become visible after both images have decoded; floor and duplex changes retain the previous drawing while loading. The floor arrows and picker update the drawing in place with a short fade, preserving the measurement preference and lighting state. Failed loads show a retry control. Opening a plan from the tower waits for its images without extending the intro.

Optimized plan assets are cached by browsers for one hour on Vercel and the local preview. Use new filenames when replacing architectural image exports so previous visitors receive the updated artwork immediately. Page HTML and JavaScript retain their existing cache behavior.

Favourites controls: the homepage header heart opens the complete read-only list. On the floor-plan page, select a unit and use the header heart to favourite/unfavourite it. On cutsection/interior pages the same header heart applies to the current unit. There are no duplicate bottom or unit-row heart controls.

Structured analytics are stored in `mayfair_activity`: visitor/session IDs, page, floor, unit, browser/version, operating system, device type, screen width/height, language, timezone, city/region/country, first/last timestamps, click count and active seconds. `mayfair_favourite_events` records unit, floor, action and timestamp for every favourite/unfavourite. `mayfair_visitor_summary` provides named contact columns plus total clicks, active seconds, page views and current favourite count; join detailed records by visitor ID.

Activity begins after collection setup. Counts are cumulative per page/unit view and updates use monotonic maxima so retries do not double-count. A heartbeat and page-hide flush report active foreground time, pausing when hidden/unfocused or idle for a minute. Durations are estimates and final updates can be lost when a browser terminates abruptly. Browser/device categories are inferred from browser-provided information. Earlier JSON visit records remain intact; historical click/duration data is not reconstructed. Deleting visitor details cascades through all activity and favourite-history tables.

## Private admin dashboard

Open `/admin` and sign in with the configured admin password. The dashboard supports name/mobile search, visitor totals, current favourite units, checked floors, click counts, active time, browser/device, approximate location and detailed per-visitor activity and favourite history. Export Excel downloads four sheets: Visitors, Activity, Favourite history and Legacy visits. Detail sheets include visitor name/mobile for easy filtering. Exports respect the current search, preserve phone numbers as text, and use UTC timestamps. Overview pages show 50 visitors; exports allow up to 10,000 matching visitors and the hosting response-size limit. Narrow the search if an export exceeds these limits.

`ADMIN_PASSWORD_HASH` is a sensitive Production environment variable in Vercel, containing a random-salt scrypt hash (N=32768, r=8, p=1, 64-byte key). The original password is not in the repository or frontend. Local configuration uses the same variable in ignored `.env.local`. Admin sessions use random tokens in HttpOnly, SameSite=Strict cookies (Secure in production), expire after eight hours, and are revoked on logout. Changing the hash invalidates existing sessions. Persistent database counters allow five attempts per IP per 15-minute bucket, with a global limit of 30; these counters are shared between function instances. A four-digit password remains a low-entropy credential, so use a longer password if you need stronger protection.

Every admin API request and Excel export requires server-side authentication. The `/admin` HTML is only a public login shell; it contains no visitor records. Dashboard/API responses are not cached, and search/detail content is inserted as plain text. Admin session hashes and login counters are never exported. The admin password and database URL must stay out of public files.

## Dimension display modes

Set `dimensionDisplayMode` near the top of `src/js/dimension-data.js` for desktop and refresh the local site. The mobile layout always uses mode 1, including when enlarged. Switching layouts keeps the current unit and variation. Rebuild and deploy for production.

```js
const dimensionDisplayMode = 2;
```

- `1`: original dimension sheet with its baked-in room labels (base).
- `2`: clean top view with pulsing dots; hover, keyboard-focus or tap a dot to reveal its room name and dimensions.
- `3` shows all dimensions around the plan. Gold lines link each tag to its numbered room. Tags favour open space above, below and to either side of the rooms. This is the current default.

All 16 supplied dimension sheets, including room-layout variations, have corresponding clean top views and room positions. Text labels use measurements transcribed from the supplied sheets in `src/js/dimension-data.js`. The shared viewer is `src/js/dimension-viewer.js`. Navigation continues to pair each cutsection and dimensions view. The floor-level/unit layout selector and these three display modes are independent settings.

On phones, tapping the drawing opens the enlarged labelled image. Desktop dot tooltips support touch and keyboard, and pulse animations stop under reduced-motion settings. North remains visible for dimension sheets and hidden for cutsections. Top views use pixel-verified lossless WebP; local source PNGs are preserved but ignored by Git and excluded from the public build.
