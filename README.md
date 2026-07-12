# Protomass

This repository contains the Protomass application implementation. It includes the customer quoting and checkout experience, the admin order-management surface, and the background slicing pipeline that supports pricing and production workflows.

## Overview

The codebase is organized around a few main areas:

- quote and checkout flows
- admin tools for reviewing quotes and managing orders
- a background worker that runs slicing jobs (using PrusaSlicer) separately from the web process
- database persistence plus filesystem storage for uploaded and generated assets
- integrations for authentication, email, shipping, and invoicing

The production runtime uses two long-lived processes:

- `web`: serves the SvelteKit app
- `worker`: processes background slicer jobs

## Stack

- SvelteKit with `@sveltejs/adapter-node`
- TypeScript
- SQLite via Drizzle ORM
- PrusaSlicer and `stl-thumb` for model processing
- PM2 for process management

## Docs

- [ops/docs/development.md](ops/docs/development.md): local setup, env vars, web and worker processes, and the everyday development loop
- [ops/docs/deployment.md](ops/docs/deployment.md): VPS setup, bootstrap, PM2 processes, and deploy checks
- [ops/docs/cache-cleanup.md](ops/docs/cache-cleanup.md): automatic pruning of disposable slice output files under `/var/cache/protomass`
- [ops/docs/restic-backups.md](ops/docs/restic-backups.md): restic backup setup, retention, restore workflow, and validation
- [ops/docs/quote.md](ops/docs/quote.md): how instant quote generation and pricing work
- [ops/docs/LLM.md](ops/docs/LLM.md): repository-specific guidance for AI assistants working here

## Repo Structure

- [src](src): application code
- [scripts](scripts): bootstrap and maintenance scripts
- [ops](ops): operational assets, setup scripts, systemd units, and docs
- [tests](tests): unit, integration, and e2e coverage
