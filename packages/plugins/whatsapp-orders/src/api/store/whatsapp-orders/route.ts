import type { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { MedusaError } from "@medusajs/framework/utils"
import { buildWhatsAppOrderLink } from "../../../utils/build-whatsapp-message"
import { WhatsAppOrderSummary } from "../../../types"

/**
 * POST /store/whatsapp-orders
 *
 * Body:
 * ```json
 * {
 *   "order": { "currency_code": "usd", "items": [...], "subtotal": 0, "shipping_total": 0, "tax_total": 0, "total": 0 },
 *   "phone": "15551234567"
 * }
 * ```
 *
 * `phone` is the store's WhatsApp number in international format
 * without a leading `+`. When omitted, the `NUVORA_WHATSAPP_PHONE`
 * environment variable is used.
 *
 * Returns `{ "whatsapp_url", "message" }`. The storefront opens the
 * link so the customer sends the order over WhatsApp.
 */
export const POST = async (
  req: MedusaRequest<{
    order: WhatsAppOrderSummary
    phone?: string
  }>,
  res: MedusaResponse
) => {
  const { order } = req.body ?? {}
  const phone = req.body?.phone ?? process.env.NUVORA_WHATSAPP_PHONE

  if (!phone) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A store WhatsApp number is required: send `phone` in the request body or set the NUVORA_WHATSAPP_PHONE environment variable."
    )
  }

  const { message, whatsapp_url } = buildWhatsAppOrderLink({
    order,
    phone,
  })

  res.json({ message, whatsapp_url })
}
