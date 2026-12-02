# @medusajs/whatsapp-orders-plugin

A Nuvora plugin that places orders over WhatsApp. It builds a `wa.me` deep link carrying the order summary (items, quantities, USD totals, delivery details) and the customer taps it to send the order to the store's WhatsApp number. It is published from `.medusa/server` only.

## Using this package

```bash
npm install @medusajs/whatsapp-orders-plugin
```

```ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@medusajs/whatsapp-orders-plugin",
    },
  ],
})
```

- Import the workflow from `@medusajs/whatsapp-orders-plugin/workflows`: `buildWhatsAppOrderLinkWorkflow` takes `{ order, phone }` and returns `{ message, whatsapp_url }`.
- Import the order types from `@medusajs/whatsapp-orders-plugin/types`: `WhatsAppOrderSummary`, `WhatsAppOrderItem`, `BuildWhatsAppOrderLinkInput`, `BuildWhatsAppOrderLinkOutput`.
- Routes:
  - Store: `POST /store/whatsapp-orders` (`{ order, phone? }`, `phone` falls back to the `NUVORA_WHATSAPP_PHONE` environment variable). Returns `{ whatsapp_url, message }`.
- Rules enforced by the builder: USD only (`currency_code` must be `"usd"`), at least one line item, quantities of 1 or more, prices of 0 or more, and `total` must equal subtotal + shipping + tax (to the cent). The phone must be 10-15 digits with no leading 0; `+`, spaces, dashes, and parentheses are stripped.

## Architecture

- `src/utils/build-whatsapp-message.ts`: `buildWhatsAppOrderLink({ order, phone })` - pure function. Validates the summary, formats the message, returns `{ message, whatsapp_url }`. `normalizeWhatsAppPhone` normalizes the store number. Amounts are major units (dollars), formatted with `Intl.NumberFormat("en-US", { currency: "USD" })`.
- `src/utils/format-usd.ts`: `formatUsdAmount` and `roundToCents` (avoids float drift in totals).
- `src/api/store/whatsapp-orders/route.ts`: `POST` route. Resolves the store phone from the body or `NUVORA_WHATSAPP_PHONE`, calls the builder, returns the link and message.
- `src/workflows/steps/build-whatsapp-order-link.ts`: `buildWhatsAppOrderLinkStep` (`createStep`). `src/workflows/build-whatsapp-order-link.ts`: `buildWhatsAppOrderLinkWorkflow` wrapping it, so the link can be generated inside order placement (e.g. to include it in the order confirmation).
- `src/types/index.ts`: `WhatsAppOrderSummary`, `WhatsAppOrderItem`, `WhatsAppOrderCustomer`, `WhatsAppOrderDelivery`, `BuildWhatsAppOrderLinkInput`, `BuildWhatsAppOrderLinkOutput`.

## Development

```bash
yarn build:plugin                    # medusa plugin:build -> .medusa/server
yarn dev                             # medusa plugin:develop
yarn test                            # jest over src
```

- Unit tests live in `src/utils/__tests__/`; they run without a database or the Nuvora server. The route and workflow are not covered by a live-stack test (no Postgres in this environment) - they are thin wrappers around the tested builder.

## Gotchas

- The plugin never sends a WhatsApp message itself: `wa.me` links only open WhatsApp with the message prefilled. The customer taps send. Sending from the store needs the WhatsApp Business API, which is a separate integration.
- The route trusts the order summary in the request body. In production, build the summary server-side from the cart or order (e.g. in the workflow) instead of accepting it from the client.
- `wa.me` links have a practical length limit (~4,000 characters for the text). Very large orders (many items or long addresses) can be truncated by WhatsApp.
