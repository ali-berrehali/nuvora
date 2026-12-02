import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildOrderMessage } from "../../utils/build-order-message"
import {
  BuildOrderMessageInput,
  BuildOrderMessageOutput,
} from "../../types"

/**
 * Build the order lifecycle message (email + WhatsApp) for one
 * event: confirmation, shipment, or delivery. Used by
 * `buildOrderMessageWorkflow`, e.g. from a subscriber on the order
 * events (`order.placed`, `order.fulfillment_created`,
 * `order.fulfillment_delivered`).
 */
export const buildOrderMessageStep = createStep(
  "build-order-message",
  async function ({
    order,
    kind,
    store_url,
    store_phone,
  }: BuildOrderMessageInput): Promise<StepResponse<BuildOrderMessageOutput>> {
    const result = buildOrderMessage({
      order,
      kind,
      store_url,
      store_phone,
    })
    return new StepResponse(result)
  }
)
