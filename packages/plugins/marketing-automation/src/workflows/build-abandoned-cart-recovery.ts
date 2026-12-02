import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  BuildAbandonedCartRecoveryInput,
  BuildAbandonedCartRecoveryOutput,
} from "../types"
import { buildAbandonedCartRecoveryStep } from "./steps/build-abandoned-cart-recovery"

/**
 * Build the abandoned-cart recovery message (email + WhatsApp) from
 * an abandoned cart. The workflow only builds the message; sending
 * it is the store's job (notification module for email, WhatsApp
 * Business API for WhatsApp).
 */
export const buildAbandonedCartRecoveryWorkflow = createWorkflow(
  "build-abandoned-cart-recovery",
  function (input: BuildAbandonedCartRecoveryInput) {
    const result = buildAbandonedCartRecoveryStep(input)
    return new WorkflowResponse(result)
  }
)
