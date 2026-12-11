# Floor Plan Annotator

React + TypeScript application for technicians to annotate floor plans and record manual gateway signal readings.

[Open Floor Plan Annotator](https://floor-plan-annotator.pages.dev/)

To move an existing autosave, use the same browser and site where you worked: the [previous Worker editor](https://floor-plan-annotator.cangjie-trainer.workers.dev/) or the [original GitHub Pages editor](https://ernest-fine.github.io/floor-plan-annotator/). Choose **Files → Download project copy**, open the new editor, then choose **Files → Open project file…** and select the downloaded `.floor-map.json`. The file includes the map, annotations, and readings.

## Development

Requires Node.js 22.12+ (Node 24 recommended).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Use `npm run typecheck` for strict TypeScript checks, `npm test` for project/geometry/history and touch-gesture tests, `npm run build` for a type-checked production build, and `npm run preview` to inspect the production build.

## Features

- Full-viewport floor plan; collapsible floating panels and Hide controls.
- Phone-readable colored pins with gateway, RSSI (dBm), and SNR (dB) readings.
- Triangle gateway pins; readings require a placed gateway. RSSI has a fixed minus prefix; SNR accepts signed decimal numbers.
- Text, arrows, handwriting, move/delete, undo/redo.
- One-finger pan in Select; two-finger pinch zoom in all tools.
- Annotated PNG with optional readings table; CSV; editable `.floor-map.json` projects.
- Browser-local autosave and portable project files.
- Optional team survey history with editable runs grouped by site and floor plan.

Browser autosave stays on the device. Shared surveys upload the plan, annotations, and readings when a teammate saves to the team workspace. Image input is limited to 25 MB and 24 megapixels.

## Source

- `src/app/`: entry and composition root.
- `src/features/annotator/`: editor page, map/panel components, focused hooks, pure domain commands/schema/geometry, persistence and exports.
- `src/shared/`: generic UI, styles, notices, and utilities.
- `tests/`: behavior, architecture boundaries, compatibility and performance budgets.

[Architecture and data contracts](docs/ARCHITECTURE.md).

## Deployment

Cloudflare Pages serves `dist/` at [floor-plan-annotator.pages.dev](https://floor-plan-annotator.pages.dev/). GitHub Actions tests and builds pull requests and pushes to `main`.

To publish a production release, check out the revision you intend to release and use a Wrangler login with Pages deployment access. Run `npm ci`, `npm test`, then `npm run deploy`. The deploy script rebuilds the app and uploads it to the Pages project's production branch (`main`). Releases use direct upload and are triggered manually.

## Performance profiling

The map owns its zoom and frame-batched gesture updates. Closed panels are unmounted, and autosave writes the image once plus lightweight document snapshots on later edits. Downloaded project files keep their embedded image and portable version-two format (version-one files remain readable).

[Measurements, reproduction steps, and investigation limits](docs/performance/README.md). Profiling fixtures/probes are local-only build entries and are excluded from the production build.

## Shared survey history

Choose **Files → Shared surveys** to browse saved runs, newest first within each site and floor plan. **Save as new survey** creates a separate run. Open an existing run, edit it in the map editor, and select **Save changes to shared survey**. If someone else saved first, reopen their revision or save your edits as a separate run. Use the shared list to reopen a run after refreshing the editor.

Deployment setup:

1. Create the private R2 bucket `floor-plan-annotator-surveys`, or update the bucket name in `wrangler.jsonc`. The Pages Functions binding is `SHARED_SURVEYS`.
2. Protect the deployed app origin with a Cloudflare Access application that allows only the survey team. Use the same origin for the editor and `/api/surveys`.
3. Set the Pages Functions environment variables `ACCESS_ISSUER` and `ACCESS_AUDIENCE`. The issuer is the Access team URL, such as `https://example.cloudflareaccess.com`. The audience is the survey app’s AUD tag.
4. Verify the Access policy and API with a team account before releasing the feature. Without the storage binding and Access configuration, the shared API is unavailable and the local editor continues to work.

Each run is one private R2 object containing an editable project snapshot. The API uses the object revision to reject stale saves.
