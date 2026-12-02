import { MedusaError } from "@medusajs/framework/utils"
import {
  AbandonedCartSummary,
  DetectAbandonedCartsInput,
} from "../types"
import { roundToCents } from "./format-usd"

/** Default delay before a cart counts as abandoned, in minutes. */
export const DEFAULT_ABANDONED_CART_DELAY_MINUTES = 60

function validateCartSummary(cart: AbandonedCartSummary): void {
  if (!cart || typeof cart !== "object") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A cart summary is required to detect abandoned carts."
    )
  }

  if (!cart.id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A cart summary needs an id."
    )
  }

  if (cart.currency_code.toLowerCase() !== "usd") {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Abandoned-cart detection only supports USD (got "${cart.currency_code}").`
    )
  }

  if (!Array.isArray(cart.items)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Cart "${cart.id}" needs an items list.`
    )
  }

  for (const item of cart.items) {
    if (!item.title) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Cart "${cart.id}" has a line item without a title.`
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
      `Cart "${cart.id}" subtotal ${cart.subtotal} does not match the sum of its line items (${expectedSubtotal}).`
    )
  }

  const updatedAt = new Date(cart.updated_at).getTime()
  if (Number.isNaN(updatedAt)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Cart "${cart.id}" has an invalid updated_at "${cart.updated_at}". Use an ISO 8601 date.`
    )
  }
}

/**
 * Check whether one cart is abandoned: it still holds items, no
 * order was placed from it, and it has not been updated for at least
 * `delayMinutes` minutes.
 */
export function isAbandonedCart(
  cart: AbandonedCartSummary,
  now: Date,
  delayMinutes: number = DEFAULT_ABANDONED_CART_DELAY_MINUTES
): boolean {
  validateCartSummary(cart)

  if (delayMinutes < 0) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The abandoned-cart delay must be 0 minutes or more."
    )
  }

  // A cart with no items cannot be recovered, and a cart with an
  // order is converted, not abandoned.
  if (cart.items.length === 0 || cart.order_id) {
    return false
  }

  const updatedAt = new Date(cart.updated_at).getTime()
  const idleMs = now.getTime() - updatedAt
  return idleMs >= delayMinutes * 60 * 1000
}

/**
 * Find the abandoned carts in a list. The reference time defaults to
 * now; pass a fixed `now` in tests to make the check deterministic.
 * Each cart is validated, so an invalid cart throws instead of being
 * silently skipped.
 */
export function findAbandonedCarts({
  carts,
  now,
  delay_minutes,
}: DetectAbandonedCartsInput): AbandonedCartSummary[] {
  if (!Array.isArray(carts)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A list of carts is required to detect abandoned carts."
    )
  }

  const referenceTime = now ? new Date(now) : new Date()
  if (Number.isNaN(referenceTime.getTime())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Invalid reference time "${now}". Use an ISO 8601 date.`
    )
  }

  const delay =
    delay_minutes === undefined
      ? DEFAULT_ABANDONED_CART_DELAY_MINUTES
      : delay_minutes

  return carts.filter((cart) => isAbandonedCart(cart, referenceTime, delay))
}
