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

Serve the repository root with a static file server and open `index.html`. For local servers that do not support Vercel's clean URL routing, open `floor-plan.html` and `gallery.html` directly. No build step is required.

## Duplex plan

In duplex mode, floors 22 and 23 keep the complete floor outline visible. Only the East unit is interactive; other areas have no hover or highlight. Double-click the East unit on desktop, double-tap it on touch screens, or activate its detail row to switch levels without reloading the page.

The project uses local images and fonts. Immersive 360 views are embedded from Panoee and require a network connection.

## Floor plan assets

Floors 9–23 use their own supplied outline and furnished image pairs:

- `assets/plans/19_Floorplan.png` — original Floor 19 outline.
- `assets/plans/19_2D.png` — original Floor 19 furnished plan.
- `assets/plans/optimized/19_Floorplan.webp`, `19_2D.webp`, and `19_Thumbnail.webp` — viewer images and the smaller tower preview.

Use the same names for each floor. Run `./tools/prepare-plans.ps1 -Floors 19,20` with FFmpeg installed to regenerate a pair of floors. Geometry and available units are defined in `src/js/plan-data.js` and `src/js/floor-plan.js`. Unit measurements and galleries appear only where confirmed data has been supplied.

Plan directions share the same colors in the outline and unit list: west/left brown, north/top gold, east/right orange, and south/bottom tan. Fills use 20% opacity and disappear on reveal so furnished images retain their original colors.

Unit numbers follow the supplied architectural screenshots via `planUnitNumbers`, rather than being calculated from compass position. North units end in `01` and east units in `03`; the supplied south units on Floors 22–23 end in `05`. Floor 10's west units are `1007` above and `1006` below. Floor 12's available west unit is `1207`, Floor 20's is `2006`, and Floors 22–23 use `2207`/`2307`. Unit numbers appear in the details panel; the drawing has no number labels or bracket callouts. Gallery references use the same mapping.

Floors 9–23 are unlocked. `unlockedPlanFloors` in `src/js/plan-data.js` controls tower selection, floor pickers, residence modes, and direct plan/gallery navigation. This is a viewer navigation setting; the site still serves static assets.

All plan outlines and thumbnails use white linework on a transparent background. The plan has no frame and the white compass sits at the bottom left. `planEntranceBounds` locates the original entrance triangles on each floor so a red SVG overlay recolors only those shapes. Edit `.plan-entrances feFlood` in `src/css/mayfair.css` to change the marker color, or the shared `.plan-page .plan-paper, .mayfair .floor-preview` background rule to change both backgrounds. Furnished images retain their original colors.
