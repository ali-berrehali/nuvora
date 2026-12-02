# @medusajs/delivery-zones-plugin

Nuvora plugin: zone-based delivery quotes. The store defines delivery zones (by country, region, or postal-code prefix), each with a flat fee in USD, an estimated delivery window in days, and whether cash on delivery is available in that zone. The storefront asks for a quote with a delivery address and gets the matched zone, the fee, the window, and the cash-on-delivery flag - or a clear not-deliverable result when no zone covers the address.

## Using this plugin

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

### Store routes

`GET /store/delivery-zones` lists the zones with their public details (fee in USD, delivery window, cash on delivery).

`POST /store/delivery-zones/quote` with a delivery address:

```json
{
  "address": {
    "country_code": "US",
    "province": "New York",
    "postal_code": "10001"
  }
}
```

Returns a quote, or a not-deliverable result:

```json
{
  "deliverable": true,
  "zone": { "id": "local", "name": "Local delivery" },
  "fee_usd": 4.99,
  "currency_code": "usd",
  "estimated_days": { "min": 1, "max": 2 },
  "cash_on_delivery": true
}
```

```json
{
  "deliverable": false,
  "reason": "No delivery zone covers this address."
}
```

### Workflow

Import `quoteDeliveryWorkflow` from `@medusajs/delivery-zones-plugin/workflows`. It takes `{ zones, address }` and returns the quote - wire it during checkout so the order carries the matched zone, the fee, and whether cash on delivery is available.

### Seed zones

The plugin ships with four demo zones (see `src/data/seed-zones.ts`):

| Zone | Covers | Fee (USD) | Days | Cash on delivery |
| --- | --- | --- | --- | --- |
| Local delivery | US, New York, postal prefixes 100-102 | 4.99 | 1-2 | Yes |
| National delivery | US | 9.99 | 3-5 | Yes |
| Neighboring countries | CA, MX | 14.99 | 5-8 | No |
| International delivery | Every other country | 24.99 | 7-14 | No |

### Adding the store's own zones

Set the `NUVORA_DELIVERY_ZONES` environment variable to a JSON array of zones (same shape as the seed zones). When set, it replaces the seed zones entirely:

```json
[
  {
    "id": "local",
    "name": "Local delivery",
    "countries": ["US"],
    "regions": ["New York"],
    "postal_prefixes": ["100"],
    "fee_usd": 4.99,
    "estimated_days_min": 1,
    "estimated_days_max": 2,
    "cash_on_delivery": true
  }
]
```

A zone matches an address when the country is listed (an empty `countries` list matches every country), the province matches a listed region when regions are defined, and the postal code starts with a listed prefix when prefixes are defined. When several zones match, the most specific one wins: a postal-prefix match beats a region match, which beats a country-only match; ties are broken by the longer postal prefix, then by definition order. An invalid configuration (bad JSON, bad country code, negative fee, end day before start day, duplicate ids) fails loudly at startup of the first request instead of quoting wrong fees.

### Rules

- USD only: all fees are dollars (`currency_code` is always `"usd"`).
- The country code is required and must be a two-letter ISO code, e.g. `"US"`.
- Matching is case-insensitive; spaces in postal codes are ignored.

## Development

- `yarn build:plugin` (`medusa plugin:build` -> `.medusa/server`), `yarn test` (jest over `src`).
