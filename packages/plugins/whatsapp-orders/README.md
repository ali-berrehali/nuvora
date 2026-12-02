# @medusajs/whatsapp-orders-plugin

Nuvora plugin: place an order over WhatsApp. The storefront (or a workflow) builds a `wa.me` deep link carrying the order summary - items, quantities, USD totals, delivery details - and the customer taps it to send the order to the store's WhatsApp number.

## Using this plugin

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

### Store route

`POST /store/whatsapp-orders` with an order summary and the store's WhatsApp number:

```json
{
  "order": {
    "id": "order_01J...",
    "currency_code": "usd",
    "items": [
      { "title": "Red Backpack", "quantity": 2, "unit_price": 49.99 }
    ],
    "subtotal": 99.98,
    "shipping_total": 5,
    "tax_total": 0,
    "total": 104.98,
    "payment_method": "Cash on Delivery"
  },
  "phone": "15551234567"
}
```

`phone` is the store's WhatsApp number in international format without a leading `+`. When omitted, the `NUVORA_WHATSAPP_PHONE` environment variable is used. Returns `{ "whatsapp_url", "message" }`.

### Workflow

Import `buildWhatsAppOrderLinkWorkflow` from `@medusajs/whatsapp-orders-plugin/workflows`. It takes `{ order, phone }` and returns `{ message, whatsapp_url }` - wire it after an order is placed to include the link in the confirmation.

### Rules

- USD only (`currency_code` must be `"usd"`).
- The total must equal subtotal + shipping + tax.
- The phone must be 10-15 digits, no leading 0.

## Development

- `yarn build:plugin` (`medusa plugin:build` -> `.medusa/server`), `yarn test` (jest over `src`).
