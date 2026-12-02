import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { matchCampaigns } from "../../utils/match-campaigns"
import { MatchCampaignsInput, MatchCampaignsOutput } from "../../types"

/**
 * Match the campaigns a customer qualifies for. Used by
 * `matchCampaignsWorkflow`, e.g. when a customer signs in or opens
 * the storefront, so the store can show the offers they qualify for.
 */
export const matchCampaignsStep = createStep(
  "match-campaigns",
  async function ({
    customer,
    campaigns,
    now,
  }: MatchCampaignsInput): Promise<StepResponse<MatchCampaignsOutput>> {
    const result = matchCampaigns({ customer, campaigns, now })
    return new StepResponse(result)
  }
)
