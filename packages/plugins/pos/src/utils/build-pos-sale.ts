import { randomUUID } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"
import {
  PosCheckoutInput,
  PosCheckoutItemInput,
  PosDeliveryQuote,
  PosFulfillment,
  PosPayment,
  PosSale,
  PosSaleItem,
} from "../types"
import { roundToCents } from "./format-usd"

const STORE_CURRENCY_CODE = "usd"

/**
 * Validate one checkout line item: a variant id, a title, a quantity
 * of 1 or more, and a unit price of 0 or more.
 */
function validateLineItem(item: PosCheckoutItemInput): void {
  if (!item || typeof item !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Every line item needs a variant id, a title, a quantity, and a unit price."
    )
  }

  if (!item.variant_id || typeof item.variant_id !== "string") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Every line item needs a variant id."
    )
  }

  if (!item.title || typeof item.title !== "string") {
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

/**
 * Validate the delivery quote a delivery checkout carries. The quote
 * must come from the delivery-zones quote (see `POST
 * /store/delivery-zones/quote`): deliverable, a fee of 0 or more in
 * USD, and the cash-on-delivery flag. A not-deliverable result is
 * rejected: the till cannot sell a delivery no zone covers.
 */
function validateDeliveryQuote(
  quote: unknown,
  paymentMethod: string
): PosDeliveryQuote {
  if (!quote || typeof quote !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A delivery checkout needs a delivery quote: quote the customer address with POST /store/delivery-zones/quote first."
    )
  }

  const result = quote as {
    deliverable?: boolean
    reason?: string
    zone?: { id: string, name: string }
    fee_usd?: number
    currency_code?: string
    estimated_days?: { min: number, max: number }
    cash_on_delivery?: boolean
  }

  if (result.deliverable === false) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `This address cannot be delivered: ${result.reason ?? "no delivery zone covers this address."}`
    )
  }

  if (result.deliverable !== true) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A delivery checkout needs a delivery quote: quote the customer address with POST /store/delivery-zones/quote first."
    )
  }

  if (
    typeof result.fee_usd !== "number" ||
    result.fee_usd < 0 ||
    (result.currency_code ?? STORE_CURRENCY_CODE).toLowerCase() !==
      STORE_CURRENCY_CODE
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The delivery quote needs a fee of 0 or more in USD."
    )
  }

  if (
    !result.zone ||
    typeof result.zone.id !== "string" ||
    typeof result.zone.name !== "string"
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The delivery quote needs the matched zone (id and name)."
    )
  }

  if (
    paymentMethod === "cash" &&
    result.cash_on_delivery !== true
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Cash on delivery is not available in the "${result.zone.name}" zone. Take a card payment instead.`
    )
  }

  return result as PosDeliveryQuote
}

/**
 * Validate the payment: cash needs an amount tendered (checked
 * against the total by the caller), a card payment needs a terminal
 * reference.
 */
function validatePayment(
  payment: PosCheckoutInput["payment"]
): void {
  if (!payment || typeof payment !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A point of sale checkout needs a payment: cash with an amount tendered, or a card with a terminal reference."
    )
  }

  if (payment.method === "cash") {
    if (
      typeof payment.amount_tendered !== "number" ||
      payment.amount_tendered <= 0
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A cash payment needs an amount tendered greater than 0."
      )
    }
    return
  }

  if (payment.method === "card") {
    if (
      !payment.card_reference ||
      typeof payment.card_reference !== "string"
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A card payment needs a terminal reference."
      )
    }
    return
  }

  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    `Unknown payment method "${(payment as { method?: string }).method}". Use "cash" or "card".`
  )
}

/**
 * Build a point of sale sale from a checkout input: line items with
 * their line totals, the subtotal, the delivery fee (0 for pickup in
 * store, the zone fee for delivery), the total, and the payment.
 *
 * Cash is paid on the spot at the till, so a cash payment is
 * "captured" with the amount tendered and the change due, mirroring
 * the Cash on Delivery provider semantics (cash in hand). A card
 * payment records the terminal reference as "authorized" until the
 * terminal settles.
 *
 * The sale carries the order data a live store hands to the order
 * module to create the order. Without a running store it is returned
 * as data, not persisted.
 *
 * Tax is not computed at the till in this version: `tax_total` is 0.
 */
export function buildPosSale(input: PosCheckoutInput): PosSale {
  if (!input || typeof input !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A point of sale checkout needs items, a fulfillment type, and a payment."
    )
  }

  const currencyCode = (input.currency_code ?? STORE_CURRENCY_CODE).toLowerCase()
  if (currencyCode !== STORE_CURRENCY_CODE) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Point of sale only supports USD (got "${input.currency_code}").`
    )
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A point of sale checkout needs at least one line item."
    )
  }

  for (const item of input.items) {
    validateLineItem(item)
  }

  if (!input.fulfillment || typeof input.fulfillment !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      'A point of sale checkout needs a fulfillment type: "pickup" or "delivery".'
    )
  }

  validatePayment(input.payment)

  const items: PosSaleItem[] = input.items.map((item) => ({
    variant_id: item.variant_id,
    title: item.title,
    variant_title: item.variant_title,
    quantity: item.quantity,
    unit_price: roundToCents(item.unit_price),
    line_total: roundToCents(item.quantity * item.unit_price),
  }))

  const subtotal = roundToCents(
    items.reduce((sum, item) => sum + item.line_total, 0)
  )

  let fulfillment: PosFulfillment
  let deliveryFeeUsd = 0

  if (input.fulfillment.type === "pickup") {
    fulfillment = { type: "pickup" }
  } else if (input.fulfillment.type === "delivery") {
    const quote = validateDeliveryQuote(
      input.fulfillment.delivery_quote,
      input.payment.method
    )
    deliveryFeeUsd = roundToCents(quote.fee_usd)
    fulfillment = {
      type: "delivery",
      zone: quote.zone,
      estimated_days: quote.estimated_days,
    }
  } else {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unknown fulfillment type "${(input.fulfillment as { type?: string }).type}". Use "pickup" or "delivery".`
    )
  }

  const taxTotal = 0
  const total = roundToCents(subtotal + deliveryFeeUsd + taxTotal)

  let payment: PosPayment
  if (input.payment.method === "cash") {
    const amountTendered = roundToCents(input.payment.amount_tendered)
    if (amountTendered < total) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Insufficient amount tendered: the total is $${total.toFixed(2)} but only $${amountTendered.toFixed(2)} was tendered.`
      )
    }
    payment = {
      method: "cash",
      amount_tendered: amountTendered,
      change_due: roundToCents(amountTendered - total),
      status: "captured",
    }
  } else {
    payment = {
      method: "card",
      card_reference: input.payment.card_reference,
      status: "authorized",
    }
  }

  const orderId = `order_${randomUUID().replace(/-/g, "").slice(0, 26)}`
  const saleId = `pos_${randomUUID()}`

  return {
    id: saleId,
    order_id: orderId,
    currency_code: "usd",
    items,
    subtotal,
    delivery_fee_usd: deliveryFeeUsd,
    tax_total: taxTotal,
    total,
    fulfillment,
    payment,
    cashier: input.cashier,
    created_at: new Date().toISOString(),
    order: {
      id: orderId,
      currency_code: "usd",
      items: items.map((item) => ({
        variant_id: item.variant_id,
        title: item.title,
        variant_title: item.variant_title,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
      subtotal,
      shipping_total: deliveryFeeUsd,
      tax_total: taxTotal,
      total,
      payment_method: input.payment.method,
      fulfillment_type:
        input.fulfillment.type === "pickup" ? "pickup" : "delivery",
    },
  }
}
