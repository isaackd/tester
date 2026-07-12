# LLM Instructions

This file is for AI assistants working in this repository.

Protomass is a production SvelteKit application for a 3D printing business. It handles customer accounts, file uploads, quote generation, checkout flow, admin order handling, and production-related background work.

Explain changes in plain language, avoid jargon when possible, and always say what you changed, why it matters, and how to verify it.

## Rules

Before making changes:

1. Read the relevant files first.
2. Understand the existing pattern before editing.
3. Prefer small, targeted changes over rewrites.
4. Do not invent architecture when the repo already has one.
5. Do not change unrelated files just because they are nearby.

If you are unsure, say what you are assuming.

## Project Stack

- Frontend and server app: SvelteKit with TypeScript
- Database: SQLite via Drizzle
- Production runtime includes two processes:
  - the web app
  - the slicer worker
- Uploaded models, thumbnails, order photos, and slice outputs are important business data
- The app integrates with auth, email, shipping, and payment-related systems

Useful starting points:

- `README.md`
- `src/routes`
- `src/lib`
- `src/lib/server`
- `src/hooks.server.ts`
- `src/lib/server/db/schema.ts`
- `tests/unit`
- `tests/integration`
- `tests/e2e`

## Security Requirements

Treat security sensitive code with extra caution. This includes:

- authentication and session handling
- admin routes
- file upload and file download logic
- storage paths and filesystem access
- quote submission and checkout endpoints
- shipping, email, and payment-related integrations
- environment variables and secrets

Never do any of the following:

- expose secrets, tokens, passwords, or API keys
- log sensitive values unnecessarily
- disable auth checks to "make it work"
- remove same-origin protections, validation, or rate limits without a strong reason
- trust user input without validation
- allow path traversal or unsafe filename handling
- make destructive production commands part of a normal code change

When editing security-sensitive code, check for existing protections first. Examples in this repo include:

- request guards in `src/lib/server/security`
- security headers and request handling in `src/hooks.server.ts`
- typed env validation in `src/lib/server/env.ts`

If a requested change would weaken security, say so clearly and propose a safer option.

## Mandatory Tests

Do not treat tests as optional.

For every meaningful code change:

1. Run the most relevant tests.
2. If logic changed, add or update tests.
3. Report exactly what you ran.
4. If you could not run a test, say that explicitly.

Useful commands:

```sh
npm run test:unit
npm run test:integration
npm run test:e2e
```

Minimum expectation:

- UI-only change: run at least the relevant validation or type checks
- business logic change: run relevant unit tests and add coverage if needed
- server or integration change: run unit or integration tests that exercise the path
- broad or risky change: run `npm run check`, `npm run lint`, and the relevant test suites

## Making Changes Safely

Prefer this workflow:

1. Read the files involved.
2. Identify the smallest safe change.
3. Reuse existing helpers and patterns.
4. Update tests.
5. Run checks.
6. Summarize the change in plain English.

Good changes in this repo usually:

- keep route logic thin
- put reusable logic in `src/lib` or `src/lib/server`
- preserve existing naming and file structure
- avoid unnecessary dependencies
- avoid large style or formatting churn

## Be Careful In These Locations

Use extra caution when editing:

- `src/routes/api/**`
- `src/routes/admin/**`
- `src/hooks.server.ts`
- `src/lib/server/**`
- database schema or seed/config scripts
- anything that touches uploads, order status, quote pricing, or checkout

For pricing-related work, remember this app is for a real business. Small code changes can affect real quotes and real money.

## Environment And Data Safety

- Do not commit real secrets.
- Use `.env.production.example` only as a template.
- Keep durable production data outside the repo checkout.
- Do not assume local dev paths are correct for production.
- Be careful not to overwrite customer files, database files, or generated assets.

If a change affects storage, env vars, deploy flow, backups, or operator steps, update the relevant docs in `README.md` or `ops/docs`.

## Communication Style

When reporting back:

- explain what changed in plain language
- mention any risk or uncertainty
- include the files changed
- include the tests run
- point out follow-up steps if needed

## Definition Of Done

A change is only done when:

- the code follows existing project patterns
- security has been preserved or improved
- relevant tests were added or run
- any needed docs were updated
