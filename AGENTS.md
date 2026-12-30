# Captain's Desk

Work in this repository. Keep this guide current when behavior, architecture, checks or publication change. Keep the public README short. Track upcoming work and optional features in `ROADMAP.md`.

## Build and verify

Run from the repository root with Python 3 and Node.js 22 or later. No runtime packages or game files are needed.

```sh
python3 build.py
node tests/check.js
node tests/consumption.js
node tests/files.js
node tests/sync.js
node tests/display.js
node tests/machines.js
node tests/layout.js
node tests/blueprint.js
node tests/panning.js
node tests/flows.js
node tests/routes.js
node tests/wiki.js
node tests/research.js
node tests/book.js
git diff --check
```

For solver changes, also compare the objectives against HiGHS with NumPy and SciPy installed.

```sh
cases=$(mktemp)
node tests/check.js "$cases"
python3 tests/compare.py "$cases"
```

Edit the sources, rebuild and commit `docs/index.html` with the source changes. The HTML embeds scripts, CSS, SVG art, DM Sans fonts and their license. Keep it self-contained and usable directly from disk. Several tests exercise the embedded code by locating function boundaries. Update those tests if moving functions.

## Updating the game data

Use a local unmodified base-game wiki ZIP, format 2, Normal difficulty. Install cwebp for this step only.

```sh
python3 scripts/import_wiki.py /path/to/COI-0.8.9-wiki.zip
python3 build.py
```

The importer verifies batch quantities × machine multiplier × 60 / duration against every building's per-minute inputs and outputs. Machine electricity is already recipe-adjusted in the export. Keep the ZIP and logs outside the repository. Commit the generated planner modules `src/catalog.js` and `src/art.js`, the game notice and the built app. Review updated counts and rates, adjust regression expectations only after checking the new values and keep the README version current. Preserve MaFi Games credit in the app and README.

`scripts/keys.json` holds stable product keys, recipe keys and display labels, plus styles for fallback art and layout. Never put rates there. Keep old IDs when game IDs change. The existing `wsea` ID maps to double-speed pumping. The standard pump is a distinct recipe. Check the export for actual stage names when internal IDs differ.

## Recycling estimates

The importer also reads the building-only lab, office and waste sorting operations. No fixed settlement collection rate is available. Preserve `variable` flags. Estimate recyclable content from representative assembly inputs and exported scrap equivalents, using steel for parts and two glass per retired waste from the spent fuel route. Use 50% recovery (20% base plus Edict III) and two scrap per recyclable. At full load Maintenance I returns ≈9 recyclables. Expect ≈12 iron scrap and ≈6 copper scrap with either direct or pressed sorting.

The sorter uses the single producer's estimated composition when known. External or multiple sources use placeholder shares of 50% iron, 25% copper, 18% glass, 5% aluminum and 2% gold. Keep these assumptions separate from the exported capacities of 144 loose or 48 pressed per minute. Compare both routes and update the roadmap when replacing assumptions with measured values.

## Code map

- `src/model.js` defines the plan graph and Simplex solver. Rates are per 60 seconds. Keep the time basis in tooltips, accessible labels and CSV exports. Rates are made minus used. Negative rates start at a consuming recipe in `sinks`. Positive rates start at a producer in `sources`. A consumer at zero or with a machine count stores `consume: true` to preserve direction. Machine counts pin gross recipe activity and stay nonnegative. Minimize both signs of consumption error before optional surplus handling. Before imports and machine time, minimize excess from dedicated suppliers competing with a direct surplus handler. At the same priority, minimize imports of a product assigned to a surplus handler. Exempt explicit consumption targets, products with assigned sources and handlers with a fixed load or additional jobs. Keep this scoped to independently adjustable recipes. A blanket penalty on all sourced products inflates oil refining in Assembly hub. Keep actual imports separate from solver slack. Keep both target fields editable. Editing either field sets the stored mode and value. Tier changes preserve the solved full-load count of each target recipe and recalculate net outputs. Keep the two fields visually equal. Derive the other field from solved full-load count or net output after internal use. Never round the saved target to the display precision. Round up once per recipe for the build count.
- `src/wiki.js` indexes the exported products and processes and defines machine families, defaults and starters. Keep recipe IDs lowercase alphanumeric and stable for saved layouts. A row can switch to another recipe in its family only if it preserves all source and sink links and does not merge existing rows. Use `result.yields` for actual per-batch output coefficients, including estimated recycling. Scale free recipe columns during simplex pivots and convert back to full-load equivalents. Mark estimated amounts with ≈ and keep the explanation in tooltips. `tests/plans.js` contains reusable test-only plans for glass, sour water, brine, pressed scrap, retired waste and both sorting routes. Never bundle those fixtures into the page.
- `src/app.js` handles production controls, validation, undo history, local storage and files. The current library key is `captains-desk.v2`. On first load, migrate valid plans individually from `coi.factory.standalone.v1`, preserve the original storage and add the three starters once. Preserve unrecognized plans for recovery under File. Keep JSON imports compatible with previous wiki plans. Validate imports and escape user text. Optional `recipeOrder` controls the production table, source list and CSV. Optional `targetOrder` controls the visible target list and its leading product supplies the plan icon. Keep `targets` in original order. Use `targetRows` and `recipeRows` for display only. Preserve the solver’s row order for machine placement and flows.
- `src/sync.js` links the workspace to one private JSON file via the File System Access API. Sync all plans including layouts and routes, active index, recent order, research, Production/Layout view and flowline visibility. Keep link metadata, rejected plans, undo history, gestures and recovery copies local. Use IndexedDB for the handle and backups. Keep the revision and common snapshot with the library. Existing single-plan links stay single-plan until the user unlinks and creates a new file. Ordinary imports and exports remain per plan.
- Validate the entire workspace, file ID, format and version before adopting changes. Opening a different workspace backs up the previous one locally. Conflicting edits pause sync. Keep both saves a local backup and uses the file version. Unlink preserves both copies and exposes local restore actions. Test two isolated libraries and a staged file in `tests/sync.js`. Drive for desktop handles transfer. “Saved to file” confirms a local write. Use one computer at a time and wait for Drive before switching.
- `src/research.js` presents the exported research graph, search and picker filters. The library stores shared `research.all` and `research.ids` outside individual plans. Unlock all bypasses filtering without clearing the saved selection. Import nodes in parent-first order. Adding research includes ancestors, removing it prunes unsupported children, and alternative parents use any one path. Non-research requirements are searchable. Each exact recipe variant needs one selected node in every `requiredResearch` group. Building-only operations inherit building unlocks. Search both direct unlocks and related machines, products and recipes. Research sits immediately left of Add product. Search only dims unselected nonmatches. Keep selected technologies, automatic prerequisites and their connecting paths green, including the active node. Keep hover and focus lists to direct building and recipe names with icons. Use the same list on touch screens. Click a tree node to research it once. Click a list entry to center and highlight it. Checkboxes in both views toggle selection. Right-click either view to open the technology in the recipe book. Either button on a tooltip entry opens its specific recipe or building, even over an icon. Allow time to cross neighboring rows on the way to a clickable unlock. Exclude hidden building markers and components, keep selectable disposal recipes and avoid empty tooltips. The importer adds smaller icons for buildings outside the planner’s machine catalog. Filter only new choices and resolve the nearest unlocked default tier at assignment time. Never adjust existing plans, the solver, layout or exports in response to a filter toggle.
- Research checkpoints use the wiki's `labRequired`. Missing requirements are Basic lab (level 0), and ResearchLab2 through ResearchLab5 map to Lab I through IV. Each checkpoint replaces the checked set through that level, disables the Unlock all bypass and can be undone in one step. The five cumulative totals for 0.8.9 are 40, 86, 141, 176 and 209. Highlight only exact matches. The right-hand counter shows effective availability. Only a fresh library starts at Basic lab. Restore stored filters and legacy libraries unchanged. Reset still selects just the five starting technologies.
- `src/book.js` provides the recipe book over both views and existing pickers. Use `data-book="item:product"` or `data-book="recipe:id:tier"` for lookups outside the existing material and recipe rows. Tier is optional. Use `tech:id` and `building:id` for research links. Show direct unlocks and open the relevant machine tier. Keep all entries searchable under research filters and mark locked variants. Calculate rates per 60 seconds at full load with `outputsFor` and the selected variant. Browsing must leave plans, research, pickers and undo history intact. Keep research links above inputs and machine stats below outputs. Retain accessible per-60-second units without a visible rate caption. Keep the checkbox flush right in the technology title row. Use “Not researched” for research status. The checkbox uses the same selection, prerequisite, dependent removal and Unlock all behavior as the tree. Starting technologies stay checked and disabled. Refresh the underlying picker or research tree on close. Keep research history separate from plan history.
- Production right-clicks resolve the closest item, recipe or exact building. Target rates open the product. Machine counts follow the current recipe even when the target sign changes. Keep normal text menus elsewhere and preserve right-drag in Layout. A technology link, catalog row or technology heading in the book opens the centered, highlighted node in Research. Reuse an existing tree. Preserve any underlying picker and refresh its choices on return after research changes. Test an edge node, a filtered list, zoom and Escape.
- `src/placement.js` places copies on a tile grid. Use one vertical column per production step, with stages advancing left to right. Stack recipe copies together and align matching stacks across neighboring columns. Leave at least five tiles between groups and one between copies. Preserve manual positions by recipe and copy index. Include a 5 × 5 planning marker per positive external input (source) and net output (sink). Derive copies from consecutive `source:product:index` and `sink:product:index` keys in `layout`. Keep manual machine positions in older plans. Auto-arrange keeps copies. Markers do not count as machines or appear in blueprints. When switching machines, migrate the fixed load, order and any manual positions where the replacement fits.
- `src/blueprint.js` writes single v4 building blueprints from the full displayed layout. Keep the known 0.8.5 / 315 compatibility header separate from the wiki version and build number. Convert top-left grid positions to anchor tiles, invert Y and convert clockwise turns to the game's east, north, west, south order. Assemblies start south, labs north and other machines east. Use exact machine and recipe prototypes. The importer marks synthetic lab, office and sorter operations with `buildingOnly` so they never become recipe assignments. The browser handles gzip locally. `tests/blueprint.js` decodes exports independently and checks positions, rotations and assignments.
- `src/routes.js` stores optional `plan.flowRoutes` by product ID. Each entry is an array of straight [x1,y1,x2,y2,level] segments with inclusive tile indices in ascending order. Draw at tile centers (+0.5). Identical spans stack from ground level 0. Keep route edits in plan history and JSON. Prune obsolete or obstructed segments and close level gaps. Auto-arrange clears all pins. In Layout, drag onto a parallel segment, select individual products below, drag the count badge or Shift-drag to move the stack, and drag the end dots to resize it. Check undo, redo, reload and unstacking the middle product. The main build exports buildings only.
- `src/flows.js` allocates internal transfers first, then connects the remaining flow to sources and sinks. Split external rates evenly among copies and group by product. Never turn solver shortages into imports. `src/layout.js` renders the SVG floor, selection, movement and hover details. Shared lines show product totals. Branches show each machine or marker’s share. Choose contrasting colors for nearby recipes and for products whose routes touch, run alongside each other or share a terminal. Move the shared Undo and Redo controls into the Layout toolbar while it is open and return them to the plan toolbar in Production. Keep one color per product through hover and aim to preserve colors when dragging. Oxygen uses the red icon color for its flowlines.
- `src/shell.html`, `src/ui.css` and `src/icons.js` define the interface and illustrations. Use the official embedded WebP icons with SVG fallback. Power and staffing use the installed count of each machine at full load. Use zero for omitted worker and electricity fields in this base export. Font attribution is in `fonts/OFL.txt`. The header and favicon share one SVG embedded by `build.py`. To switch both, change the icon filename once and rebuild. Keep the six options, comparison sheet and original parcel in `design/icon-options/`.

Keep How to plan in `src/app.js` short. Give each row a two- or three-word goal, an action and one instruction using the visible controls. Check the stacked rows on narrow screens. The feedback link opens the public GitHub issue form in a new tab without attaching any planner data.

In Supply and Use, the magnifying glass filters available recipes and locked names together. Keep the query when returning from the book. List locked recipes last as name-only book links in those pickers and expanded Add product alternatives. Keep them out of automatic choices and plan edits. Check an all-locked list, a mix, no matches and Unlock all.

## Interface wording

Use the shortest label that makes the value or action clear. Before adding text, check what the surrounding heading, icon or control already tells the user. For totals, use the number and unit alone, such as “1 machine” or “3 machines”. Keep essential units and accessible names.

## Tooltip policy

Keep the footer free of tooltips. Avoid restating visible names, actions or utilization. Use hints for information hidden by the view, such as icon names, shortcuts, estimates, internal flows and consequences of disconnecting a recipe. Preserve accessible labels.

Recipe links in the book and recipe choices in pickers share a hover and keyboard-focus preview. Use the exact variant or `bookTier` for one machine per 60 seconds, including locked recipes. Keep product icons, names, rates and estimated yields aligned with the book. Layout uses the same rows at actual load. Place the preview inside the modal book when open. Keep it noninteractive so it cannot block clicks, right-click lookups or research filtering. Check the index, Made by, Used by, a locked Supply row, Add product and machine tier choices.

## Plan menu

Keep a grey New plan plus next to the title dropdown and another next to Your plans and grey rename, duplicate and delete controls on each row. Use the library’s `recent` index list for last-opened order. Target each row’s storage index and remap indices after deletion or recovery. Preserve the active plan and undo history when renaming or deleting another plan. Duplicating opens the copy. Verify the order after reload.

## Manual checks and publication

Use `dialogOpener()` before opening dialogs. Keep the positioning anchor separate from focus restoration. Check File, New plan, the plan menu and its nested New plan action, Research, Add product and machine pickers. After a click, Escape should leave the opening button unfocused. After keyboard activation, Escape should restore focus to the original button. Test nested book lookups from the tech tree, list and locked recipes too. Retain the last tree location independently of the temporary search or Locate highlight.

Open `docs/index.html` in the in-app browser. Leave Chrome closed. Use a fresh browser origin for tests that edit plans. Advanced diesel at 72 should build 18 machines, draw 2.48 MW at full load and staff 124 workers. Check the official art on rows, recipe pickers and layout, including machine changes. Confirm three default plans and verify deletion persists on reload. Waste recovery should consume 144 waste and produce 10.8 acid. For 36 glass from Glass forming I, use a glass mix blast furnace and remelt the broken glass in a second recipe. Confirm 36 broken glass is used with no imports and 60 glass mix is required. At Tier I, consume 36 sour water, supply high steam with an electric boiler and send extra water to electrolysis. Check 3 water to steam and 18 to electrolysis. Check sign changes, undo and reload. Steelworks should show three aligned columns of three machines for the steel stages. File → Assembly hub should have no shortages. Test group dragging, undo, reload and JSON round-trip. Right-click an item, recipe, picker ingredient, layout machine, output badge or flowline. Check Made by and Used by, follow a recipe and go back. Compare Steel casting at 12 and 24 per 60 seconds. Escape should return to the previous picker. Right-drag anywhere on the canvas to pan without changing selection or opening the book. On Mac, two-finger scroll pans and pinch zooms. Test Ctrl-wheel and Safari gesture events. On PC, the wheel zooms. Primary drag on the background selects a box. Verify selected machines keep their blue outlines and checks on hover and after dragging. Blocked moves must show red. Edit either target field, then check count stability through default tier changes, individual overrides and resets. Drag the recipe handle across several rows, including at the viewport edge, then check undo and reload.

Drag a second target to the top and check the title and plan menu icons, undo and reload. Search Research for “large crusher” and check Advanced smelting appears first. Starting with just Steel smelting and its prerequisites, add steel to a new plan and check Cooled caster I. Switch Unlock all on and off and confirm the selection survives reload.

In the recipe book, follow Steel casting’s research link for Cooled caster I and check Steel smelting at the right edge of its title row. Check that Cooled caster II remains locked, then select and clear Advanced smelting. Test Undo in Research. Verify selection in the underlying tree and after reload.

Scroll Production on desktop and a narrow screen. Keep the dark header pinned above the page and below dialogs. The desktop balance panel, keyboard focus and the upper drag scroll zone must clear the actual header height. Switch to Layout from a lower recipe, check the toolbar and return to the same position in Production. Plain Tab uses the same view buttons. Keep normal Tab navigation in fields, dialogs and keyboard-focused controls. Check both directions after mouse interaction, key repeat and Shift+Tab.

When a change needs user review before publication, include a direct link to the preview.

GitHub Pages serves `/docs` from `main` at https://amueller-89.github.io/CaptainsDesk/. A push to main publishes the rebuilt HTML. Check the Pages build status and compare the live response with the committed file. Keep local plans, user exports and unrelated blueprint or site files out of this public repository.

In Advanced diesel, check four sources and five sinks. Select the diesel sink and click Copy or press D. Move the copy and confirm two branches of 36 per 60 seconds. Check undo, redo, reload, Auto-arrange and Remove or Delete. The last marker stays. Check the blueprint still contains only 18 buildings.

Use the exact machine variant's exported footprint. Assemblies use a south-facing orientation from the offline reference. Ports for other machines are unknown. Flowlines are schematic. After moving and rotating a machine, check Layout → Generate blueprint. Verify the count matches the whole layout even with a selection. Check the string can be copied or saved and that empty layouts disable generation. The user reports the original Assembly Hub imported with correct entities, but a couple of visually aligned connectors near the end failed to connect. Track actual in-game validation of app-generated strings separately from offline decoding. Transport routing is still pending.
