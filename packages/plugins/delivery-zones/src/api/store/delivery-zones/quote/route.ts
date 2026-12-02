import type { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { MedusaError } from "@medusajs/framework/utils"
import { DeliveryAddress } from "../../../../types"
import { quoteDelivery } from "../../../../utils/quote-delivery"
import { resolveDeliveryZones } from "../../../../utils/resolve-delivery-zones"

/**
 * POST /store/delivery-zones/quote
 *
 * Body:
 * ```json
 * {
 *   "address": {
 *     "country_code": "US",
 *     "province": "New York",
 *     "postal_code": "10001"
 *   }
 * }
 * ```
 *
 * Returns the delivery quote for the address: the matched zone, the
 * fee in USD, the estimated delivery window in days, and whether cash
 * on delivery is available in that zone. When no zone covers the
 * address, returns `{ "deliverable": false, "reason": "..." }` instead
 * of an error, so the storefront can show it.
 *
 * An invalid address body (missing or malformed `country_code`)
 * returns a 400. A misconfigured store (invalid zones in the
 * NUVORA_DELIVERY_ZONES environment variable) returns a 500.
 */
export const POST = async (
  req: MedusaRequest<{ address: DeliveryAddress }>,
  res: MedusaResponse
) => {
  const address = req.body?.address
  if (address === undefined) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A delivery address is required: send `address` with `country_code` in the request body."
    )
  }
  const zones = resolveDeliveryZones()
  let quote
  try {
    quote = quoteDelivery({ zones, address })
  } catch (error) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      error instanceof Error
        ? error.message
        : "The delivery address is invalid."
    )
  }
  res.json(quote)
}
