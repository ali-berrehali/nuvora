# @medusajs/pos-plugin

A Nuvora plugin that runs a point of sale checkout at the till. The cashier builds a sale from product variants and quantities, takes cash on the spot (or records a card payment reference), and gets a receipt ready to print. Pickup in store has no delivery fee; a delivery sale applies the fee from the delivery-zones quote. It is published from `.medusa/server` only.

## Using this package

```bash
npm install @medusajs/pos-plugin
```

```ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@medusajs/pos-plugin",
    },
  ],
})
```

- Import the workflow from `@medusajs/pos-plugin/workflows`: `posCheckoutWorkflow` takes the checkout input and returns `{ sale, receipt }`.
- Import the types from `@medusajs/pos-plugin/types`: `PosCheckoutInput`, `PosCheckoutItemInput`, `PosDeliveryQuote`, `PosDeliveryQuoteResult`, `PosFulfillmentInput`, `PosPaymentInput`, `PosSale`, `PosSaleItem`, `PosFulfillment`, `PosPayment`, `PosOrderData`, `PosReceipt`, `PosReceiptLine`, `PosCheckoutWorkflowInput`, `PosCheckoutWorkflowOutput`.
- Routes:
  - Store: `POST /store/pos/checkout` (`{ items, fulfillment, payment, cashier? }`). Returns `{ sale, receipt }`. An invalid body returns a 400.
- Rules enforced by the checkout: USD only (`currency_code` must be `"usd"` when given), at least one line item, quantities of 1 or more, unit prices of 0 or more, pickup has no delivery fee, delivery applies the fee from the delivery quote, cash needs an amount tendered that covers the total, a card payment needs a terminal reference, and cash on delivery is rejected when the zone quote says it is not available. Tax is not computed at the till in this version: `tax_total` is 0.
- Cash is paid on the spot, so a cash payment is recorded as "captured" with the amount tendered and the change due, mirroring the Cash on Delivery provider (`@medusajs/payment-cod`) semantics. A card payment is "authorized" until the terminal settles.

## Architecture

- `src/utils/build-pos-sale.ts`: `buildPosSale(input)` - pure function. Validates the input, computes line totals, subtotal, delivery fee (0 for pickup, the zone fee for delivery), total, and payment (cash with change due, or card with its reference). Returns the sale with the order data a live store hands to the order module.
- `src/utils/build-pos-receipt.ts`: `buildPosReceipt(sale)` - pure function. Returns the receipt as structured data plus a 40-column plain-text receipt ready to print (store name, order id, date, cashier, items, totals, payment, change due).
- `src/utils/format-usd.ts`: `formatUsdAmount` and `roundToCents` (avoids float drift in totals).
- `src/data/demo-sale.ts`: `DEMO_POS_SALE_INPUT` - a sample walk-in sale (one Red Backpack, two Water Bottles, pickup, $100.00 cash tendered, $10.03 change due).
- `src/api/store/pos/checkout/route.ts`: `POST` route, runs the checkout and returns `{ sale, receipt }`.
- `src/workflows/steps/pos-checkout.ts`: `posCheckoutStep` (`createStep`). `src/workflows/pos-checkout.ts`: `posCheckoutWorkflow` wrapping it, so the till gets the sale and the receipt in one call.
- `src/types/index.ts`: `PosCheckoutInput`, `PosCheckoutItemInput`, `PosDeliveryQuote`, `PosDeliveryQuoteResult`, `PosFulfillmentInput`, `PosPaymentInput`, `PosSale`, `PosSaleItem`, `PosFulfillment`, `PosPayment`, `PosOrderData`, `PosReceipt`, `PosReceiptLine`, `PosCheckoutWorkflowInput`, `PosCheckoutWorkflowOutput`.

## Development

```bash
yarn build:plugin                    # medusa plugin:build -> .medusa/server
yarn dev                             # medusa plugin:develop
yarn test                            # jest over src
```

- Unit tests live in `src/utils/__tests__/` and `src/api/**/__tests__/`; they run without a database or the Nuvora server. The workflow is not covered by a live-stack test (no Postgres in this environment) - it is a thin wrapper around the tested `buildPosSale` and `buildPosReceipt` functions, and the order data it returns is not persisted without a running store.

## Gotchas

- The route trusts the checkout body, including the delivery quote passed in for a delivery sale. In production, build the sale server-side from the catalog prices and quote the address in the workflow (e.g. with the delivery-zones quote workflow) instead of accepting prices and quotes from the client.
- The sale carries order data but does not create an order: creating the order needs the order module and a running store. In a live deployment, hand `sale.order` to the order module (or the `createOrdersWorkflow`) inside the workflow step.
- The receipt is plain text for a 40-column printer. Long item descriptions are cut to fit.
