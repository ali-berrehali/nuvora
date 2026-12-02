import {
  DeliveryAddress,
  DeliveryQuoteResult,
  DeliveryZone,
} from "../types"
import { roundToCents } from "./format-usd"
import { matchDeliveryZone } from "./match-delivery-zone"

/**
 * Quote delivery for an address against a list of zones. Returns the
 * matched zone with its fee in USD, the estimated delivery window in
 * days, and whether cash on delivery is available in that zone. When
 * no zone covers the address, returns a not-deliverable result with a
 * reason instead of throwing, so the storefront can show it.
 */
export function quoteDelivery(input: {
  zones: DeliveryZone[]
  address: DeliveryAddress
}): DeliveryQuoteResult {
  const zone = matchDeliveryZone(input.zones, input.address)
  if (zone === undefined) {
    return {
      deliverable: false,
      reason: "No delivery zone covers this address.",
    }
  }
  return {
    deliverable: true,
    zone: {
      id: zone.id,
      name: zone.name,
    },
    fee_usd: roundToCents(zone.fee_usd),
    currency_code: "usd",
    estimated_days: {
      min: zone.estimated_days_min,
      max: zone.estimated_days_max,
    },
    cash_on_delivery: zone.cash_on_delivery,
  }
}
