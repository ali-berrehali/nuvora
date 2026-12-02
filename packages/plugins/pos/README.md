# @medusajs/pos-plugin

Nuvora plugin: point of sale checkout. A cashier takes a walk-in order at the till: build the sale from product variants and quantities, take cash on the spot (or record a card payment reference), and get a receipt ready to print. Pickup in store has no delivery fee; a delivery sale applies the fee from the delivery-zones quote.

## Using this plugin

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

### Store route

`POST /store/pos/checkout` with the sale:

```json
{
  "items": [
    { "variant_id": "variant_backpack", "title": "Red Backpack", "variant_title": "Large / Red", "unit_price": 49.99, "quantity": 1 },
    { "variant_id": "variant_bottle", "title": "Water Bottle", "unit_price": 19.99, "quantity": 2 }
  ],
  "fulfillment": { "type": "pickup" },
  "payment": { "method": "cash", "amount_tendered": 100 },
  "cashier": "Alex"
}
```

For delivery, quote the customer address first with `POST /store/delivery-zones/quote`, then pass the quote:

```json
{
  "items": [{ "variant_id": "variant_backpack", "title": "Red Backpack", "unit_price": 49.99, "quantity": 1 }],
  "fulfillment": {
    "type": "delivery",
    "delivery_quote": {
      "deliverable": true,
      "zone": { "id": "local", "name": "Local delivery" },
      "fee_usd": 4.99,
      "currency_code": "usd",
      "estimated_days": { "min": 1, "max": 2 },
      "cash_on_delivery": true
    }
  },
  "payment": { "method": "cash", "amount_tendered": 60 }
}
```

A card payment records the terminal reference instead:

```json
{ "method": "card", "card_reference": "AUTH-1234" }
```

Returns `{ "sale", "receipt" }`. The sale carries the order data (line items, subtotal, delivery fee, total, payment method, fulfillment type) for the order module, and the receipt comes as structured data plus plain text ready to print:

```
NUVORA
Point of Sale
----------------------------------------
Order: order_9f2c...
Date: 2026-12-02 20:15:00 UTC
Cashier: Alex
Fulfillment: Pickup in store
----------------------------------------
1x Red Backpack (Large / Red)   $49.99
2x Water Bottle                 $39.98
----------------------------------------
Subtotal                        $89.97
Delivery                         $0.00
Tax                              $0.00
TOTAL                           $89.97
----------------------------------------
Payment: Cash
Tendered                       $100.00
Change                          $10.03
----------------------------------------
Thank you for shopping at Nuvora!
```

### Workflow

Import `posCheckoutWorkflow` from `@medusajs/pos-plugin/workflows`. It takes the checkout input and returns `{ sale, receipt }` - wire it in the till so the sale and the receipt come from one call.

### Demo sale

`src/data/demo-sale.ts` holds a sample walk-in sale: one Red Backpack and two Water Bottles, picked up in store, $100.00 cash tendered, $10.03 change due. The unit tests run it end to end.

### Rules

- USD only: all prices are dollars (`currency_code` is always `"usd"`).
- At least one line item; quantities of 1 or more; unit prices of 0 or more.
- Pickup in store has no delivery fee. Delivery applies the fee from the delivery quote passed in the input.
- Cash is paid on the spot, so a cash payment is recorded as "captured" with the amount tendered and the change due, mirroring the Cash on Delivery provider semantics. The amount tendered must cover the total.
- Cash on delivery is only allowed in zones that allow it: a delivery checkout with a cash payment is rejected when the quote says `cash_on_delivery` is false. Take a card payment instead.
- A card payment records the terminal reference and is "authorized" until the terminal settles.
- Tax is not computed at the till in this version: `tax_total` is 0.

## Development

- `yarn build:plugin` (`medusa plugin:build` -> `.medusa/server`), `yarn test` (jest over `src`).
