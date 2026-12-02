import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { quoteDelivery } from "../../utils/quote-delivery"
import { QuoteDeliveryInput, QuoteDeliveryOutput } from "../../types"

/**
 * Quote delivery for an address against a list of zones. Used by
 * `quoteDeliveryWorkflow`, e.g. during checkout, so the order can
 * carry the matched zone, the fee, and whether cash on delivery is
 * available.
 */
export const quoteDeliveryStep = createStep(
  "quote-delivery",
  async function (input: QuoteDeliveryInput): Promise<
    StepResponse<QuoteDeliveryOutput>
  > {
    const result = quoteDelivery(input)
    return new StepResponse(result)
  }
)
