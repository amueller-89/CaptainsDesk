# Captain's Desk

Work in this repository. Keep this guide current when behavior, architecture, checks or publication change. Keep the public README short. Track upcoming work and optional features in `ROADMAP.md`.

## Build and verify

Run from the repository root with Python 3 and Node.js 22 or later. No runtime packages or game files are needed.

```sh
python3 build.py
node tests/check.js
node tests/consumption.js
node tests/files.js
node tests/display.js
node tests/machines.js
node tests/layout.js
node tests/panning.js
node tests/flows.js
node tests/wiki.js
git diff --check
```

For solver changes, also compare the objectives against HiGHS with NumPy and SciPy installed.

```sh
cases=$(mktemp)
node tests/check.js "$cases"
python3 tests/compare.py "$cases"
```

Edit the sources, rebuild and commit `docs/index.html` with the source changes. The HTML embeds scripts, CSS, SVG art, DM Sans fonts and their license. Keep it self-contained and usable directly from disk. Several tests exercise the embedded code by locating function boundaries. Update those tests if moving functions.

## Code map

- `src/model.js` defines the sample catalog, plan graph and Simplex solver. Rates are per 60 seconds. Keep the time basis in tooltips, accessible labels and CSV exports. Rates are made minus used. Negative rates start at a consuming recipe in `sinks`. Positive rates start at a producer in `sources`. A consumer at zero or with a machine count stores `consume: true` to preserve direction. Machine counts pin gross recipe activity and stay nonnegative. Minimize both signs of consumption error before optional surplus handling. Before imports and machine time, minimize excess from dedicated suppliers competing with a direct surplus handler. Keep this scoped to independently adjustable recipes. A blanket penalty on all sourced products inflates oil refining in Assembly hub. Keep actual imports separate from solver slack. Keep both target fields editable. Editing either field sets the stored mode and value. Tier changes preserve the solved full-load count of each target recipe and recalculate net outputs. Keep the two fields visually equal. Derive the other field from solved full-load count or net output after internal use. Never round the saved target to the display precision. Round up once per recipe for the build count.
- `src/wiki.js` adds manually entered Captain difficulty recipes from the official wiki. Record the product page and check inputs, byproducts and outputs per 60 seconds for every tier. Use a recipe-specific scale for proportional changes and separate recipes for different ratios. Keep IDs lowercase alphanumeric and stable for saved layouts. Give new products an icon and palette entry and new machines a footprint. The two wiki starters stop at raw imports. Use `buildingNames` for named variants such as Large crusher. Reserve tier badges for Roman numerals. Group equipment variants with different formulas in `machineFamilies`. A row can switch to another recipe in the family only if it preserves all source and sink links and does not merge existing rows.
- `src/app.js` handles production controls, validation, undo history, local storage and files. Retain the existing storage key and JSON format for compatibility. Validate imports and escape user text. Optional `recipeOrder` controls the production table, source list and CSV. Use `recipeRows` for display only. Preserve the solver’s row order for machine placement and flows.
- `src/placement.js` places copies on a tile grid. Automatic placement leaves five tiles between groups and one between copies. Keep each recipe in one horizontal row, splitting only even counts above four into two equal rows. Preserve manual positions by recipe and copy index. When switching machines, migrate the fixed load, order and any manual positions where the replacement fits.
- `src/flows.js` allocates internal transfers and groups them by product. `src/layout.js` renders the SVG floor, selection, movement and hover details. Shared lines show product totals. Branches show a machine's share. Keep product colors stable on hover. Oxygen uses the red icon color for its flowlines.
- `src/shell.html`, `src/ui.css` and `src/icons.js` define the interface and illustrations. The production footer shows the build count. Leave Power and Workers as dashes until the wiki export supplies data. Font attribution is in `fonts/OFL.txt`. The header and favicon share one SVG embedded by `build.py`. To switch both, change the icon filename once and rebuild. Keep the six options, comparison sheet and original parcel in `design/icon-options/`.

## Manual checks and publication

Open `docs/index.html` in the in-app browser. Leave Chrome closed. Use a fresh browser origin for tests that edit plans. Advanced diesel at 72 per 60 seconds should show eight machines and five shared product lines. Check steam at 30 total, 15 per boiler and 12 per tower. Add product → Consume → Fuel gas at −12 should use two sample flares, burn 24, import 12 and route 12 internally. At Tier I, consume 36 sour water, supply high steam with an electric boiler and send extra water to electrolysis. Check 3 water to steam and 18 to electrolysis. Check sign changes, undo and reload. File → Steelworks should show four machines in one row for each of the three steel stages. File → Assembly hub should have no shortages or sample rates. Test group dragging, undo, reload and JSON round-trip. Right-drag anywhere on the canvas to pan without changing selection. On Mac, two-finger scroll pans and pinch zooms. Test Ctrl-wheel and Safari gesture events. On PC, the wheel zooms. Primary drag on the background selects a box. Verify selected machines keep their blue outlines and checks on hover and after dragging. Blocked moves must show red. Edit either target field, then check count stability through default tier changes, individual overrides and resets. Drag the recipe handle across several rows, including at the viewport edge, then check undo and reload.

GitHub Pages serves `/docs` from `main` at https://amueller-89.github.io/CaptainsDesk/. A push to main publishes the rebuilt HTML. Check the Pages build status and compare the live response with the committed file. Keep local plans, user exports and unrelated blueprint or site files out of this public repository.

Legacy sample recipes have no source URL. Preserve their original rates and IDs when updating wiki data. Assembly geometry comes from an offline hub reference. Other footprints are estimates. Flowlines are schematic. No in-game validation, physical transport routing or blueprint export is implemented.
