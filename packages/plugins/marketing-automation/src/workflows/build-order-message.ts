import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { BuildOrderMessageInput, BuildOrderMessageOutput } from "../types"
import { buildOrderMessageStep } from "./steps/build-order-message"

/**
 * Build the order lifecycle message (email + WhatsApp) for one event:
 * confirmation, shipment, or delivery. The workflow only builds the
 * message; sending it is the store's job (notification module for
 * email, WhatsApp Business API for WhatsApp).
 */
export const buildOrderMessageWorkflow = createWorkflow(
  "build-order-message",
  function (input: BuildOrderMessageInput) {
    const result = buildOrderMessageStep(input)
    return new WorkflowResponse(result)
  }
)
