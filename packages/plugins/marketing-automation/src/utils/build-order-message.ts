import { MedusaError } from "@medusajs/framework/utils"
import {
  BuildOrderMessageInput,
  BuildOrderMessageOutput,
  MarketingOrderSummary,
  OrderMessageKind,
} from "../types"
import { formatUsdAmount, roundToCents } from "./format-usd"
import { buildWhatsAppLink } from "./whatsapp-link"

function validateOrderSummary(order: MarketingOrderSummary): void {
  if (!order || typeof order !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An order summary is required to build an order message."
    )
  }

  if (!order.id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The order needs an id."
    )
  }

  if (order.currency_code.toLowerCase() !== "usd") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Order messages only support USD (got "${order.currency_code}").`
    )
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "An order needs at least one line item."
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

  for (const field of ["subtotal", "shipping_total", "tax_total", "total"] as const) {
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

function customerFirstName(
  order: MarketingOrderSummary
): string | undefined {
  return order.customer?.first_name
}

function buildItemLines(order: MarketingOrderSummary): string[] {
  return order.items.map((item) => {
    const title = item.variant_title
      ? `${item.title} (${item.variant_title})`
      : item.title
    const lineTotal = roundToCents(item.quantity * item.unit_price)
    return `${item.quantity}x ${title} - ${formatUsdAmount(lineTotal)}`
  })
}

function buildTotalsLines(order: MarketingOrderSummary): string[] {
  return [
    `Subtotal: ${formatUsdAmount(order.subtotal)}`,
    `Shipping: ${formatUsdAmount(order.shipping_total)}`,
    `Tax: ${formatUsdAmount(order.tax_total)}`,
    `Total (USD): ${formatUsdAmount(order.total)}`,
  ]
}

function buildDeliveryLines(order: MarketingOrderSummary): string[] {
  const delivery = order.delivery
  const addressParts = [
    delivery?.address_1,
    delivery?.address_2,
    delivery?.city,
    delivery?.postal_code,
    delivery?.country_code,
  ].filter(Boolean)
  const lines: string[] = []
  if (addressParts.length > 0 || delivery?.phone) {
    lines.push("Delivery:")
    if (addressParts.length > 0) {
      lines.push(addressParts.join(", "))
    }
    if (delivery?.phone) {
      lines.push(`Phone: ${delivery.phone}`)
    }
  }
  return lines
}

function orderUrl(storeUrl: string | undefined, orderId: string): string {
  if (!storeUrl) {
    return ""
  }
  return `${storeUrl.replace(/\/+$/, "")}/orders/${orderId}`
}

function buildEmailSubject(
  kind: OrderMessageKind,
  order: MarketingOrderSummary
): string {
  switch (kind) {
    case "confirmation":
      return `Your Nuvora order ${order.id} is confirmed`
    case "shipped":
      return `Your Nuvora order ${order.id} is on its way`
    case "delivered":
      return `Your Nuvora order ${order.id} has been delivered`
  }
}

function buildEmailBody(
  kind: OrderMessageKind,
  order: MarketingOrderSummary,
  storeUrl: string | undefined
): string {
  const lines: string[] = []
  const firstName = customerFirstName(order)

  lines.push(firstName ? `Hi ${firstName},` : "Hi there,")
  lines.push("")

  if (kind === "confirmation") {
    lines.push(
      `Thank you for your order! Your Nuvora order ${order.id} is confirmed.`
    )
  } else if (kind === "shipped") {
    lines.push(`Good news: your Nuvora order ${order.id} is on its way.`)
  } else {
    lines.push(
      `Your Nuvora order ${order.id} has been delivered. We hope you enjoy it!`
    )
  }
  lines.push("")
  lines.push(...buildItemLines(order))
  lines.push("")
  lines.push(...buildTotalsLines(order))
  lines.push("")

  if (order.payment_method) {
    lines.push(`Payment: ${order.payment_method}`)
    lines.push("")
  }

  if (kind === "shipped") {
    if (order.tracking_number) {
      lines.push(`Tracking number: ${order.tracking_number}`)
    }
    if (order.tracking_url) {
      lines.push(`Track your order: ${order.tracking_url}`)
    }
    if (order.estimated_delivery) {
      lines.push(`Estimated delivery: ${order.estimated_delivery}`)
    }
    if (order.tracking_number || order.tracking_url || order.estimated_delivery) {
      lines.push("")
    }
  }

  const deliveryLines = buildDeliveryLines(order)
  lines.push(...deliveryLines)
  if (deliveryLines.length > 0) {
    lines.push("")
  }

  const url = storeUrl ? orderUrl(storeUrl, order.id) : ""
  if (url) {
    lines.push(`View your order: ${url}`)
    lines.push("")
  }

  lines.push("Thanks,")
  lines.push("The Nuvora team")

  // Drop the trailing blank line, if any.
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop()
  }

  return lines.join("\n")
}

function buildWhatsAppMessage(
  kind: OrderMessageKind,
  order: MarketingOrderSummary,
  storeUrl: string | undefined
): string {
  const lines: string[] = []
  const firstName = customerFirstName(order)
  const greeting = firstName ? `Hi ${firstName}! ` : "Hi! "

  if (kind === "confirmation") {
    lines.push(
      `${greeting}Your Nuvora order ${order.id} is confirmed. Thank you!`
    )
  } else if (kind === "shipped") {
    lines.push(`${greeting}Your Nuvora order ${order.id} is on its way.`)
  } else {
    lines.push(
      `${greeting}Your Nuvora order ${order.id} has been delivered. Enjoy!`
    )
  }
  lines.push("")
  lines.push(...buildItemLines(order))
  lines.push("")
  lines.push(`Total (USD): ${formatUsdAmount(order.total)}`)

  if (kind === "shipped" && order.tracking_number) {
    lines.push("")
    lines.push(`Tracking number: ${order.tracking_number}`)
  }
  if (kind === "shipped" && order.tracking_url) {
    lines.push(`Track your order: ${order.tracking_url}`)
  }

  const url = storeUrl ? orderUrl(storeUrl, order.id) : ""
  if (url) {
    lines.push("")
    lines.push(`View your order: ${url}`)
  }

  return lines.join("\n")
}

/**
 * Build an order lifecycle message for one event: confirmation,
 * shipment, or delivery. Returns an email (subject + body) and a
 * short WhatsApp version, both with the order items and USD totals.
 * When `store_phone` is given, the WhatsApp version also comes with
 * a `wa.me` link.
 *
 * This only builds the message. Sending it is the store's job: hand
 * the email to the notification module (or the store's email
 * provider) and the WhatsApp text to the WhatsApp Business API.
 * In a live store, call this from a subscriber on the order events
 * (`order.placed`, `order.fulfillment_created`,
 * `order.fulfillment_delivered`).
 */
export function buildOrderMessage({
  order,
  kind,
  store_url,
  store_phone,
}: BuildOrderMessageInput): BuildOrderMessageOutput {
  validateOrderSummary(order)

  if (kind !== "confirmation" && kind !== "shipped" && kind !== "delivered") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown order message kind "${kind}". Use "confirmation", "shipped", or "delivered".`
    )
  }

  const whatsappMessage = buildWhatsAppMessage(kind, order, store_url)

  const output: BuildOrderMessageOutput = {
    email_subject: buildEmailSubject(kind, order),
    email_body: buildEmailBody(kind, order, store_url),
    whatsapp_message: whatsappMessage,
  }

  if (store_phone) {
    output.whatsapp_url = buildWhatsAppLink(whatsappMessage, store_phone)
  }

  return output
}
