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
