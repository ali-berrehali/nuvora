import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildWhatsAppOrderLink } from "../../utils/build-whatsapp-message"
import {
  BuildWhatsAppOrderLinkInput,
  BuildWhatsAppOrderLinkOutput,
} from "../../types"

/**
 * Build a WhatsApp order link from an order summary. Used by
 * `buildWhatsAppOrderLinkWorkflow`, e.g. after an order is placed, so
 * the confirmation can include a link that opens the order in WhatsApp.
 */
export const buildWhatsAppOrderLinkStep = createStep(
  "build-whatsapp-order-link",
  async function ({
    order,
    phone,
  }: BuildWhatsAppOrderLinkInput): Promise<
    StepResponse<BuildWhatsAppOrderLinkOutput>
  > {
    const result = buildWhatsAppOrderLink({ order, phone })
    return new StepResponse(result)
  }
)
