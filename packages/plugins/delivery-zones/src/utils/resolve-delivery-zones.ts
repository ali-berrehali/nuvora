import { DeliveryZone } from "../types"
import { SEED_DELIVERY_ZONES } from "../data/seed-zones"
import { validateDeliveryZones } from "./match-delivery-zone"

/** Environment variable holding the store's zones as a JSON array. */
export const DELIVERY_ZONES_ENV_VAR = "NUVORA_DELIVERY_ZONES"

/**
 * Resolve the delivery zones the store quotes against. When the
 * NUVORA_DELIVERY_ZONES environment variable is set, it must hold a
 * JSON array of zones; otherwise the seed demo zones are used. Throws
 * when the variable is set but is not valid JSON or the zones are
 * invalid, so a misconfigured store fails loudly instead of quoting
 * wrong fees.
 */
export function resolveDeliveryZones(): DeliveryZone[] {
  const raw = process.env[DELIVERY_ZONES_ENV_VAR]
  if (raw === undefined || raw.trim() === "") {
    return SEED_DELIVERY_ZONES
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(
      "NUVORA_DELIVERY_ZONES is not valid JSON: expected an array of delivery zones."
    )
  }
  validateDeliveryZones(parsed)
  return parsed
}
