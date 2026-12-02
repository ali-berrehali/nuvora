import { MedusaError } from "@medusajs/framework/utils"
import {
  BuildWhatsAppOrderLinkInput,
  BuildWhatsAppOrderLinkOutput,
  WhatsAppOrderSummary,
} from "../types"
import { formatUsdAmount, roundToCents } from "./format-usd"

/**
 * Normalize a store WhatsApp number to digits only, e.g.
 * `"+1 (555) 123-4567"` -> `"15551234567"`. Throws when the result is
 * not a plausible international number (10-15 digits, no leading 0).
 */
export function normalizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")

  if (digits.length < 10 || digits.length > 15 || digits.startsWith("0")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid WhatsApp phone number "${phone}". Use the international format without a leading "+", e.g. "15551234567".`
    )
  }

  return digits
}

function validateOrderSummary(order: WhatsAppOrderSummary): void {
  if (!order || typeof order !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An order summary is required to build a WhatsApp order message."
    )
  }

  if (order.currency_code.toLowerCase() !== "usd") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `WhatsApp orders only support USD (got "${order.currency_code}").`
    )
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A WhatsApp order needs at least one line item."
    )
  }

  for (const item of order.items) {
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

  const totals = ["subtotal", "shipping_total", "tax_total", "total"] as const
  for (const field of totals) {
    if (typeof order[field] !== "number" || order[field] < 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Order field "${field}" must be a number of 0 or more.`
      )
    }
  }

  const expectedTotal = roundToCents(
    order.subtotal + order.shipping_total + order.tax_total
  )
  if (roundToCents(order.total) !== expectedTotal) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Order total ${formatUsdAmount(order.total)} does not match subtotal + shipping + tax (${formatUsdAmount(expectedTotal)}).`
    )
  }
}

function buildMessage(order: WhatsAppOrderSummary): string {
  const lines: string[] = []

  lines.push("Hello Nuvora! I would like to place an order.")
  lines.push("")

  if (order.id) {
    lines.push(`Order: ${order.id}`)
    lines.push("")
  }

  for (const item of order.items) {
    const title = item.variant_title
      ? `${item.title} (${item.variant_title})`
      : item.title
    const lineTotal = roundToCents(item.quantity * item.unit_price)
    lines.push(
      `${item.quantity}x ${title} - ${formatUsdAmount(lineTotal)}`
    )
  }
  lines.push("")

  lines.push(`Subtotal: ${formatUsdAmount(order.subtotal)}`)
  lines.push(`Shipping: ${formatUsdAmount(order.shipping_total)}`)
  lines.push(`Tax: ${formatUsdAmount(order.tax_total)}`)
  lines.push(`Total (USD): ${formatUsdAmount(order.total)}`)
  lines.push("")

  if (order.payment_method) {
    lines.push(`Payment: ${order.payment_method}`)
    lines.push("")
  }

  const customer = order.customer
  const name = [customer?.first_name, customer?.last_name]
    .filter(Boolean)
    .join(" ")
  if (name || customer?.phone || customer?.email) {
    lines.push("Customer:")
    if (name) {
      lines.push(name)
    }
    if (customer?.phone) {
      lines.push(`Phone: ${customer.phone}`)
    }
    if (customer?.email) {
      lines.push(`Email: ${customer.email}`)
    }
    lines.push("")
  }

  const delivery = order.delivery
  const addressParts = [
    delivery?.address_1,
    delivery?.address_2,
    delivery?.city,
    delivery?.postal_code,
    delivery?.country_code,
  ].filter(Boolean)
  if (addressParts.length > 0 || delivery?.phone) {
    lines.push("Delivery:")
    if (addressParts.length > 0) {
      lines.push(addressParts.join(", "))
    }
    if (delivery?.phone) {
      lines.push(`Phone: ${delivery.phone}`)
    }
    lines.push("")
  }

  // Drop the trailing blank line, if any.
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop()
  }

  return lines.join("\n")
}

/**
 * Build a WhatsApp order message and the `wa.me` deep link that opens
 * it prefilled. The store phone is the store's WhatsApp number; the
 * customer taps the link and sends the order.
 */
export function buildWhatsAppOrderLink({
  order,
  phone,
}: BuildWhatsAppOrderLinkInput): BuildWhatsAppOrderLinkOutput {
  validateOrderSummary(order)

  const digits = normalizeWhatsAppPhone(phone)
  const message = buildMessage(order)
  const whatsapp_url = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`

  return { message, whatsapp_url }
}
