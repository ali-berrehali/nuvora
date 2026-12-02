import type { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { MedusaError } from "@medusajs/framework/utils"
import { DEMO_CAMPAIGNS } from "../../../../../data/demo-campaigns"
import { MatchCampaignsRouteInput } from "../../../../../types"
import { matchCampaigns } from "../../../../../utils/match-campaigns"

/**
 * POST /store/marketing-automation/campaigns/match
 *
 * Body:
 * ```json
 * {
 *   "customer": {
 *     "email": "new@example.com",
 *     "first_name": "Sam",
 *     "birth_month": 12,
 *     "order_count": 0,
 *     "last_order_at": null
 *   },
 *   "campaigns": [{ "id": "camp_welcome", "name": "First order welcome", "type": "first-order", "discount": { "type": "percentage", "value": 10, "code": "WELCOME10" } }]
 * }
 * ```
 *
 * Returns the campaigns the customer qualifies for, each with its
 * offer message: `{ "matched": [...] }`. When `campaigns` is omitted,
 * the demo campaigns from `src/data/demo-campaigns.ts` are used.
 *
 * A missing or invalid customer returns a 400, and an invalid
 * campaign configuration returns a 400 as well. The route only
 * matches campaigns; it never applies a discount or sends a message.
 */
export const POST = async (
  req: MedusaRequest<MatchCampaignsRouteInput>,
  res: MedusaResponse
) => {
  const customer = req.body?.customer
  if (customer === undefined) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A customer profile is required: send `customer` with `email` and `order_count` in the request body."
    )
  }

  const campaigns =
    req.body?.campaigns === undefined
      ? DEMO_CAMPAIGNS
      : req.body.campaigns

  let result
  try {
    result = matchCampaigns({
      customer,
      campaigns,
      now: req.body?.now,
    })
  } catch (error) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      error instanceof Error
        ? error.message
        : "The customer profile or campaigns are invalid."
    )
  }

  res.json(result)
}
