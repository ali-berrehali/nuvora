import { PosCheckoutInput } from "../types"

/**
 * A sample walk-in sale at the till: one Red Backpack and two Water
 * Bottles, picked up in store, paid in cash. Subtotal $89.97, no
 * delivery fee, $100.00 tendered, $10.03 change due.
 */
export const DEMO_POS_SALE_INPUT: PosCheckoutInput = {
  currency_code: "usd",
  items: [
    {
      variant_id: "variant_backpack",
      title: "Red Backpack",
      variant_title: "Large / Red",
      unit_price: 49.99,
      quantity: 1,
    },
    {
      variant_id: "variant_bottle",
      title: "Water Bottle",
      unit_price: 19.99,
      quantity: 2,
    },
  ],
  fulfillment: { type: "pickup" },
  payment: { method: "cash", amount_tendered: 100 },
  cashier: "Alex",
}
