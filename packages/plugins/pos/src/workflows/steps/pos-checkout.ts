import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { buildPosSale } from "../../utils/build-pos-sale"
import { buildPosReceipt } from "../../utils/build-pos-receipt"
import {
  PosCheckoutWorkflowInput,
  PosCheckoutWorkflowOutput,
} from "../../types"

/**
 * Run a point of sale checkout: build the sale from the checkout
 * input and build its receipt. Used by `posCheckoutWorkflow`, e.g.
 * from the store route, so the till gets the sale and the receipt in
 * one call.
 *
 * The sale carries the order data a live store hands to the order
 * module to create the order. Without a running store the order is
 * returned as data, not persisted.
 */
export const posCheckoutStep = createStep(
  "pos-checkout",
  async function (
    input: PosCheckoutWorkflowInput
  ): Promise<StepResponse<PosCheckoutWorkflowOutput>> {
    const sale = buildPosSale(input)
    const receipt = buildPosReceipt(sale)
    return new StepResponse({ sale, receipt })
  }
)
