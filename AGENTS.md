# Nuvora

Commerce platform. TypeScript monorepo (Yarn workspaces) with a modular core
under `packages/` and five additions built on top of it.

## What Nuvora is

A commerce platform for building B2B or DTC stores, marketplaces, and PoS
systems: products, carts, orders, payments, and fulfillment, plus five
Nuvora additions:

| Addition | Location |
| --- | --- |
| Visual Search (search by photo, YOLOv8) | `visual-search/` |
| Cash on Delivery payment provider | `packages/modules/providers/payment-cod/` |
| WhatsApp orders | `packages/plugins/whatsapp-orders/` |
| Delivery zones | `packages/plugins/delivery-zones/` |
| POS mode | `packages/plugins/pos/` |
| Marketing automation | `packages/plugins/marketing-automation/` |

The store prices in USD. All code, comments, and documentation are in
English.

## Layout

- `packages/medusa/` - the main package: Store and Admin API routes, CLI
  commands, subscribers, jobs
- `packages/core/` - framework runtime, types, utils, Workflows SDK,
  Modules SDK, predefined workflows (`core-flows`)
- `packages/modules/` - commerce modules (product, cart, order, pricing,
  payment, ...) and infrastructure modules (event bus, caching, file,
  locking, workflow engine, ...)
- `packages/modules/providers/` - module providers (Stripe, S3, SendGrid,
  Redis, auth, and the Nuvora COD provider)
- `packages/plugins/` - plugins, including the four Nuvora plugins
- `packages/admin/` - admin dashboard
- `packages/cli/` - CLI tools
- `packages/design-system/` - UI component library
- `integration-tests/` - HTTP and module integration tests (need PostgreSQL)
- `visual-search/` - standalone Python (FastAPI) visual search service

## Working on a Nuvora addition

Each addition has its own `README.md` and `AGENTS.md` — read the nearest
one before working in it. The additions are additive: they do not rewrite
the core packages.

- Mutations go through workflows, not direct service calls from routes,
  so they get rollback (compensation) and hooks.
- Every change to a published package needs a changeset
  (`.changeset/<kebab-case-name>.md`); `patch` for fixes and features,
  `minor` for breaking changes, never `major`.

## Code style

- Prettier: no semicolons, double quotes, 2-space indentation
- TypeScript, strict null checks
- No emojis
- English only, USD only

## Commands

```bash
yarn install          # install dependencies (root)
yarn build            # build all packages
yarn test             # unit tests across the monorepo
```

Per addition, run its own jest suite from its directory, e.g.
`cd packages/plugins/pos && yarn test`. The visual search service is
tested standalone from `visual-search/` (see its README). Integration
tests need a running PostgreSQL database.
