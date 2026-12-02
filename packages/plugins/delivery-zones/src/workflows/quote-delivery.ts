import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { quoteDeliveryStep } from "./steps/quote-delivery"
import { QuoteDeliveryInput } from "../types"

/**
 * Quote delivery for an address against a list of zones: the matched
 * zone with its fee in USD, the estimated delivery window in days, and
 * whether cash on delivery is available - or a not-deliverable result
 * when no zone covers the address.
 */
export const quoteDeliveryWorkflow = createWorkflow(
  "quote-delivery",
  function (input: QuoteDeliveryInput) {
    const result = quoteDeliveryStep(input)
    return new WorkflowResponse(result)
  }
)
