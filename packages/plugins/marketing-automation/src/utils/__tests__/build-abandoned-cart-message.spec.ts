import { AbandonedCartSummary } from "../../types"
import { buildAbandonedCartRecovery } from "../build-abandoned-cart-message"

const STORE_URL = "https://shop.example.com"
const STORE_PHONE = "15551234567"

function cart(overrides: Partial<AbandonedCartSummary> = {}): AbandonedCartSummary {
  return {
    id: "cart_01JTEST",
    currency_code: "usd",
    items: [
      {
        title: "Red Backpack",
        variant_title: "Large / Red",
        quantity: 1,
        unit_price: 49.99,
      },
      { title: "Water Bottle", quantity: 2, unit_price: 19.99 },
    ],
    subtotal: 89.97,
    total: 89.97,
    customer: { first_name: "Alex", email: "alex@example.com" },
    updated_at: "2026-12-02T18:00:00.000Z",
    ...overrides,
  }
}

describe("buildAbandonedCartRecovery", () => {
  it("builds the email with items, USD totals, and the recovery link", () => {
    const result = buildAbandonedCartRecovery({
      cart: cart(),
      store_url: STORE_URL,
      store_phone: STORE_PHONE,
    })

    expect(result.email_subject).toBe("You left something in your cart")
    expect(result.email_body).toBe(
      [
        "Hi Alex,",
        "",
        "You left something in your cart at Nuvora.",
        "",
        "1x Red Backpack (Large / Red) - $49.99",
        "2x Water Bottle - $39.98",
        "",
        "Subtotal: $89.97",
        "Total (USD): $89.97",
        "",
        "Your items are still waiting for you:",
        "https://shop.example.com/cart/cart_01JTEST",
        "",
        "Thanks,",
        "The Nuvora team",
      ].join("\n")
    )
    expect(result.recovery_url).toBe(
      "https://shop.example.com/cart/cart_01JTEST"
    )
  })

  it("builds the short WhatsApp message with a wa.me link", () => {
    const result = buildAbandonedCartRecovery({
      cart: cart(),
      store_url: STORE_URL,
      store_phone: STORE_PHONE,
    })

    expect(result.whatsapp_message).toBe(
      [
        "Hi Alex! You left something in your cart at Nuvora.",
        "",
        "1x Red Backpack (Large / Red) - $49.99",
        "2x Water Bottle - $39.98",
        "",
        "Total (USD): $89.97",
        "",
        "Complete your order here: https://shop.example.com/cart/cart_01JTEST",
      ].join("\n")
    )
    expect(result.whatsapp_url).toMatch(
      /^https:\/\/wa\.me\/15551234567\?text=/
    )
    expect(result.whatsapp_url).toContain(
      encodeURIComponent("Total (USD): $89.97")
    )
  })

  it("omits the wa.me link when no store phone is given", () => {
    const result = buildAbandonedCartRecovery({
      cart: cart(),
      store_url: STORE_URL,
    })
    expect(result.whatsapp_url).toBeUndefined()
    expect(result.whatsapp_message).toContain("Total (USD): $89.97")
  })

  it("greets a guest cart without a first name", () => {
    const result = buildAbandonedCartRecovery({
      cart: cart({ customer: undefined }),
      store_url: STORE_URL,
    })
    expect(result.email_body).toContain("Hi there,")
    expect(result.whatsapp_message).toContain(
      "Hi! You left something in your cart"
    )
  })

  it("tolerates a trailing slash on the store URL", () => {
    const result = buildAbandonedCartRecovery({
      cart: cart(),
      store_url: "https://shop.example.com/",
    })
    expect(result.recovery_url).toBe(
      "https://shop.example.com/cart/cart_01JTEST"
    )
  })

  it("rejects a cart with no items", () => {
    expect(() =>
      buildAbandonedCartRecovery({
        cart: cart({ items: [], subtotal: 0, total: 0 }),
        store_url: STORE_URL,
      })
    ).toThrow("at least one line item")
  })

  it("rejects a non-USD cart", () => {
    expect(() =>
      buildAbandonedCartRecovery({
        cart: cart({ currency_code: "eur" }),
        store_url: STORE_URL,
      })
    ).toThrow("only supports USD")
  })

  it("rejects a cart whose subtotal does not match its items", () => {
    expect(() =>
      buildAbandonedCartRecovery({
        cart: cart({ subtotal: 10 }),
        store_url: STORE_URL,
      })
    ).toThrow("does not match the sum of its line items")
  })

  it("rejects an invalid store phone", () => {
    expect(() =>
      buildAbandonedCartRecovery({
        cart: cart(),
        store_url: STORE_URL,
        store_phone: "123",
      })
    ).toThrow("Invalid WhatsApp phone number")
  })
})
