import type { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { buildPosSale } from "../../../../utils/build-pos-sale"
import { buildPosReceipt } from "../../../../utils/build-pos-receipt"
import { PosCheckoutInput } from "../../../../types"

/**
 * POST /store/pos/checkout
 *
 * Body:
 * ```json
 * {
 *   "items": [
 *     { "variant_id": "variant_backpack", "title": "Red Backpack", "variant_title": "Large / Red", "unit_price": 49.99, "quantity": 1 },
 *     { "variant_id": "variant_bottle", "title": "Water Bottle", "unit_price": 19.99, "quantity": 2 }
 *   ],
 *   "fulfillment": { "type": "pickup" },
 *   "payment": { "method": "cash", "amount_tendered": 100 },
 *   "cashier": "Alex"
 * }
 * ```
 *
 * For delivery, `fulfillment` is `{ "type": "delivery",
 * "delivery_quote": <quote> }` with the quote returned by `POST
 * /store/delivery-zones/quote` for the customer address. Pickup in
 * store has no delivery fee; delivery adds the zone fee from the
 * quote. Cash is paid on the spot at the till (captured, with change
 * due); a card payment records the terminal reference instead:
 * `{ "method": "card", "card_reference": "AUTH-1234" }`.
 *
 * Returns `{ "sale", "receipt" }`: the completed sale with its order
 * data, and the receipt as structured data plus plain text ready to
 * print. An invalid body (no items, bad quantity or price, a
 * not-deliverable quote, cash on delivery in a zone that does not
 * allow it, or an amount tendered below the total) returns a 400.
 */
export const POST = async (
  req: MedusaRequest<PosCheckoutInput>,
  res: MedusaResponse
) => {
  const sale = buildPosSale(req.body ?? ({} as PosCheckoutInput))
  const receipt = buildPosReceipt(sale)
  res.json({ sale, receipt })
}
