# Development

Local development consists of:

- the SvelteKit web app
- the slicer worker that picks up background jobs

If you are changing normal page or server logic, the web app alone is often enough. If you are changing quote generation, slicing, or anything that depends on `slice_jobs`, run both processes so the app behaves like production:

`npm run dev -- --open` and `npm run worker:slicer`

Dockerfile and Podman are not used currently.

## What local dev includes

The local stack is:

- SvelteKit in Vite dev mode
- SQLite via Drizzle
- filesystem storage for uploaded models, thumbnails, order photos, and slice output
- a separate slicer worker process
- optional local PrusaSlicer and `stl-thumb` binaries if you want the full quote pipeline to run

## First-time setup

Install dependencies:

```sh
npm ci
```

Create a local `.env` in the repo root. The app validates required server env vars during startup, so every required value must be present and non-empty even if you are only working on one area.

Start from [.env.production.example](../../.env.production.example) and adapt it for local development.

Recommended local values:

```dotenv
NODE_ENV=development
PORT=5173
BODY_SIZE_LIMIT=50M

BETTER_AUTH_BASE_URL=http://127.0.0.1:5173
BETTER_AUTH_SECRET=local-dev-secret

DB_FILE_NAME="file:./.data/protomass.db"
AUTH_DRIZZLE_URL="file:./.data/protomass.db"

PROTOMASS_MODEL_STORAGE_DIR="./.data/models"
PROTOMASS_THUMBNAIL_DIR="./.data/thumbnails"
PROTOMASS_ORDER_PHOTO_DIR="./.data/order-photos"
PROTOMASS_SLICE_OUTPUT_DIR="./.data/slices"
SLICER_WORKER_POLL_MS=1000
PRUSA_SLICER_CONFIG_PATH="./ops/printer.ini"

AUTH_GOOGLE_ID=dev-google-client-id
AUTH_GOOGLE_SECRET=dev-google-client-secret

AUTH_WAVE_TOKEN=dev-wave-token
WAVE_BUSINESS_ID=dev-wave-business-id
WAVE_PRODUCT_ID_PRINTING=dev-wave-printing-product-id
WAVE_PRODUCT_ID_SHIPPING=dev-wave-shipping-product-id
WAVE_TAX_AB_GST_ID=dev-tax-ab
WAVE_TAX_BC_GST_ID=dev-tax-bc
WAVE_TAX_MB_GST_ID=dev-tax-mb
WAVE_TAX_NB_HST_ID=dev-tax-nb
WAVE_TAX_NL_HST_ID=dev-tax-nl
WAVE_TAX_NS_HST_ID=dev-tax-ns
WAVE_TAX_NT_GST_ID=dev-tax-nt
WAVE_TAX_NU_GST_ID=dev-tax-nu
WAVE_TAX_ON_HST_ID=dev-tax-on
WAVE_TAX_PE_HST_ID=dev-tax-pe
WAVE_TAX_QC_GST_ID=dev-tax-qc
WAVE_TAX_SK_GST_ID=dev-tax-sk
WAVE_TAX_YT_GST_ID=dev-tax-yt

SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=dev
SMTP_PASSWORD=dev
SMTP_FROM="Protomass Dev <dev@example.test>"

SHIPPO_TOKEN=dev-shippo-token
```

Notes:

- `DB_FILE_NAME` is required in dev. The database layer does not provide a fallback.
- The app only checks that many third-party keys are non-empty on startup. Placeholder values are fine until you need the real integration.
- `BETTER_AUTH_BASE_URL` should match the URL you actually use in the browser.
- If you want real slicing locally, install PrusaSlicer and `stl-thumb`.

Create the local storage directories and database parent directory:

```sh
npm run storage:init
```

Apply the schema:

```sh
npm run dbpush
```

Seed the config tables the app expects at startup:

```sh
npm run seed:config
```

`seed:config` is safe to re-run. It only inserts the default rows if they do not already exist.

## Running the app

### Web app only

Use this when you are working on UI, page loads, auth screens, or server handlers that do not depend on background slicing:

```sh
npm run dev
```

By default that serves the app on `http://localhost:5173`.

### Full local stack

Use two terminals when you need the quote pipeline to behave normally:

Terminal 1:

```sh
npm run dev
```

Terminal 2:

```sh
npm run worker:slicer
```

The worker polls for pending slice jobs, runs PrusaSlicer, parses the generated G-code, and updates quote state.

## The local change loop

The usual development loop looks like this:

1. Start `npm run dev`.
2. Start `npm run worker:slicer` if your change touches quote generation or slicing.
3. Make a code change.
4. Refresh the browser and reproduce the flow you are changing.
5. Run the smallest relevant validation command before widening out.
6. Finish with broader checks if the change crosses multiple areas.

- page or component work: `npm run dev`, then `npm run check`
- server or DB logic: `npm run dev`, verify the route manually, then `npm run test:unit`
- slicing or quote flow: run both processes, upload a fixture model, confirm the quote advances through `uploaded -> slicing -> quoted` or `needs_review`
- formatting or lint cleanup: `npm run format` and `npm run lint`

## Database and storage workflow

For schema changes:

1. Update the Drizzle schema in `src/lib/server/db`.
2. Run `npm run dbpush`.
3. If the app depends on new config rows, update `scripts/seed-config.ts` or the JSON seed files it reads.
4. Re-run `npm run seed:config` if needed.

Local runtime data is intentionally filesystem-backed. These paths will accumulate development state:

- `./.data/protomass.db`
- `./.data/models`
- `./.data/thumbnails`
- `./.data/order-photos`
- `./.data/slices`

If your local state gets confusing, stopping the app and removing `./.data` is the cleanest reset. After that, run `npm run storage:init`, `npm run dbpush`, and `npm run seed:config` again.

## Testing

Available test commands:

- `npm run test:unit`
- `npm run test:integration`
- `npm run test:e2e`
- `npm run check`
- `npm run lint`

### Unit tests

Use unit tests for isolated pricing, tax, shipping, status, and utility logic.

```sh
npm run test:unit
```

### Integration tests

Integration tests provision their own temporary SQLite database and storage directories under the system temp directory.

```sh
npm run test:integration
```

These are the right fit for code that touches the DB, model storage, or the slicer pipeline without needing a browser.

### E2E tests

Playwright provisions an isolated test environment automatically, starts its own web server on `http://127.0.0.1:4173`, and starts its own slicer worker.

```sh
npm run test:e2e
```

A few useful details:

- e2e state is written to [.playwright/e2e-test-environment.json](../../.playwright/e2e-test-environment.json)
- the tests use a temporary SQLite database and temporary storage directories
- the configured script is headed, so expect a real browser window

## Local slicing notes

If uploads never leave the `slicing` state or previews do not appear, check these first:

- `npm run worker:slicer` is running
- `PrusaSlicer` is installed and on `PATH`, or `PRUSA_SLICER_BIN` points to it
- `PRUSA_SLICER_CONFIG_PATH` points at a valid printer profile
- `stl-thumb` is installed if you are expecting thumbnail generation
- your storage paths are writable

The development default for `PRUSA_SLICER_CONFIG_PATH` is `ops/printer.ini` if you do not override it.
