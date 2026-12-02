import { DeliveryZone } from "../types"

/**
 * Demo delivery zones used when the store has not configured its own
 * (see `resolveDeliveryZones`). All fees are in USD. The zones are
 * ordered from most specific to least specific; when two zones match
 * an address equally well, the first one defined wins.
 *
 * - local: New York City postal prefixes, 1-2 days, cash on delivery.
 * - national: the rest of the United States, 3-5 days, cash on delivery.
 * - neighboring: Canada and Mexico, 5-8 days, no cash on delivery.
 * - international: every other country, 7-14 days, no cash on delivery.
 */
export const SEED_DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: "local",
    name: "Local delivery",
    countries: ["US"],
    regions: ["New York"],
    postal_prefixes: ["100", "101", "102"],
    fee_usd: 4.99,
    estimated_days_min: 1,
    estimated_days_max: 2,
    cash_on_delivery: true,
  },
  {
    id: "national",
    name: "National delivery",
    countries: ["US"],
    fee_usd: 9.99,
    estimated_days_min: 3,
    estimated_days_max: 5,
    cash_on_delivery: true,
  },
  {
    id: "neighboring",
    name: "Neighboring countries",
    countries: ["CA", "MX"],
    fee_usd: 14.99,
    estimated_days_min: 5,
    estimated_days_max: 8,
    cash_on_delivery: false,
  },
  {
    id: "international",
    name: "International delivery",
    countries: [],
    fee_usd: 24.99,
    estimated_days_min: 7,
    estimated_days_max: 14,
    cash_on_delivery: false,
  },
]
