import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildAbandonedCartRecovery } from "../../utils/build-abandoned-cart-message"
import {
  BuildAbandonedCartRecoveryInput,
  BuildAbandonedCartRecoveryOutput,
} from "../../types"

/**
 * Build the abandoned-cart recovery message (email + WhatsApp) from
 * an abandoned cart. Used by
 * `buildAbandonedCartRecoveryWorkflow`, e.g. from a scheduled job
 * that scans for abandoned carts and hands the message to the
 * notification module.
 */
export const buildAbandonedCartRecoveryStep = createStep(
  "build-abandoned-cart-recovery",
  async function ({
    cart,
    store_url,
    store_phone,
  }: BuildAbandonedCartRecoveryInput): Promise<
    StepResponse<BuildAbandonedCartRecoveryOutput>
  > {
    const result = buildAbandonedCartRecovery({
      cart,
      store_url,
      store_phone,
    })
    return new StepResponse(result)
  }
)
