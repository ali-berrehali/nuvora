# Nuvora

> ✨ Commerce, Reimagined — 🔍 Visual Search • 💵 Cash on Delivery • 💬 WhatsApp Orders • 🚚 Delivery Zones • 🧾 POS Mode • 📣 Marketing Automation

Nuvora is a commerce platform with a built-in framework for customization. Use it to build B2B or DTC stores, marketplaces, distributor platforms, PoS systems, and other applications that need commerce primitives such as products, carts, orders, and payments, without reinventing core commerce logic.

## What Nuvora adds

- **Visual Search** - search the catalog by photo (YOLOv8). See [`visual-search`](./visual-search).
- **Cash on Delivery** - pay in cash when the order is delivered. See [`packages/modules/providers/payment-cod`](./packages/modules/providers/payment-cod).
- **WhatsApp Orders** - place an order over WhatsApp via a `wa.me` deep link. See [`packages/plugins/whatsapp-orders`](./packages/plugins/whatsapp-orders).
- **Delivery Zones** - quote delivery by zone (country, region, or postal-code prefix) with a USD fee, an estimated delivery window, and cash-on-delivery availability per zone. See [`packages/plugins/delivery-zones`](./packages/plugins/delivery-zones).
- **POS Mode** - point of sale checkout at the till: walk-in sale with pickup or delivery, cash on the spot or card reference, and a printable receipt. See [`packages/plugins/pos`](./packages/plugins/pos).
- **Marketing Automation** - abandoned-cart recovery messages, order lifecycle messages (confirmation, shipment, delivery), and campaign offers (first-order, win-back, birthday). See [`packages/plugins/marketing-automation`](./packages/plugins/marketing-automation).
- **USD pricing** - the store prices in USD.

The core packages under `packages/` are unchanged; Nuvora's additions live alongside them.

## Getting Started

To work on Nuvora locally, you need Node.js v22.22.0 or later and a running PostgreSQL database. Then, from the repository root:

```bash
yarn install
yarn build
```

This builds every package in the monorepo. Each Nuvora addition has its own README with setup and test instructions. The visual search service runs standalone and needs no install of the monorepo (see [Visual Search](#visual-search)).

## Repository structure

This is a Yarn workspaces monorepo. Every package lives under [`packages`](./packages).

| Path | Contents |
| --- | --- |
| [`packages/medusa`](./packages/medusa) | `@medusajs/medusa`: the main package installed in Nuvora applications. Holds the Store and Admin API routes, CLI commands, subscribers, and jobs, and re-exports the modules and `@medusajs/core-flows`. |
| [`packages/core/*`](./packages/core) | Core libraries: the framework runtime (`framework`), types, utils, Workflows SDK, Modules SDK, predefined workflows (`core-flows`), Query, orchestration, and the JS SDK. |
| [`packages/modules/*`](./packages/modules) | Commerce Modules (product, cart, order, pricing, payment, and more) and Infrastructure Modules (event bus, caching, file, locking, workflow engine, and more). |
| [`packages/modules/providers/*`](./packages/modules/providers) | Module Providers, such as Stripe payments, S3 file storage, SendGrid notifications, Redis locking and caching, and auth providers for email/password, GitHub, Google, and OIDC. |
| [`packages/admin/*`](./packages/admin) | The Nuvora Admin dashboard and the SDK, Vite plugin, and bundler used to build and extend it. |
| [`packages/design-system/*`](./packages/design-system) | Nuvora UI: the React component library, icons, Tailwind preset, and a Figma import tool. |
| [`packages/cli/*`](./packages/cli) | CLI tools, OpenAPI tooling, and the HTTP types generator. |
| [`packages/plugins/*`](./packages/plugins) | Plugins, including the Nuvora additions: WhatsApp orders, delivery zones, POS mode, and marketing automation. |
| [`integration-tests`](./integration-tests) | HTTP and module integration test suites run against a real PostgreSQL database. |
| [`visual-search`](./visual-search) | Standalone visual search service (add-on): search the catalog by photo with YOLOv8. Runs on its own; no Nuvora core package is modified. |

## Visual Search

A shopper uploads a photo of a product and the service returns the
matching products from the catalog, ranked by YOLOv8 label overlap
plus color similarity. It lives in [`visual-search`](./visual-search)
and runs as a standalone Python (FastAPI) service - no Nuvora core package
is changed, and the monorepo needs no install to run it.

```bash
cd visual-search
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python index.py        # build the demo catalog index
.venv/bin/python -m uvicorn app:app --host 0.0.0.0 --port 8000
```

- `GET /health` - service status and catalog size.
- `GET /products` - the indexed catalog (prices in USD).
- `POST /search-by-photo` - multipart image upload, top 5 matches.

Demo: 10 products, 4 held-out query photos, all 4 return the right
product on top. Full setup, API reference, and measured results are
in [`visual-search/README.md`](./visual-search/README.md).

## About Nuvora

Nuvora is open-source software: a commerce platform with visual product search, cash on delivery, WhatsApp orders, delivery zones, POS mode, and marketing automation.

## Community & Contributions

The [Contribution Guide](./CONTRIBUTING.md) describes how to contribute to the codebase.

Report problems in [GitHub Issues](https://github.com/ali-berrehali/nuvora/issues).

## License

Nuvora is licensed under the [MIT License](./LICENSE).
