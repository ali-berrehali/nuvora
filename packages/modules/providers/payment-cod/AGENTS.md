# @medusajs/payment-cod

Payment Module provider for Cash on Delivery. No money moves through a third party: the customer pays in cash when the order is delivered. The provider records the payment lifecycle so orders, captures, and refunds behave like any other payment method in the admin.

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

- Options (`CashOnDeliveryOptions` in `src/types/index.ts`): `currencyCode` (default `"usd"`; only USD is supported - `validateOptions` rejects anything else), `feeAmount` (flat COD fee in dollars, default `0`, recorded on the session so the storefront can display it; the provider does not add it to the authorized amount), `captureOnDelivery` (default `true`).
- Provider ID is `pp_{identifier}_{id}` = `pp_cod_cod`. Enable it per region.
- Amounts are major units (dollars). The session `data` stores `id` (`cod_<uuid>`), `method`, `amount`, `currency_code`, `status`, `fee_amount`, `refunded_amount`, and timestamps.

## Architecture

- `src/services/cod-provider.ts`: `CashOnDeliveryProviderService extends AbstractPaymentProvider<CashOnDeliveryOptions>` (from `@medusajs/framework/utils`), `static identifier = "cod"`.
- Implements the full payment provider interface: `initiatePayment` (validates USD and amount > 0, opens a `pending` session), `authorizePayment` (pending -> authorized, idempotent), `capturePayment` (authorized -> captured, idempotent; throws `NOT_ALLOWED` from other states), `cancelPayment` (pending/authorized -> canceled), `deletePayment` (returns the data; nothing external to delete), `refundPayment` (captured only, accumulates `refunded_amount`, rejects amounts above the captured total), `retrievePayment`, `updatePayment` (pending only), `getPaymentStatus` (maps the stored status), `getWebhookActionAndData` (always `not_supported` - cash has no webhooks; delivery confirmation happens in the admin through `capturePayment`).
- `src/utils/format-amount.ts`: `formatUsdAmount` (Intl USD formatting) and `roundToCents` (avoids float drift in totals).
- `src/types/index.ts`: `CashOnDeliveryOptions`, `CashOnDeliveryStatus`, `CashOnDeliveryData`.

## Development

- `yarn build`, `yarn test` (unit tests in `src/services/__tests__` and `src/utils/__tests__`; no integration tests, no database needed).

## Gotchas

- Authorization is a promise, not a hold: nothing is reserved at `authorizePayment` time. The order is only paid when `capturePayment` runs at delivery.
- The `feeAmount` option is recorded, not charged: add it to the cart total in the storefront (or a workflow) when the customer selects Cash on Delivery, otherwise the customer pays the order total only.
- A captured payment cannot be canceled; refund it instead.
