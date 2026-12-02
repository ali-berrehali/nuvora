import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { posCheckoutStep } from "./steps/pos-checkout"
import {
  PosCheckoutWorkflowInput,
  PosCheckoutWorkflowOutput,
} from "../types"

/**
 * Run a point of sale checkout: build the sale (line items, totals,
 * delivery fee when delivery is chosen, cash or card payment) and its
 * receipt. Pickup in store has no delivery fee; a delivery checkout
 * applies the fee from the delivery quote passed in the input.
 */
export const posCheckoutWorkflow = createWorkflow(
  "pos-checkout",
  function (input: PosCheckoutWorkflowInput) {
    const result = posCheckoutStep(input)
    return new WorkflowResponse(result)
  }
)
