import { AbandonedCartSummary } from "../../types"
import {
  DEFAULT_ABANDONED_CART_DELAY_MINUTES,
  findAbandonedCarts,
  isAbandonedCart,
} from "../detect-abandoned-cart"

const NOW = new Date("2026-12-02T19:30:00.000Z")

function cart(overrides: Partial<AbandonedCartSummary> = {}): AbandonedCartSummary {
  return {
    id: "cart_01JTEST",
    currency_code: "usd",
    items: [
      { title: "Red Backpack", quantity: 1, unit_price: 49.99 },
      { title: "Water Bottle", quantity: 2, unit_price: 19.99 },
    ],
    subtotal: 89.97,
    total: 89.97,
    // 90 minutes before NOW.
    updated_at: "2026-12-02T18:00:00.000Z",
    ...overrides,
  }
}

describe("isAbandonedCart", () => {
  it("marks a cart abandoned after the default 60 minute delay", () => {
    expect(DEFAULT_ABANDONED_CART_DELAY_MINUTES).toBe(60)
    expect(isAbandonedCart(cart(), NOW)).toBe(true)
  })

  it("does not mark a recently updated cart abandoned", () => {
    // 30 minutes before NOW.
    expect(
      isAbandonedCart(
        cart({ updated_at: "2026-12-02T19:00:00.000Z" }),
        NOW
      )
    ).toBe(false)
  })

  it("marks a cart abandoned exactly at the delay boundary", () => {
    // Exactly 60 minutes before NOW.
    expect(
      isAbandonedCart(
        cart({ updated_at: "2026-12-02T18:30:00.000Z" }),
        NOW
      )
    ).toBe(true)
  })

  it("respects a custom delay", () => {
    // 90 minutes old, but the delay is 120 minutes.
    expect(isAbandonedCart(cart(), NOW, 120)).toBe(false)
    expect(isAbandonedCart(cart(), NOW, 90)).toBe(true)
  })

  it("excludes a cart with an order", () => {
    expect(
      isAbandonedCart(cart({ order_id: "order_01JTEST" }), NOW)
    ).toBe(false)
  })

  it("excludes a cart with no items", () => {
    expect(
      isAbandonedCart(cart({ items: [], subtotal: 0, total: 0 }), NOW)
    ).toBe(false)
  })

  it("rejects a non-USD cart", () => {
    expect(() =>
      isAbandonedCart(cart({ currency_code: "eur" }), NOW)
    ).toThrow("only supports USD")
  })

  it("rejects a cart whose subtotal does not match its items", () => {
    expect(() => isAbandonedCart(cart({ subtotal: 10 }), NOW)).toThrow(
      "does not match the sum of its line items"
    )
  })

  it("rejects an invalid updated_at", () => {
    expect(() =>
      isAbandonedCart(cart({ updated_at: "not-a-date" }), NOW)
    ).toThrow("invalid updated_at")
  })

  it("rejects a negative delay", () => {
    expect(() => isAbandonedCart(cart(), NOW, -5)).toThrow(
      "must be 0 minutes or more"
    )
  })
})

describe("findAbandonedCarts", () => {
  it("returns only the abandoned carts from a mixed list", () => {
    const carts = [
      cart({ id: "cart_abandoned" }),
      cart({
        id: "cart_fresh",
        updated_at: "2026-12-02T19:15:00.000Z",
      }),
      cart({ id: "cart_ordered", order_id: "order_01JTEST" }),
    ]
    const found = findAbandonedCarts({
      carts,
      now: "2026-12-02T19:30:00.000Z",
    })
    expect(found.map((c) => c.id)).toEqual(["cart_abandoned"])
  })

  it("returns an empty list when nothing is abandoned", () => {
    expect(
      findAbandonedCarts({ carts: [], now: "2026-12-02T19:30:00.000Z" })
    ).toEqual([])
  })

  it("rejects an invalid reference time", () => {
    expect(() =>
      findAbandonedCarts({ carts: [cart()], now: "not-a-date" })
    ).toThrow("Invalid reference time")
  })
})
