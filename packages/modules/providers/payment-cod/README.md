# @medusajs/payment-cod

Cash on Delivery payment provider for Nuvora. The customer pays in cash when the order is delivered - no third party, no card, no webhook.

## Using this package

```ts
module.exports = defineConfig({
  modules: [
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "@medusajs/payment-cod",
            id: "cod",
            options: {
              currencyCode: "usd",
              feeAmount: 0,
              captureOnDelivery: true,
            },
          },
        ],
      },
    },
  ],
})
```

- Options (`CashOnDeliveryOptions` in `src/types/index.ts`): `currencyCode` (default `"usd"`; only USD is supported), `feeAmount` (flat COD fee in dollars, default `0`, recorded on the session), `captureOnDelivery` (default `true`).
- Provider ID is `pp_cod_cod`. Enable it per region, then select it at checkout as the "Cash on Delivery" method.
- Lifecycle: `initiatePayment` opens a `pending` session; `authorizePayment` (order placement) moves it to `authorized`; `capturePayment` (delivery) moves it to `captured`. Authorize and capture are idempotent. `refundPayment` records cash handed back. There are no webhooks: `getWebhookActionAndData` returns `not_supported`.

## Development

- `yarn build`, `yarn test` (unit tests in `src/services/__tests__` and `src/utils/__tests__`; no integration tests, no database needed).
