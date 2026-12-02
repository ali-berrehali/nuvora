import { MedusaError } from "@medusajs/framework/utils"
import {
  AbandonedCartSummary,
  BuildAbandonedCartRecoveryInput,
  BuildAbandonedCartRecoveryOutput,
} from "../types"
import { formatUsdAmount, roundToCents } from "./format-usd"
import { buildWhatsAppLink } from "./whatsapp-link"

function validateRecoveryCart(cart: AbandonedCartSummary): void {
  if (!cart || typeof cart !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An abandoned cart is required to build a recovery message."
    )
  }

  if (!cart.id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The abandoned cart needs an id to build a recovery link."
    )
  }

  if (cart.currency_code.toLowerCase() !== "usd") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Abandoned-cart recovery only supports USD (got "${cart.currency_code}").`
    )
  }

  if (!Array.isArray(cart.items) || cart.items.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An abandoned cart needs at least one line item."
    )
  }

  for (const item of cart.items) {
    if (!item.title) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Every line item needs a title."
      )
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Line item "${item.title}" needs a quantity of 1 or more.`
      )
    }
    if (typeof item.unit_price !== "number" || item.unit_price < 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Line item "${item.title}" needs a unit price of 0 or more.`
      )
    }
  }

  for (const field of ["subtotal", "total"] as const) {
    if (typeof cart[field] !== "number" || cart[field] < 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cart field "${field}" must be a number of 0 or more.`
      )
    }
  }

  const expectedSubtotal = roundToCents(
    cart.items.reduce(
      (sum, item) => sum + item.quantity * item.unit_price,
      0
    )
  )
  if (roundToCents(cart.subtotal) !== expectedSubtotal) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Cart subtotal ${formatUsdAmount(cart.subtotal)} does not match the sum of its line items (${formatUsdAmount(expectedSubtotal)}).`
    )
  }
}

function buildRecoveryUrl(storeUrl: string, cartId: string): string {
  const base = storeUrl.replace(/\/+$/, "")
  if (!base) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A store URL is required to build a cart recovery link."
    )
  }
  return `${base}/cart/${cartId}`
}

function customerFirstName(
  cart: AbandonedCartSummary
): string | undefined {
  return cart.customer?.first_name
}

function buildItemLines(cart: AbandonedCartSummary): string[] {
  return cart.items.map((item) => {
    const title = item.variant_title
      ? `${item.title} (${item.variant_title})`
      : item.title
    const lineTotal = roundToCents(item.quantity * item.unit_price)
    return `${item.quantity}x ${title} - ${formatUsdAmount(lineTotal)}`
  })
}

function buildEmailBody(
  cart: AbandonedCartSummary,
  recoveryUrl: string
): string {
  const lines: string[] = []
  const firstName = customerFirstName(cart)

  lines.push(firstName ? `Hi ${firstName},` : "Hi there,")
  lines.push("")
  lines.push("You left something in your cart at Nuvora.")
  lines.push("")
  lines.push(...buildItemLines(cart))
  lines.push("")
  lines.push(`Subtotal: ${formatUsdAmount(cart.subtotal)}`)
  lines.push(`Total (USD): ${formatUsdAmount(cart.total)}`)
  lines.push("")
  lines.push("Your items are still waiting for you:")
  lines.push(recoveryUrl)
  lines.push("")
  lines.push("Thanks,")
  lines.push("The Nuvora team")

  return lines.join("\n")
}

function buildWhatsAppMessage(
  cart: AbandonedCartSummary,
  recoveryUrl: string
): string {
  const lines: string[] = []
  const firstName = customerFirstName(cart)

  lines.push(
    firstName
      ? `Hi ${firstName}! You left something in your cart at Nuvora.`
      : "Hi! You left something in your cart at Nuvora."
  )
  lines.push("")
  lines.push(...buildItemLines(cart))
  lines.push("")
  lines.push(`Total (USD): ${formatUsdAmount(cart.total)}`)
  lines.push("")
  lines.push(`Complete your order here: ${recoveryUrl}`)

  return lines.join("\n")
}

/**
 * Build the abandoned-cart recovery message: an email (subject +
 * body) and a short WhatsApp version, both with the cart items, USD
 * totals, and a link back to the cart. When `store_phone` is given,
 * the WhatsApp version also comes with a `wa.me` link.
 *
 * This only builds the message. Sending it is the store's job: hand
 * the email to the notification module (or the store's email
 * provider) and the WhatsApp text to the WhatsApp Business API.
 */
export function buildAbandonedCartRecovery({
  cart,
  store_url,
  store_phone,
}: BuildAbandonedCartRecoveryInput): BuildAbandonedCartRecoveryOutput {
  validateRecoveryCart(cart)

  const recoveryUrl = buildRecoveryUrl(store_url, cart.id)
  const whatsappMessage = buildWhatsAppMessage(cart, recoveryUrl)

  const output: BuildAbandonedCartRecoveryOutput = {
    email_subject: "You left something in your cart",
    email_body: buildEmailBody(cart, recoveryUrl),
    whatsapp_message: whatsappMessage,
    recovery_url: recoveryUrl,
  }

  if (store_phone) {
    output.whatsapp_url = buildWhatsAppLink(whatsappMessage, store_phone)
  }

  return output
}
