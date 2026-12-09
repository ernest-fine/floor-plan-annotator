# Floor Plan Annotator

React + TypeScript application for technicians to annotate floor plans and record manual gateway signal readings.

[Open Floor Plan Annotator](https://floor-plan-annotator.pages.dev/)

To move an existing autosave, use the same browser and site where you worked: the [previous Worker editor](https://floor-plan-annotator.cangjie-trainer.workers.dev/) or the [original GitHub Pages editor](https://ernest-fine.github.io/floor-plan-annotator/). Choose **Files → Save project**, open the new editor, then choose **Files → Open project** and select the downloaded `.floor-map.json`. The file includes the map, annotations, and readings.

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
- Browser-local autosave; compatible with project files from the original HTML tool.

Images and readings stay on the device. Input limits: 25 MB / 24 megapixels. Save a project JSON to transfer work between browsers or devices.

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
