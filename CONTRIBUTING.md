# Contributing to Nuvora

Thank you for considering contributing to Nuvora. This document outlines how to submit changes to this repository.

## What Nuvora is

Nuvora is a commerce platform: a TypeScript monorepo (Yarn workspaces) with a modular core under `packages/` and five additions built on top of it:

- Visual Search (search the catalog by photo, YOLOv8) in `visual-search/`
- Cash on Delivery payment provider in `packages/modules/providers/payment-cod/`
- WhatsApp orders in `packages/plugins/whatsapp-orders/`
- Delivery zones in `packages/plugins/delivery-zones/`
- POS mode in `packages/plugins/pos/`
- Marketing automation in `packages/plugins/marketing-automation/`

The store prices in USD and all code, comments, and documentation are in English.

## Prerequisites

- Node.js v22.22.0 or later and a running PostgreSQL database for the full stack
- Familiarity with GitHub Issues and Pull Requests

## How to contribute

1. Open an issue describing the change, or find an existing one, before starting work.
2. Branch from `main` with a type prefix: `feat/<name>`, `fix/<name>`, `chore/<name>`, `docs/<name>`.
3. Make the change in the smallest scope that fixes the issue. Add or update tests for the behavior you change.
4. Every change to a published package needs a changeset: run `yarn changeset` from the repository root, or write the equivalent file in `.changeset/<kebab-case-name>.md`.
5. Open a pull request against `main` and link the issue it fixes.

## Code style

- Prettier: no semicolons, double quotes, 2-space indentation
- TypeScript, strict null checks; shared types live in the core types package
- No emojis in code or documentation
- English only, everywhere

## Tests

- Each Nuvora addition has its own jest suite: run `yarn test` inside its package directory (for example `packages/plugins/pos`).
- The visual search service is tested standalone: its checks live in `visual-search/test_visual_search.py`.
- Integration tests under `integration-tests/` run against a real PostgreSQL database.
