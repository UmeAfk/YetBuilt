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

With Node.js and Python installed, run:

```sh
npm run build
npm run preview
```

Open http://127.0.0.1:4173. The preview serves `dist/`, supports the same extensionless page links as production, applies the deployment security headers, and limits local requests to 240 per minute. Rebuild after changing site files, then refresh the browser. The project has no npm dependencies.

Vercel runs `node tools/build.mjs` and deploys only `dist/`. The build copies the three pages plus allowed scripts, styles, fonts, and media. Repository files, tools, environment files, and original `source/` documents are excluded. See [SECURITY.md](SECURITY.md) for deployment security settings.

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

Cutsection and dimensions galleries show each residence's north direction from `unitDrawings.north`, including every variation and enlarged mobile image. Interior images hide the marker. Every supplied unit gallery has an assigned north direction.

Unit numbers follow the supplied annotated architectural drawings via `planUnitNumbers` and `planOwnerUnits`. Joined residences use slash notation, such as `1001/02` and `2006/07`. The duplex is labeled `2203/04/2303` on Floor 22 and `2303` on its upper level. Owner residences have individual `(Owner)` labels on the drawing without interactive hotspots. Unit labels appear outside the drawing with desktop leader lines. The details panel and galleries use the same names for available residences.

The compact fullscreen button focuses the tower, plan, or gallery image. It uses standard fullscreen where available, WebKit fullscreen on compatible Safari versions, and an expanded viewport fallback when the browser does not allow fullscreen. The fallback cannot hide browser chrome. Escape or the same button restores the controls. On phones, the tower uses a portrait crop centered on the current front/rear render; the artwork and floor hit regions always share the same SVG crop.

Mobile plans put the drawing first and a compact unit panel below it. Side unit numbers are vertical, without pills or leader lines, so the drawing can use a tighter crop. The larger compass sits at the top left, aligned with the fullscreen control above the drawing. The details panel hides duplex level subtitles. Mobile taps on a residence or unit row open it directly, without an Explore button or reserved action space. Mobile hover previews are disabled, keeping the drawing still. Gallery controls sit at the bottom, leaving more room for images. Tap a cutsection, dimensions sheet, interior image, or interior thumbnail to open the full image with only a close button; native pinch zoom remains available. Desktop selections retain the Explore action. The 4 BHK West residences (2207/08 and 2307) have both cutsection and dimensions images in the gallery. Units without gallery media open their furnished unit drawing. Mobile panels use normal page scrolling without backdrop blur, and the developer credit is centered. Desktop layouts retain their existing arrangement and callouts.

Responsive browser checks cover 320×568, 390×844, 412×915, 768×1024, 1024×768, 844×390, 1440×900, and 1920×1080. The tower, plan, and gallery were checked for horizontal overflow; plan callouts were also checked for clipping and overlap with the drawing. Fullscreen entry/exit and the fallback were exercised in the in-app browser. These checks do not replace testing on physical iOS/Safari and Android devices; no device-independent 100% compatibility guarantee is made.

Floors 9–23 are unlocked. `unlockedPlanFloors` in `src/js/plan-data.js` controls tower selection, floor pickers, residence modes, and direct plan/gallery navigation. This is a viewer navigation setting; the site still serves static assets.

All plan outlines and thumbnails use white linework on a transparent background. The plan has no frame and the white compass sits at the bottom left. `planEntranceBounds` locates the original entrance triangles on each floor so a red SVG overlay recolors only those shapes. Edit `.plan-entrances feFlood` in `src/css/mayfair.css` to change the marker color, or the shared `.plan-page .plan-paper, .mayfair .floor-preview` background rule to change both backgrounds. Furnished images retain their original colors.

## Plan image loading

The intro warms the floor outlines, furnished plans and thumbnails in the browser cache, starting with the selected floor and using two background requests at a time. Selecting a floor promotes its images to high priority. Plans become visible after both images have decoded; floor and duplex changes retain the previous drawing while loading. The floor arrows and picker update the drawing in place with a short fade, preserving the measurement preference and lighting state. Failed loads show a retry control. Opening a plan from the tower waits for its images without extending the intro.

Optimized plan assets are cached by browsers for one hour on Vercel and the local preview. Use new filenames when replacing architectural image exports so previous visitors receive the updated artwork immediately. Page HTML and JavaScript retain their existing cache behavior.
