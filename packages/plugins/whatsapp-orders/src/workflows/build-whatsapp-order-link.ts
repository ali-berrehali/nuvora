import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { buildWhatsAppOrderLinkStep } from "./steps/build-whatsapp-order-link"
import {
  BuildWhatsAppOrderLinkInput,
  BuildWhatsAppOrderLinkOutput,
} from "../types"

/**
 * Build a WhatsApp order link (`wa.me` deep link with the order summary
 * prefilled) from an order summary and the store's WhatsApp number.
 */
export const buildWhatsAppOrderLinkWorkflow = createWorkflow(
  "build-whatsapp-order-link",
  function (input: BuildWhatsAppOrderLinkInput) {
    const result = buildWhatsAppOrderLinkStep(input)
    return new WorkflowResponse(result)
  }
)
