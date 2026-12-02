# @medusajs/delivery-zones-plugin

A Nuvora plugin that quotes delivery by zone. The store defines zones by country, region, or postal-code prefix, each with a flat fee in USD, an estimated delivery window in days, and whether cash on delivery is available in that zone. It is published from `.medusa/server` only.

## Using this package

```bash
npm install @medusajs/delivery-zones-plugin
```

```ts
module.exports = defineConfig({
  plugins: [
    {
      resolve: "@medusajs/delivery-zones-plugin",
    },
  ],
})
```

- Import the workflow from `@medusajs/delivery-zones-plugin/workflows`: `quoteDeliveryWorkflow` takes `{ zones, address }` and returns the quote (or a not-deliverable result).
- Import the types from `@medusajs/delivery-zones-plugin/types`: `DeliveryAddress`, `DeliveryZone`, `DeliveryQuote`, `DeliveryNotDeliverable`, `DeliveryQuoteResult`, `QuoteDeliveryInput`, `QuoteDeliveryOutput`, `DeliveryZoneSummary`.
- Routes:
  - Store: `GET /store/delivery-zones` - lists the zones with their public details.
  - Store: `POST /store/delivery-zones/quote` (`{ address }`) - returns the quote for the address, or `{ deliverable: false, reason }` when no zone covers it. A missing or invalid address returns a 400.
- Zones come from the `NUVORA_DELIVERY_ZONES` environment variable (a JSON array) when set, otherwise the seed demo zones in `src/data/seed-zones.ts` are used. An invalid configuration fails loudly instead of quoting wrong fees.
- Rules enforced by the matcher: USD only (fees are dollars, `currency_code` is always `"usd"`), the country code is required and must be a two-letter ISO code, matching is case-insensitive and ignores spaces in postal codes, and when several zones match the most specific one wins (postal prefix > region > country, then longer prefix, then definition order).

## Architecture

- `src/utils/match-delivery-zone.ts`: `matchDeliveryZone(zones, address)` - pure function. Scores each zone (country 1, region 2, postal prefix 4) and returns the best match, or undefined. Also exports `validateDeliveryAddress`, `validateDeliveryZone`, `validateDeliveryZones`, and the normalizers.
- `src/utils/quote-delivery.ts`: `quoteDelivery({ zones, address })` - pure function. Returns the quote (zone, fee in USD rounded to cents, delivery window, cash-on-delivery flag) or a not-deliverable result.
- `src/utils/resolve-delivery-zones.ts`: `resolveDeliveryZones()` - reads `NUVORA_DELIVERY_ZONES` when set, otherwise the seed zones. Throws on invalid JSON or invalid zones.
- `src/utils/format-usd.ts`: `formatUsdAmount` and `roundToCents` (avoids float drift in totals).
- `src/data/seed-zones.ts`: `SEED_DELIVERY_ZONES` - four demo zones (local, national, neighboring, international) with USD fees.
- `src/api/store/delivery-zones/route.ts`: `GET` route, lists the zones.
- `src/api/store/delivery-zones/quote/route.ts`: `POST` route, validates the address body (400 on invalid input) and returns the quote.
- `src/workflows/steps/quote-delivery.ts`: `quoteDeliveryStep` (`createStep`). `src/workflows/quote-delivery.ts`: `quoteDeliveryWorkflow` wrapping it, so a quote can be taken during checkout.
- `src/types/index.ts`: `DeliveryAddress`, `DeliveryZone`, `DeliveryQuote`, `DeliveryNotDeliverable`, `DeliveryQuoteResult`, `QuoteDeliveryInput`, `QuoteDeliveryOutput`, `DeliveryZoneSummary`.

## Development

```bash
yarn build:plugin                    # medusa plugin:build -> .medusa/server
yarn dev                             # medusa plugin:develop
yarn test                            # jest over src
```

- Unit tests live in `src/utils/__tests__/` and `src/api/**/__tests__/`; they run without a database or the Nuvora server. The workflow is not covered by a live-stack test (no Postgres in this environment) - it is a thin wrapper around the tested `quoteDelivery` function.

## Gotchas

- The quote route trusts the address in the request body. In production, build the quote server-side from the cart's shipping address (e.g. in the workflow) instead of accepting it from the client.
- The `cash_on_delivery` flag only reports whether cash on delivery is available in the zone. The cash-on-delivery payment itself comes from the `@medusajs/payment-cod` provider, which must be enabled per region.
- Zones are public information: `GET /store/delivery-zones` lists them with no authentication, like the quote route. Do not put anything sensitive in a zone definition.
- A zone with an empty `countries` list matches every country, so it works as the fallback (international) zone. Put it last: when two zones tie on specificity, the first one defined wins.
