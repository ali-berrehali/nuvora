# @medusajs/marketing-automation-plugin

A Nuvora plugin for marketing automation. It detects abandoned carts and builds the recovery message (email + WhatsApp), builds order lifecycle messages (confirmation, shipment, delivery), and matches customers to campaigns (first-order discount, win-back for customers inactive 30+ days, birthday-month offer). It only builds messages and picks campaigns: it never sends an email or a WhatsApp message itself. It is published from `.medusa/server` only.

## Using this package

```bash
npm install @medusajs/marketing-automation-plugin
```

```ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@medusajs/marketing-automation-plugin",
    },
  ],
})
```

- Import the workflows from `@medusajs/marketing-automation-plugin/workflows`: `buildAbandonedCartRecoveryWorkflow` takes `{ cart, store_url, store_phone? }` and returns `{ email_subject, email_body, whatsapp_message, whatsapp_url?, recovery_url }`; `buildOrderMessageWorkflow` takes `{ order, kind, store_url?, store_phone? }` and returns `{ email_subject, email_body, whatsapp_message, whatsapp_url? }`; `matchCampaignsWorkflow` takes `{ customer, campaigns, now? }` and returns `{ matched }`.
- Import the types from `@medusajs/marketing-automation-plugin/types`: `AbandonedCartSummary`, `MarketingOrderSummary`, `CustomerProfile`, `CampaignRule`, `CampaignDiscount`, `MatchedCampaign`, `DetectAbandonedCartsInput`, `BuildAbandonedCartRecoveryInput`, `BuildAbandonedCartRecoveryOutput`, `BuildOrderMessageInput`, `BuildOrderMessageOutput`, `MatchCampaignsInput`, `MatchCampaignsOutput`.
- Routes:
  - Store: `POST /store/marketing-automation/campaigns/match` (`{ customer, campaigns?, now? }`, `campaigns` falls back to the demo campaigns). Returns `{ matched }`.
- Rules enforced by the builders: USD only (`currency_code` must be `"usd"`), at least one line item, quantities of 1 or more, prices of 0 or more, and totals must add up (order total must equal subtotal + shipping + tax; cart subtotal must equal the sum of its line items). The store phone must be 10-15 digits with no leading 0; `+`, spaces, dashes, and parentheses are stripped.
- Rules enforced by the campaign matcher: each campaign id is evaluated once (no double-matching); first-order and win-back never match the same customer; a birthday campaign can combine with either; inactive campaigns and campaigns outside their date window never match.

## Architecture

- `src/utils/detect-abandoned-cart.ts`: `isAbandonedCart(cart, now, delayMinutes)` and `findAbandonedCarts({ carts, now?, delay_minutes? })` - pure functions. A cart is abandoned when it holds items, has no order, and has been idle for at least the delay (default 60 minutes). Amounts are major units (dollars).
- `src/utils/build-abandoned-cart-message.ts`: `buildAbandonedCartRecovery({ cart, store_url, store_phone? })` - pure function. Returns the email (subject + body), the short WhatsApp message, the `wa.me` link when a store phone is given, and the recovery link (`<store_url>/cart/<cart_id>`).
- `src/utils/build-order-message.ts`: `buildOrderMessage({ order, kind, store_url?, store_phone? })` - pure function. Kinds are `"confirmation"`, `"shipped"` (includes the tracking number, tracking URL, and estimated delivery when present), and `"delivered"`. Returns the email (subject + body) and the short WhatsApp message, plus the `wa.me` link when a store phone is given.
- `src/utils/match-campaigns.ts`: `matchCampaigns({ customer, campaigns, now? })` - pure function. Evaluates first-order (`order_count` 0), win-back (last order at least `inactivity_days` old, default 30), and birthday (`birth_month` equals the current UTC month) rules, and returns each match with its offer text (`"10% off"` or `"$20.00 off"`) and message.
- `src/utils/whatsapp-link.ts`: `normalizeWhatsAppPhone` and `buildWhatsAppLink(message, phone)` - shared by both message builders.
- `src/utils/format-usd.ts`: `formatUsdAmount` and `roundToCents` (avoids float drift in totals).
- `src/data/demo-campaigns.ts`: `DEMO_CAMPAIGNS` - three demo campaigns (WELCOME10 10% first-order, COMEBACK15 15% win-back after 30 days, BIRTHDAY20 $20.00 fixed birthday-month).
- `src/data/demo-data.ts`: `DEMO_ABANDONED_CART`, `DEMO_ORDER`, `DEMO_CUSTOMERS` - demo data for the demo script and tests.
- `src/demo.ts`: standalone demo (run with `npx -y tsx src/demo.ts`). Runs all three automations against the demo data and prints the results. No database, no server, nothing is sent.
- `src/api/store/marketing-automation/campaigns/match/route.ts`: `POST` route, validates the customer body (400 on invalid input) and returns `{ matched }`.
- `src/workflows/steps/*.ts`: `buildAbandonedCartRecoveryStep`, `buildOrderMessageStep`, `matchCampaignsStep` (`createStep`). `src/workflows/*.ts`: the three workflows wrapping them, so the builders can run inside order placement, subscribers, and scheduled jobs.
- `src/types/index.ts`: `AbandonedCartSummary`, `MarketingOrderSummary`, `CustomerProfile`, `CampaignRule`, `CampaignDiscount`, `MatchedCampaign`, and the input/output types.

## Development

```bash
yarn build:plugin                    # medusa plugin:build -> .medusa/server
yarn dev                             # medusa plugin:develop
yarn test                            # jest over src
```

- Unit tests live in `src/utils/__tests__/` and `src/api/**/__tests__/`; they run without a database or the Nuvora server. The workflows are not covered by a live-stack test (no Postgres in this environment) - they are thin wrappers around the tested builders and matcher.
- In this environment the monorepo has no installed dependencies, so the unit tests were run with a scratch jest setup in `/tmp/nuvora-ma-test` (jest 29.7.0 + `@swc/jest`, same transform as the committed config) with `@medusajs/framework/utils` mapped to a minimal `MedusaError` stub, because the real framework package cannot be npm-installed outside the Yarn workspace (`workspace:^` dependencies). The committed `jest.config.js` is unchanged and is what a full monorepo checkout runs. The demo was run the same way (`tsx --tsconfig /tmp/nuvora-ma-test/tsconfig.check.json src/demo.ts`); from a full checkout, plain `npx -y tsx src/demo.ts` works.

## Gotchas

- The plugin never sends anything: the email text goes to the notification module (or the store's email provider) and the WhatsApp text goes to the WhatsApp Business API. The `wa.me` links only open WhatsApp with the message prefilled; the customer taps send.
- The match route trusts the customer profile and campaigns in the request body. In production, load the customer server-side and read the campaigns from the store configuration instead of accepting them from the client.
- `wa.me` links have a practical length limit (~4,000 characters for the text). Very large orders (many items or long addresses) can be truncated by WhatsApp.
- Birthday matching uses the UTC month of the reference time, so the result does not depend on the server timezone.
- Campaign discounts are only messages: applying a discount at checkout is the promotion module's job (`@medusajs/promotion`). Create a matching promotion with the same code for the offer to work.
