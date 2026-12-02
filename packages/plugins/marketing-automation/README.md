# @medusajs/marketing-automation-plugin

Nuvora plugin: marketing automation. It detects abandoned carts and builds the recovery message, builds order lifecycle messages (confirmation, shipment, delivery), and matches customers to campaigns (first-order discount, win-back, birthday-month offer). It only builds messages and picks campaigns: it never sends an email or a WhatsApp message itself. Sending is the store's job, through the notification module (email) and the WhatsApp Business API.

## Using this plugin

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

### Abandoned-cart recovery

```ts
import { findAbandonedCarts } from "@medusajs/marketing-automation-plugin/workflows"
```

A cart is abandoned when it still holds items, no order was placed from it, and it has not been updated for at least the delay (default 60 minutes). Run the check from a scheduled job, then build the recovery message:

```ts
const abandoned = findAbandonedCarts({ carts, delay_minutes: 60 })
const recovery = buildAbandonedCartRecovery({
  cart: abandoned[0],
  store_url: "https://shop.example.com",
  store_phone: "15551234567", // optional, adds a wa.me link
})
// recovery.email_subject, recovery.email_body,
// recovery.whatsapp_message, recovery.whatsapp_url, recovery.recovery_url
```

### Order lifecycle messages

```ts
const message = buildOrderMessage({
  order,
  kind: "shipped", // "confirmation" | "shipped" | "delivered"
  store_url: "https://shop.example.com",
  store_phone: "15551234567", // optional, adds a wa.me link
})
// message.email_subject, message.email_body,
// message.whatsapp_message, message.whatsapp_url
```

In a live store, call this from a subscriber on the order events (`order.placed`, `order.fulfillment_created`, `order.fulfillment_delivered`).

### Campaigns

Define the campaigns in `medusa-config.ts` (or pass them to the match route). The demo campaigns live in `src/data/demo-campaigns.ts`:

```ts
const campaigns = [
  { id: "camp_welcome", name: "First order welcome", type: "first-order",
    discount: { type: "percentage", value: 10, code: "WELCOME10" } },
  { id: "camp_win_back", name: "Win-back lapsed customers", type: "win-back",
    discount: { type: "percentage", value: 15, code: "COMEBACK15" },
    inactivity_days: 30 },
  { id: "camp_birthday", name: "Birthday month offer", type: "birthday",
    discount: { type: "fixed", value: 20, code: "BIRTHDAY20" } },
]
```

```ts
const { matched } = matchCampaigns({ customer, campaigns })
// matched: [{ campaign_id, campaign_name, campaign_type, discount_code,
//   discount_type, discount_value, offer_text, message }]
```

- Import the workflows from `@medusajs/marketing-automation-plugin/workflows`: `buildAbandonedCartRecoveryWorkflow`, `buildOrderMessageWorkflow`, `matchCampaignsWorkflow`.
- Import the types from `@medusajs/marketing-automation-plugin/types`: `AbandonedCartSummary`, `MarketingOrderSummary`, `CustomerProfile`, `CampaignRule`, `MatchedCampaign`, and the input/output types.
- Routes:
  - Store: `POST /store/marketing-automation/campaigns/match` (`{ customer, campaigns?, now? }`, `campaigns` falls back to the demo campaigns). Returns `{ matched }`.
- Rules enforced by the builders: USD only, at least one line item, quantities of 1 or more, prices of 0 or more, and totals must add up (order total must equal subtotal + shipping + tax; cart subtotal must equal the sum of its line items). The store phone must be 10-15 digits with no leading 0; `+`, spaces, dashes, and parentheses are stripped.
- Rules enforced by the campaign matcher: a campaign matches at most once even when listed twice; first-order and win-back never match the same customer; a birthday campaign can combine with either; inactive campaigns and campaigns outside their date window never match.

## Demo

In a full monorepo checkout (where `@medusajs/framework` is installed):

```bash
npx -y tsx src/demo.ts
```

Runs all three automations against the demo data and prints the results. No database, no Nuvora server, nothing is sent. In this environment the monorepo has no installed dependencies, so the demo was run with the scratch tsconfig in `/tmp/nuvora-ma-test` (see `AGENTS.md`) - it prints the same output.

## Development

```bash
yarn build:plugin                    # medusa plugin:build -> .medusa/server
yarn dev                             # medusa plugin:develop
yarn test                            # jest over src
```

- Unit tests live in `src/utils/__tests__/` and `src/api/**/__tests__/`; they run without a database or the Nuvora server. The workflows are not covered by a live-stack test (no Postgres in this environment) - they are thin wrappers around the tested builders and matcher.

## Gotchas

- The plugin never sends anything: the email text goes to the notification module (or the store's email provider) and the WhatsApp text goes to the WhatsApp Business API. The `wa.me` links only open WhatsApp with the message prefilled; the customer taps send.
- The match route trusts the customer profile and campaigns in the request body. In production, load the customer server-side and read the campaigns from the store configuration instead of accepting them from the client.
- `wa.me` links have a practical length limit (~4,000 characters for the text). Very large orders (many items or long addresses) can be truncated by WhatsApp.
- Birthday matching uses the UTC month of the reference time, so the result does not depend on the server timezone.
- Campaign discounts are only messages: applying a discount at checkout is the promotion module's job (`@medusajs/promotion`). Create a matching promotion with the same code for the offer to work.
