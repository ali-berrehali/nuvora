import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { MatchCampaignsInput, MatchCampaignsOutput } from "../types"
import { matchCampaignsStep } from "./steps/match-campaigns"

/**
 * Match the campaigns a customer qualifies for, each with its offer
 * message. Use it when a customer signs in or opens the storefront,
 * so the store can show the offers they qualify for.
 */
export const matchCampaignsWorkflow = createWorkflow(
  "match-campaigns",
  function (input: MatchCampaignsInput) {
    const result = matchCampaignsStep(input)
    return new WorkflowResponse(result)
  }
)
