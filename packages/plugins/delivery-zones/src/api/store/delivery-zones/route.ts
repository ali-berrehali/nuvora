import type { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { DeliveryZoneSummary } from "../../../types"
import { resolveDeliveryZones } from "../../../utils/resolve-delivery-zones"

/**
 * GET /store/delivery-zones
 *
 * Returns the delivery zones the store quotes against: id, name,
 * covered countries / regions / postal prefixes, fee in USD,
 * estimated delivery window in days, and whether cash on delivery is
 * available in the zone. The zones are public storefront information,
 * so no authentication is needed.
 */
export const GET = async (_req: MedusaRequest, res: MedusaResponse) => {
  const zones = resolveDeliveryZones()
  const summaries: DeliveryZoneSummary[] = zones.map((zone) => ({
    id: zone.id,
    name: zone.name,
    countries: zone.countries,
    ...(zone.regions !== undefined ? { regions: zone.regions } : {}),
    ...(zone.postal_prefixes !== undefined
      ? { postal_prefixes: zone.postal_prefixes }
      : {}),
    fee_usd: zone.fee_usd,
    estimated_days: {
      min: zone.estimated_days_min,
      max: zone.estimated_days_max,
    },
    cash_on_delivery: zone.cash_on_delivery,
  }))
  res.json({ zones: summaries })
}
